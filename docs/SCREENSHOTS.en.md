# English screenshots

[中文截图](SCREENSHOTS.md) · [Acceptance criteria](ACCEPTANCE.en.md) · [English README](../README.en.md)

The test suite captures these screens using synthetic data. Each image combines scaled browser screenshots. The Chromium and WebKit runs emulate Android Chrome and iPhone Safari. The Safari run uses an iOS Simulator. No physical phone was used.

The layout and journey galleries use the [5b6c4a0](https://github.com/QianMo0729/rider-apply-h5/commit/5b6c4a0) Docker run. The two WebKit voice screenshots numbered 50 and 51 come from macOS on the same revision. Core Graphics arranged the captured screens into contact sheets. The separate iOS Simulator gallery uses [earlier bilingual builds](evidence/ios/RESULT.en.md).

## Consent, conversation, policy, stations, confirmation and self-service

![Six screens from the English application](evidence/cover-en.jpg)

The [Chinese gallery](SCREENSHOTS.md) also includes the main journey, offline states, microphone errors, landscape layouts and the keyboard.

## Three viewport widths and four scaling settings

Each link opens a sheet with 27 screens. The layout checks run before capture. They look for overflow, overlap, clipping, touch target size, contrast and a visible AI notice. WeChat text scaling is simulated.

| Width | Default | 150% page zoom | 150% system text | 150% WeChat text |
|---|---|---|---|---|
| 375 px | [WebKit](evidence/screens/en/webkit-375-100.jpg) / [Chromium](evidence/screens/en/chromium-375-100.jpg) | [WebKit](evidence/screens/en/webkit-375-150-zoom.jpg) / [Chromium](evidence/screens/en/chromium-375-150-zoom.jpg) | [WebKit](evidence/screens/en/webkit-375-150-font.jpg) / [Chromium](evidence/screens/en/chromium-375-150-font.jpg) | [WebKit](evidence/screens/en/webkit-375-150-wechat.jpg) / [Chromium](evidence/screens/en/chromium-375-150-wechat.jpg) |
| 390 px | [WebKit](evidence/screens/en/webkit-390-100.jpg) / [Chromium](evidence/screens/en/chromium-390-100.jpg) | [WebKit](evidence/screens/en/webkit-390-150-zoom.jpg) / [Chromium](evidence/screens/en/chromium-390-150-zoom.jpg) | [WebKit](evidence/screens/en/webkit-390-150-font.jpg) / [Chromium](evidence/screens/en/chromium-390-150-font.jpg) | [WebKit](evidence/screens/en/webkit-390-150-wechat.jpg) / [Chromium](evidence/screens/en/chromium-390-150-wechat.jpg) |
| 414 px | [WebKit](evidence/screens/en/webkit-414-100.jpg) / [Chromium](evidence/screens/en/chromium-414-100.jpg) | [WebKit](evidence/screens/en/webkit-414-150-zoom.jpg) / [Chromium](evidence/screens/en/chromium-414-150-zoom.jpg) | [WebKit](evidence/screens/en/webkit-414-150-font.jpg) / [Chromium](evidence/screens/en/chromium-414-150-font.jpg) | [WebKit](evidence/screens/en/webkit-414-150-wechat.jpg) / [Chromium](evidence/screens/en/chromium-414-150-wechat.jpg) |

Additional 112%, 124% and 135% iPhone text settings are exercised by the automated checks. Original PNGs stay in the local `reports/screenshots/` directory. Run `npm run evidence -- macos` after the full local suite to regenerate both galleries.

## Safari on iOS Simulator

[English simulator results](evidence/ios/RESULT.en.md)

![English Safari journey in the iOS Simulator](evidence/ios/safari-en.jpg)

The [combined simulator gallery](evidence/ios/safari.jpg) includes system controls such as the keyboard, year picker, file download and microphone permission dialog. The 40, 50, 60 and 70 series cover normal text, Safari page zoom, simulated WeChat text scaling and the iOS text-size setting respectively.
