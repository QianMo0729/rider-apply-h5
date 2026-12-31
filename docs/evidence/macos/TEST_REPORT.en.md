# Test report

[中文版](TEST_REPORT.md)

**Failed · 308 passed, 9 failed, 0 skipped in 1070 s.**

Generated from the same run as the Chinese report. All applicants and stations are synthetic.
Chromium and WebKit emulated mobile viewports, touch and user agents. No physical phone, Android OS or WeChat client was used.

## Run details

| Item | Value |
|---|---|
| Time (UTC+8) | 2027/1/1 02:39:19 |
| Command | `npm run test:en` |
| Platform | darwin 27.2.0, Apple M5 Pro, 18 cores |
| Node | v24.21.0 |
| Browsers | Chromium 161.0.8219.4 and WebKit 27.2 |
| Revision | `5b6c4a0` |
| H5 | http://localhost:58037 |
| Mock | http://127.0.0.1:58038 |

## Checks

| Step | Command | Result | Passed / failed / skipped | Time |
|---|---|---|---|---|
| Dependency inventory and declared exception | `node scripts/licenses.mjs` | Pass | — | 0 s |
| Build and compressed size limits | `node scripts/build.mjs` | Pass | — | 0.1 s |
| Test types | `node node_modules/typescript/bin/tsc --noEmit -p tests` | Pass | — | 0.2 s |
| Application types | `node node_modules/typescript/bin/tsc --noEmit` | Pass | — | 0.2 s |
| Unit tests | `node --test --test-reporter=spec --test-reporter-destination=stdout --test-reporter=./scripts/reporter.mjs --test-reporter-destination=reports/unit.jsonl tests/unit/*.test.ts` | Pass | 42 / 0 / 0 | 0.2 s |
| API contract | `node --test --test-reporter=spec --test-reporter-destination=stdout --test-reporter=./scripts/reporter.mjs --test-reporter-destination=reports/contract.jsonl tests/contract/*.test.ts` | Pass | 42 / 0 / 0 | 3 s |
| Mobile browser emulation | `node node_modules/@playwright/test/cli.js test --project=android --project=iphone` | Fail | 223 / 9 / 0 | 1039 s |
| 4G simulation in both languages | `node node_modules/@playwright/test/cli.js test --project=perf --output=reports/perf-artifacts` | Pass | 1 / 0 / 0 | 30 s |
| Acceptance references | `scripts/report.mjs` | Fail | — | 0 s |

The acceptance table references 117 distinct tests. Unverified references: 9.
The inventory permits one disclosed exception, typing-extensions (PSF-2.0) in the Python mock. Client approval is still required.

## First screen

Chromium 161.0.8219.4, darwin Apple M5 Pro, CPU slowed by a factor of four. 5 cold loads per language and network. Times are median / slowest in milliseconds.
The limit is 2000 ms for largest contentful paint on both networks and readiness on Fast 4G.

| Language and network | First content | Largest content | Ready | Transfer |
|---|---|---|---|---|
| ZH Fast 4G | 240 / 388 | 240 / 388 | 495 / 562 | 97.6 KB |
| EN Fast 4G | 224 / 228 | 224 / 228 | 492 / 496 | 97.2 KB |
| ZH Slow 4G | 664 / 672 | 664 / 672 | 1741 / 1742 | 97.6 KB |
| EN Slow 4G | 644 / 660 | 644 / 660 | 1738 / 1739 | 97.2 KB |

Local measurements exclude public DNS and TLS setup. Repeat on real mobile networks after deployment.

Measured offline intervals were Chromium 10.1 s and WebKit 10.1 s.

## Browser checks

