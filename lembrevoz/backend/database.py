import re
import os
import sqlite3
import hashlib
import secrets
from datetime import datetime, timedelta, timezone

DB_PATH = os.path.join(os.path.dirname(__file__), "lembrevoz.db")


def _get_database_url() -> str:
    url = (os.getenv("DATABASE_URL", "") or "").strip()
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    return url


def get_storage_backend() -> str:
    return "postgresql" if _get_database_url() else "sqlite"


class _PgCursorWrapper:
    """Adapta cursor psycopg2 (RealDictCursor) para aceitar placeholders '?' e lastrowid."""

    def __init__(self, cur):
        self._cur = cur
        self.lastrowid = None

    @property
    def rowcount(self):
        return self._cur.rowcount

    def execute(self, sql: str, params=()):
        pg_sql = sql.replace("?", "%s")
        stripped = pg_sql.strip().rstrip(";")
        is_insert = stripped.upper().startswith("INSERT INTO")
        has_returning = "RETURNING" in stripped.upper()
        if is_insert and not has_returning and "INSERT INTO items" in stripped:
            pg_sql = stripped + " RETURNING id"
            self._cur.execute(pg_sql, params or ())
            row = self._cur.fetchone()
            if row and "id" in row:
                self.lastrowid = row["id"]
            return self
        self._cur.execute(pg_sql, params or ())
        return self

    def fetchone(self):
        return self._cur.fetchone()

    def fetchall(self):
        return self._cur.fetchall()


class _PgConnWrapper:
    def __init__(self, conn, dict_cursor_factory):
        self._conn = conn
        self._factory = dict_cursor_factory

    def cursor(self):
        return _PgCursorWrapper(self._conn.cursor(cursor_factory=self._factory))

    def commit(self):
        self._conn.commit()

    def rollback(self):
        self._conn.rollback()

    def close(self):
        self._conn.close()


def get_connection():
    db_url = _get_database_url()
    if db_url:
        try:
            import psycopg2
            from psycopg2.extras import RealDictCursor
            raw_conn = psycopg2.connect(db_url)
            return _PgConnWrapper(raw_conn, RealDictCursor)
        except Exception as e:
            print(f"[DB Warning] Falha ao conectar PostgreSQL, usando SQLite local: {e}")

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def _is_integrity_error(err: Exception) -> bool:
    if isinstance(err, sqlite3.IntegrityError):
        return True
    return "unique" in str(err).lower() or "duplicate key" in str(err).lower()


