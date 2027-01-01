# Verification record

[中文版](VERIFICATION.md) · [Acceptance checklist](ACCEPTANCE.en.md) · [Screenshot gallery](SCREENSHOTS.en.md)

The full Docker rerun and handoff check use [60afaa0](https://github.com/QianMo0729/rider-apply-h5/commit/60afaa0). The macOS suite and [recordings](evidence/walkthrough/README.en.md) use [35a24d0](https://github.com/QianMo0729/rider-apply-h5/commit/35a24d0). These revisions differ only in documentation, archived evidence and demo checks. The screenshot galleries and service outage check use [5b6c4a0](https://github.com/QianMo0729/rider-apply-h5/commit/5b6c4a0). All three share the same application, mock, build logic and browser assertions. Section 5 identifies the iOS Simulator builds.

All applicant data, stations, phone numbers, conversations and audio inputs are synthetic. No production backend, physical phone, Android OS or WeChat client was used.

## 1. Start from a clean source tree

```sh
git clone https://github.com/QianMo0729/rider-apply-h5.git
cd rider-apply-h5
docker compose up --build -d --wait
curl -fsS http://localhost:8080/healthz
curl -fsS http://localhost:8000/healthz
```

Both services should be healthy. A clean Git export built in an isolated Docker environment with the default npm and PyPI registries. A second build with the mirrors in the [README](../README.en.md) also started successfully. The host port pairs were 18088/18089 and 18087/18086 during verification. Commands here use the published defaults of 8080/8000.

| Check | Observed |
|---|---|
| `/?source_channel=poster_metro_01` and `/en/?source_channel=poster_metro_01` | HTTP 200 on both, with Chinese at the root and English directly accessible |
| Mock `/`, `/en/`, `/docs`, `/en/docs` and `/en/openapi.json` | Both poster pages, both interactive references and the English schema were accessible |
| `/index.template.html` and `/en/index.template.html` | HTTP 404 for both configuration templates |

A check of the short URL `/en?source_channel=poster_metro_01` exposed an absolute redirect that dropped the public port. After the fix, nginx returned a relative `302 Location: /en/?source_channel=poster_metro_01`. Following that redirect retained the original port and returned 200. A separate container also verified independent company names and opening hours for each language with the shared `VOICE=off` setting.

A clean export of [60afaa0](https://github.com/QianMo0729/rider-apply-h5/commit/60afaa0) ran on Docker 29.5.2 and Compose 5.8.1 with the default application settings. The host bound the H5 and mock to loopback ports 18438 and 18439. Both services reported `healthy`. The Docker suite finished in 598 seconds with exit code zero. An anonymous clone of the same revision reproduced the handoff checks in both languages in section 4.

## 2. Automated checks

Keep the services running for the first command. The following two commands are alternative local checks after installing the [development prerequisites](../README.en.md).

```sh
docker compose run --rm tests
npm test
npm run test:en
```

| Environment | Passed | Failed | Skipped | Evidence |
|---|---:|---:|---:|---|
| Docker, nginx and FastAPI mock | 311 | 0 | 6 | [Container report](TEST_REPORT.en.md) · [Logs](evidence/docker/logs) |
| macOS, Node 24.21.0 and Python 3.12.14, built assets served locally | 317 | 0 | 0 | [Local report](evidence/macos/TEST_REPORT.en.md) · [Logs](evidence/macos/logs) |
| iPhone 17e simulator, iOS 27.0, earlier bilingual build | 8 | 1 | 0 | [Initial run](evidence/ios/RESULT.en.md) |
| Same simulator environment, 150% page zoom only | 1 | 0 | 0 | [Rerun notes](evidence/ios/RESULT.en.md) · [Screenshots](evidence/ios/safari.jpg) |

Docker ran a suite of 42 unit checks, 42 contract checks, 232 browser cases and one performance test. All 117 distinct tests referenced in the acceptance checklist had passing evidence in Docker. Linux WebKit lacks the recording capabilities needed for six checks. All six passed in WebKit on macOS.

A fresh source export reused the installed, pinned dependencies on the Mac. Both servers listened on loopback. `H5_TEST_WORKERS=3 npm run test:en` passed 317 checks in 247 seconds with no retries or changes to tests or time limits. `npm test` runs the same checks. The [previous Mac report](https://github.com/QianMo0729/rider-apply-h5/blob/35a24d071a3bac2410333412387013f951c017b5/docs/evidence/macos/TEST_REPORT.en.md) preserves nine layout failures during host sleep. Those nine passed in the current full run and in Docker. The table below compares the latest complete report for each environment.

### Compare individual browser results

The [individual results](evidence/browser-results.json) match each Playwright test ID and browser project and verify the file and full title. Each row preserves the original title, an English description, both outcomes and their durations. All 232 cases passed in at least one environment.

| Docker | macOS | Browser cases |
|---|---|---:|
| Passed | Passed | 226 |
| Skipped | Passed | 6 |

To repeat the comparison, save the `reports/` directory from each full run separately and run the command below. The [comparison script](compare-browsers.mjs) exits with a nonzero status for unmatched cases or cases without a pass in either environment.

```sh
node docs/compare-browsers.mjs docker-reports mac-reports > browser-results.json
```

### Audio capture and speech recognition

Tests use generated audio, exercise the application’s recording and upload code, and receive a labeled mock transcript.

During an earlier rerun, the Mac slept and the Web Audio test source produced only file headers. The mock rejected four uploads under 800 bytes. Network and layout checks also timed out during earlier sleep intervals. Chromium tests now use a silent sink and WebKit tests use a simulated microphone in the bundled Playwright browser. Both languages check the actual upload's `Content-Length` and the recognition result. The app recorder and server limit are unchanged.

The [inventory](DEPENDENCIES.en.md) covers 80 packages. The FastAPI mock requires `typing-extensions` (PSF-2.0). The client still needs to approve that exception.

### Stable controls at large text sizes

In the older build, removing the scrolling hint shifted the confirmation controls by 51 CSS pixels on the 390 px English and 414 px Chinese screens with 150% WeChat-like text. On one simulated tap, a request to keep the interview instead cancelled the synthetic booking. The hint now changes to **Back to top** in the same row.

The [layout checks](../tests/e2e/layout.spec.ts) measure the center of **Keep interview** and **Keep my data** before and after the scroll control updates. Whenever the cue is present on a scrolling page, the original tap point must still hit the same control and vertical movement must be within one CSS pixel. The tests check the server record and reject a cancellation or withdrawal request on the keep path. They separately confirm that deliberate cancellation and deletion still work.

### Two error cases

The contract tests cover a birth date correction that places the applicant below age 18. An earlier build replied in Chinese to an English request. The corrected response returns 409 `minor_not_eligible` in English with the age requirement and the 24-hour deletion period.

One [additional mock test](https://github.com/QianMo0729/rider-apply-h5/blob/main/mock/tests/test_errors.py) runs separately from the 317 checks. After `npm test` or `npm run test:en` installs the local Python dependencies, run this command from the project root. Only an isolated in-process test app raises the synthetic error. The demo server exposes no such route.

```sh
(cd mock && .venv/bin/python -m unittest discover -s tests)
```

The test passed. An unexpected exception used to lose the language setting. The corrected 500 response uses the requested language, defaults to Chinese, includes `Content-Language` and `Vary: Accept-Language`, and omits the internal diagnostic.

### First screen in both languages

Chromium throttled the network and ran with a 4× CPU slowdown. Each combination had five cold starts. Values from the [local measurements](evidence/macos/performance.json) are median / slowest in milliseconds. See also the [container measurements](evidence/docker/performance.json).

| Language and network | First content | Largest content | Ready |
|---|---|---|---|
| Chinese Fast 4G | 224 / 292 | 224 / 292 | 483 / 529 |
| English Fast 4G | 232 / 236 | 232 / 236 | 487 / 490 |
| Chinese Slow 4G | 628 / 632 | 648 / 648 | 1722 / 1726 |
| English Slow 4G | 628 / 632 | 628 / 632 | 1722 / 1727 |

The slowest largest contentful paint must be within two seconds on both networks, as must the slowest readiness time on Fast 4G. In the Docker rerun the slowest largest contentful paint was 664 ms across both profiles. On Slow 4G the slowest readiness times were 1,733 ms in Chinese and 1,741 ms in English. Both environments exclude public DNS, TLS and carrier networks. Repeat on real phones after deployment.

## 3. Stop the H5 for twelve seconds

Keep the mock running. Open the Chinese and English application in both Chromium and WebKit with separate channel IDs. Accept the notice, enter a synthetic name and `1991-05` and check that progress is 2/7.

```sh
docker compose stop h5
# Send East Lake or 东湖街道 in the browser. Leave the H5 stopped for at least twelve seconds.
docker compose start h5
```

The measured gap between the stop completing and the start command was 12.002 seconds. All four sessions displayed the pending message at 2/7. The mock export contained zero copies of the pending area during the outage. After restart, all four sessions reached 3/7 with the same session ID, name, birth month and year, and channel. The server held exactly one copy of each pending area. Stopping the mock would clear its in-memory state, so only the H5 was stopped.

## 4. Test the API through nginx

Run the [standalone example](check-demo.mjs) with Node 24 against the local Docker demo. No npm packages are needed. Each run creates its own mock namespace and withdraws only its own synthetic application. Use a disposable local demo with the default mock services.

```sh
node docs/check-demo.mjs
node docs/check-demo.mjs --en
```

| Input or action | Expected and observed in both languages |
|---|---|
| Create a session without consent | 403 `consent_required` with a localized explanation |
| Accept the notice and submit `My name is Alex, May 1991, full-time` or the Chinese equivalent | 3/7, matching channel, notice version and consent time |
| Ask about a deposit, then ask who owns the company | First reply cites v2.0, second returns `handoff`, progress stays at 3/7 |
| Answer area, e-bike, start date and experience | 4/7, 5/7, 6/7 and 7/7 |
| View the profile and try to reveal a token as the applicant | Masked name `A**` or `王**`, detokenization denied with 403 |
| Book the nearest station | East Lake Station with status `booked` |
| Withdraw consent and request the profile again | Deletion receipt, then 401 `session_revoked` for the old credential |

An anonymous clone of the public Docker revision reused locally installed, pinned dependencies and ran `API_ORIGIN=http://localhost:8080 CONTRACT_REAL=1 npm run test:contract` through nginx against the local mock. The [proxy checks](evidence/handoff/proxy-contract.log) passed 37 with zero failures and five mock-only skips. The command shows the default H5 port. This run used loopback port 18438. Live services still need the [integration checks](INTEGRATION.en.md).

### Check one lead, the handoff request and booking deduplication

Use the default local mock. Compose builds the test image on first use. To refresh an existing image after an update, run `docker compose --profile test build tests`.

```sh
docker compose run --rm tests node docs/check-demo.mjs --handoff --en
```

The check used Docker 29.5.2 and Compose 5.8.1 with default application settings. The host published the H5 and mock on loopback ports 18438 and 18439. Both languages exited with zero. The corresponding local Node 24 commands gave byte-identical stdout for each language.

| Action | API or event assertion |
|---|---|
| Open a session after consent | One `candidate.created` with channel `poster_metro_01` |
| Give three fields, ask two questions, then complete four fields | Progress goes through 3, 3, 3, 4, 5, 6, 7. Each field changes once. One `candidate.completed` |
| Ask about something with no policy source | One `handoff.requested` with reason `no_policy_source`. No raw name or session token in the events |
| Retry with the same `Idempotency-Key` | Same applicant, booking ID, station and time. Only one `booking.created` |
| Fetch the profile after withdrawal | `401 session_revoked` |

Inspect the [English stdout](evidence/handoff/en.log), [Chinese stdout](evidence/handoff/zh.log) and [assertions](check-demo.mjs). The script queries the test-only `/mock/events` endpoint for its own synthetic candidate. It contacts no production dashboard or recruiter. This check is separate from the 317 tests.

## 5. Safari in the iOS Simulator

Install Xcode and an iOS runtime on a Mac, then run `npm run test:ios`. The script creates a temporary simulator, drives the system Safari and removes that device afterwards. The English test switches from the Chinese entry, answers seven questions, asks about policy, books an interview, views the application and deletes it. The Chinese tests cover the keyboard, native menus, landscape orientation, downloads, denial of microphone access, offline reopening and enlarged text. The measured outage was 11 seconds. Closing and reopening Safari retained the application and allowed the queued answer to be sent.

The initial run on [c81d8be](https://github.com/QianMo0729/rider-apply-h5/commit/c81d8be) passed eight checks. The 150% page zoom check timed out during a simulated tap while the host slept. It passed separately with `npm run test:ios -- PageZoomTests` on [f00a2c7](https://github.com/QianMo0729/rider-apply-h5/commit/f00a2c7). Those two revisions differ only in the nginx redirect for English links and the corresponding browser test. The simulator used identical application code and test scripts. The screenshots and nine results come from these two runs. Docker covers the later fixes to confirmation button positions and localized errors. A complete simulator run on those later fixes remains unverified.

[English journey](evidence/ios/safari-en.jpg) · [Simulator results](evidence/ios/RESULT.en.md) · [Physical-device checklist](ACCEPTANCE.en.md)

## 6. Preserve a run

The full suite recreates `reports/`. Before starting another run, export the current results with `npm run evidence -- docker`, `npm run evidence -- macos` or `npm run evidence -- ios` as appropriate. The script copies evidence into the documentation tree. Logs retain the languages used by the test tools. The generated reports describe the same cases in Chinese and English. Stop the demo with `docker compose down` when finished.
