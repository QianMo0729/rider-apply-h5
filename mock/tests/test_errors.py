"""Check error localization in process, without a server or a failure route on the demo app.

From mock/: .venv/bin/python -m unittest discover -s tests
"""
import asyncio
import json
import unittest

from fastapi import FastAPI

from app.language import english
from app.main import app


class LanguageTests(unittest.IsolatedAsyncioTestCase):
    async def test_unexpected_errors_use_the_request_language(self):
        # Use the real exception and middleware configuration on an isolated test app.
        probe = FastAPI(middleware=app.user_middleware.copy(), exception_handlers=app.exception_handlers.copy())

        @probe.get("/api/v1/test")
        async def fail():
            raise RuntimeError("Private test diagnostic")

        async def request(accept, lang, message):
            sent = []

            async def receive():
                return {"type": "http.request", "body": b"", "more_body": False}

            async def send(event):
                sent.append(event)

            scope = {
                "type": "http", "asgi": {"version": "3.0", "spec_version": "2.5"},
                "http_version": "1.1", "method": "GET", "scheme": "http",
                "path": "/api/v1/test", "query_string": b"",
                "headers": [(b"accept-language", accept)] if accept else [],
            }
            # Starlette propagates the exception to its server after sending the response.
            with self.assertRaisesRegex(RuntimeError, "Private test diagnostic"):
                await probe(scope, receive, send)
            self.assertEqual(sent[0]["status"], 500)
            headers = dict(sent[0]["headers"])
            self.assertEqual(headers.get(b"content-language"), lang)
            self.assertIn(b"accept-language", headers[b"vary"].lower())
            body = json.loads(b"".join(item.get("body", b"") for item in sent))
            self.assertEqual(body, {"code": "internal_error", "message": message})
            self.assertFalse(english.get())

        await asyncio.gather(
            request(b"en-US,en;q=0.9", b"en", "Service unavailable. Try again later."),
            request(b"zh-CN", b"zh-CN", "服务出错了，请稍后再试"),
            request(b"", b"zh-CN", "服务出错了，请稍后再试"),
        )