def parse_reminder_title(text: str) -> dict:
    """Extrai informações da transcrição e devolve um dicionário com:
        - title: versão curta (ex.: "Tomar Dorflex", "Tomar Dipirona (500 mg)")
        - med_name: nome da medicação (ou "")
        - dose: dose extraída (ou "")
    """
    if not text:
        return {"title": "", "med_name": "", "dose": ""}
    txt = text.lower()

    # Dose (número + unidade)
    dose_match = re.search(r'(\d+(?:[.,]\d+)?\s*(?:mg|ml|g|caps|comprimidos|gotas))', txt)
    dose = dose_match.group(1) if dose_match else ""

    # Nome explícito: "chamado Dorflex", "chamada Neosaldina"
    named_match = re.search(
        r'\b(?:chamad[oa]|nome(?:\s+de)?)\s+(?:de\s+)?([a-zÀ-ÿ0-9\-]+(?:\s+(?!eu\b|ele\b|ela\b|que\b|todos?\b|toda\b|as\b|[aà]\b|de\b|para\b|por\b|com\b|no\b|na\b|hoje\b|amanh[aã]\b)[a-zÀ-ÿ0-9\-]+)?)',
        txt
    )
    if named_match:
        med = " ".join(w.capitalize() for w in named_match.group(1).strip().split())
        if med.lower() not in {"remedio", "remédio", "medicacao", "medicação", "comprimido"}:
            title = f"Tomar {med}" + (f" ({dose})" if dose else "")
            return {"title": title, "med_name": med, "dose": dose}

    # Condições de saúde e indicações comuns
    condicoes = [
        (r'\bpress[aã]o\b', 'Remédio de Pressão'),
        (r'\bansiedade\b', 'Remédio de Ansiedade'),
        (r'\bdiabetes\b', 'Remédio de Diabetes'),
        (r'\bcolesterol\b', 'Remédio de Colesterol'),
        (r'\best[oô]mago\b', 'Remédio de Estômago'),
        (r'\bcora[cç][aã]o\b', 'Remédio do Coração'),
        (r'\btireoide\b', 'Remédio de Tireoide'),
        (r'\b(?:dormir|sono)\b', 'Remédio para Dormir'),
        (r'\bcalmante\b', 'Tomar Calmante'),
        (r'\bfebre\b', 'Remédio para Febre'),
        (r'\bgripe\b', 'Remédio para Gripe'),
    ]
    for cond_pat, cond_nome in condicoes:
        if re.search(cond_pat, txt):
            title = cond_nome + (f" ({dose})" if dose else "")
            return {"title": title, "med_name": cond_nome, "dose": dose}

    # Remédios conhecidos
    med_match = re.search(
        r'\b(dorflex|neosaldina|torsilax|buscopan|novalgina|dipirona|losartana|paracetamol|ibuprofeno|omeprazol|pantoprazol|esomeprazol|atenolol|metformina|glifage|sinvastatina|clonazepam|rivotril|fluoxetina|sertralina|diazepam|insulina|amoxicilina|azitromicina|advil|tylenol|benegrip|allegra|loratadina|prednisona|puran|levotiroxina|simeticona|luftal|dramin|plasil|cataflan|voltaren|nimesulida|antibi[oó]tico|antial[eé]rgico|vitamina|col[ií]rio|pomada)\b',
        txt
    )
    if med_match:
        med = med_match.group(1).capitalize()
        title = f"Tomar {med}" + (f" ({dose})" if dose else "")
        return {"title": title, "med_name": med, "dose": dose}

    # Verbo de ação relevante
    action_match = re.search(r'\b(tomar|ingestir|beber|aplicar|usar)\b', txt)
    action = action_match.group(1).capitalize() if action_match else "Tomar"

    # Nome da medicação após verbo
    med_word_match = re.search(r'\b(?:tomar|ingestir|beber|aplicar|usar)\s+(?:o\s+|a\s+|um\s+|uma\s+)?([a-zçãáâéêíóôú]+)', txt)
    medication = med_word_match.group(1).capitalize() if med_word_match else ""

    palavras_invalidas = {
        "meu", "minha", "o", "a", "um", "uma", "para", "hoje", "amanha", "amanhã",
        "cedo", "tarde", "noite", "de", "do", "da", "ele", "ela", "isso",
        "remedio", "remédio", "medicacao", "medicação", "comprimido", "todos", "todo"
    }
    if medication.lower() in palavras_invalidas:
        medication = ""

    if medication:
        title = f"{action} {medication}" + (f" ({dose})" if dose else "")
    elif re.search(r'\bdor\b', txt):
        title = "Remédio para Dor" + (f" ({dose})" if dose else "")
        medication = "Remédio para Dor"
    elif re.search(r'\b(remedio|remédio|medicacao|medicação|comprimido)\b', txt):
        title = "Tomar Remédio"
        medication = "Remédio"
    else:
        title = ""

    return {"title": title, "med_name": medication, "dose": dose}


