# Project structure

[中文版](STRUCTURE.md) · [English README](../README.en.md)

## Where to start

| File or folder | Responsibility |
|---|---|
| `docker-compose.yml`, `Dockerfile` | Build the app, serve it with nginx, run the FastAPI mock and provide a test environment with browsers |
| `deploy/` | Reverse proxy and container startup configuration for Chinese and English |
| `src/index.html`, `boot.js` | First paint, permanent AI notice, language link, iOS type scaling and the content security policy |
| `src/main.tsx`, `app.tsx`, `router.ts`, `ui.tsx` | Entry point, hash navigation, access rules, stable scroll controls and the error boundary |
| `src/browser.ts`, `recorder.ts`, `sw.js` | Visible viewport, keyboard, downloads, recording, offline shell and storage cleanup |
| `src/prerender.tsx`, `scripts/build.mjs` | Render both consent pages at build time and check compressed page and script budgets |
| `src/core/app.ts` | Session state, outbound queue, retries, booking changes and erasure |
| `src/core/api.ts`, `types.ts` | Contract types, requests, language header, auth and idempotency |
| `src/core/locale.ts`, `consent.ts`, `fields.ts` | Page language, cached suggestion labels, independent notice versions and the seven field definitions |
| `src/core/text.ts`, `time.ts`, `copy.ts` | Policy citations, number redaction, China time and plain-text data copies |
| `src/pages/` | Start and exit screens, conversation, stations, booking, personal information and support |
| `src/styles/app.css` | Shared layout and accessibility rules, with adjustments for English text length |
| `mock/app/agent.py`, `dialog.py`, `policy.py` | Rule-based conversation, synthetic policy sources and simulated transcription |
| `mock/app/booking.py`, `rights.py`, `store.py` | Interview capacity, applicant rights, vault and in-memory state |
| `mock/app/language.py`, `openapi_en.py` | Request-scoped language and localized API documentation |
| `mock/app/tools.py` | QR posters, health check and test-only event inspection |
| `mock/tests/test_errors.py` | A separate in-process test for the language and content of unexpected error responses |
| `tests/unit`, `tests/contract`, `tests/e2e`, `tests/ios` | Core behavior, running APIs, mobile browser emulation and iOS Simulator tests |
| `scripts/`, `docs/` | Build, local server, test runners, reports, dependency inventory and review evidence |

## From a tap to a reply

The client removes sensitive numbers from a chat message, queues the result and submits one message at a time. A retry reuses the same idempotency key. A reply updates the seven-step indicator and can open station suggestions, show an interview or offer human support. Withdrawing consent clears local records after the service confirms deletion. The local session expires after seven days.

The page language comes from the entry URL. The AI notice is outside React so it remains visible even before hydration. A single script runs both languages. The service worker caches the two app shells and immutable assets after consent and never caches API responses. Policy answers cite the document version. The mock stores synthetic data only and never contacts an external model.

## Design choices

- The first HTML response contains the styles, notice and language switch. An applicant can read the notice before scripts finish loading.
- esbuild keeps the browser build within the [dependency policy](DEPENDENCIES.en.md). The mock's Python license exception is documented separately.
- Before consent, the app creates no application session and sends no applicant data. Withdrawal waits for server confirmation before clearing local data.
- The language switch keeps the poster channel and current route. A warning appears if the browser cannot store the session or the applicant has an unsent draft. The history preserves the words the applicant originally saw.

## Development

```sh
docker compose up -d mock
npm ci
npm run dev
```

Refresh the browser to rebuild. The default development address is `http://localhost:8080`. Use `PORT=8090 npm run dev` to change the development port. The Chinese and English entry points are `/` and `/en/`.

| Change | Follow-up |
|---|---|
| Notice wording | Give the affected language a new version and hash, then coordinate the accepted versions with Task 5 |
| Mock API | Run `npm run openapi` to export both API documents |
| Dependencies | Recreate the Python virtual environment if its lock file changed, then run `npm run licenses -- --write` |
| Mock error handling | After local setup, run `(cd mock && .venv/bin/python -m unittest discover -s tests)` |
| Test title | Update the acceptance references and `scripts/test-labels.mjs` for the English report |
| Locale or layout | Run the browser suite and inspect both languages at standard and enlarged sizes |
