"""Task 1 stand-in: agent sessions, plus the speech-to-text endpoint the H5 needs."""

from uuid import UUID

from fastapi import APIRouter, Request

from . import dialog
from .deps import CurrentSession, IdempotencyKey, Namespace, errors, once, spec
from .models import MessageIn, MessageOut, SessionCreate, SessionCreated, Transcript
from .language import english
from .store import ApiException, now, store

router = APIRouter(prefix="/api/v1")
MAX_AUDIO = 2 * 1024 * 1024
SPOKEN_EN = {
    "name_token": "My name is Alex",
    "birth_ym": "May 1991",
    "area_text": "East Lake",
    "job_type": "Full-time",
    "has_ebike": "Yes",
    "start_text": "Next Monday",
    "experience_text": "Two years of delivery work",
}
SPOKEN = {
    "name_token": "我叫王小明",
    "birth_ym": "九一年五月",
    "area_text": "东湖街道附近",
    "job_type": "想做全职",
    "has_ebike": "有电动车",
    "start_text": "下周一可以上班",
    "experience_text": "送过两年外卖",
}


@router.post(
    "/agent/sessions",
    status_code=201,
    response_model=SessionCreated,
    responses=errors(403),
    tags=["任务 1 · Agent 会话"],
    summary="创建会话（必须先有同意记录）",
    openapi_extra=spec("v1", "任务 1"),
)
def create_session(body: SessionCreate, ns: Namespace, idempotency_key: IdempotencyKey = None):
    def run():
        consent = store.consents.get(body.consent_id) if body.consent_id else None
        if not consent:
            raise ApiException(403, "consent_required", "要先同意告知内容才能开始")
        s = store.create_session(ns, consent)
        consent["session_id"] = s.id
        return {"session_id": s.id, "session_token": s.token, "candidate_id": s.candidate["id"]}

    return once("anonymous", idempotency_key, ("session", body), run)


@router.post(
    "/agent/sessions/{session_id}/messages",
    response_model=MessageOut,
    responses=errors(401, 404, 422),
    tags=["任务 1 · Agent 会话"],
    summary="发送一条消息",
    openapi_extra=spec("v1", "任务 1"),
)
def send_message(session_id: UUID, body: MessageIn, s: CurrentSession, idempotency_key: IdempotencyKey = None):
    if s.id != session_id:
        raise ApiException(404, "session_not_found", "会话不存在")

    def run():
        s.messages.append({"role": "user", "text": body.text, "at": now()})
        result = dialog.handle(store, s, body.text)
        s.messages.append({"role": "agent", "text": result["reply"], "at": now()})
        return result

    return once(str(s.id), idempotency_key, ("message", body), run)


@router.post(
    "/speech/transcriptions",
    response_model=Transcript,
    responses=errors(401, 422),
    tags=["语音转文字"],
    summary="语音转文字（请求体为音频原始字节）",
    openapi_extra=spec("extension", "发单方确认")
    | {
        "requestBody": {
            "required": True,
            "content": {"audio/webm": {"schema": {"type": "string", "format": "binary"}}},
        }
    },
)
async def transcribe(request: Request, s: CurrentSession):
    """No recogniser here: returns a sample answer to the open question and says so via `simulated`."""
    audio = await request.body()
    if len(audio) > MAX_AUDIO:
        raise ApiException(422, "audio_too_large", "录音太长，说短一点再试")
    if len(audio) < 800:
        raise ApiException(422, "speech_not_recognized", "没听清，再说一次或者直接打字")
    if english.get():
        return {"text": SPOKEN_EN.get(s.asking or "", "How is pay calculated?"), "simulated": True}
    return {"text": SPOKEN.get(s.asking or "", "工资怎么算"), "simulated": True}