def init_db():
    conn = get_connection()
    cursor = conn.cursor()
    is_pg = isinstance(conn, _PgConnWrapper)
    pk_def = "SERIAL PRIMARY KEY" if is_pg else "INTEGER PRIMARY KEY AUTOINCREMENT"

    # Tabela principal de itens (Tarefas, Compromissos e Medicações)
    cursor.execute(f"""
    CREATE TABLE IF NOT EXISTS items (
        id {pk_def},
        titulo TEXT NOT NULL,
        transcricao_original TEXT,
        categoria TEXT NOT NULL,
        data_hora_alvo TEXT,
        data_hora_fim TEXT,
        tipo_notificacao TEXT DEFAULT 'padrao',
        status TEXT DEFAULT 'pendente',
        tempo_checagem_minutos INTEGER DEFAULT 15,
        horario_checagem TEXT,
        confirmado_tomado INTEGER DEFAULT 0,
        data_hora_confirmacao TEXT,
        fixado INTEGER DEFAULT 0,
        med_name TEXT DEFAULT '',
        dose TEXT DEFAULT '',
        usuario_id TEXT DEFAULT 'idoso',
        recorrencia TEXT DEFAULT 'nenhuma',
        dias_semana TEXT DEFAULT '',
        intervalo_horas INTEGER DEFAULT 0,
        repeticoes_alarme INTEGER DEFAULT 5,
        intervalo_repeticao_min INTEGER DEFAULT 2,
        doses_restantes INTEGER DEFAULT NULL,
        criado_em TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)
    conn.commit()

    # Migrações seguras para bancos já existentes
    item_migrations = [
        ("fixado", "INTEGER DEFAULT 0"),
        ("med_name", "TEXT DEFAULT ''"),
        ("dose", "TEXT DEFAULT ''"),
        ("usuario_id", "TEXT DEFAULT 'idoso'"),
        ("data_hora_fim", "TEXT DEFAULT NULL"),
        ("tipo_notificacao", "TEXT DEFAULT 'padrao'"),
        ("recorrencia", "TEXT DEFAULT 'nenhuma'"),
        ("dias_semana", "TEXT DEFAULT ''"),
        ("intervalo_horas", "INTEGER DEFAULT 0"),
        ("repeticoes_alarme", "INTEGER DEFAULT 5"),
        ("intervalo_repeticao_min", "INTEGER DEFAULT 2"),
        ("doses_restantes", "INTEGER DEFAULT NULL"),
    ]
    for col_name, col_def in item_migrations:
        try:
            cursor.execute(f"ALTER TABLE items ADD COLUMN {col_name} {col_def}")
            conn.commit()
        except Exception:
            if hasattr(conn, "rollback"):
                conn.rollback()

    # Tabela de Usuários
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'simplificado',
        purpose TEXT DEFAULT 'rotina_e_remedios',
        phone TEXT DEFAULT '',
        dependente_name TEXT DEFAULT '',
        font_size TEXT DEFAULT 'normal',
        care_code TEXT DEFAULT '',
        linked_care_code TEXT DEFAULT '',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)
    conn.commit()

    for col_name, col_def in [("care_code", "TEXT DEFAULT ''"), ("linked_care_code", "TEXT DEFAULT ''")]:
        try:
            cursor.execute(f"ALTER TABLE users ADD COLUMN {col_name} {col_def}")
            conn.commit()
        except Exception:
            if hasattr(conn, "rollback"):
                conn.rollback()

    # Garante que todo usuário tenha um código único de vínculo
    try:
        cursor.execute("SELECT id, care_code FROM users WHERE care_code IS NULL OR care_code = ''")
        rows = cursor.fetchall()
        for r in rows:
            code = f"BL-{secrets.randbelow(9000) + 1000}"
            cursor.execute("UPDATE users SET care_code = ? WHERE id = ?", (code, r["id"]))
        conn.commit()
    except Exception:
        if hasattr(conn, "rollback"):
            conn.rollback()

    conn.close()


def _normalize_days_str(days_val) -> str:
    if not days_val:
        return ""
    if isinstance(days_val, (list, tuple)):
        nums = [str(int(x)) for x in days_val if str(x).strip().isdigit() and 0 <= int(x) <= 6]
        return ",".join(sorted(set(nums), key=lambda x: int(x)))
    raw = [x.strip() for x in str(days_val).split(",") if x.strip().isdigit() and 0 <= int(x.strip()) <= 6]
    return ",".join(sorted(set(raw), key=lambda x: int(x)))


def list_items(usuario_id=None, dependente_id=None):
    conn = get_connection()
    cursor = conn.cursor()
    if dependente_id and usuario_id:
        cursor.execute("SELECT * FROM items WHERE usuario_id IN (?, ?) ORDER BY fixado DESC, id DESC", (usuario_id, dependente_id))
    elif usuario_id == 'cuidador':
        cursor.execute("SELECT * FROM items WHERE usuario_id IN ('idoso', 'padrao') ORDER BY fixado DESC, id DESC")
    elif usuario_id and usuario_id != 'todos':
        cursor.execute(
            "SELECT * FROM items WHERE usuario_id = ? OR (usuario_id IN ('idoso', 'padrao') AND ? IN ('idoso', 'default')) ORDER BY fixado DESC, id DESC",
            (usuario_id, usuario_id)
        )
    else:
        cursor.execute("SELECT * FROM items ORDER BY fixado DESC, id DESC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]


def add_item(
    titulo,
    transcricao_original,
    categoria,
    data_hora_alvo,
    tempo_checagem=15,
    usuario_id='idoso',
    data_hora_fim=None,
    tipo_notificacao='padrao',
    recorrencia='nenhuma',
    dias_semana='',
    intervalo_horas=0,
    repeticoes_alarme=5,
    intervalo_repeticao_min=2,
    doses_restantes=None
):
    conn = get_connection()
    cursor = conn.cursor()

    # Evita deixar título genérico "Tomar Remédio" quando a frase original citou o nome (ex.: "chamado Dorflex")
    raw_title = (titulo or "").strip()
    is_generic_med = raw_title.lower() in ("", "tomar remédio", "tomar remedio", "remédio", "remedio")
    is_concise_title = bool(raw_title and len(raw_title.split()) <= 6 and not is_generic_med)

    item_txt = raw_title if is_concise_title else (transcricao_original or raw_title)
    parsed = parse_reminder_title(item_txt)

    if is_concise_title:
        smart_title = raw_title
    else:
        smart_title = parsed["title"] if parsed["title"] else ""
        if not smart_title or smart_title.lower() == "tomar remédio":
            from ai_service import clean_concise_title
            candidate = clean_concise_title(item_txt, categoria)
            smart_title = candidate or smart_title or raw_title or "Lembrete"

    med_name = parsed["med_name"] or (smart_title if categoria == "medicacao" else "")
    dose = parsed["dose"]
    days_clean = _normalize_days_str(dias_semana)

    cursor.execute("""
    INSERT INTO items (
        titulo, transcricao_original, categoria, data_hora_alvo, data_hora_fim,
        tipo_notificacao, tempo_checagem_minutos, med_name, dose, usuario_id,
        recorrencia, dias_semana, intervalo_horas, repeticoes_alarme, intervalo_repeticao_min, doses_restantes
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        smart_title, transcricao_original, categoria, data_hora_alvo, data_hora_fim,
        tipo_notificacao or 'padrao', tempo_checagem, med_name, dose, usuario_id or 'idoso',
        recorrencia or 'nenhuma', days_clean, int(intervalo_horas or 0),
        int(repeticoes_alarme or 5), int(intervalo_repeticao_min or 2), doses_restantes
    ))
    conn.commit()
    item_id = cursor.lastrowid
    conn.close()
    return item_id


