# Acceptance checklist

[中文版](ACCEPTANCE.md) · [English README](../README.en.md) · [Browser screenshots](SCREENSHOTS.en.md) · [Local test results](evidence/macos/TEST_REPORT.en.md) · [Container report](TEST_REPORT.en.md) · [Verification](VERIFICATION.en.md) · [iOS results](evidence/ios/RESULT.en.md)

The checks cover the required H5 paths in simulated environments. Physical devices, the WeChat client, the production services and live speech recognition still need verification. The optional WeChat mini program is outside this delivery. One dependency requires the client's approval.

Start with the [video and recorded checks](evidence/walkthrough/README.en.md). All 317 [macOS checks](evidence/macos/TEST_REPORT.en.md) passed with no skips. [Docker](TEST_REPORT.en.md) passed 311 checks with zero failures. The six recording checks skipped in Linux WebKit passed in macOS WebKit. Both runs have passing evidence for all 117 referenced tests. See the [browser comparison](evidence/browser-results.json). The simulator checks use earlier bilingual builds.

The [Chinese checklist](ACCEPTANCE.md) contains the exact test identifiers. The runner matches them to results, checks the expected size of each group and fails on missing or failed evidence. A case skipped in one engine must still pass in the other. English reports present the same recorded results using English test names.

## Criteria 0–7

| # | Requirement | How to verify | Evidence |
|---|---|---|---|
| 0 | Runnable source and startup instructions | Clone the repository and follow the [Compose instructions](../README.en.md). | The H5 and the mock each have a health endpoint. |
| 1 | One command, complete application | Run `docker compose up`. Open a link carrying `source_channel`, consent, provide seven answers, ask about policy, select a station and book an interview. | The journey and languages suites check the confirmation page, the stored record and the original channel. |
| 2 | Enforce consent | Try to enter through a deep link, leave the box unchecked, uncheck it after selecting it, or choose the telephone exit. Then consent. | The consent suite verifies that collection starts only after agreement and checks the version, time and source against the server. |
| 3 | Keep the AI notice visible | Check all states including the initial HTML without JavaScript. | The layout suite measures position, visibility, size and hit targets. See the iOS system UI caveat below. |
| 4 | Control personal data | View all fields, correct the record, export it, contact a person and withdraw consent. | The rights suite checks a masked name, corrected values, the exported file, token invalidation, deletion, storage cleanup and another open tab. Failed deletion offers a retry. |
| 5 | Layout at 375, 390 and 414 px and up to 150% text | Review [English](SCREENSHOTS.en.md) and [Chinese](SCREENSHOTS.md) screenshots. | Each language has 15 layout cases covering 27 screens each. Scaling includes normal, page zoom, system text, WeChat-like text and three intermediate iPhone sizes. |
| 6 | Resume after at least ten seconds offline | Disconnect mid-application, submit an answer, reload, then reconnect. | The offline and languages suites compare session IDs, history, progress and the number of copies of the pending answer on the server. |
| 7 | Reproducible automated checks | Run `docker compose run --rm tests`. | Both reports, timings, skipped checks, screenshots and raw logs are generated under `reports/`. |

## Language and experience

- Chinese is the default at `/`. Use the top bar or `/en/` for English. The switch keeps the channel, accepted notice, original messages, session and submitted answers. Unsent changes trigger a warning. They are never stored as a draft.
- The two notice versions describe the same seven fields, purpose, exclusions, retention and rights. Each language is checked at five screen sizes down to 360 × 592 px, including a 375 × 553 px viewport.
- The English journey checks free text, quick replies, six questions with citations and disclaimers, appointment changes, edits, export, deletion and the under-18 exit. Concurrent English and Chinese requests exercise independent messages, errors and mock transcripts.
- At large sizes, the scrolling hint changes to **Back to top** in place. Tests measure the button positions and check that **Keep interview** and **Keep my data** preserve the records on the server. See [verification](VERIFICATION.en.md).
- QR code links preserve all three original channels. Missing or invalid source values become `direct`.
- Both [API schemas](openapi.en.json) have the same path and operation set. Stable field keys and identifiers support one shared application. User-entered text and earlier messages keep their original language.

## Functional coverage

| Area | Checks and limits |
|---|---|
| Conversation | Seven fields with progress and quick answers, multiple fields in a single message, ambiguous replies, human handoff and optional callback. Applicants under 18 see an exit and immediate deletion option. |
| Privacy | ID, bank card and mobile numbers typed in chat are masked before transmission. The vault returns tokens, rejects cross-session use and forbids applicant detokenization. Test data is synthetic. The mock uses local rules without a language model. |
| Voice | The browser records, uploads and lets the applicant review before sending. Tests use generated audio. The demo transcript is labeled and simulated. A denied microphone or failed transcription falls back to typing. Linux WebKit skips recording cases. |
| Policy | Six common topics return a cited document, version and disclaimer. Unsupported questions go to staff. Earnings are never guaranteed. |
| Interviews | Check estimated distance, vacancies and time slots. Confirm, navigate, copy the address, call a relay number, reschedule or cancel. Demo calls are disabled. Ten competing requests for three places produce exactly three bookings. |
| Failures | Slow responses, captive portals, 5xx errors, repeated taps, missing replies, changed capacity, expired sessions and invalid input all have recovery cases. Idempotency keys prevent duplicate effects in the mock. |
| Performance | Chromium simulates two network profiles with 4× CPU slowdown. The slowest largest contentful paint must be at most 2 s on both. Readiness must also meet 2 s on Fast 4G. Local tests exclude public DNS, TLS and real carrier conditions. |

