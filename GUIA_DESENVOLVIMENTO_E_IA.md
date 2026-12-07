# Guia de Arquitetura, Manutenção e Regras para IAs — Bem Lembrado

Este documento é o **guia oficial do repositório** para os integrantes da equipe e para **qualquer Inteligência Artificial** que for analisar ou editar este projeto.

---

## ⚠️ REGRA OBRIGATÓRIA PARA IAs E COLABORADORES (LEIA ANTES DE CODAR)

Antes de propor, criar ou alterar qualquer código neste repositório, siga rigorosamente estas 4 regras:

1. **Verifique se a funcionalidade já existe e está funcional:**
   - Consulte a seção **"O que já está implementado e funcional"** abaixo e leia os arquivos correspondentes antes de escrever código.
   - **Se o integrante pedir algo que já existe no aplicativo**, você **DEVE avisar primeiro que essa funcionalidade já está implementada e funcionando**, indicando o arquivo e como ela opera hoje — **não crie uma segunda implementação paralela nem sobrescreva a lógica existente**.
2. **Calibração e refinamento estão sempre abertos:**
   - Embora as funcionalidades base já existam, **calibrações são sempre bem-vindas e abertas a melhorias** (por exemplo: melhorar a triagem em `lembrevoz/backend/ai_service.py` para novas variações de fala em português, ajustar regexes/prompts, refinar espaçamentos de CSS ou mensagens de interface).
   - Ao calibrar, **faça ajustes incrementais e cirúrgicos**, preservando contratos de API, colunas de banco de dados e assinaturas já existentes.
3. **Não mude a stack nem a arquitetura consolidada:**
   - **Backend:** Python + FastAPI + Uvicorn (`lembrevoz/backend/app.py`), preparado para SQLite local e PostgreSQL em produção (`DATABASE_URL`).
   - **Frontend:** HTML5 + CSS3 + Vanilla JS (`lembrevoz/frontend/`). **Não** migre para React/Vue/Next/Tailwind.
   - **Android:** Kotlin nativo + WebView + Widget + `AlarmManager` (`android-app/`).
   - **Identidade visual:** limpa, azul `#0284c7`, **sem emojis soltos na interface** (usar ícones SVG), com mascote Elefante fixo (*Lembrinho*, não editável) e avatares SVG modulares (`avatars.js`).
4. **Não tente rodar modelos pesados (Whisper / Llama / Ollama) dentro do servidor Render Free:**
   - O Render Free possui memória limitada (~512 MB RAM). A transcrição (STT) roda no cliente via `Web Speech API` (`voice.js`), a triagem usa **Google Gemini API** + fallback em regras locais (`ai_service.py`), e a voz humana (TTS) usa **Fish Audio API** + fallback `edge-tts`.

---

## 📁 Mapa do Repositório

```text
bem_lembrado/
├── .github/workflows/
│   └── build-android-apk.yml        # Gera o APK Android automaticamente a cada push na main
├── android-app/                     # Projeto Android nativo (Kotlin)
│   └── app/src/main/
│       ├── AndroidManifest.xml
│       └── java/com/bemlembrado/app/
│           ├── MainActivity.kt               # WebView + AndroidBridge (syncProfile, syncAlarms)
│           ├── BemLembradoWidgetProvider.kt  # Widget oficial da tela inicial do celular
│           ├── AlarmScheduler.kt             # Agenda alarmes nativos via AlarmManager
│           ├── AlarmReceiver.kt              # Dispara notificação/alarme mesmo com app fechado
│           └── BootReceiver.kt               # Reagenda alarmes após reiniciar o celular
└── lembrevoz/
    ├── render.yaml                  # Configuração de deploy no Render
    ├── requirements.txt             # Dependências Python (raiz)
    ├── backend/
    │   ├── requirements.txt         # Dependências usadas pelo buildCommand do Render
    │   ├── app.py                   # API FastAPI + rotas + TTS + WhatsApp + serve o frontend
    │   ├── database.py              # Persistência dual SQLite / PostgreSQL + histórico + recorrência
    │   ├── ai_service.py            # Triagem inteligente (Gemini API + regras locais + recorrência)
    │   ├── email_utils.py           # Envio de e-mail de boas-vindas (Resend API)
    │   └── welcome_template.html    # Template HTML do e-mail
    └── frontend/
        ├── index.html               # Estrutura principal e modais
        ├── widget.html / watch.html # Visores compactos web/smartwatch
        ├── sw.js                    # Service Worker (PWA e ações de notificação)
        ├── css/style.css            # Estilos, temas claro/escuro e modo acessibilidade
        └── js/
            ├── app.js               # Controlador principal, perfis, cards, alarmes e modais
            ├── voice.js             # Captura de voz (SpeechRecognition) + cancelar gravação
            ├── notifications.js     # TTS (/api/tts + fallback nativo), Web Audio e notificações
            └── avatars.js           # Mascote Elefante fixo + avatares SVG modulares
```

---

## ✅ O que já está implementado e funcional (NÃO recriar do zero)

Se alguém do grupo pedir algum dos itens abaixo, **informe que já existe no app** e explique apenas se precisa de **calibração**:

### 1. Voz, Transcrição e Cancelamento
- **Transcrição por voz em 1 toque:** `lembrevoz/frontend/js/voice.js` (`VoiceController` usando `SpeechRecognition` em `pt-BR`, com algoritmo anti-duplicação e auto-envio após 5s de silêncio).
- **Cancelar gravação no meio:** botão `#btn-cancel-voice` em `index.html` + `voice.cancel()` em `voice.js` (aborta a gravação sem salvar lembrete).
- **Voz humana nas respostas (*Ouvir meu dia* e alertas):** `POST /api/tts` em `app.py` (Fish Audio voz Juliana + fallback gratuito `edge-tts` `pt-BR-FranciscaNeural`) consumido por `soundManager.speak()` em `notifications.js` (com fallback offline para a voz nativa do aparelho).