def update_item_notification(item_id, tipo_notificacao):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE items SET tipo_notificacao = ? WHERE id = ?", (tipo_notificacao, item_id))
    conn.commit()
    conn.close()


def _compute_next_occurrence(current_iso: str, recorrencia: str, dias_semana: str, intervalo_horas: int) -> str:
    """Calcula a próxima data/hora ISO para itens recorrentes preservando o horário original."""
    brt = timezone(timedelta(hours=-3))
    now_brt = datetime.now(brt).replace(tzinfo=None)

    try:
        base_dt = datetime.fromisoformat(current_iso[:19]) if current_iso else now_brt
    except Exception:
        base_dt = now_brt

    if recorrencia == "intervalo_horas":
        step = max(1, int(intervalo_horas or 8))
        nxt = base_dt + timedelta(hours=step)
        while nxt <= now_brt:
            nxt += timedelta(hours=step)
        return nxt.strftime("%Y-%m-%dT%H:%M:%S")

    if recorrencia == "semanal":
        allowed = {int(x) for x in _normalize_days_str(dias_semana).split(",") if x.isdigit()}
        if not allowed:
            # Usa o mesmo dia da semana (converte Python Mon=0..Sun=6 para JS Sun=0..Sat=6)
            allowed = {(base_dt.weekday() + 1) % 7}
        nxt = base_dt + timedelta(days=1)
        for _ in range(365):
            js_wday = (nxt.weekday() + 1) % 7
            if js_wday in allowed and nxt > now_brt:
                return nxt.strftime("%Y-%m-%dT%H:%M:%S")
            nxt += timedelta(days=1)

    # Padrão diário
    nxt = base_dt + timedelta(days=1)
    while nxt <= now_brt:
        nxt += timedelta(days=1)
    return nxt.strftime("%Y-%m-%dT%H:%M:%S")


