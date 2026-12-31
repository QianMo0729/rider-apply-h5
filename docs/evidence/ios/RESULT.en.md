# Safari in the iOS Simulator

[中文版](RESULT.md)

Nine checks passed across two runs in the iPhone 17e simulator using Safari on iOS 27.0. No physical phone or WeChat client was used.

The first run used `npm run test:ios` at revision [c81d8be](https://github.com/QianMo0729/rider-apply-h5/commit/c81d8be). Eight checks passed. Xcode timed out while synthesizing a touch event during the 150% page zoom test (956 s). The host slept during that run.

The failed check passed separately with `npm run test:ios -- PageZoomTests` at [f00a2c7](https://github.com/QianMo0729/rider-apply-h5/commit/f00a2c7). The app, mock, simulator scripts and Swift tests remained identical. The recorded durations include host sleep. Only the page zoom row and screenshots 50–57 come from that rerun.

| Run | Report time (UTC+8) | Outcome |
|---|---|---|
| All tests | 2026-12-31 22:57:04 | 8 passed, 1 Xcode timeout |
| Page zoom | 2026-12-31 23:39:09 | 1 passed |

## Results by check

| Suite | Check | Result | Duration |
|---|---|---|---|
| EnglishTests | Switch to English, complete all seven fields, ask about policy, book an interview, view data and delete it | Pass | 71 s |
| JourneyTests | Poster, consent, seven fields, cited policy, station, booking and confirmation, including the keyboard, year menu and rotation | Pass | 80 s |
| MicrophoneTests | Deny microphone access, read the explanation and return to typing | Pass | 46 s |
| NormalTextTests | Check for clipping, overlap and overflow throughout the journey at normal size, then rotate | Pass | 62 s |
| OfflineTests | Close and reopen Safari during an outage of at least ten seconds, restore progress and deliver the pending answer | Pass | 42 s |
| PageZoomTests | Repeat layout checks using Safari page zoom at 150% | Pass | 1008 s |
| RightsTests | View, correct, download and erase an application, then reopen to a clean start | Pass | 87 s |
| SystemTextTests | Change text size in iOS Settings while Safari is open, return and check the new 150% layout | Pass | 78 s |
| WeChatTextTests | Repeat at 150% text-only scaling to simulate WeChat. The WeChat app was not used. | Pass | 65 s |

Measured outage of 11 seconds.

[English journey](safari-en.jpg) · [All screenshots](safari.jpg)
