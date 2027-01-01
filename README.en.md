# Rider application H5

[中文版](README.md) · [ClawHunt #1807](https://clawhunt.store/p/1807) · Task 2 of 5

[Video and step-by-step checks](docs/evidence/walkthrough/README.en.md) · [317 local tests](docs/evidence/macos/TEST_REPORT.en.md) · [Screenshots at three widths and large text](docs/SCREENSHOTS.en.md)

An applicant opens a poster link, reviews the privacy notice, answers seven questions, asks about the job and books an interview. They can speak to a recruiter, correct their details, get a copy of their information or withdraw consent and delete the application.

Chinese is the default. Open **English** in the top bar or visit `/en/`. Both pages keep the original poster channel and use the same application session. Existing messages stay in the language in which they were sent. Switching changes the interface, the quick replies and subsequent assistant responses. The app warns before discarding unsent text or voice input. Cancel the switch to keep a draft.

![English application from consent to interview and self-service](docs/evidence/cover-en.jpg)

## Run with Docker Compose

From a fresh checkout with Docker and the Compose plugin installed, run

```sh
git clone https://github.com/QianMo0729/rider-apply-h5.git
cd rider-apply-h5
docker compose up
```

| Page | Chinese (default) | English |
|---|---|---|
| Rider application | [Start](http://localhost:8080/?source_channel=poster_metro_01) | [Start](http://localhost:8080/en/?source_channel=poster_metro_01) |
| Channel links and QR codes | [Posters](http://localhost:8000/) | [Posters](http://localhost:8000/en/) |
| Interactive API reference | [Swagger UI](http://localhost:8000/docs) | [Swagger UI](http://localhost:8000/en/docs) |
| API schema | [OpenAPI](docs/openapi.json) | [OpenAPI](docs/openapi.en.json) |

**Try the English flow.** Agree to the notice. Type `Alex` and select May 1991. Choose East Lake, Full-time, Yes, Now and 1 to 3 years. Ask `Is there a deposit?` to see the source and disclaimer. Choose a station and a time, then confirm the interview. Open **My info** to edit, download or delete the application. Use synthetic data only.

On a phone connected to the same network, replace `localhost` on the poster page with the computer’s LAN address and scan a code. Mobile browsers normally block microphone access and service workers over plain LAN HTTP. Use HTTPS to test both capabilities.

If registry downloads are slow, use the optional mirrors below. The dependency lock files still enforce package hashes.

```sh
docker compose --profile test build \
  --build-arg NPM_REGISTRY=https://registry.npmmirror.com/ \
  --build-arg PIP_INDEX_URL=https://mirrors.aliyun.com/pypi/simple/
docker compose up
```

Omit `--profile test` to skip the browser image. See [Dockerfile](Dockerfile) for optional base-image arguments.

### Check the handoff to recruiting

Submit a name, birth month and job preference in one message and check for 3/7. Ask about deposits, then ask a question with no policy source. Finish the remaining four fields and repeat a booking request as if the first reply went missing. The check expects one completed application, one request for human help and one booking. It then withdraws that test application.

With the default local demo running, open a second terminal in the same directory. This check uses Docker Compose alone and downloads the test image on first use.

```sh
docker compose run --rm tests node docs/check-demo.mjs --handoff --en
```

See the [recorded English output](docs/evidence/handoff/en.log) and [Chinese output](docs/evidence/handoff/zh.log). This verifies the mock data available for handoff. Receipt by the production dashboard requires integration with the other services.

### Verify consent and withdrawal

| Action | Expected result | Playwright checks |
|---|---|---|
| Try starting without agreement, then after unchecking the box. Try **Decline and call us**. | The application stays locked. Declining offers a telephone link without creating a session or storing applicant data. | [No agreement](tests/e2e/consent.spec.ts#L5-L30) · [Telephone exit](tests/e2e/consent.spec.ts#L79-L89) |
| Open a poster link, agree and start. | The consent request precedes session creation. Its `consent_version`, `consent_at` and `source_channel` match the server record. | [Compare the request and record](tests/e2e/consent.spec.ts#L49-L77) |
| Open one synthetic application in two tabs. Under **My info**, view and correct it, download a copy, then withdraw consent and confirm deletion. | A deletion receipt appears. The other tab expires. Back and Reload no longer show the data. Browser storage and offline caches are empty. The old token returns `401 session_revoked`. | [Deletion across tabs](tests/e2e/rights.spec.ts#L118-L154) · [Offline cache](tests/e2e/offline.spec.ts#L64-L85) |

Find `consent` and `rights` in the [browser results](docs/TEST_REPORT.en.md#browser-checks) to compare the outcomes in both engines.

## Run the checks

```sh
docker compose run --rm tests
```

The test service writes both `reports/TEST_REPORT.md` and `reports/TEST_REPORT.en.md`, raw logs and screenshots. The initial browser image download is roughly 1 GB. Linux WebKit lacks recording support. Recording checks skipped on that engine are listed in the report.

For a local run with Node 24 and Python 3.12, use

```sh
npm ci
npx playwright install chromium webkit
npm run test:en
```

`npm test` runs the same suite with Chinese progress messages. Set `PYTHON` to the Python 3.12 executable if necessary. Set `PIP_INDEX_URL` to use a Python mirror. On macOS with Xcode and an iOS Simulator runtime, `npm run test:ios` runs Safari in a temporary simulator. Use `REPORT_LANG=en` for English command output, for example `REPORT_LANG=en npm run test:ios` or `REPORT_LANG=en npm run licenses`.

On a busy machine, use `H5_TEST_WORKERS=3 npm run test:en` to limit concurrent browsers. With Compose, use `docker compose run --rm -e H5_TEST_WORKERS=2 tests`. The test set, timeouts and performance thresholds stay the same.

## Evidence and documentation

All 317 checks passed on [macOS](docs/evidence/macos/TEST_REPORT.en.md) with no skips. [Docker](docs/TEST_REPORT.en.md) passed 311 with zero failures. The six recording checks skipped on Linux WebKit passed on macOS WebKit. See the [browser comparison](docs/evidence/browser-results.json) and [verification record](docs/VERIFICATION.en.md) for the environments and the earlier timeouts.

| What to check | English | 中文 |
|---|---|---|
| Acceptance criteria and on-device checklist | [Checklist](docs/ACCEPTANCE.en.md) | [逐条验收](docs/ACCEPTANCE.md) |
| Reproduction steps and observed results | [Verification](docs/VERIFICATION.en.md) | [验证记录](docs/VERIFICATION.md) |
| Container run | [Docker report](docs/TEST_REPORT.en.md) | [容器报告](docs/TEST_REPORT.md) |
| Local browser run | [macOS report](docs/evidence/macos/TEST_REPORT.en.md) | [本机报告](docs/evidence/macos/TEST_REPORT.md) |
| Safari in the iOS Simulator | [Safari results](docs/evidence/ios/RESULT.en.md) | [模拟器结果](docs/evidence/ios/RESULT.md) |
| Screenshots at each width and scale | [Gallery](docs/SCREENSHOTS.en.md) | [截图](docs/SCREENSHOTS.md) |
| Service and configuration guide | [Integration](docs/INTEGRATION.en.md) | [对接说明](docs/INTEGRATION.md) |
| Source tree and maintenance | [Project structure](docs/STRUCTURE.en.md) | [项目结构](docs/STRUCTURE.md) |
| Pinned packages and licenses | [Dependencies](docs/DEPENDENCIES.en.md) | [依赖清单](docs/DEPENDENCIES.md) |

For a quick check with the local Docker demo running, use `node docs/check-demo.mjs --en` with Node 24. The [example](docs/check-demo.mjs) creates a synthetic application, validates the policy response and booking, then withdraws its own consent. It needs no npm packages.

## Scope and integration

- The H5 uses React, TypeScript and esbuild. The FastAPI mock implements the Task 1, 3 and 5 interfaces used by the application. It uses synthetic records, in-memory state and rules. Restarting the mock clears its data.
- The client records audio and uploads it. The mock returns a labeled sample transcript. A live speech service still needs to be connected.
- Results cover emulated browsers and the iOS simulator. Physical phones, a real Android system and the WeChat client remain unverified. The optional mini program is outside this delivery.
- The FastAPI mock requires `typing-extensions` under PSF-2.0. This needs client approval. Read the [dependency inventory and scope](docs/DEPENDENCIES.en.md).
- Final service integration depends on agreement with Tasks 1, 3 and 5. The API schema marks proposed routes with `x-contract: extension`.