def update_item_status(item_id, status, confirmado_tomado=None):
    conn = get_connection()
    cursor = conn.cursor()
    brt = timezone(timedelta(hours=-3))
    now_str = datetime.now(brt).replace(tzinfo=None).isoformat(timespec="seconds")

    cursor.execute("SELECT * FROM items WHERE id = ?", (item_id,))
    existing = cursor.fetchone()
    existing_dict = dict(existing) if existing else None
    was_completed = existing_dict and existing_dict.get("status") == "concluido"

    if confirmado_tomado is not None:
        cursor.execute("""
        UPDATE items 
        SET status = ?, confirmado_tomado = ?, data_hora_confirmacao = ?
        WHERE id = ?
        """, (status, 1 if confirmado_tomado else 0, now_str if confirmado_tomado else None, item_id))
    else:
        cursor.execute("UPDATE items SET status = ? WHERE id = ?", (status, item_id))

    next_item_id = None
    # Se concluir um item recorrente pela primeira vez, mantém este no histórico e cria o próximo!
    if existing_dict and not was_completed and status == "concluido":
        rec = existing_dict.get("recorrencia") or "nenhuma"
        doses_left = existing_dict.get("doses_restantes")
        should_spawn = rec in ("diario", "semanal", "intervalo_horas") and (doses_left is None or int(doses_left) > 1)
        if should_spawn:
            next_iso = _compute_next_occurrence(
                existing_dict.get("data_hora_alvo"),
                rec,
                existing_dict.get("dias_semana") or "",
                existing_dict.get("intervalo_horas") or 0
            )
            next_doses = (int(doses_left) - 1) if doses_left is not None else None
            cursor.execute("""
            INSERT INTO items (
                titulo, transcricao_original, categoria, data_hora_alvo, data_hora_fim,
                tipo_notificacao, status, tempo_checagem_minutos, confirmado_tomado, fixado,
                med_name, dose, usuario_id, recorrencia, dias_semana, intervalo_horas,
                repeticoes_alarme, intervalo_repeticao_min, doses_restantes
            )
            VALUES (?, ?, ?, ?, ?, ?, 'pendente', ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                existing_dict.get("titulo"),
                existing_dict.get("transcricao_original"),
                existing_dict.get("categoria"),
                next_iso,
                None,
                existing_dict.get("tipo_notificacao") or "padrao",
                existing_dict.get("tempo_checagem_minutos") or 15,
                existing_dict.get("fixado") or 0,
                existing_dict.get("med_name") or "",
                existing_dict.get("dose") or "",
                existing_dict.get("usuario_id") or "idoso",
                rec,
                existing_dict.get("dias_semana") or "",
                existing_dict.get("intervalo_horas") or 0,
                existing_dict.get("repeticoes_alarme") or 5,
                existing_dict.get("intervalo_repeticao_min") or 2,
                next_doses
            ))
            next_item_id = cursor.lastrowid

    conn.commit()
    conn.close()
    return next_item_id


def reschedule_item(item_id, new_data_hora):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
    UPDATE items 
    SET data_hora_alvo = ?, status = 'pendente', confirmado_tomado = 0
    WHERE id = ?
    """, (new_data_hora, item_id))
    conn.commit()
    conn.close()