### 2. Triagem Inteligente, Histórico e Recorrência Estilo Alarme
- **Separação de múltiplas demandas em uma frase:** `ai_service.py` (Gemini + `split_multiple_intents`).
- **Extração de nome real de medicamentos e recorrência falada:** preserva nomes como *"Tomar Dorflex"* e detecta *"todos os dias"* (`diario`), dias da semana em singular/plural (`semanal`) e *"de X em X horas"* (`intervalo_horas`). *(Nota: novas expressões coloquiais podem ser calibradas em `ai_service.py`.)*
- **Configuração manual estilo alarme nativo:** modal `#reschedule-modal` (*Horário e Alarme*) acessível pelo botão `Horário / Repetir` de cada card (`Uma vez`, `Todos os dias`, `Dias da semana` **D S T Q Q S S**, `A cada X horas`, repetições `1x/3x/5x/10x`, intervalo e quantidade de doses).
- **Preservação de histórico + aviso ao excluir recorrentes:** concluir um item recorrente mantém o registro concluído no histórico/relatório e gera automaticamente o próximo ciclo em `database.py` (`update_item_status`). Excluir por lixeira, deslize ou lote exige confirmação extra (`confirmDeleteItem` em `app.js`).
- **Banco persistente:** `database.py` usa SQLite localmente e muda automaticamente para **PostgreSQL** quando `DATABASE_URL` está configurada no Render.

### 3. Contas, 3 Modos de Uso, E-mail e WhatsApp
- **3 Perfis na mesma interface:** `simplificado` (Idoso, fonte ampliada e botão gigante *✓ JÁ TOMEI ESTE REMÉDIO*), `padrao` (Uso pessoal completo) e `cuidador` (banner com envio de rotina, WhatsApp e adesão).
- **Cadastro, Login e Vínculo Familiar:** autenticação PBKDF2-SHA256 e código único `BL-XXXX` ligando cuidador e pessoa cuidada (`app.py` + `database.py`).
- **E-mail automático de boas-vindas:** `email_utils.py` via Resend API.
- **Alertas automáticos no WhatsApp do cuidador:** `/api/notify/whatsapp-alert` via Evolution API, com normalização de DDI/DDD (`+55`).

### 4. Gamificação (Mascote e Avatar)
- **Mascote Elefante fixo (*Lembrinho*):** `renderMascot()` em `avatars.js` (aparece no onboarding e nas comemorações; não é editável).
- **Avatar personalizável estilo minimalista:** `renderPersonAvatar()` em `avatars.js` + modal em 5 abas em `app.js` (tons de pele/fundo, olhos com pálpebra, **marcas de expressão leves**, 14 cortes de cabelo, óculos/brincos e roupas/barba).

### 5. Aplicativo Android Nativo (APK)
- **Widget na tela inicial do celular:** `BemLembradoWidgetProvider.kt` conectado ao resumo `/api/widget/summary`.
- **Alarmes nativos com o app fechado:** `AlarmScheduler.kt`, `AlarmReceiver.kt` e `BootReceiver.kt` sincronizados via `AndroidBridge.syncAlarms`.

---

## 🛠️ Passo a Passo: Como Rodar e Testar Localmente

1. **Pré-requisitos:** Python 3.11+.
2. **Instalar dependências:**
   ```powershell
   cd lembrevoz
   pip install -r backend/requirements.txt
   ```
3. **Variáveis de ambiente (opcional localmente; configuradas no painel do Render em produção):**
   - `GEMINI_API_KEY` — chave da API do Google Gemini (triagem inteligente).
   - `FISH_AUDIO_API_KEY` — chave da Fish Audio (voz humana; fallback automático para `edge-tts` se vazia).
   - `FISH_AUDIO_VOICE_ID` — ID da voz no Fish Audio (padrão: `1fc4379203314257aaedbb7c6ab565bb` — Juliana `pt-BR`).
   - `RESEND_API_KEY` — chave da Resend API (e-mail de boas-vindas).
   - `EVOLUTION_API_URL` / `EVOLUTION_API_KEY` — instância WhatsApp.
   - `DATABASE_URL` — URL PostgreSQL (se omitida, usa SQLite `lembrevoz/backend/lembrevoz.db`).
   - *Nunca faça commit do arquivo `.env` nem de chaves reais no Git.*
4. **Subir o servidor local:**
   ```powershell
   cd lembrevoz/backend
   python -m uvicorn app:app --host 127.0.0.1 --port 8000 --reload
   ```
5. **Acessar no navegador:** `http://127.0.0.1:8000`
   - Status de IA/TTS/Banco: `http://127.0.0.1:8000/api/ai/status`
6. **Publicar alterações (Render + novo APK no GitHub Actions):**
   ```powershell
   git add .
   git commit -m "Descreva o ajuste ou calibracao feita"
   git push origin main
   ```
   - O **Render** atualiza automaticamente o site/API em alguns minutos após o push na `main`.
   - O **GitHub Actions** gera um novo APK na aba **Actions** do repositório sempre que houver alterações (ou manualmente via *workflow_dispatch*). Se alterar arquivos no frontend (`html`/`css`/`js`), atualize o sufixo `?v=...` em `lembrevoz/frontend/index.html` para evitar cache antigo no celular.