## Shared contract and packaging

The tests check JSON paths under `/api/v1`, the `{code, message}` error format and the four reply fields `reply`, `quick_replies`, `progress` and `actions`. They verify `show_stations` after completion, `booking_confirmed` after booking and `end_minor` with a shorter 24-hour retention period for minors. Candidate, station and booking data are checked against the schema, as are signed mock events that exclude personal information.

The [integration guide](INTEGRATION.en.md) lists ten items to settle with Tasks 1, 3 and 5. Routes marked `x-contract: extension` are proposals. The mock keeps state in memory and loses it on restart.

The client permits MIT, Apache-2.0, BSD and PostgreSQL licenses. The FastAPI mock depends on `typing-extensions` under PSF-2.0. This exception requires agreement. See the [dependency inventory and its scope](DEPENDENCIES.en.md).

## Readability, touch and browser limits

The checks measure text contrast against a 7:1 target, 44 px touch targets, clipping, overlap, scroll hints, focus, rotation and available space above a simulated keyboard. Layout checks also run in Safari in the iOS Simulator. In the simulator, the system year menu can cover the AI notice and keyboard animation can move it for less than half a second. Browser automation emulates Android with Chromium. WeChat coverage uses a user agent, text scaling and a copy fallback for downloads. Real Android and WeChat remain untested.

## Finding individual tests

The [browser results](TEST_REPORT.en.md#browser-checks) show Chromium and WebKit side by side. For the recording checks skipped in Linux WebKit, use the [macOS results](evidence/macos/TEST_REPORT.en.md#browser-checks). The [contract results](TEST_REPORT.en.md#contract-tests) and [unit results](TEST_REPORT.en.md#unit-tests) list each check separately.

| Scenario | What to look for | Test source |
|---|---|---|
| Consent and attribution | No application before consent, no double start, same time and version after a retry, working telephone exit | [Consent](../tests/e2e/consent.spec.ts) |
| Chinese and English | Keep the channel and session, warn about drafts, preserve submitted text, keep simultaneous requests independent and localize age corrections | [Browser](../tests/e2e/languages.spec.ts) · [API](../tests/contract/languages.test.ts) |
| Registration and policy | Seven valid field values, six cited policy answers, no income guarantee, referral when the policy is silent | [Journey](../tests/e2e/journey.spec.ts) · [Conversation](../tests/contract/agent.test.ts) |
| Recording | Check uploaded length in both languages, show the simulated result before sending, allow cancellation and return to typing on failure | [Voice](../tests/e2e/voice.spec.ts) |
| Interview | Double taps book once. A missing response does not create another reservation. A full slot offers alternatives. A cancellation frees capacity. | [Booking](../tests/e2e/booking.spec.ts) · [Capacity](../tests/contract/booking.test.ts) |
| Applicant rights | Reject invalid edits without replacing valid data. Check export, revocation, released slots and local data removal. A failed withdrawal offers a retry. | [Self-service](../tests/e2e/rights.spec.ts) · [Data rights](../tests/contract/rights.test.ts) |
| Recovery | Redact sensitive numbers locally, display unusual input safely, recover unsent messages after going offline and handle expired authorization | [Failures](../tests/e2e/errors.spec.ts) · [Offline](../tests/e2e/offline.spec.ts) |
| Readability and interaction | Check the AI label, one-handed controls, enlarged type, keyboard, scrolling, orientation and button actions | [Layout](../tests/e2e/layout.spec.ts) · [Measurements](../tests/e2e/layout-check.ts) · [Controls](../tests/e2e/buttons.spec.ts) |
| First screen | Read the median and slowest timings for each language at both network speeds | [Performance](../tests/e2e/perf.spec.ts) |

## On-device checklist before release

Use an iPhone and an Android phone. Repeat in each system browser and inside WeChat over HTTPS with synthetic data.

- [ ] Scan each language's QR code. Switch languages, verify the channel and answers, ask a policy question, book, reschedule and cancel.
- [ ] Set system text to 150% and WeChat text to maximum. Check the AI notice and every screen.
- [ ] Type with the keyboard open. Check that the input remains visible and one tap sends exactly once.
- [ ] Connect live speech recognition. Grant microphone access and verify the transcript, then deny access and check the fallback.
- [ ] Use airplane mode for ten seconds halfway through the flow. Confirm the session, progress and queued message survive.
- [ ] Check map and phone links with configured test numbers.
- [ ] Open the downloaded data in Files on iPhone and paste the copied export in WeChat.
- [ ] Measure first content on a real mobile network against the two-second target.
- [ ] Withdraw consent and reopen. Verify an empty application at the notice screen.
