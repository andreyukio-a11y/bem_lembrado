from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import Optional
import os
import json
import re
import urllib.request
import uvicorn

from database import (
    init_db, list_items, add_item, update_item_status, delete_item,
    reschedule_item, update_item_schedule, toggle_pin, batch_delete,
    get_adherence_report, update_item_notification, register_user,
    authenticate_user, link_care_code, change_user_password, update_user_phone,
    get_caregiver_phone_for_patient, get_user_by_id, get_storage_backend
)
from ai_service import classify_and_extract, get_gemini_api_key
from email_utils import send_welcome_email

# Inicializa o banco de dados
init_db()

app = FastAPI(title="LembreVoz API", description="Backend do aplicativo de organização e lembretes por voz")

# Habilita CORS para testes locais e em rede
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class VoiceRequest(BaseModel):
    transcription: str
    usuario_id: Optional[str] = "idoso"

class StatusUpdateRequest(BaseModel):
    status: str
    confirmado_tomado: Optional[bool] = None

class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    role: Optional[str] = "simplificado"
    purpose: Optional[str] = "rotina_e_remedios"
    phone: Optional[str] = ""
    dependente_name: Optional[str] = ""

class LoginRequest(BaseModel):
    email: str
    password: str

@app.get("/api/ai/status")
def ai_status():
    key = get_gemini_api_key()
    fish_key = _get_fish_api_key()
    return {
        "gemini_configured": bool(key),
        "key_prefix": key[:6] + "..." if len(key) > 6 else "",
        "tts_configured": bool(fish_key),
        "tts_provider": "fish_audio" if fish_key else "edge_tts_fallback",
        "storage_backend": get_storage_backend(),
        "fallback_mode": "local_rules"
    }

def _get_fish_api_key() -> str:
    for env_name in ("FISH_AUDIO_API_KEY", "FISH_API_KEY", "FISH_KEY", "FISH_AUDIO_KEY"):
        val = os.getenv(env_name, "").strip()
        if val:
            return val
    return ""

class TtsRequest(BaseModel):
    text: str
    voice_id: Optional[str] = None

@app.get("/api/tts/status")
def tts_status():
    fish_key = _get_fish_api_key()
    voice_id = os.getenv("FISH_AUDIO_VOICE_ID", "1fc4379203314257aaedbb7c6ab565bb").strip()
    return {
        "fish_configured": bool(fish_key),
        "key_prefix": fish_key[:6] + "..." if len(fish_key) > 6 else "",
        "voice_id": voice_id
    }

@app.post("/api/tts")
async def synthesize_speech(req: TtsRequest):
    clean_text = (req.text or "").strip()
    if not clean_text:
        raise HTTPException(status_code=400, detail="Texto vazio para síntese de voz.")
    clean_text = clean_text[:1800]

    fish_key = _get_fish_api_key()
    voice_id = (req.voice_id or os.getenv("FISH_AUDIO_VOICE_ID", "1fc4379203314257aaedbb7c6ab565bb")).strip()

    # 1. Tenta Fish Audio (Voz Juliana / configurada)
    if fish_key:
        import requests as http_requests
        for model_name in ("s2.1-pro-free", "s2.1-pro"):
            try:
                resp = http_requests.post(
                    "https://api.fish.audio/v1/tts",
                    headers={
                        "Authorization": f"Bearer {fish_key}",
                        "Content-Type": "application/json",
                        "model": model_name,
                    },
                    json={
                        "text": clean_text,
                        "reference_id": voice_id,
                        "format": "mp3",
                    },
                    timeout=18,
                )
                if resp.status_code == 200 and resp.content and len(resp.content) > 200:
                    return Response(
                        content=resp.content,
                        media_type="audio/mpeg",
                        headers={"X-TTS-Provider": f"fish-audio:{model_name}"}
                    )
                print(f"[TTS Fish Audio] Status {resp.status_code} ({model_name}): {resp.text[:160]}")
            except Exception as e:
                print(f"[TTS Fish Audio] Falha ({model_name}): {e}")

    # 2. Fallback neural gratuito com Microsoft Edge TTS (Francisca pt-BR)
    try:
        import edge_tts
        edge_voice = os.getenv("EDGE_TTS_VOICE", "pt-BR-FranciscaNeural")
        communicate = edge_tts.Communicate(clean_text, edge_voice)
        audio_chunks = []
        async for chunk in communicate.stream():
            if chunk.get("type") == "audio" and chunk.get("data"):
                audio_chunks.append(chunk["data"])
        audio_bytes = b"".join(audio_chunks)
        if audio_bytes and len(audio_bytes) > 200:
            return Response(
                content=audio_bytes,
                media_type="audio/mpeg",
                headers={"X-TTS-Provider": "edge-tts"}
            )
    except Exception as e:
        print(f"[TTS Edge Fallback] Falha: {e}")

    raise HTTPException(status_code=503, detail="Serviço de voz neural indisponível no momento.")