def update_item_schedule(
    item_id,
    data_hora_alvo=None,
    recorrencia=None,
    dias_semana=None,
    intervalo_horas=None,
    repeticoes_alarme=None,
    intervalo_repeticao_min=None,
    doses_restantes=-1,
    tipo_notificacao=None
):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM items WHERE id = ?", (item_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return False

    cur = dict(row)
    new_dt = data_hora_alvo if data_hora_alvo else cur.get("data_hora_alvo")
    new_rec = recorrencia if recorrencia is not None else (cur.get("recorrencia") or "nenhuma")
    new_days = _normalize_days_str(dias_semana) if dias_semana is not None else (cur.get("dias_semana") or "")
    new_ih = int(intervalo_horas) if intervalo_horas is not None else int(cur.get("intervalo_horas") or 0)
    new_rep = int(repeticoes_alarme) if repeticoes_alarme is not None else int(cur.get("repeticoes_alarme") or 5)
    new_imin = int(intervalo_repeticao_min) if intervalo_repeticao_min is not None else int(cur.get("intervalo_repeticao_min") or 2)
    new_doses = cur.get("doses_restantes") if doses_restantes == -1 else doses_restantes
    new_notif = tipo_notificacao if tipo_notificacao is not None else (cur.get("tipo_notificacao") or "padrao")

    cursor.execute("""
    UPDATE items
    SET data_hora_alvo = ?,
        recorrencia = ?,
        dias_semana = ?,
        intervalo_horas = ?,
        repeticoes_alarme = ?,
        intervalo_repeticao_min = ?,
        doses_restantes = ?,
        tipo_notificacao = ?,
        status = 'pendente',
        confirmado_tomado = 0
    WHERE id = ?
    """, (new_dt, new_rec, new_days, new_ih, new_rep, new_imin, new_doses, new_notif, item_id))
    conn.commit()
    conn.close()
    return True


def toggle_pin(item_id):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT fixado FROM items WHERE id = ?", (item_id,))
    row = cursor.fetchone()
    if row:
        novo_fixado = 0 if row["fixado"] else 1
        cursor.execute("UPDATE items SET fixado = ? WHERE id = ?", (novo_fixado, item_id))
        conn.commit()
    conn.close()


def delete_item(item_id):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM items WHERE id = ?", (item_id,))
    conn.commit()
    conn.close()


def batch_delete(item_ids):
    if not item_ids:
        return
    conn = get_connection()
    cursor = conn.cursor()
    placeholders = ",".join("?" for _ in item_ids)
    cursor.execute(f"DELETE FROM items WHERE id IN ({placeholders})", item_ids)
    conn.commit()
    conn.close()


