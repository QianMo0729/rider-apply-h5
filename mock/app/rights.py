"""Task 5 stand-in: consent records, data-subject rights and the vault."""

from uuid import uuid4

from fastapi import APIRouter

from . import booking, dialog
from .deps import CurrentSession, IdempotencyKey, errors, once, spec
from .models import (
    CandidatePatch,
    ConsentIn,
    ConsentOut,
    DetokenizeIn,
    ExportOut,
    MyRecord,
    TokenizeIn,
    TokenizeOut,
    WithdrawOut,
)
from .language import tr
from .store import ACCEPTED_CONSENT_VERSIONS, ApiException, Session, mask_name, mask_phone, now, store

router = APIRouter(prefix="/api/v1", tags=["任务 5 · 同意、权利与保险箱"])


@router.post(
    "/consents",
    status_code=201,
    response_model=ConsentOut,
    responses=errors(409, 422),
    summary="记录同意：版本号与同意时间",
    openapi_extra=spec("extension", "任务 5"),
)
def record_consent(body: ConsentIn, idempotency_key: IdempotencyKey = None):
    def run():
        if body.consent_version not in ACCEPTED_CONSENT_VERSIONS:
            raise ApiException(409, "consent_version_outdated", "告知内容有更新，请刷新后重新阅读")
        record = {"consent_id": uuid4(), **body.model_dump(), "received_at": now()}
        store.consents[record["consent_id"]] = record
        return record

    return once("anonymous", idempotency_key, ("consent", body), run)


def my_record(s: Session) -> dict:
    name, phone = (store.reveal(s.candidate[k]) for k in ("name_token", "phone_token"))
    return {
        "candidate": s.candidate,
        "masked": {"name": name and mask_name(name), "phone": phone and mask_phone(phone)},
        "progress": store.progress(s),
        "booking": booking.current_booking(s),
    }


@router.get(
    "/candidates/me",
    response_model=MyRecord,
    responses=errors(401),
    summary="查看我的信息（姓名、手机号已掩码）",
    openapi_extra=spec("extension", "任务 5"),
)
def view_me(s: CurrentSession):
    return my_record(s)


@router.patch(
    "/candidates/me",
    response_model=MyRecord,
    responses=errors(401, 409, 422),
    summary="更正我的信息",
    openapi_extra=spec("extension", "任务 5"),
)
def correct_me(body: CandidatePatch, s: CurrentSession):
    with store.lock:
        changes = body.model_dump(exclude_unset=True)
        if not changes:
            raise ApiException(422, "validation_error", "没有要修改的内容")
        if any(v is None for k, v in changes.items() if k != "has_ebike"):
            raise ApiException(422, "validation_error", "内容不能为空")
        for key in ("name_token", "phone_token"):
            if key in changes and store.vault.get(changes[key], {}).get("owner") != s.id:
                raise ApiException(422, "invalid_token", "请重新填写后再保存")
        if birth := changes.get("birth_ym"):
            if birth > f"{now():%Y-%m}" or birth < "1940-01":
                raise ApiException(422, "invalid_birth_ym", "出生年月不对，请检查")
            if dialog.is_minor(birth, now()):
                dialog.end_minor(store, s)
                if s.booking_id:
                    booking.cancel(s, store.bookings[s.booking_id])
                store.set_field(s, "birth_ym", birth)
                raise ApiException(409, "minor_not_eligible", dialog.MINOR_REPLY)
        if "area_text" in changes:
            changes["area_text"] = dialog.parse_area(changes["area_text"])
            if not changes["area_text"]:
                raise ApiException(422, "invalid_area", "写街道或片区的名字就行")
        for key, value in changes.items():
            store.set_field(s, key, value)
        s.asking = dialog.next_field(s)
        return my_record(s)


@router.get(
    "/candidates/me/export",
    response_model=ExportOut,
    responses=errors(401),
    summary="下载信息副本（本人可见完整内容）",
    openapi_extra=spec("extension", "任务 5"),
)
def export_me(s: CurrentSession):
    return {
        "generated_at": now(),
        "name": store.reveal(s.candidate["name_token"]),
        "phone": store.reveal(s.candidate["phone_token"]),
        "candidate": s.candidate,
        "booking": booking.current_booking(s),
        "messages": s.messages,
    }


@router.post(
    "/consents/withdraw",
    response_model=WithdrawOut,
    responses=errors(401),
    summary="撤回同意并立即删除全部信息，会话令牌随即失效",
    openapi_extra=spec("extension", "任务 5"),
)
def withdraw(s: CurrentSession):
    with store.lock:
        if s.booking_id:
            booking.cancel(s, store.bookings[s.booking_id])
        for bid in [i for i, b in store.bookings.items() if b["candidate_id"] == s.candidate["id"]]:
            del store.bookings[bid]
        for cid in [i for i, c in store.consents.items() if c.get("session_id") == s.id]:
            del store.consents[cid]
        for key in [k for k, (_, v) in store.idempotent.items() if v.get("session_id") == s.id]:
            del store.idempotent[key]
        record = store.erase(s)
        return {**record, "deleted": [tr(label) for label in ("报名信息", "对话记录", "面试预约", "同意记录")]}


@router.post(
    "/vault/tokenize",
    response_model=TokenizeOut,
    responses=errors(401, 422),
    summary="姓名、手机号换令牌",
    openapi_extra=spec("v1", "任务 5"),
)
def tokenize(body: TokenizeIn, s: CurrentSession):
    with store.lock:
        return {"token": store.tokenize(s.id, body.type, body.value)}


@router.post(
    "/vault/detokenize",
    responses=errors(401, 403, 422),
    summary="令牌换明文：求职者令牌一律拒绝",
    openapi_extra=spec("v1", "任务 5"),
)
def detokenize(body: DetokenizeIn, s: CurrentSession):
    raise ApiException(403, "forbidden", "没有权限")
