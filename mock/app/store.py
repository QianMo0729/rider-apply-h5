"""In-memory state. Restarting the container clears it, which is all a mock needs."""

import hashlib
import hmac
import json
import os
import re
import secrets
import threading
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from .language import english, tr

CST = timezone(timedelta(hours=8))
RETENTION_DAYS = 90
ACCEPTED_CONSENT_VERSIONS = set(os.getenv("ACCEPTED_CONSENT_VERSIONS", "1.0.0,1.0.0-en").split(","))
WEBHOOK_SECRET = os.getenv("WEBHOOK_SECRET", "mock-webhook-secret").encode()

FIELDS: list[tuple[str, str]] = [
    ("name_token", "称呼"),
    ("birth_ym", "出生年月"),
    ("area_text", "意向区域"),
    ("job_type", "岗位意向"),
    ("has_ebike", "电动车"),
    ("start_text", "到岗时间"),
    ("experience_text", "配送经验"),
]
JOB_TEXT = {"fulltime": "全职", "parttime": "兼职", "undecided": "还没想好"}


def now() -> datetime:
    return datetime.now(CST)


class ApiException(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message


@dataclass
class Session:
    id: UUID
    token: str
    namespace: str
    candidate: dict
    collected: set[str] = field(default_factory=set)
    asking: str | None = "name_token"
    ended_minor: bool = False
    messages: list[dict] = field(default_factory=list)
    booking_id: UUID | None = None


class Store:
    """All mutations happen under one lock, so concurrent bookings cannot oversell."""

    def __init__(self) -> None:
        self.lock = threading.RLock()
        self.consents: dict[UUID, dict] = {}
        self.sessions: dict[UUID, Session] = {}
        self.tokens: dict[str, UUID] = {}
        self.revoked: set[str] = set()
        self.vault: dict[str, dict] = {}
        self.bookings: dict[UUID, dict] = {}
        self.idempotent: dict[tuple[str, str], tuple[tuple, dict]] = {}  # (who, key) → what was asked, the answer
        self.events: list[dict] = []
        self.deletions: list[dict] = []
        self.taken: dict[tuple[str, str, str], int] = defaultdict(int)

    # -- sessions
    def create_session(self, namespace: str, consent: dict) -> Session:
        ts = now()
        cid = uuid4()
        candidate = {
            "id": cid,
            **{k: None for k, _ in FIELDS},
            "phone_token": None,
            "health_cert": "unknown",
            "source_channel": consent["source_channel"],
            "station_id": None,
            "status": "new",
            "consent_version": consent["consent_version"],
            "consent_at": consent["consent_at"],
            "retention_until": ts + timedelta(days=RETENTION_DAYS),
            "created_at": ts,
            "updated_at": ts,
        }
        s = Session(uuid4(), secrets.token_urlsafe(32), namespace, candidate)
        self.sessions[s.id] = s
        self.tokens[s.token] = s.id
        self.emit("candidate.created", s, {"source_channel": candidate["source_channel"]})
        return s

    def by_token(self, token: str | None) -> Session:
        if token in self.revoked:
            raise ApiException(401, "session_revoked", "授权已撤回，信息已删除")
        sid = self.tokens.get(token or "")
        if not sid:
            raise ApiException(401, "unauthorized", "登记已失效，请重新开始")
        return self.sessions[sid]

    # -- candidate
    def set_field(self, s: Session, key: str, value) -> None:
        s.candidate[key] = value
        s.candidate["updated_at"] = now()
        if key in dict(FIELDS):
            s.collected.add(key)
            if s.candidate["status"] == "new":
                s.candidate["status"] = "collecting"
        self.emit("candidate.updated", s, {"field": key})
        if len(s.collected) == len(FIELDS) and s.candidate["status"] == "collecting":
            s.candidate["status"] = "complete"
            self.emit("candidate.completed", s, {})

    def display(self, s: Session, key: str) -> str:
        v = s.candidate[key]
        if key == "name_token":
            return mask_name(self.vault[v]["value"])
        if key == "birth_ym":
            return v if english.get() else f"{v[:4]} 年 {int(v[5:])} 月"
        if key == "job_type":
            return tr(JOB_TEXT[v])
        if key == "has_ebike":
            return tr({True: "有", False: "没有", None: "还不确定"}[v])
        return v

    def progress(self, s: Session) -> dict:
        return {
            "done": len(s.collected),
            "total": len(FIELDS),
            "fields": [
                {"key": k, "label": tr(label), "value": self.display(s, k)}
                for k, label in FIELDS
                if k in s.collected
            ],
        }

    # -- vault
    def tokenize(self, session_id: UUID, kind: str, value: str) -> str:
        if kind == "phone" and not re.fullmatch(r"1[3-9]\d{9}", value):
            raise ApiException(422, "invalid_phone", "手机号要 11 位数字，请检查")
        if kind == "name" and not re.fullmatch(r"[A-Za-z\u4e00-\u9fff·. ]{1,20}", value):
            raise ApiException(422, "invalid_name", "称呼只能是汉字或字母，最多 20 个字")
        token = f"tok_{kind}_{secrets.token_hex(8)}"
        self.vault[token] = {"type": kind, "value": value, "owner": session_id}
        return token

    def reveal(self, token: str | None) -> str | None:
        return self.vault[token]["value"] if token else None

    # -- deletion
    def erase(self, s: Session) -> dict:
        """Remove every trace of the applicant. The deletion record itself holds no personal data."""
        for token in [t for t, v in self.vault.items() if v["owner"] == s.id]:
            del self.vault[token]
        for key in [k for k in self.idempotent if k[0] == str(s.id)]:
            del self.idempotent[key]
        self.revoked.add(s.token)
        self.tokens.pop(s.token, None)
        self.sessions.pop(s.id, None)
        record = {"receipt_id": f"DEL-{secrets.token_hex(4).upper()}", "withdrawn_at": now()}
        self.deletions.append(record)
        return record

    # -- events
    def emit(self, kind: str, s: Session, data: dict) -> None:
        event = {
            "id": str(uuid4()),
            "type": kind,
            "candidate_id": str(s.candidate["id"]),
            "at": now().isoformat(),
            "data": data,
        }
        body = json.dumps(event, ensure_ascii=False, sort_keys=True).encode()
        signature = hmac.new(WEBHOOK_SECRET, body, hashlib.sha256).hexdigest()
        self.events.append({**event, "signed_body": body.decode(), "signature": f"sha256={signature}"})


def mask_name(name: str) -> str:
    return f"{name[0]}**"


def mask_phone(phone: str) -> str:
    return f"{phone[:3]}****{phone[-4:]}"


store = Store()