def get_adherence_report(usuario_id=None):
    conn = get_connection()
    cursor = conn.cursor()
    if usuario_id and usuario_id != 'todos':
        cursor.execute("SELECT * FROM items WHERE categoria = 'medicacao' AND (usuario_id = ? OR usuario_id IN ('idoso', 'padrao')) ORDER BY id DESC", (usuario_id,))
    else:
        cursor.execute("SELECT * FROM items WHERE categoria = 'medicacao' ORDER BY id DESC")
    rows = cursor.fetchall()
    conn.close()

    total = len(rows)
    tomados = sum(1 for r in rows if r["confirmado_tomado"])
    pendentes = total - tomados
    taxa = round((tomados / total) * 100) if total > 0 else 100

    historico = []
    history = []
    for r in rows:
        dt_str = (r["data_hora_alvo"] or r["criado_em"] or "")[:16].replace("T", " ")
        historico.append({
            "id": r["id"],
            "titulo": r["titulo"],
            "horario_alvo": r["data_hora_alvo"],
            "confirmado": bool(r["confirmado_tomado"]),
            "data_confirmacao": r["data_hora_confirmacao"],
            "status": r["status"]
        })
        history.append({
            "date": f"{dt_str} - {r['titulo']}" if dt_str else r["titulo"],
            "taken": bool(r["confirmado_tomado"]),
            "dose_count": 1
        })

    return {
        "total_doses": total,
        "taken_doses": tomados,
        "pending_doses": pendentes,
        "doses_tomadas": tomados,
        "doses_pendentes": pendentes,
        "taxa_adesao": taxa,
        "adherence_rate": round(tomados / total, 4) if total > 0 else 1.0,
        "historico": historico,
        "history": history
    }


# ==========================================================
# Autenticação de Usuários (E-mail e Senha)
# ==========================================================
def _hash_password(password: str, salt: str = None) -> str:
    if salt is None:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"{salt}${dk.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, expected = stored_hash.split("$", 1)
        return _hash_password(password, salt) == stored_hash
    except Exception:
        return False


