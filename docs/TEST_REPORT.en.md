# Test report

[中文版](TEST_REPORT.md)

**Passed · 311 passed, 0 failed, 6 skipped in 1855 s.**

Generated from the same run as the Chinese report. All applicants and stations are synthetic.
Chromium and WebKit emulated mobile viewports, touch and user agents. No physical phone, Android OS or WeChat client was used.

## Run details

| Item | Value |
|---|---|
| Time (UTC+8) | 2027/1/1 04:11:07 |
| Command | `docker compose run --rm tests` |
| Platform | linux 6.8.0-117-generic, arm64, 5 cores |
| Node | v26.15.1 |
| Browsers | Chromium 161.0.8219.4 and WebKit 27.2 |
| Revision | `5b6c4a0` |
| H5 | http://localhost |
| Mock | http://mock:8000 |

## Checks

| Step | Command | Result | Passed / failed / skipped | Time |
|---|---|---|---|---|
| Dependency inventory and declared exception | `node scripts/licenses.mjs` | Pass | — | 0.1 s |
| Application types | `node node_modules/typescript/bin/tsc --noEmit` | Pass | — | 0.5 s |
| Test types | `node node_modules/typescript/bin/tsc --noEmit -p tests` | Pass | — | 0.5 s |
| Unit tests | `node --test --test-reporter=spec --test-reporter-destination=stdout --test-reporter=./scripts/reporter.mjs --test-reporter-destination=reports/unit.jsonl tests/unit/*.test.ts` | Pass | 42 / 0 / 0 | 0.5 s |
| API contract | `node --test --test-reporter=spec --test-reporter-destination=stdout --test-reporter=./scripts/reporter.mjs --test-reporter-destination=reports/contract.jsonl tests/contract/*.test.ts` | Pass | 42 / 0 / 0 | 11 s |
| Mobile browser emulation | `node node_modules/@playwright/test/cli.js test --project=android --project=iphone` | Pass | 226 / 0 / 6 | 1804 s |
| 4G simulation in both languages | `node node_modules/@playwright/test/cli.js test --project=perf --output=reports/perf-artifacts` | Pass | 1 / 0 / 0 | 50.1 s |
| Acceptance references | `scripts/report.mjs` | Pass | — | 0 s |

The acceptance table references 117 distinct tests. Unverified references: 0.
The inventory permits one disclosed exception, typing-extensions (PSF-2.0) in the Python mock. Client approval is still required.

### Skipped checks

- WebKit · English voice input labels the mock transcript before the applicant sends it — Linux WebKit has no MediaRecorder support.
- WebKit · Record, transcribe in the mock, review and send — Linux WebKit has no MediaRecorder support.
- WebKit · Preserve progress after failed recognition — Linux WebKit has no MediaRecorder support.
- WebKit · Preserve progress after a speech service error — Linux WebKit has no MediaRecorder support.
- WebKit · Preserve progress when voice input goes offline — Linux WebKit has no MediaRecorder support.
- WebKit · Discard a recording without uploading it — Linux WebKit has no MediaRecorder support.

## First screen

Chromium 161.0.8219.4, linux arm64, CPU slowed by a factor of four. 5 cold loads per language and network. Times are median / slowest in milliseconds.
The limit is 2000 ms for largest contentful paint on both networks and readiness on Fast 4G.

| Language and network | First content | Largest content | Ready | Transfer |
|---|---|---|---|---|
| ZH Fast 4G | 508 / 636 | 508 / 636 | 801 / 949 | 97.6 KB |
| EN Fast 4G | 380 / 424 | 380 / 424 | 830 / 979 | 97.3 KB |
| ZH Slow 4G | 908 / 972 | 908 / 972 | 2020 / 2109 | 97.6 KB |
| EN Slow 4G | 800 / 940 | 800 / 940 | 2018 / 2096 | 97.3 KB |

Local measurements exclude public DNS and TLS setup. Repeat on real mobile networks after deployment.

Measured offline intervals were Chromium 10.3 s and WebKit 10.3 s.

## Browser checks

