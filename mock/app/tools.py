"""Demo helpers outside /api/v1. They exist only in the mock and are never proxied by the H5."""

import io
import os

import segno
from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from .store import store

router = APIRouter(include_in_schema=False)
CHANNELS = [("poster_metro_01", "地铁口海报"), ("poster_canteen_02", "食堂海报"), ("link_wechat_group", "微信群链接")]


@router.get("/healthz")
def health():
    return {"status": "ok"}


@router.get("/mock/events")
def events(candidate_id: str):
    """Shows which contract events an action produced, so tests can prove that a button did something."""
    return [e for e in store.events if e["candidate_id"] == candidate_id]


@router.get("/", response_class=HTMLResponse)
def posters(request: Request):
    """Scan with a phone on the same network. Open this page via the computer's LAN address, not localhost."""
    base = os.getenv("H5_PUBLIC_URL") or f"{request.url.scheme}://{request.url.hostname}:{os.getenv('H5_PORT', '8080')}"
    blocks = []
    for channel, label in CHANNELS:
        url = f"{base}/?source_channel={channel}"
        svg = io.BytesIO()
        segno.make(url, error="m").save(svg, kind="svg", scale=6, border=2, xmldecl=False)
        blocks.append(f"<section><h2>{label}</h2>{svg.getvalue().decode()}<p><a href='{url}'>{url}</a></p></section>")
    return (
        "<!doctype html><html lang='zh-CN'><meta charset='utf-8'><meta name='viewport' content='width=device-width'>"
        "<title>渠道二维码（演示）</title><style>body{font:18px/1.6 sans-serif;margin:24px;max-width:60rem}"
        "main{display:flex;flex-wrap:wrap;gap:32px}svg{display:block}p{word-break:break-all;max-width:300px}</style>"
        "<h1>渠道二维码（演示）</h1><p>手机和电脑连同一个网络，用电脑的局域网地址打开本页再扫码。</p>"
        f"<main>{''.join(blocks)}</main></html>"
    )
