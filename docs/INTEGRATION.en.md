# Connecting the H5 to services

[中文版](INTEGRATION.md) · [English API reference](openapi.en.json) · [Chinese API reference](openapi.json)

The H5 calls its own origin under `/api/v1/`. nginx forwards each group to the corresponding upstream. Change the environment variables and recreate the H5 container to use a different service without rebuilding the client.

| Path under `/api/v1` | Variable | Owner |
|---|---|---|
| `/agent/` | `AGENT_UPSTREAM` | Task 1, conversation |
| `/stations`, `/bookings` | `BOOKING_UPSTREAM` | Task 3, stations and interviews |
| `/consents`, `/candidates`, `/vault` | `RIGHTS_UPSTREAM` | Task 5, consent, rights and vault |
| `/speech/` | `SPEECH_UPSTREAM` | Speech provider selected by the client |

## Replace one service at a time

For example, use the following commands to test a Task 1 staging service through nginx.

```sh
AGENT_UPSTREAM=http://agent.internal:8000 docker compose up -d h5
API_ORIGIN=http://localhost:8080 CONTRACT_REAL=1 npm run test:contract
```

**Use a disposable test environment.** This command creates applications, books interviews and deletes test data. Set up stations for the example area `东湖街道` (East Lake). The flag skips five mock-only checks concerning the exact API documents, events, posters and demo responses. The remaining checks still exercise the API. Once all four addresses are configured, the H5 can run without starting the mock.

```sh
docker compose up -d --no-deps h5
```

## Language and consent

The default entry is `/` in Simplified Chinese. The English entry is `/en/`. The same API receives `Accept-Language: zh-CN` or `Accept-Language: en` on requests including audio uploads. The mock returns `Content-Language` and `Vary: Accept-Language`. Upstream services should localize prompts, error messages, choices, station labels, policy citations and exports. Keep enum values, identifiers, channel attribution and field keys stable.

Consent version `1.0.0` identifies the Chinese notice. Version `1.0.0-en` identifies the English notice. A language switch leaves the originally accepted notice, timestamp, submitted answers and past messages intact. It changes subsequent prompts. No third-party translation service receives the conversation. Coordinate both versions with Task 5 before release.

## Ten decisions to confirm with integration partners

The [schema](openapi.en.json) tags each operation as `x-contract: v1` for the shared contract or `x-contract: extension` for a proposed addition. The following details remain open.

| # | Owner | Question | Current behavior | Change point |
|---|---|---|---|---|
| 1 | Task 1 | What starts a session? | Send `consent_id`, `consent_version`, `consent_at` and `source_channel`. | `createSession` in `src/core/api.ts` |
| 2 | Task 1 | Which token should the client use? | Prefer `session_token`, otherwise use `session_id` as the Bearer credential. | `doStart` in `src/core/app.ts` |
| 3 | Task 1 | How are policy sources represented? | Prefer `sources: [{doc, version}]`. Also parse citation markers embedded in a reply, such as `[Source: Policy v1.0]` and `〔出处：《文档名》版本〕`. | `splitReply` in `src/core/text.ts` |
| 4 | Task 1 | What does `progress.fields[]` contain? | Accept field names or `{key, label, value}`. With names alone, My info waits for the profile response. | `normalizeProgress` in `src/core/fields.ts` |
| 5 | Task 1 | How are retries deduplicated? | Every message has an `Idempotency-Key`. The server must deduplicate on it. A changed payload with the same key returns 422 `idempotency_key_reused` in the mock. | Required on the server for safe retries |
| 6 | Task 3 | Which endpoints recommend, book, reschedule and cancel? | `GET /stations/recommendations`, `POST /bookings`, `PATCH /bookings/{id}`, `POST /bookings/{id}/cancel`. | `src/core/api.ts` |
| 7 | Task 3 | Which event represents a reschedule? | The mock emits `booking.cancelled` and `booking.created`, both with `rescheduled: true`. | Server-to-server integration |
| 8 | Task 5 | Which endpoints implement consent and rights? | `POST /consents`, `GET/PATCH /candidates/me`, `GET /candidates/me/export`, `POST /consents/withdraw`. | `src/core/api.ts` |
| 9 | Task 5 | Can an applicant tokenize a value? | Use `POST /vault/tokenize` to correct a name or leave a callback number. Store tokens and reject detokenization by applicants. | `correct` and `leavePhone` in `src/core/app.ts` |
| 10 | Client | Is a phone number required outside the seven fields? | Optional for callbacks only. The client masks phone numbers in chat. | Review and version the notice if this changes |

## Error handling

Use `{code, message}`. Applicants can see the message verbatim. Return a clear explanation in the requested language.

| HTTP | Code | What the applicant sees |
|---|---|---|
| 401 | Any | Local data cleared and an option to restart |
| 404 | `session_not_found` | Same as an expired session |
| 409 | `consent_version_outdated` | Refresh to review the new notice before starting |
| 409 or 422 | `slot_full`, `station_full`, `slot_unavailable` | Explanation and refreshed time slots |
| 409 | `booking_exists`, `booking_not_active` | Refreshed booking |
| 409 | `minor_not_eligible` | Under-18 exit page |
| 429 or 5xx | Any | Automatic retries followed by a manual resend option that retains the message |

An HTTP 200 response containing a captive portal instead of JSON triggers the offline path.

## Configuration

Set these in the environment or `.env` and recreate the affected containers with `docker compose up -d`.

| Variable | Default | Purpose |
|---|---|---|
| `COMPANY_NAME`, `COMPANY_NAME_EN` | Demo recruiter, Demo Riders | Full legal name for each notice |
| `HOTLINE`, `HOTLINE_HOURS`, `HOTLINE_HOURS_EN` | Demo number, 09:00–18:00 UTC+8 | Shared number and localized opening hours |
| `MAP_URL` | Amap cycling directions | Supports `{lng}`, `{lat}` and `{name}`. Match the map coordinate system. |
| `VOICE` | `server` | Use `off` to hide the microphone while speech recognition is unavailable |
| `DEMO` | `true` | Keep enabled for all mock numbers. Use `false` only with verified real configuration. |
| `H5_PORT`, `MOCK_PORT` | 8080, 8000 | Host ports |
| `H5_PUBLIC_URL` | Derived from the poster host | H5 origin for QR codes, without a language path |
| `ACCEPTED_CONSENT_VERSIONS` | `1.0.0,1.0.0-en` | Comma-separated notice versions accepted by the mock |
| `MOCK_LATENCY_MS` | 250 | Simulated API delay in milliseconds |

## Release checklist

- [ ] Serve the H5 over HTTPS so mobile browsers can enable audio capture and offline reopening.
- [ ] Replace both company names, opening hours, the hotline, relay numbers and station coordinates. Check the map and call actions before setting `DEMO=false`.
- [ ] Have both notices in `src/core/consent.ts` reviewed. Version and hash each revision and coordinate acceptance with Task 5.
- [ ] Connect the selected in-country speech service and delete recordings after transcription. Update the notice and version if required.
- [ ] Confirm all ten integration decisions and the [dependency exception](DEPENDENCIES.en.md).
- [ ] Complete the physical-device checklist in the [acceptance guide](ACCEPTANCE.en.md).
