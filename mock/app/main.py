"""Mock of the services the applicant H5 depends on (tasks 1, 3 and 5), following shared contract v1."""

import asyncio
import os
from contextlib import contextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.openapi.docs import get_redoc_html, get_swagger_ui_html
from fastapi.openapi.utils import get_openapi
from fastapi.responses import JSONResponse, Response
from starlette.exceptions import HTTPException

from . import agent, booking, rights, tools
from .language import english, tr
from .openapi_en import translate_schema
from .store import ApiException

LATENCY = int(os.getenv("MOCK_LATENCY_MS", "250")) / 1000

app = FastAPI(
    title="骑手报名 H5 依赖接口（mock）",
    version="1.0.0",
    description=(
        "按共用接口契约 v1 实现。每个接口带 `x-contract`："
        "`v1` 为契约原文规定，`extension` 为契约未写明、由本任务提出的接口，集成时需与对应任务确认。"
    ),
)
app.include_router(agent.router)
app.include_router(booking.router)
app.include_router(rights.router)
app.include_router(tools.router)


def error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"code": code, "message": tr(message)}, status_code=status)


@app.exception_handler(ApiException)
async def on_api_error(_: Request, exc: ApiException):
    return error(exc.status, exc.code, exc.message)


@app.exception_handler(RequestValidationError)
async def on_invalid(_: Request, exc: RequestValidationError):
    where = ".".join(str(p) for p in exc.errors()[0]["loc"] if p != "body")
    return error(422, "validation_error", f"{tr('参数不合法')}{': ' if english.get() else '：'}{where or tr('请求体')}")


@app.exception_handler(HTTPException)
async def on_http_error(_: Request, exc: HTTPException):
    code = {404: "not_found", 405: "method_not_allowed"}.get(exc.status_code, "http_error")
    return error(exc.status_code, code, "接口不存在" if exc.status_code == 404 else "请求方式不对")


@contextmanager
def request_language(request: Request):
    # The H5 sends its current page language. Posters have a language-specific URL.
    path = request.url.path
    requested = request.headers.get("accept-language", "").split(",")[0].split(";")[0].strip().lower()
    use_en = path == "/en/" or (path.startswith("/api/") and requested.split("-")[0] == "en")
    reset = english.set(use_en)
    try:
        yield
    finally:
        english.reset(reset)


def language_headers(request: Request, response: Response) -> Response:
    if request.url.path.startswith("/api/"):
        response.headers["Content-Language"] = "en" if english.get() else "zh-CN"
        response.headers.add_vary_header("Accept-Language")
    return response


@app.exception_handler(Exception)
async def on_crash(request: Request, _: Exception):
    # Starlette calls this outer handler after the request middleware has unwound.
    with request_language(request):
        return language_headers(request, error(500, "internal_error", "服务出错了，请稍后再试"))


@app.middleware("http")
async def simulated_latency(request: Request, call_next):
    with request_language(request):
        if LATENCY and request.url.path.startswith("/api/"):
            await asyncio.sleep(LATENCY)
        return language_headers(request, await call_next(request))


def openapi() -> dict:
    """FastAPI documents its own 422 body by default; replace it with the contract's {code, message}."""
    if not app.openapi_schema:
        doc = get_openapi(title=app.title, version=app.version, description=app.description, routes=app.routes)
        ref = {"application/json": {"schema": {"$ref": "#/components/schemas/ApiError"}}}
        for path in doc["paths"].values():
            for operation in path.values():
                if "422" in operation["responses"]:
                    operation["responses"]["422"] = {"description": "参数不合法", "content": ref}
        for name in ("HTTPValidationError", "ValidationError"):
            doc["components"]["schemas"].pop(name, None)
        app.openapi_schema = doc
    return app.openapi_schema


app.openapi = openapi


@app.get("/en/openapi.json", include_in_schema=False)
def english_schema():
    return translate_schema(app.openapi())


@app.get("/en/docs", include_in_schema=False)
def english_docs():
    return get_swagger_ui_html(openapi_url="/en/openapi.json", title="Rider application · API")


@app.get("/en/redoc", include_in_schema=False)
def english_reference():
    return get_redoc_html(openapi_url="/en/openapi.json", title="Rider application · API reference")