| Case | Chromium | WebKit |
|---|---|---|
| booking · Free the old time and update the confirmation after a time change | Pass 5.9 s | Pass 5.6 s |
| booking · Switch to a different station when rescheduling | Pass 5.6 s | Pass 5.4 s |
| booking · Confirm cancellation, release capacity and allow another booking | Pass 6.5 s | Pass 5.6 s |
| booking · Deduplicate a double tap on the booking button | Pass 4.4 s | Pass 3.9 s |
| booking · Recover the same booking after losing a successful reply | Pass 5.3 s | Pass 5.0 s |
| booking · Explain a newly full time slot and refresh the alternatives | Pass 8.6 s | Pass 7.7 s |
| booking · Require a time before submitting a booking | Pass 3.7 s | Pass 3.3 s |
| booking · Block direct booking until all seven answers are complete | Pass 2.0 s | Pass 1.7 s |
| booking · Retry station loading or change areas and ask staff if none are available | Pass 4.8 s | Pass 4.0 s |
| buttons · Keep the chat intact across navigation | Pass 2.2 s | Pass 1.6 s |
| buttons · Open missing fields and data controls from My info | Pass 3.1 s | Pass 2.1 s |
| buttons · Check directions, relay number, copy address and interview buttons | Pass 4.5 s | Pass 3.7 s |
| consent · Require agreement and redirect protected links to the notice | Pass 0.4 s | Pass 0.3 s |
| consent · Block submission after unchecking consent | Pass 0.5 s | Pass 0.3 s |
| consent · Fit the five privacy disclosures on one screen | Pass 0.8 s | Pass 0.5 s |
| consent · Match notice version, time and channel across screen, request and server | Pass 1.7 s | Pass 1.3 s |
| consent · Allow a call after declining without collecting data | Pass 0.5 s | Pass 0.3 s |
| consent · Use direct for missing or invalid channel codes | Pass 1.2 s | Pass 1.0 s |
| consent · Reject an outdated consent version | Pass 0.5 s | Pass 0.3 s |
| consent · Retry an offline start with the original consent time | Pass 3.2 s | Pass 3.0 s |
| consent · Show the AI notice, consent and hotline when JavaScript is disabled | Pass 0.3 s | Pass 0.2 s |
| errors · Preserve the message and offer manual retry after service failures | Pass 5.2 s | Pass 5.0 s |
| errors · Explain expired access, clear local records and allow a new application | Pass 2.2 s | Pass 1.4 s |
| errors · Remove ID, bank card and phone numbers before storage or transmission | Pass 2.0 s | Pass 1.7 s |
| errors · Clarify unknown answers and render unusual input as plain text | Pass 2.9 s | Pass 2.7 s |
| errors · Ignore double taps on quick answers | Pass 2.4 s | Pass 2.3 s |
| errors · Create only one session after repeated start taps | Pass 1.3 s | Pass 1.3 s |
| errors · Recover from a corrupt local record | Pass 0.7 s | Pass 0.7 s |
| errors · Warn about disabled storage and allow registration | Pass 1.6 s | Pass 1.6 s |
| errors · Send security headers and avoid caching API data | Pass 0.3 s | Pass 0.3 s |
| errors · Apply, book and withdraw over local HTTP with voice fallback | Pass 4.6 s | Pass 4.4 s |
| journey · Cite sources for six common questions without promising earnings | Pass 3.8 s | Pass 3.5 s |
| journey · Accept multiple answers and spoken Chinese numerals | Pass 2.1 s | Pass 1.8 s |
| journey · Refer unsupported policy questions to staff | Pass 1.5 s | Pass 1.6 s |
| journey · Reach a person and leave a callback number from any screen | Pass 2.9 s | Pass 3.1 s |
| journey · Stop respectfully for minors and offer immediate erasure | Pass 2.0 s | Pass 2.3 s |
| journey · System browser simulation from channel and consent to interview confirmation | Pass 7.4 s | Pass 5.9 s |
| journey · WeChat user agent simulation from channel and consent to interview confirmation | Pass 5.8 s | Pass 5.5 s |
| languages · Chinese is the default. Both languages keep the channel, consent version, session and answers | Pass 2.6 s | Pass 3.3 s |
| languages · Switching languages warns about unsent data in both languages without saving a draft | Pass 1.4 s | Pass 2.2 s |
| languages · English consent fits one screen and requires explicit agreement | Pass 0.5 s | Pass 0.9 s |
| languages · English chat, cited policies, booking, correction, export and erasure | Pass 9.8 s | Pass 9.3 s |
| languages · English application stops on the age check and offers immediate erasure | Pass 2.7 s | Pass 2.4 s |
| languages · Offline in English › English shell reloads offline and retries a pending answer only once | Pass 13.1 s | Pass 12.5 s |
| layout · Chinese 375px 100%, 27 screens with AI notice and no clipping | Pass 11.0 s | Pass 9.8 s |
| layout · English 375px 100%, 27 screens with AI notice and no clipping | Pass 12.0 s | Pass 10.2 s |
| layout · Chinese 375px 150% page zoom, 27 screens with AI notice and no clipping | Pass 15.2 s | Pass 9.7 s |
| layout · English 375px 150% zoom, 27 screens with AI notice and no clipping | Pass 17.9 s | Pass 9.8 s |
| layout · Chinese 375px 150% system text, 27 screens with AI notice and no clipping | Pass 18.0 s | Pass 11.3 s |
| layout · English 375px 150% system text, 27 screens with AI notice and no clipping | Pass 13.7 s | Pass 11.3 s |
| layout · Chinese 375px 150% simulated WeChat text, 27 screens with AI notice and no clipping | Pass 10.7 s | Pass 15.8 s |
| layout · English 375px 150% WeChat text, 27 screens with AI notice and no clipping | Pass 10.8 s | Pass 24.1 s |
| layout · Chinese 390px 100%, 27 screens with AI notice and no clipping | Pass 10.1 s | Pass 27.3 s |
| layout · English 390px 100%, 27 screens with AI notice and no clipping | Pass 10.3 s | Pass 26.4 s |
| layout · Chinese 390px 150% page zoom, 27 screens with AI notice and no clipping | Pass 10.3 s | Pass 20.4 s |
| layout · English 390px 150% zoom, 27 screens with AI notice and no clipping | Pass 10.8 s | Pass 20.7 s |
| layout · Chinese 390px 150% system text, 27 screens with AI notice and no clipping | Pass 11.0 s | Pass 31.3 s |
| layout · English 390px 150% system text, 27 screens with AI notice and no clipping | Pass 10.9 s | Pass 34.7 s |
| layout · Chinese 390px 150% simulated WeChat text, 27 screens with AI notice and no clipping | Pass 10.9 s | Pass 32.8 s |
| layout · English 390px 150% WeChat text, 27 screens with AI notice and no clipping | Pass 10.7 s | Pass 31.5 s |
| layout · Chinese 414px 100%, 27 screens with AI notice and no clipping | Pass 9.9 s | Pass 30.1 s |
| layout · English 414px 100%, 27 screens with AI notice and no clipping | Pass 10.0 s | Pass 29.6 s |
| layout · Chinese 414px 150% page zoom, 27 screens with AI notice and no clipping | Pass 10.1 s | Pass 23.7 s |
| layout · English 414px 150% zoom, 27 screens with AI notice and no clipping | Pass 10.8 s | Pass 24.5 s |
| layout · Chinese 414px 150% system text, 27 screens with AI notice and no clipping | Pass 10.9 s | Pass 32.5 s |
| layout · English 414px 150% system text, 27 screens with AI notice and no clipping | Pass 11.1 s | Pass 34.1 s |
| layout · Chinese 414px 150% simulated WeChat text, 27 screens with AI notice and no clipping | Pass 10.3 s | Pass 33.2 s |
| layout · English 414px 150% WeChat text, 27 screens with AI notice and no clipping | Pass 10.7 s | Pass 32.8 s |
| layout · Chinese 375px 112% system text, 27 screens with AI notice and no clipping | Pass 11.0 s | Pass 25.6 s |
| layout · English 375px 112% system text, 27 screens with AI notice and no clipping | Pass 10.4 s | Pass 25.4 s |
| layout · Chinese 375px 124% system text, 27 screens with AI notice and no clipping | Pass 10.6 s | Pass 26.8 s |
| layout · English 375px 124% system text, 27 screens with AI notice and no clipping | Pass 11.0 s | Pass 27.3 s |
| layout · Chinese 375px 135% system text, 27 screens with AI notice and no clipping | Pass 10.7 s | Pass 27.0 s |
| layout · English 375px 135% system text, 27 screens with AI notice and no clipping | Pass 10.4 s | Pass 27.1 s |
| layout · Keep consent reachable with a scroll hint at 150% page zoom | Pass 2.6 s | Pass 4.3 s |
| layout · Keep consent reachable at 150% system text | Pass 2.7 s | Pass 5.1 s |
| layout · Keep consent reachable at 150% simulated WeChat text | Pass 2.6 s | Pass 4.7 s |
| layout · Indicate more chat below without disrupting manual scrolling | Pass 2.1 s | Pass 4.4 s |
| layout · Adjust to increased text size after opening | Pass 0.2 s | Pass 1.6 s |
| layout · Preserve the layout during pinch zoom | Pass 0.1 s | Pass 1.2 s |
| layout · Detect deliberately broken layouts in the layout validator | Pass 0.3 s | Pass 2.9 s |
| layout · Keep content through rotation at 667×375 | Pass 3.9 s | Pass 7.7 s |
| layout · Keep content through rotation at 844×390 | Pass 3.9 s | Pass 8.1 s |
| layout · Keep content through rotation at 896×414 | Pass 3.9 s | Pass 8.6 s |
| layout · Keep the AI notice, question and input visible with the Android keyboard | Pass 1.6 s | Pass 4.2 s |
| layout · Track the visible area when the iOS keyboard pushes the page up | Pass 1.1 s | Pass 2.7 s |
| layout · Handle a single tap while the iOS keyboard moves the page | Pass 2.3 s | Pass 4.4 s |
| layout · Handle a single tap while the Android keyboard resizes the page | Pass 2.3 s | Pass 4.5 s |
| layout · Center the mobile frame on desktop | Pass 0.2 s | Pass 1.9 s |
| offline · Recover a lost reply without duplicating its recorded message | Pass 17.4 s | Pass 18.9 s |
| offline · Send queued offline answers in order | Pass 2.9 s | Pass 4.6 s |
| offline · Handle a captive portal as offline without losing answers | Pass 2.5 s | Pass 4.2 s |
| offline · Explain a slow response while waiting | Pass 8.4 s | Pass 10.1 s |
| offline · Report offline booking, correction and deletion failures and allow retry | Pass 9.6 s | Pass 13.0 s |
| offline · Recover the session, messages and progress after 10 seconds offline and send once | Pass 13.1 s | Pass 15.3 s |
| offline · Reload or reopen while offline and continue after reconnection | Pass 12.6 s | Pass 13.6 s |
| offline · Cache only after consent, clear on withdrawal and repopulate on a new application | Pass 3.3 s | Pass 5.8 s |
| offline · Repair a missing offline page | Pass 1.2 s | Pass 3.1 s |
| rights · Show seven fields, masked name, booking, consent and retention | Pass 4.0 s | Pass 7.3 s |
| rights · Correct all seven fields on the server and in the UI | Pass 6.8 s | Pass 10.1 s |
| rights · Explain invalid corrections and keep the original value | Pass 3.5 s | Pass 6.3 s |
| rights · Download a complete phone-readable copy | Pass 4.1 s | Pass 7.5 s |
| rights · Erase the record, invalidate the token and clear storage across tabs | Pass 5.9 s | Pass 10.9 s |
| rights · Create a fresh session after withdrawal | Pass 2.7 s | Pass 5.4 s |
| rights · Offer copy and download instructions in simulated WeChat | Pass 1.8 s | Pass 3.5 s |
| rights · Report a failed deletion honestly and allow retry or a call | Pass 4.0 s | Pass 6.0 s |
| voice · English voice input labels the mock transcript before the applicant sends it | Pass 4.1 s | Skipped |
| voice · Record, transcribe in the mock, review and send | Pass 4.2 s | Skipped |
| voice · Show typing fallback for NotAllowedError | Pass 1.4 s | Pass 3.2 s |
| voice · Show typing fallback for NotFoundError | Pass 1.4 s | Pass 3.3 s |
| voice · Allow time to respond to microphone permission | Pass 1.2 s | Pass 3.0 s |
| voice · Offer typing when recording is unsupported | Pass 1.1 s | Pass 2.5 s |
| voice · Preserve progress after failed recognition | Pass 1.6 s | Skipped |
| voice · Preserve progress after a speech service error | Pass 1.6 s | Skipped |
| voice · Preserve progress when voice input goes offline | Pass 2.0 s | Skipped |
| voice · Discard a recording without uploading it | Pass 1.1 s | Skipped |