@app.post("/api/auth/register")
def auth_register(req: RegisterRequest, background_tasks: BackgroundTasks):
    try:
        user = register_user(
            name=req.name,
            email=req.email,
            password=req.password,
            role=req.role or "simplificado",
            purpose=req.purpose or "rotina_e_remedios",
            phone=req.phone or "",
            dependente_name=req.dependente_name or ""
        )
        # Dispara o e-mail de boas-vindas em segundo plano sem atrasar o retorno da tela
        if req.email:
            background_tasks.add_task(send_welcome_email, req.email, req.name)

        return {"success": True, "user": user}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/auth/login")
def auth_login(req: LoginRequest):
    user = authenticate_user(req.email, req.password)
    if not user:
        raise HTTPException(status_code=401, detail="E-mail ou senha incorretos.")
    return {"success": True, "user": user}

class LinkCareRequest(BaseModel):
    user_id: str
    care_code: str
    phone: Optional[str] = ""

@app.post("/api/user/link-care")
def api_link_care(req: LinkCareRequest):
    try:
        if req.phone and req.phone.strip():
            update_user_phone(req.user_id, req.phone.strip())
        res = link_care_code(req.user_id, req.care_code)
        return res
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

class ChangePasswordRequest(BaseModel):
    user_id: str
    current_password: str
    new_password: str

@app.post("/api/user/change-password")
def api_change_password(req: ChangePasswordRequest):
    try:
        change_user_password(req.user_id, req.current_password, req.new_password)
        return {"success": True, "message": "Senha alterada com sucesso!"}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/api/user/{user_id}")
def api_get_user(user_id: str):
    user = get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado.")
    return {"success": True, "user": user}

class UpdatePhoneRequest(BaseModel):
    user_id: str
    phone: str

@app.post("/api/user/update-phone")
def api_update_phone(req: UpdatePhoneRequest):
    updated = update_user_phone(req.user_id, req.phone)
    return {"success": True, "updated": updated}

def normalize_whatsapp_phone(raw_input: str) -> str:
    """
    Normaliza telefone para o padrão internacional do WhatsApp:
    - Respeita prefixo explícito com '+' (ex: +55 11..., +1 415..., +351...)
    - Para números brasileiros sem '+', remove '0' inicial de operadora/DDD e adiciona DDI '55'
      para números com 10 ou 11 dígitos (incluindo DDD 55 do RS).
    """
    txt = (raw_input or "").strip()
    if not txt:
        return ""
    has_plus = txt.startswith("+")
    digits = re.sub(r'\D', '', txt)
    if not digits:
        return ""
    if has_plus:
        return digits
    digits = digits.lstrip("0")
    if len(digits) in (10, 11):
        return "55" + digits
    return digits

def _send_evolution_message(raw_phone: str, msg: str) -> tuple[bool, str]:
    """Envia mensagem via Evolution API tratando cold-start do Render Free com retry."""
    import time
    evo_url = os.getenv("EVOLUTION_API_URL", "https://evolution-api-o3ku.onrender.com/message/sendText/bemlembrado")
    evo_key = os.getenv("EVOLUTION_API_KEY", "bemlembrado_segredo_2026")
    body_bytes = json.dumps({"number": raw_phone, "text": msg}, ensure_ascii=False).encode("utf-8")

    last_err = ""
    for attempt in range(2):
        try:
            http_req = urllib.request.Request(
                evo_url,
                data=body_bytes,
                headers={
                    "apikey": evo_key,
                    "Content-Type": "application/json; charset=utf-8",
                    "User-Agent": "BemLembrado/1.0"
                },
                method="POST"
            )
            with urllib.request.urlopen(http_req, timeout=55) as r:
                print(f"✅ WhatsApp enviado para {raw_phone} (tentativa {attempt + 1}): status {r.status}")
                return True, f"Enviado (status {r.status})"
        except Exception as e:
            last_err = str(e)
            print(f"⚠️ Tentativa {attempt + 1} falhou ao enviar WhatsApp ({raw_phone}): {e}")
            if attempt == 0:
                time.sleep(3)
    return False, last_err