def register_user(name: str, email: str, password: str, role: str = "simplificado", purpose: str = "rotina_e_remedios", phone: str = "", dependente_name: str = "") -> dict:
    email_clean = (email or "").strip().lower()
    if not email_clean or "@" not in email_clean:
        raise ValueError("E-mail inválido.")
    if not password or len(password) < 4:
        raise ValueError("A senha deve ter pelo menos 4 caracteres.")
    if not name or not name.strip():
        raise ValueError("O nome é obrigatório.")

    user_id = "usr_" + secrets.token_hex(6)
    care_code = f"BL-{secrets.randbelow(9000) + 1000}"
    font_size = "grande" if role == "simplificado" else "normal"
    pw_hash = _hash_password(password)

    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("""
            INSERT INTO users (id, name, email, password_hash, role, purpose, phone, dependente_name, font_size, care_code)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (user_id, name.strip(), email_clean, pw_hash, role, purpose, phone.strip(), dependente_name.strip(), font_size, care_code))
        conn.commit()
    except Exception as err:
        if _is_integrity_error(err):
            conn.close()
            raise ValueError("Já existe uma conta cadastrada com este e-mail.")
        conn.close()
        raise
    conn.close()

    return {
        "id": user_id,
        "name": name.strip(),
        "email": email_clean,
        "role": role,
        "purpose": purpose,
        "phone": phone.strip(),
        "dependente_name": dependente_name.strip(),
        "font_size": font_size,
        "care_code": care_code
    }


def _format_user_dict(row) -> dict:
    row_dict = dict(row)
    linked_code = row_dict.get("linked_care_code") or ""
    dependente_name = row_dict.get("dependente_name") or ""
    dependente_id = ""
    if linked_code:
        sanitized = re.sub(r'[^A-Z0-9]', '', linked_code.upper())
        conn2 = get_connection()
        cur2 = conn2.cursor()
        cur2.execute("""
            SELECT id, name FROM users
            WHERE REPLACE(REPLACE(UPPER(care_code), '-', ''), ' ', '') = ?
        """, (sanitized,))
        dep_row = cur2.fetchone()
        conn2.close()
        if dep_row:
            dependente_id = dep_row["id"]
            dependente_name = dep_row["name"]

    return {
        "id": row_dict["id"],
        "name": row_dict["name"],
        "email": row_dict["email"],
        "role": row_dict["role"],
        "purpose": row_dict["purpose"],
        "phone": row_dict.get("phone") or "",
        "dependente_name": dependente_name,
        "dependente_id": dependente_id,
        "font_size": row_dict.get("font_size") or ("grande" if row_dict["role"] == "simplificado" else "normal"),
        "care_code": row_dict.get("care_code") or "",
        "linked_care_code": linked_code
    }


def authenticate_user(email: str, password: str) -> dict:
    email_clean = (email or "").strip().lower()
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE email = ?", (email_clean,))
    row = cursor.fetchone()
    conn.close()

    if not row or not _verify_password(password or "", row["password_hash"]):
        return None

    return _format_user_dict(row)


def get_user_by_id(user_id: str) -> dict:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    row = cursor.fetchone()
    conn.close()
    if not row:
        return None
    return _format_user_dict(row)


def update_user_phone(user_id: str, phone: str) -> bool:
    """Atualiza o número de WhatsApp de um usuário no banco."""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE users SET phone = ? WHERE id = ?", ((phone or "").strip(), user_id))
    conn.commit()
    updated = cursor.rowcount > 0
    conn.close()
    return updated


def get_caregiver_phone_for_patient(patient_id: str) -> str:
    """Retorna o telefone do cuidador vinculado à pessoa cuidada pelo ID do paciente."""
    if not patient_id:
        return ""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT care_code FROM users WHERE id = ?", (patient_id,))
    pat = cursor.fetchone()
    if pat and pat["care_code"]:
        sanitized = re.sub(r'[^A-Z0-9]', '', pat["care_code"].upper())
        cursor.execute("""
            SELECT phone FROM users
            WHERE role = 'cuidador'
              AND REPLACE(REPLACE(UPPER(linked_care_code), '-', ''), ' ', '') = ?
              AND phone IS NOT NULL AND phone != ''
            LIMIT 1
        """, (sanitized,))
        care = cursor.fetchone()
        if care and care["phone"]:
            conn.close()
            return care["phone"]

    conn.close()
    return ""


def link_care_code(cuidador_id: str, care_code: str) -> dict:
    """Vincula um cuidador a uma pessoa idosa/dependente através do código curto (ex: BL-4891 ou BL4891)."""
    raw_code = (care_code or "").strip().upper()
    sanitized = re.sub(r'[^A-Z0-9]', '', raw_code)
    if not sanitized:
        raise ValueError("Informe o código de vínculo (ex: BL-1234).")

    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT id, name, phone, role, care_code 
        FROM users 
        WHERE REPLACE(REPLACE(UPPER(care_code), '-', ''), ' ', '') = ?
           OR UPPER(care_code) = ?
           OR UPPER(care_code) = ?
    """, (sanitized, raw_code, f"BL-{sanitized.replace('BL', '')}"))
    idoso = cursor.fetchone()

    if not idoso:
        conn.close()
        raise ValueError(f"Nenhum perfil encontrado com o código '{raw_code}'. Verifique o código exibido no perfil da pessoa cuidada.")

    try:
        cursor.execute("""
            UPDATE users 
            SET linked_care_code = ?, dependente_name = ?
            WHERE id = ?
        """, (idoso["care_code"] or raw_code, idoso["name"], cuidador_id))
        conn.commit()
    except Exception:
        if hasattr(conn, "rollback"):
            conn.rollback()
    conn.close()

    return {
        "success": True,
        "dependente_id": idoso["id"],
        "dependente_name": idoso["name"],
        "care_code": idoso["care_code"] or raw_code
    }


def change_user_password(user_id: str, current_password: str, new_password: str) -> bool:
    """Altera a senha do usuário após confirmar a senha atual."""
    if not new_password or len(new_password) < 4:
        raise ValueError("A nova senha deve ter pelo menos 4 caracteres.")

    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT password_hash FROM users WHERE id = ?", (user_id,))
    row = cursor.fetchone()

    if not row or not _verify_password(current_password or "", row["password_hash"]):
        conn.close()
        raise ValueError("Senha atual incorreta.")

    new_hash = _hash_password(new_password)
    cursor.execute("UPDATE users SET password_hash = ? WHERE id = ?", (new_hash, user_id))
    conn.commit()
    conn.close()
    return True