## Contract tests

- passed · Reject sessions created without consent
- passed · Return a session_id on creation
- passed · Return exactly reply, quick_replies, progress and actions
- passed · Collect seven replies and validate enum values
- passed · Extract clear answers from one message without guessing or asking twice
- passed · Recognize every suggested answer
- passed · Accept colloquial replies and strip house numbers
- passed · Repeat the question after an invalid answer without advancing
- passed · Distinguish questions without punctuation from flexible availability
- passed · Cite policy titles and versions, avoid pay promises and resume registration
- passed · Refer unsupported questions to a recruiter
- passed · Return handoff when requested
- passed · Return end_minor and reduce retention to 24 hours
- passed · Offer stations only after completion and confirm only a booked slot
- passed · Reject reuse of an idempotency key with another payload
- passed · Deduplicate resubmitted messages
- passed · Keep the assistant on task after a prompt injection attempt
- passed · Order stations by distance with contract fields and available slots
- passed · Include required booking fields and set candidate status to booked
- passed · Require all seven fields and a single active booking
- passed · Allow exactly three of ten applicants to take three places
- passed · Deduplicate repeated bookings
- passed · Keep the booking ID and move capacity on reschedule
- passed · Preserve the original slot if a reschedule fails
- passed · Allow repeat cancellation and a later new booking
- passed · Reject invalid stations, past times and another applicant’s booking
- passed · English and Chinese API references have identical paths, operations and schemas
- passed · Channel QR pages preserve all three channel IDs in both languages
- passed · Concurrent English and Chinese requests keep independent prompts, errors and transcripts
- passed · Record version, time and channel and accept the current notice
- passed · Reject missing versions or time zones, invalid channels and outdated notices
- passed · Return the candidate schema without raw names or phone numbers
- passed · Edit every field and reject invalid values
- passed · Stop and cancel the booking after an underage correction
- passed · Export the full record to its owner
- passed · Delete data, revoke access and release the interview slot on withdrawal
- passed · Protect raw values, deny detokenization and isolate tokens by owner
- passed · Return a simulated transcript and reject empty audio
- passed · Use the code and message error shape
- passed · Document only /api/v1 and distinguish required routes from proposals
- passed · Match the deployed OpenAPI schema to the repository
- passed · Sign contract events and keep them free of personal data

