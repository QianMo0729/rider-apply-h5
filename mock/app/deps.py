"""Shared route helpers."""

from typing import Annotated, Callable

from fastapi import Depends, Header

from .models import ApiError
from .store import ApiException, Session, store

ERRORS = {
    code: {"model": ApiError, "description": text}
    for code, text in {
        401: "会话令牌无效或授权已撤回",
        403: "没有权限，或尚未同意告知内容",
        404: "资源不存在",
        409: "状态冲突，例如时段约满",
        422: "参数不合法",
        503: "服务暂不可用",
    }.items()
}


def errors(*codes: int) -> dict:
    return {c: ERRORS[c] for c in codes}


def spec(contract: str, owner: str) -> dict:
    """Marks each operation as fixed by contract v1 or proposed by this task."""
    return {"x-contract": contract, "x-owner": owner}


def bearer(authorization: Annotated[str | None, Header()] = None) -> str | None:
    scheme, _, token = (authorization or "").partition(" ")
    return token if scheme.lower() == "bearer" and token else None


def current_session(token: Annotated[str | None, Depends(bearer)]) -> Session:
    return store.by_token(token)


def namespace(x_mock_namespace: Annotated[str, Header(include_in_schema=False)] = "default") -> str:
    """Keeps station inventory separate per test, so suites can run in parallel."""
    return x_mock_namespace


CurrentSession = Annotated[Session, Depends(current_session)]
Namespace = Annotated[str, Depends(namespace)]
IdempotencyKey = Annotated[
    str | None, Header(description="同一个键重复提交只生效一次，重复请求返回首次结果", max_length=80)
]


def once(who: str, key: str | None, request: tuple, run: Callable):
    """Run at most once per key. Failures are not remembered, so they can be retried.

    `request` is what was asked. The same key with another request is the caller's mistake, not a repeat.
    """
    with store.lock:
        if not key:
            return run()
        if (who, key) in store.idempotent:
            asked, result = store.idempotent[(who, key)]
            if asked != request:
                raise ApiException(422, "idempotency_key_reused", "这个 Idempotency-Key 已经用在别的请求上")
            return result
        result = run()
        store.idempotent[(who, key)] = (request, result)
        return result


def not_found(message: str) -> ApiException:
    return ApiException(404, "not_found", message)
