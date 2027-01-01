# A one-minute check of application, recovery and withdrawal

[中文版](README.md) · [Download English video](https://raw.githubusercontent.com/QianMo0729/rider-apply-h5/main/docs/evidence/walkthrough/en.mp4) · [Recorded checks](en.json) · [Chinese video](https://raw.githubusercontent.com/QianMo0729/rider-apply-h5/main/docs/evidence/walkthrough/zh.mp4) · [Acceptance checklist](../../ACCEPTANCE.en.md)

Playwright recorded a local Chromium viewport at 390 × 844 with default settings, synthetic data and the H5 built from [35a24d0](https://github.com/QianMo0729/rider-apply-h5/commit/35a24d0). A local FastAPI mock provided the responses. The silent MP4 preserves the original sequence and speed. This is a browser simulation without a physical device or WeChat.

Times are approximate. The video shows user actions. The [recording script](../../record-review.mjs) also checks network requests, server records and browser storage. At all 21 checkpoints it checks the AI notice text and three points along the bar for obstructions.

| Time | Action | Screen and script checks |
|---|---|---|
| 00:02 | Start without consent | The notice stays open with a warning. No application API calls or local data. |
| 00:04 | Decline and return | The call link points to `tel:00000001807`. Return to the notice without placing a call. |
| 00:09 | Accept and start | Notice version `1.0.0-en`. Consent is saved first. The session uses the returned `consent_id`. Compare the three fields below. |
| 00:16 | Go offline, answer and reload | After name and birth month, queue East Lake offline. Reload keeps the pending answer and 2/7. |
| 00:27 | Go back online | After 10.358 seconds offline, the session ID and history match. Progress reaches 3/7. The server count goes from zero to one. |
| 00:34 | Finish all seven answers | Full-time, owns an e-bike, available now, one to three years of experience. Progress reaches 7/7. |
| 00:35 | Ask about the deposit | The sample answer says no deposit and shows a v2.0 source and disclaimer. Progress stays at 7/7. |
| 00:39 | Choose station and time | Pick an available slot at East Lake Station and confirm the interview. |
| 00:42 | Verify booking | The server reports `booked`. The confirmation matches the address and time. The original channel remains. |
| 00:46 | View, edit and download | The name is masked as A**. Changing the job type to part-time updates the server and the downloaded copy. The copy includes the consent version. |
| 00:56 | Confirm withdrawal | Local data, an offline cache and a service worker exist before confirmation. Withdrawal produces a receipt starting with `DEL-`. |
| 00:59 | Verify deletion | Local storage, session storage, readable cookies, caches and service worker registrations are empty. The old token receives `401 session_revoked` for profile, export and booking. |
| 01:01 | Reload | The notice opens again without the old session or applicant data. |

## Verify consent version, timestamp and channel

In the browser network panel, compare `POST /api/v1/consents` and `POST /api/v1/agent/sessions`, then inspect `GET /api/v1/candidates/me`. These values came from this run. On a rerun, expect the new submission time. The server may express the same instant in another time zone.

```text
consent_version=1.0.0-en
consent_at=2027-01-01T04:12:17.465Z
source_channel=poster_metro_01
```

## Repeat locally

From the repository root, use Docker Compose and Node 24. Run only against the local demo with its default settings. Each run creates and withdraws one synthetic application in a separate mock namespace.

```sh
docker compose up -d --build --wait
npm ci
npx playwright install chromium
node docs/record-review.mjs --en
```

On success, the command exits with zero and saves `reports/walkthrough/en/journey.webm` and `checks.json` in the same directory. Omit `--en` to record Chinese. Save a copy before running the full suite, which recreates `reports/`.

[Consent tests](../../../tests/e2e/consent.spec.ts) · [Offline tests](../../../tests/e2e/offline.spec.ts) · [Data rights tests](../../../tests/e2e/rights.spec.ts) · [Screenshots](../../SCREENSHOTS.en.md) · [Full test report](../macos/TEST_REPORT.en.md)