## Unit tests

- passed · Store and send nothing before consent
- passed · Record consent before starting and ignore repeated taps
- passed · Reuse the original consent time and key on a failed start
- passed · Accept a session_id without a separate session token
- passed · Queue offline messages in order and retain their retry keys
- passed · Ignore a late reply as a connectivity signal and recover without a browser event
- passed · Increase the retry delay while offline
- passed · Restore the conversation and pending messages on reopen
- passed · Retry transient service failures before offering a manual retry
- passed · Keep ID and phone numbers out of storage and requests
- passed · Wait for confirmed deletion before clearing local data
- passed · Treat an already completed withdrawal as successful
- passed · Ignore late replies after withdrawal
- passed · Clear other tabs when the application is erased
- passed · Clear an expired session and explain what happened
- passed · Expire local data after seven days
- passed · Reuse booking keys and detect captive portals
- passed · Warn when storage is blocked and keep the app usable
- passed · Require a new notice version when wording changes
- passed · English notice has its own version, seven data fields and the same privacy choices
- passed · Cover every field and data right in the Chinese notice
- passed · Match the seven fields and Task 1 order
- passed · Accept field names, objects and malformed progress safely
- passed · Ask for the first missing answer
- passed · Display station time in UTC+8 regardless of the device time zone
- passed · Change relative dates at midnight in China, including New Year
- passed · Group interview times by local station date
- passed · Include every stored item in the export
- passed · Meet a minimum text contrast ratio of 7:1
- passed · Avoid gradients and undersized text
- passed · Isolate unsupported CSS selectors for older devices
- passed · Follow iOS text size up to 150% without doubling WeChat scaling
- passed · Resolve local documentation links
- passed · Separate policy answers, sources and follow-up questions
- passed · Recognize alternate citation formats
- passed · Prefer structured sources when supplied
- passed · Display ordinary replies without a source as chat
- passed · Remove differently formatted ID, bank card and phone numbers
- passed · Preserve ordinary answers
- passed · Avoid sending messages that contain only a redacted number
- passed · Fall back to direct for invalid channel codes
- passed · Format masked phone numbers, distances, dial links and map links