class WhatsAppAlertRequest(BaseModel):
    patient_id: Optional[str] = ""
    cuidador_phone: Optional[str] = ""
    patient_name: Optional[str] = "Pessoa Cuidada"
    med_name: Optional[str] = "medicamento"
    action: Optional[str] = "adiado"

@app.post("/api/notify/whatsapp-alert")
def send_whatsapp_alert(req: WhatsAppAlertRequest, background_tasks: BackgroundTasks):
    db_phone = get_caregiver_phone_for_patient(req.patient_id) if req.patient_id else ""
    raw_phone = normalize_whatsapp_phone(db_phone or req.cuidador_phone or "")
    if not raw_phone or len(raw_phone) < 10:
        return {
            "success": False,
            "message": "Nenhum telefone de cuidador vinculado ou válido. Cadastre o WhatsApp com DDD nas Configurações do cuidador."
        }

    patient = req.patient_name or "sua pessoa cuidada"
    med = req.med_name or "o medicamento agendado"

    if req.action == "teste":
        msg = f"✅ *Teste de Alerta - Bem Lembrado*\n\nSeu número (+{raw_phone}) está conectado e pronto para receber avisos automáticos quando *{patient}* adiar ou não confirmar um medicamento! 💙"
        ok, info = _send_evolution_message(raw_phone, msg)
        return {
            "success": ok,
            "target_phone": raw_phone,
            "message": f"Mensagem de teste enviada para +{raw_phone}!" if ok else f"Falha ao enviar para +{raw_phone}: {info}"
        }

    if req.action == "sem_resposta":
        msg = f"🚨 *Alerta de Segurança - Bem Lembrado*\n\nOlá! O alarme do medicamento *{med}* de *{patient}* tocou no horário e não houve confirmação no aplicativo após 1 minuto.\n\nPor favor, entre em contato ou verifique se está tudo bem com ela. 💙"
    else:
        msg = f"⚠️ *Aviso de Medicação - Bem Lembrado*\n\nOlá! A pessoa cuidada *{patient}* acabou de clicar em *'Ainda não tomei / Lembrar depois'* para o medicamento *{med}*.\n\nFique atento para acompanhar a próxima dose! 💙"

    background_tasks.add_task(_send_evolution_message, raw_phone, msg)
    return {"success": True, "target_phone": raw_phone, "message": f"Alerta enviado para o cuidador (+{raw_phone}) via WhatsApp"}

@app.get("/api/items")
def get_items(usuario_id: Optional[str] = None, dependente_id: Optional[str] = None):
    return list_items(usuario_id=usuario_id, dependente_id=dependente_id)

@app.get("/api/widget/summary")
def widget_summary(usuario_id: Optional[str] = None, dependente_id: Optional[str] = None):
    """Resumo compacto para Widget de tela inicial e Smartwatch."""
    from datetime import datetime, timedelta, timezone
    items = list_items(usuario_id=usuario_id, dependente_id=dependente_id)
    pending = [i for i in items if i.get("status") != "concluido"]
    meds_total = [i for i in items if i.get("categoria") == "medicacao"]
    meds_taken = [i for i in meds_total if i.get("confirmado_tomado") == 1 or i.get("status") == "concluido"]

    brt = timezone(timedelta(hours=-3))
    recent_cutoff = (datetime.now(brt).replace(tzinfo=None) - timedelta(hours=2)).strftime("%Y-%m-%dT%H:%M:%S")

    # Prioriza itens próximos (a partir de 2h atrás em diante), depois sem horário, depois antigos atrasados
    def _sort_key(item):
        dt = item.get("data_hora_alvo")
        if not dt:
            return (1, "9999-12-31T23:59:59")
        if dt >= recent_cutoff:
            return (0, dt)
        return (2, dt)

    pending_sorted = sorted(pending, key=_sort_key)
    next_item = pending_sorted[0] if pending_sorted else None
    adherence = round((len(meds_taken) / len(meds_total)) * 100) if meds_total else 100

    return {
        "next_item": next_item,
        "pending_count": len(pending),
        "med_pending_count": len([i for i in pending if i.get("categoria") == "medicacao"]),
        "done_count": len([i for i in items if i.get("status") == "concluido"]),
        "adherence_pct": adherence
    }