| Case | Chromium | WebKit |
|---|---|---|
| booking · Free the old time and update the confirmation after a time change | Pass 2.5 s | Pass 2.8 s |
| booking · Switch to a different station when rescheduling | Pass 2.5 s | Pass 2.8 s |
| booking · Confirm cancellation, release capacity and allow another booking | Pass 2.8 s | Pass 3.1 s |
| booking · Deduplicate a double tap on the booking button | Pass 2.0 s | Pass 2.3 s |
| booking · Recover the same booking after losing a successful reply | Pass 2.7 s | Pass 3.1 s |
| booking · Explain a newly full time slot and refresh the alternatives | Pass 3.1 s | Pass 3.6 s |
| booking · Require a time before submitting a booking | Pass 1.8 s | Pass 2.4 s |
| booking · Block direct booking until all seven answers are complete | Pass 1.2 s | Pass 1.3 s |
| booking · Retry station loading or change areas and ask staff if none are available | Pass 2.3 s | Pass 2.1 s |
| buttons · Keep the chat intact across navigation | Pass 1.0 s | Pass 1.5 s |
| buttons · Open missing fields and data controls from My info | Pass 1.9 s | Pass 2.9 s |
| buttons · Check directions, relay number, copy address and interview buttons | Pass 1.8 s | Pass 3.2 s |
| consent · Require agreement and redirect protected links to the notice | Pass 0.2 s | Pass 0.6 s |
| consent · Block submission after unchecking consent | Pass 0.3 s | Pass 0.7 s |
| consent · Fit the five privacy disclosures on one screen | Pass 0.5 s | Pass 1.5 s |
| consent · Match notice version, time and channel across screen, request and server | Pass 0.6 s | Pass 1.4 s |
| consent · Allow a call after declining without collecting data | Pass 0.3 s | Pass 0.9 s |
| consent · Use direct for missing or invalid channel codes | Pass 0.5 s | Pass 1.2 s |
| consent · Reject an outdated consent version | Pass 0.3 s | Pass 1.0 s |
| consent · Retry an offline start with the original consent time | Pass 2.4 s | Pass 3.1 s |
| consent · Show the AI notice, consent and hotline when JavaScript is disabled | Pass 0.2 s | Pass 0.8 s |
| errors · Preserve the message and offer manual retry after service failures | Pass 4.1 s | Pass 4.9 s |
| errors · Explain expired access, clear local records and allow a new application | Pass 0.7 s | Pass 1.4 s |
| errors · Remove ID, bank card and phone numbers before storage or transmission | Pass 0.8 s | Pass 1.4 s |
| errors · Clarify unknown answers and render unusual input as plain text | Pass 1.1 s | Pass 1.8 s |
| errors · Ignore double taps on quick answers | Pass 0.9 s | Pass 1.4 s |
| errors · Create only one session after repeated start taps | Pass 0.5 s | Pass 0.9 s |
| errors · Recover from a corrupt local record | Pass 0.3 s | Pass 1.0 s |
| errors · Warn about disabled storage and allow registration | Pass 0.6 s | Pass 0.9 s |
| errors · Send security headers and avoid caching API data | Pass 0.2 s | Pass 0.6 s |
| errors · Apply, book and withdraw over local HTTP with voice fallback | Pass 1.9 s | Pass 2.8 s |
| journey · Cite sources for six common questions without promising earnings | Pass 1.7 s | Pass 2.4 s |
| journey · Accept multiple answers and spoken Chinese numerals | Pass 0.7 s | Pass 1.2 s |
| journey · Refer unsupported policy questions to staff | Pass 0.7 s | Pass 1.6 s |
| journey · Reach a person and leave a callback number from any screen | Pass 1.1 s | Pass 1.9 s |
| journey · Stop respectfully for minors and offer immediate erasure | Pass 0.9 s | Pass 1.6 s |
| journey · System browser simulation from channel and consent to interview confirmation | Pass 2.6 s | Pass 3.8 s |
| journey · WeChat user agent simulation from channel and consent to interview confirmation | Pass 2.1 s | Pass 3.3 s |
| languages · Chinese is the default. Both languages keep the channel, consent version, session and answers | Pass 1.2 s | Pass 2.1 s |
| languages · Switching languages warns about unsent data in both languages without saving a draft | Pass 0.8 s | Pass 1.5 s |
| languages · English consent fits one screen and requires explicit agreement | Pass 0.4 s | Pass 1.0 s |
| languages · English chat, cited policies, booking, correction, export and erasure | Pass 3.6 s | Pass 5.0 s |
| languages · English application stops on the age check and offers immediate erasure | Pass 1.0 s | Pass 1.6 s |
| languages · Offline in English › English shell reloads offline and retries a pending answer only once | Pass 11.1 s | Pass 12.3 s |
| layout · Chinese 375px 100%, 27 screens with AI notice and no clipping | Pass 5.5 s | Pass 7.0 s |
| layout · English 375px 100%, 27 screens with AI notice and no clipping | Pass 5.8 s | Pass 7.4 s |
| layout · Chinese 375px 150% page zoom, 27 screens with AI notice and no clipping | Pass 5.8 s | Pass 6.8 s |
| layout · English 375px 150% zoom, 27 screens with AI notice and no clipping | Pass 5.8 s | Pass 6.9 s |
| layout · Chinese 375px 150% system text, 27 screens with AI notice and no clipping | Pass 6.2 s | Pass 7.5 s |
| layout · English 375px 150% system text, 27 screens with AI notice and no clipping | Pass 5.7 s | Pass 7.9 s |
| layout · Chinese 375px 150% simulated WeChat text, 27 screens with AI notice and no clipping | Pass 6.0 s | Pass 7.4 s |
| layout · English 375px 150% WeChat text, 27 screens with AI notice and no clipping | Pass 5.9 s | Pass 9.5 s |
| layout · Chinese 390px 100%, 27 screens with AI notice and no clipping | Pass 5.7 s | Pass 11.6 s |
| layout · English 390px 100%, 27 screens with AI notice and no clipping | Pass 5.9 s | Pass 13.3 s |
| layout · Chinese 390px 150% page zoom, 27 screens with AI notice and no clipping | Pass 5.8 s | Pass 10.3 s |
| layout · English 390px 150% zoom, 27 screens with AI notice and no clipping | Pass 5.9 s | Pass 11.1 s |
| layout · Chinese 390px 150% system text, 27 screens with AI notice and no clipping | Pass 6.5 s | Pass 15.2 s |
| layout · English 390px 150% system text, 27 screens with AI notice and no clipping | Pass 6.4 s | Pass 16.6 s |
| layout · Chinese 390px 150% simulated WeChat text, 27 screens with AI notice and no clipping | Pass 6.1 s | Pass 15.2 s |
| layout · English 390px 150% WeChat text, 27 screens with AI notice and no clipping | Pass 6.4 s | Pass 22.3 s |
| layout · Chinese 414px 100%, 27 screens with AI notice and no clipping | Pass 5.7 s | Pass 19.7 s |
| layout · English 414px 100%, 27 screens with AI notice and no clipping | Pass 5.7 s | Pass 20.7 s |
| layout · Chinese 414px 150% page zoom, 27 screens with AI notice and no clipping | Pass 5.8 s | Pass 16.0 s |
| layout · English 414px 150% zoom, 27 screens with AI notice and no clipping | Pass 5.8 s | Pass 17.3 s |
| layout · Chinese 414px 150% system text, 27 screens with AI notice and no clipping | Pass 6.4 s | Fail 947.9 s |
| layout · English 414px 150% system text, 27 screens with AI notice and no clipping | Pass 6.7 s | Fail 944.9 s |
| layout · Chinese 414px 150% simulated WeChat text, 27 screens with AI notice and no clipping | Pass 6.1 s | Fail 944.4 s |
| layout · English 414px 150% WeChat text, 27 screens with AI notice and no clipping | Pass 6.5 s | Fail 943.1 s |
| layout · Chinese 375px 112% system text, 27 screens with AI notice and no clipping | Pass 6.2 s | Fail 934.4 s |
| layout · English 375px 112% system text, 27 screens with AI notice and no clipping | Pass 5.7 s | Fail 933.9 s |
| layout · Chinese 375px 124% system text, 27 screens with AI notice and no clipping | Pass 6.2 s | Fail 933.3 s |
| layout · English 375px 124% system text, 27 screens with AI notice and no clipping | Pass 6.1 s | Fail 932.2 s |
| layout · Chinese 375px 135% system text, 27 screens with AI notice and no clipping | Pass 6.3 s | Fail 929.5 s |
| layout · English 375px 135% system text, 27 screens with AI notice and no clipping | Pass 5.8 s | Pass 6.4 s |
| layout · Keep consent reachable with a scroll hint at 150% page zoom | Pass 2.1 s | Pass 2.8 s |
| layout · Keep consent reachable at 150% system text | Pass 2.7 s | Pass 2.9 s |
| layout · Keep consent reachable at 150% simulated WeChat text | Pass 2.2 s | Pass 3.0 s |
| layout · Indicate more chat below without disrupting manual scrolling | Pass 1.2 s | Pass 2.0 s |
| layout · Adjust to increased text size after opening | Pass 0.3 s | Pass 0.9 s |
| layout · Preserve the layout during pinch zoom | Pass 0.2 s | Pass 0.8 s |
| layout · Detect deliberately broken layouts in the layout validator | Pass 0.4 s | Pass 1.2 s |
| layout · Keep content through rotation at 667×375 | Pass 1.7 s | Pass 2.6 s |
| layout · Keep content through rotation at 844×390 | Pass 1.7 s | Pass 2.5 s |
| layout · Keep content through rotation at 896×414 | Pass 1.7 s | Pass 2.3 s |
| layout · Keep the AI notice, question and input visible with the Android keyboard | Pass 0.9 s | Pass 1.4 s |
| layout · Track the visible area when the iOS keyboard pushes the page up | Pass 0.6 s | Pass 0.9 s |
| layout · Handle a single tap while the iOS keyboard moves the page | Pass 1.0 s | Pass 1.3 s |
| layout · Handle a single tap while the Android keyboard resizes the page | Pass 1.0 s | Pass 1.2 s |
| layout · Center the mobile frame on desktop | Pass 0.2 s | Pass 0.5 s |
| offline · Recover a lost reply without duplicating its recorded message | Pass 16.3 s | Pass 16.4 s |
| offline · Send queued offline answers in order | Pass 1.1 s | Pass 1.2 s |
| offline · Handle a captive portal as offline without losing answers | Pass 1.9 s | Pass 2.1 s |
| offline · Explain a slow response while waiting | Pass 7.7 s | Pass 8.0 s |
| offline · Report offline booking, correction and deletion failures and allow retry | Pass 7.0 s | Pass 7.2 s |
| offline · Recover the session, messages and progress after 10 seconds offline and send once | Pass 11.3 s | Pass 11.5 s |
| offline · Reload or reopen while offline and continue after reconnection | Pass 10.9 s | Pass 11.0 s |
| offline · Cache only after consent, clear on withdrawal and repopulate on a new application | Pass 1.7 s | Pass 1.9 s |
| offline · Repair a missing offline page | Pass 0.7 s | Pass 1.0 s |
| rights · Show seven fields, masked name, booking, consent and retention | Pass 1.6 s | Pass 1.7 s |
| rights · Correct all seven fields on the server and in the UI | Pass 2.5 s | Pass 2.4 s |
| rights · Explain invalid corrections and keep the original value | Pass 1.4 s | Pass 1.6 s |
| rights · Download a complete phone-readable copy | Pass 1.7 s | Pass 1.8 s |
| rights · Erase the record, invalidate the token and clear storage across tabs | Pass 2.2 s | Pass 2.4 s |
| rights · Create a fresh session after withdrawal | Pass 1.2 s | Pass 1.2 s |
| rights · Offer copy and download instructions in simulated WeChat | Pass 0.8 s | Pass 0.9 s |
| rights · Report a failed deletion honestly and allow retry or a call | Pass 2.6 s | Pass 2.6 s |
| voice · English voice input labels the mock transcript before the applicant sends it | Pass 3.3 s | Pass 3.3 s |
| voice · Record, transcribe in the mock, review and send | Pass 3.4 s | Pass 3.5 s |
| voice · Show typing fallback for NotAllowedError | Pass 0.7 s | Pass 0.8 s |
| voice · Show typing fallback for NotFoundError | Pass 0.7 s | Pass 0.8 s |
| voice · Allow time to respond to microphone permission | Pass 0.7 s | Pass 0.8 s |
| voice · Offer typing when recording is unsupported | Pass 0.5 s | Pass 0.7 s |
| voice · Preserve progress after failed recognition | Pass 0.8 s | Pass 1.0 s |
| voice · Preserve progress after a speech service error | Pass 0.8 s | Pass 1.0 s |
| voice · Preserve progress when voice input goes offline | Pass 0.8 s | Pass 1.7 s |
| voice · Discard a recording without uploading it | Pass 0.7 s | Pass 1.3 s |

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