@app.post("/api/process-voice")
def process_voice(req: VoiceRequest):
    if not req.transcription or not req.transcription.strip():
        raise HTTPException(status_code=400, detail="A transcrição não pode ser vazia.")
    
    # 1. Classificação e extração inteligente (suporta 1 ou múltiplos lembretes)
    extracted = classify_and_extract(req.transcription)
    clean_text = extracted.get("transcricao_limpa", req.transcription)
    
    items_to_create = extracted.get("itens", [])
    if not items_to_create:
        items_to_create = [{
            "titulo": extracted.get("titulo", clean_text),
            "categoria": extracted.get("categoria", "tarefa"),
            "data_hora_alvo": extracted.get("data_hora_alvo"),
            "tempo_checagem_minutos": extracted.get("tempo_checagem_minutos", 15)
        }]

    # 2. Persistência de cada item no banco (PostgreSQL ou SQLite) associado ao usuário
    active_user = req.usuario_id or "idoso"
    created_items = []
    for it in items_to_create:
        raw_days = it.get("dias_semana", "")
        if isinstance(raw_days, list):
            raw_days = ",".join(str(x) for x in raw_days)
        item_id = add_item(
            titulo=it.get("titulo", clean_text),
            transcricao_original=it.get("transcricao_trecho", clean_text),
            categoria=it.get("categoria", "tarefa"),
            data_hora_alvo=it.get("data_hora_alvo"),
            tempo_checagem=it.get("tempo_checagem_minutos", 15),
            usuario_id=active_user,
            data_hora_fim=it.get("data_hora_fim"),
            tipo_notificacao=it.get("tipo_notificacao", "padrao"),
            recorrencia=it.get("recorrencia", "nenhuma"),
            dias_semana=raw_days,
            intervalo_horas=it.get("intervalo_horas", 0),
            repeticoes_alarme=it.get("repeticoes_alarme", 5),
            intervalo_repeticao_min=it.get("intervalo_repeticao_min", 2),
            doses_restantes=it.get("doses_restantes")
        )
        it_copy = dict(it)
        it_copy["item_id"] = item_id
        created_items.append(it_copy)
    
    return {
        "success": True,
        "total_created": len(created_items),
        "items": created_items,
        "item_id": created_items[0]["item_id"] if created_items else None,
        "data": extracted
    }

class RescheduleRequest(BaseModel):
    data_hora_alvo: Optional[str] = None
    recorrencia: Optional[str] = None
    dias_semana: Optional[str] = None
    intervalo_horas: Optional[int] = None
    repeticoes_alarme: Optional[int] = None
    intervalo_repeticao_min: Optional[int] = None
    doses_restantes: Optional[int] = -1
    tipo_notificacao: Optional[str] = None

class BatchDeleteRequest(BaseModel):
    item_ids: list

@app.post("/api/items/batch-delete")
def batch_remove(req: BatchDeleteRequest):
    batch_delete(req.item_ids)
    return {"success": True}

@app.get("/api/reports/adherence")
def adherence_report(usuario_id: Optional[str] = None):
    report = get_adherence_report(usuario_id=usuario_id)
    return report

@app.post("/api/items/{item_id}/status")
def change_status(item_id: int, req: StatusUpdateRequest):
    next_id = update_item_status(item_id, req.status, req.confirmado_tomado)
    return {"success": True, "next_item_id": next_id}

@app.delete("/api/items/{item_id}")
def remove_item(item_id: int):
    delete_item(item_id)
    return {"success": True}

@app.post("/api/items/{item_id}/reschedule")
def reschedule(item_id: int, req: RescheduleRequest):
    if (
        req.recorrencia is not None
        or req.dias_semana is not None
        or req.intervalo_horas is not None
        or req.repeticoes_alarme is not None
        or req.intervalo_repeticao_min is not None
        or req.doses_restantes != -1
        or req.tipo_notificacao is not None
    ):
        update_item_schedule(
            item_id=item_id,
            data_hora_alvo=req.data_hora_alvo,
            recorrencia=req.recorrencia,
            dias_semana=req.dias_semana,
            intervalo_horas=req.intervalo_horas,
            repeticoes_alarme=req.repeticoes_alarme,
            intervalo_repeticao_min=req.intervalo_repeticao_min,
            doses_restantes=req.doses_restantes,
            tipo_notificacao=req.tipo_notificacao
        )
    elif req.data_hora_alvo:
        reschedule_item(item_id, req.data_hora_alvo)
    return {"success": True}

class NotificationUpdateRequest(BaseModel):
    tipo_notificacao: str

@app.post("/api/items/{item_id}/notification")
def change_notification(item_id: int, req: NotificationUpdateRequest):
    update_item_notification(item_id, req.tipo_notificacao)
    return {"success": True}

@app.post("/api/items/{item_id}/pin")
def pin_item(item_id: int):
    toggle_pin(item_id)
    return {"success": True}

# Monta o frontend estático para servir na raiz "/"
frontend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))
if os.path.exists(frontend_dir):
    app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")

if __name__ == "__main__":
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)
