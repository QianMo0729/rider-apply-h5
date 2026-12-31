# 测试报告

[English](TEST_REPORT.en.md)

本文件由测试命令自动生成，数字全部来自当次运行，没有手工修改。

**有失败：308 项通过，9 项失败，0 项跳过，用时 1070 秒**

- 验收表引用的用例这次没有通过或不存在：layout：414px 宽、150%系统字号：27 个画面无溢出、重叠、裁切，AI 标识始终可见
- 验收表引用的用例这次没有通过或不存在：layout：414px 宽、150%微信字号：27 个画面无溢出、重叠、裁切，AI 标识始终可见
- 验收表引用的用例这次没有通过或不存在：layout：375px 宽、112%系统字号：27 个画面无溢出、重叠、裁切，AI 标识始终可见
- 验收表引用的用例这次没有通过或不存在：layout：375px 宽、124%系统字号：27 个画面无溢出、重叠、裁切，AI 标识始终可见
- 验收表引用的用例这次没有通过或不存在：layout：375px 宽、135%系统字号：27 个画面无溢出、重叠、裁切，AI 标识始终可见
- 验收表引用的用例这次没有通过或不存在：layout：English 414px 150% system text, 27 screens with AI notice and no clipping
- 验收表引用的用例这次没有通过或不存在：layout：English 414px 150% WeChat text, 27 screens with AI notice and no clipping
- 验收表引用的用例这次没有通过或不存在：layout：English 375px 112% system text, 27 screens with AI notice and no clipping
- 验收表引用的用例这次没有通过或不存在：layout：English 375px 124% system text, 27 screens with AI notice and no clipping

## 环境

| 项目 | 内容 |
|---|---|
| 时间 | 2027/1/1 02:39:19（北京时间） |
| 运行方式 | `npm run test:en`，被测页面由本地服务提供 |
| 系统 | darwin 27.2.0，Apple M5 Pro，18 核 |
| Node | v24.21.0 |
| 浏览器 | Chromium 161.0.8219.4，WebKit 27.2（Playwright 自带） |
| 代码版本 | 5b6c4a0 |
| 被测地址 | H5 http://localhost:58037，mock http://127.0.0.1:58038 |

**都是模拟环境。** 浏览器是电脑上的 Chromium 和 WebKit，按手机屏幕、触摸和 UA 运行，不是真手机，也不是真微信。

## 各步骤

| 步骤 | 命令 | 结果 | 用时 |
|---|---|---|---|
| 依赖许可证检查 | `node scripts/licenses.mjs` | ✓ | 0 秒 |
| 构建和体积预算 | `node scripts/build.mjs` | ✓ | 0.1 秒 |
| 类型检查（测试代码） | `node node_modules/typescript/bin/tsc --noEmit -p tests` | ✓ | 0.2 秒 |
| 类型检查（页面代码） | `node node_modules/typescript/bin/tsc --noEmit` | ✓ | 0.2 秒 |
| 单元测试 | `node --test --test-reporter=spec --test-reporter-destination=stdout --test-reporter=./scripts/reporter.mjs --test-reporter-destination=reports/unit.jsonl tests/unit/*.test.ts` | ✓，42 通过 | 0.2 秒 |
| 接口契约测试 | `node --test --test-reporter=spec --test-reporter-destination=stdout --test-reporter=./scripts/reporter.mjs --test-reporter-destination=reports/contract.jsonl tests/contract/*.test.ts` | ✓，42 通过 | 3 秒 |
| 浏览器测试（Chromium 模拟安卓，WebKit 模拟 iPhone） | `node node_modules/@playwright/test/cli.js test --project=android --project=iphone` | ✗，223 通过，9 失败 | 1039 秒 |
| 首屏性能（4G 模拟） | `node node_modules/@playwright/test/cli.js test --project=perf --output=reports/perf-artifacts` | ✓，1 通过 | 30 秒 |
| 验收表核对：引用的 117 条用例，9 处对不上 | `scripts/report.mjs` | ✗ | 0 秒 |

## 首屏性能

实验室模拟（Chromium 限速 + CPU 降速 4 倍），不是真机实测。Chromium 161.0.8219.4，darwin Apple M5 Pro，每种语言和网络组合冷启动 5 次。两种网络的最大内容出现时间以及快速 4G 的可操作时间均要求不超过 2000 毫秒。

| 网络（Chrome 开发者工具的预设） | 首次出现内容 | 最大内容出现 | 可以操作 | 下载量 |
|---|---|---|---|---|
| 中文 Fast 4G | 中位 240 / 最慢 388 毫秒 | 中位 240 / 最慢 388 毫秒 | 中位 495 / 最慢 562 毫秒 | 97.6 KB |
| 英文 Fast 4G | 中位 224 / 最慢 228 毫秒 | 中位 224 / 最慢 228 毫秒 | 中位 492 / 最慢 496 毫秒 | 97.2 KB |
| 中文 Slow 4G | 中位 664 / 最慢 672 毫秒 | 中位 664 / 最慢 672 毫秒 | 中位 1741 / 最慢 1742 毫秒 | 97.6 KB |
| 英文 Slow 4G | 中位 644 / 最慢 660 毫秒 | 中位 644 / 最慢 660 毫秒 | 中位 1738 / 最慢 1739 毫秒 | 97.2 KB |

本机直连未计入公网域名解析和 HTTPS 握手。上线后请再用真机和移动网络测量。

## 断网恢复实测时长

- Chromium（模拟安卓 Chrome） 10.1 秒
- WebKit（模拟 iPhone Safari） 10.1 秒

## 浏览器用例

| 用例 | Chromium（模拟安卓 Chrome） | WebKit（模拟 iPhone Safari） |
|---|---|---|
| booking：改时间：旧时段释放，新时段占用，结果页更新 | ✓ 2.5 秒 | ✓ 2.8 秒 |
| booking：改约可以换到另一个站点 | ✓ 2.5 秒 | ✓ 2.8 秒 |
| booking：取消要再确认一次；取消后名额释放，可以重新约 | ✓ 2.8 秒 | ✓ 3.1 秒 |
| booking：连点两下只约一次 | ✓ 2.0 秒 | ✓ 2.3 秒 |
| booking：预约成功但回复丢了：自动重试拿到同一个预约，不会约两次 | ✓ 2.7 秒 | ✓ 3.1 秒 |
| booking：选中的时间被别人约满：说明原因、刷新时段、可以改选 | ✓ 3.1 秒 | ✓ 3.6 秒 |
| booking：没选时间就点提交，会提示先选 | ✓ 1.8 秒 | ✓ 2.4 秒 |
| booking：7 项没填完时，直接打开预约页也约不了 | ✓ 1.2 秒 | ✓ 1.3 秒 |
| booking：站点加载失败可以重试；附近没站点时可以问人工，或换个区域重新找 | ✓ 2.3 秒 | ✓ 2.1 秒 |
| buttons：对话页的按钮都通到该去的页面，返回后对话还在 | ✓ 1.0 秒 | ✓ 1.5 秒 |
| buttons：我的信息页：没填的都能去填，其他按钮都通到该去的页面 | ✓ 1.9 秒 | ✓ 2.9 秒 |
| buttons：预约后的按钮：导航、打给站长、复制地址、查看安排都有效 | ✓ 1.8 秒 | ✓ 3.2 秒 |
| consent：告知同意 › 没勾选同意不能开始，直接打开内页也会回到告知页 | ✓ 0.2 秒 | ✓ 0.6 秒 |
| consent：告知同意 › 勾选后又取消，仍然不能开始 | ✓ 0.3 秒 | ✓ 0.7 秒 |
| consent：告知同意 › 一屏讲清收集什么、不收集什么、用途、保存期限、权利 | ✓ 0.5 秒 | ✓ 1.5 秒 |
| consent：告知同意 › 同意版本、时间、渠道按契约提交，与服务端记录和页面显示一致 | ✓ 0.6 秒 | ✓ 1.4 秒 |
| consent：告知同意 › 不同意有出口：可以打电话，什么都不收集，也能回来 | ✓ 0.3 秒 | ✓ 0.9 秒 |
| consent：告知同意 › 渠道参数缺失或被改坏时按 direct 记录，不影响报名 | ✓ 0.5 秒 | ✓ 1.2 秒 |
| consent：告知同意 › 告知内容已更新时不能用旧版本开始 | ✓ 0.3 秒 | ✓ 1.0 秒 |
| consent：告知同意 › 开始时没网：提示后可以重试，同意时间仍是第一次点击的时间 | ✓ 2.4 秒 | ✓ 3.1 秒 |
| consent：脚本没加载出来时 › 仍能看到 AI 标识、告知内容和电话 | ✓ 0.2 秒 | ✓ 0.8 秒 |
| errors：服务出错：自动重试后仍失败，保留原话并可点击重发 | ✓ 4.1 秒 | ✓ 4.9 秒 |
| errors：登录失效：清掉本机记录，说明原因，可以重新报名 | ✓ 0.7 秒 | ✓ 1.4 秒 |
| errors：身份证号、银行卡号、手机号在手机上就隐去，不发出、不保存 | ✓ 0.8 秒 | ✓ 1.4 秒 |
| errors：看不懂的回答会再问一次；怪异输入原样显示，不会被执行 | ✓ 1.1 秒 | ✓ 1.8 秒 |
| errors：连点快捷回答只发一次 | ✓ 0.9 秒 | ✓ 1.4 秒 |
| errors：连点开始报名只建一个会话 | ✓ 0.5 秒 | ✓ 0.9 秒 |
| errors：本机记录损坏时重新开始，不会卡死在错误页 | ✓ 0.3 秒 | ✓ 1.0 秒 |
| errors：浏览器禁止保存数据时仍能报名，并提醒别关页面 | ✓ 0.6 秒 | ✓ 0.9 秒 |
| errors：页面返回安全响应头，接口数据不缓存 | ✓ 0.2 秒 | ✓ 0.6 秒 |
| errors：手机连电脑的局域网地址（http，浏览器视为不安全） › 报名、预约、删除都能走完，语音提示改用打字 | ✓ 1.9 秒 | ✓ 2.8 秒 |
| journey：6 个常见问题都有出处，不承诺收入 | ✓ 1.7 秒 | ✓ 2.4 秒 |
| journey：一句话说多项、口语数字也能识别 | ✓ 0.7 秒 | ✓ 1.2 秒 |
| journey：查不到依据的问题转人工，不编答案 | ✓ 0.7 秒 | ✓ 1.6 秒 |
| journey：任何页面都能转人工，并留回电号码 | ✓ 1.1 秒 | ✓ 1.9 秒 |
| journey：未满 18 周岁礼貌终止，不再收集，可以立即删除 | ✓ 0.9 秒 | ✓ 1.6 秒 |
| journey：系统浏览器 › 完整流程：渠道入口 → 同意 → 7 项 → 政策问答 → 选站点 → 预约 → 结果页 | ✓ 2.6 秒 | ✓ 3.8 秒 |
| journey：微信 UA › 完整流程：渠道入口 → 同意 → 7 项 → 政策问答 → 选站点 → 预约 → 结果页 | ✓ 2.1 秒 | ✓ 3.3 秒 |
| languages：Chinese is the default. Both languages keep the channel, consent version, session and answers | ✓ 1.2 秒 | ✓ 2.1 秒 |
| languages：Switching languages warns about unsent data in both languages without saving a draft | ✓ 0.8 秒 | ✓ 1.5 秒 |
| languages：English consent fits one screen and requires explicit agreement | ✓ 0.4 秒 | ✓ 1.0 秒 |
| languages：English chat, cited policies, booking, correction, export and erasure | ✓ 3.6 秒 | ✓ 5.0 秒 |
| languages：English application stops on the age check and offers immediate erasure | ✓ 1.0 秒 | ✓ 1.6 秒 |
| languages：Offline in English › English shell reloads offline and retries a pending answer only once | ✓ 11.1 秒 | ✓ 12.3 秒 |
| layout：375px 宽、100%：27 个画面无溢出、重叠、裁切，AI 标识始终可见 | ✓ 5.5 秒 | ✓ 7.0 秒 |
| layout：English 375px 100%, 27 screens with AI notice and no clipping | ✓ 5.8 秒 | ✓ 7.4 秒 |
| layout：375px 宽、150%页面缩放：27 个画面无溢出、重叠、裁切，AI 标识始终可见 | ✓ 5.8 秒 | ✓ 6.8 秒 |
| layout：English 375px 150% zoom, 27 screens with AI notice and no clipping | ✓ 5.8 秒 | ✓ 6.9 秒 |
| layout：375px 宽、150%系统字号：27 个画面无溢出、重叠、裁切，AI 标识始终可见 | ✓ 6.2 秒 | ✓ 7.5 秒 |
| layout：English 375px 150% system text, 27 screens with AI notice and no clipping | ✓ 5.7 秒 | ✓ 7.9 秒 |
| layout：375px 宽、150%微信字号：27 个画面无溢出、重叠、裁切，AI 标识始终可见 | ✓ 6.0 秒 | ✓ 7.4 秒 |
| layout：English 375px 150% WeChat text, 27 screens with AI notice and no clipping | ✓ 5.9 秒 | ✓ 9.5 秒 |
| layout：390px 宽、100%：27 个画面无溢出、重叠、裁切，AI 标识始终可见 | ✓ 5.7 秒 | ✓ 11.6 秒 |
| layout：English 390px 100%, 27 screens with AI notice and no clipping | ✓ 5.9 秒 | ✓ 13.3 秒 |
| layout：390px 宽、150%页面缩放：27 个画面无溢出、重叠、裁切，AI 标识始终可见 | ✓ 5.8 秒 | ✓ 10.3 秒 |
| layout：English 390px 150% zoom, 27 screens with AI notice and no clipping | ✓ 5.9 秒 | ✓ 11.1 秒 |
| layout：390px 宽、150%系统字号：27 个画面无溢出、重叠、裁切，AI 标识始终可见 | ✓ 6.5 秒 | ✓ 15.2 秒 |
| layout：English 390px 150% system text, 27 screens with AI notice and no clipping | ✓ 6.4 秒 | ✓ 16.6 秒 |
| layout：390px 宽、150%微信字号：27 个画面无溢出、重叠、裁切，AI 标识始终可见 | ✓ 6.1 秒 | ✓ 15.2 秒 |
| layout：English 390px 150% WeChat text, 27 screens with AI notice and no clipping | ✓ 6.4 秒 | ✓ 22.3 秒 |
| layout：414px 宽、100%：27 个画面无溢出、重叠、裁切，AI 标识始终可见 | ✓ 5.7 秒 | ✓ 19.7 秒 |
| layout：English 414px 100%, 27 screens with AI notice and no clipping | ✓ 5.7 秒 | ✓ 20.7 秒 |
| layout：414px 宽、150%页面缩放：27 个画面无溢出、重叠、裁切，AI 标识始终可见 | ✓ 5.8 秒 | ✓ 16.0 秒 |
| layout：English 414px 150% zoom, 27 screens with AI notice and no clipping | ✓ 5.8 秒 | ✓ 17.3 秒 |
| layout：414px 宽、150%系统字号：27 个画面无溢出、重叠、裁切，AI 标识始终可见 | ✓ 6.4 秒 | ✗ 947.9 秒 |
| layout：English 414px 150% system text, 27 screens with AI notice and no clipping | ✓ 6.7 秒 | ✗ 944.9 秒 |
| layout：414px 宽、150%微信字号：27 个画面无溢出、重叠、裁切，AI 标识始终可见 | ✓ 6.1 秒 | ✗ 944.4 秒 |
| layout：English 414px 150% WeChat text, 27 screens with AI notice and no clipping | ✓ 6.5 秒 | ✗ 943.1 秒 |
| layout：375px 宽、112%系统字号：27 个画面无溢出、重叠、裁切，AI 标识始终可见 | ✓ 6.2 秒 | ✗ 934.4 秒 |
| layout：English 375px 112% system text, 27 screens with AI notice and no clipping | ✓ 5.7 秒 | ✗ 933.9 秒 |
| layout：375px 宽、124%系统字号：27 个画面无溢出、重叠、裁切，AI 标识始终可见 | ✓ 6.2 秒 | ✗ 933.3 秒 |
| layout：English 375px 124% system text, 27 screens with AI notice and no clipping | ✓ 6.1 秒 | ✗ 932.2 秒 |
| layout：375px 宽、135%系统字号：27 个画面无溢出、重叠、裁切，AI 标识始终可见 | ✓ 6.3 秒 | ✗ 929.5 秒 |
| layout：English 375px 135% system text, 27 screens with AI notice and no clipping | ✓ 5.8 秒 | ✓ 6.4 秒 |
| layout：150%页面缩放：按钮在屏幕外时提示往下滑，滑得到，能同意并开始 | ✓ 2.1 秒 | ✓ 2.8 秒 |
| layout：150%系统字号：按钮在屏幕外时提示往下滑，滑得到，能同意并开始 | ✓ 2.7 秒 | ✓ 2.9 秒 |
| layout：150%微信字号：按钮在屏幕外时提示往下滑，滑得到，能同意并开始 | ✓ 2.2 秒 | ✓ 3.0 秒 |
| layout：对话里放不下时也提示往下滑；自己往回翻看时不会被拉回来 | ✓ 1.2 秒 | ✓ 2.0 秒 |
| layout：放大已经打开的页面，也会换成大字版面 | ✓ 0.3 秒 | ✓ 0.9 秒 |
| layout：两指放大页面时版面不动，缩回来照常 | ✓ 0.2 秒 | ✓ 0.8 秒 |
| layout：检查程序本身有效：故意弄坏的版面都能查出来 | ✓ 0.4 秒 | ✓ 1.2 秒 |
| layout：转屏和键盘 › 横屏 667×375：主要画面可用，转屏不丢内容 | ✓ 1.7 秒 | ✓ 2.6 秒 |
| layout：转屏和键盘 › 横屏 844×390：主要画面可用，转屏不丢内容 | ✓ 1.7 秒 | ✓ 2.5 秒 |
| layout：转屏和键盘 › 横屏 896×414：主要画面可用，转屏不丢内容 | ✓ 1.7 秒 | ✓ 2.3 秒 |
| layout：转屏和键盘 › 安卓弹出键盘：AI 标识、问题和输入框都看得到 | ✓ 0.9 秒 | ✓ 1.4 秒 |
| layout：转屏和键盘 › iOS 弹出键盘：页面被顶起时，内容跟着可见区域走 | ✓ 0.6 秒 | ✓ 0.9 秒 |
| layout：转屏和键盘 › 键盘开着点按钮，按下到生效之间页面不动，一次就成功：页面被顶起（iOS） | ✓ 1.0 秒 | ✓ 1.3 秒 |
| layout：转屏和键盘 › 键盘开着点按钮，按下到生效之间页面不动，一次就成功：页面变矮（安卓） | ✓ 1.0 秒 | ✓ 1.2 秒 |
| layout：转屏和键盘 › 在电脑上打开：居中成手机宽度，不拉伸 | ✓ 0.2 秒 | ✓ 0.5 秒 |
| offline：消息已送达、回复在断网中丢失：恢复后补回回复，服务端只记一次 | ✓ 16.3 秒 | ✓ 16.4 秒 |
| offline：断网时连写几句，恢复后按顺序补发 | ✓ 1.1 秒 | ✓ 1.2 秒 |
| offline：连着公共 Wi-Fi 但没登录（返回登录页）也算断网，不丢内容 | ✓ 1.9 秒 | ✓ 2.1 秒 |
| offline：回复很慢时先安抚再等，不会当成失败 | ✓ 7.7 秒 | ✓ 8.0 秒 |
| offline：断网时预约、更正、删除都会说明没成功，恢复后能重试 | ✓ 7.0 秒 | ✓ 7.2 秒 |
| offline：断网 10 秒 › 恢复后会话、进度、聊天记录都在；断网时写的话自动补发，只发一次 | ✓ 11.3 秒 | ✓ 11.5 秒 |
| offline：断网 10 秒 › 断网时刷新或重新打开，页面照样能用，恢复后接着填 | ✓ 10.9 秒 | ✓ 11.0 秒 |
| offline：断网 10 秒 › 同意之前不存离线页面；撤回时清掉，重新报名又会存好 | ✓ 1.7 秒 | ✓ 1.9 秒 |
| offline：断网 10 秒 › 离线页面丢了会自动补存 | ✓ 0.7 秒 | ✓ 1.0 秒 |
| rights：查看：7 项、预约、同意记录和保存期限都看得到，姓名已打码 | ✓ 1.6 秒 | ✓ 1.7 秒 |
| rights：更正：7 项逐个改，服务端和页面都更新 | ✓ 2.5 秒 | ✓ 2.4 秒 |
| rights：更正时填错会说明原因，原内容不变 | ✓ 1.4 秒 | ✓ 1.6 秒 |
| rights：下载副本：文件内容完整，编码手机能认 | ✓ 1.7 秒 | ✓ 1.8 秒 |
| rights：撤回同意：服务端全部删除、令牌失效，手机上的缓存和会话清空，另一个标签页也清掉 | ✓ 2.2 秒 | ✓ 2.4 秒 |
| rights：撤回后可以重新报名，得到新的会话 | ✓ 1.2 秒 | ✓ 1.2 秒 |
| rights：微信里 › 不能存文件，改为复制全文并说明怎么下载 | ✓ 0.8 秒 | ✓ 0.9 秒 |
| rights：删除请求失败 › 不谎报：说明还没删、数据还在、可以重试或打电话 | ✓ 2.6 秒 | ✓ 2.6 秒 |
| voice：English voice input labels the mock transcript before the applicant sends it | ✓ 3.3 秒 | ✓ 3.3 秒 |
| voice：说话：录音、转文字、核对后再发送 | ✓ 3.4 秒 | ✓ 3.5 秒 |
| voice：麦克风打不开（NotAllowedError）：说明原因，回到打字 | ✓ 0.7 秒 | ✓ 0.8 秒 |
| voice：麦克风打不开（NotFoundError）：说明原因，回到打字 | ✓ 0.7 秒 | ✓ 0.8 秒 |
| voice：麦克风权限慢慢看、慢慢点也来得及；一直没有回应才放弃 | ✓ 0.7 秒 | ✓ 0.8 秒 |
| voice：浏览器不支持录音：说明原因，回到打字 | ✓ 0.5 秒 | ✓ 0.7 秒 |
| voice：识别失败：回到打字，不丢进度 | ✓ 0.8 秒 | ✓ 1.0 秒 |
| voice：语音服务出错：回到打字，不丢进度 | ✓ 0.8 秒 | ✓ 1.0 秒 |
| voice：断网：回到打字，不丢进度 | ✓ 0.8 秒 | ✓ 1.7 秒 |
| voice：录到一半不想说了，直接回到打字，不上传 | ✓ 0.7 秒 | ✓ 1.3 秒 |

## 契约用例

- ✓ 没有同意记录不能创建会话
- ✓ 创建会话返回 session_id
- ✓ 消息回复恰好是 reply、quick_replies、progress、actions 四个字段
- ✓ 7 句回答依次填满 7 项，字段值符合契约枚举
- ✓ 一句话里答了几项都会记下，不再重复问；说得不明确的不猜
- ✓ 给出的每个快捷回答都能识别
- ✓ 口语和不规范写法也能识别，门牌号不保存
- ✓ 答非所问时再问一次，进度不变
- ✓ 没打问号的提问不会当成答案；「什么时候都行」照样算回答
- ✓ 政策回答带文档名和版本，不承诺收入，并接着问没填完的
- ✓ 查不到依据就转人工，不编答案
- ✓ 要求转人工返回 handoff
- ✓ 未满 18 周岁返回 end_minor，保存期缩短到 24 小时
- ✓ 填完 7 项才返回 show_stations，约好后才返回 booking_confirmed
- ✓ 幂等键用在另一个请求上会被拒绝，不会返回别的请求的结果
- ✓ 同一幂等键重复发消息只算一次
- ✓ 提示注入不改变助手行为
- ✓ 站点含契约字段、距离和时段，由近到远
- ✓ 预约含契约字段，候选人状态变为 booked
- ✓ 没填完 7 项不能约，每人只能有一个预约
- ✓ 10 人同时抢 3 个名额，正好 3 人成功，不超卖
- ✓ 同一幂等键重复提交只约一次
- ✓ 改约保留预约编号，释放旧时段、占用新时段
- ✓ 改约失败时原预约不变
- ✓ 重复取消不报错，取消后可以再约
- ✓ 不存在的站点、过去的时间、别人的预约都会拒绝
- ✓ English and Chinese API references have identical paths, operations and schemas
- ✓ Channel QR pages preserve all three channel IDs in both languages
- ✓ Concurrent English and Chinese requests keep independent prompts, errors and transcripts
- ✓ 同意记录含版本、时间、渠道，并接受 H5 当前版本
- ✓ 缺版本、缺时区、渠道不合法、版本过期都会拒绝
- ✓ 候选人字段与契约一致，不出现真实姓名和手机号
- ✓ 每一项都能更正，不合法的值会拒绝
- ✓ 更正后未满 18 周岁：终止报名并取消面试
- ✓ 信息副本对本人完整
- ✓ 撤回同意立即删除全部数据，令牌失效，名额释放
- ✓ tokenize 不回显原文，求职者不能 detokenize，别人的令牌不能用
- ✓ 语音转文字返回文本，拒绝空录音
- ✓ 所有错误都是 {code, message}
- ✓ OpenAPI 只含 /api/v1，并标明契约原文和本任务提议
- ✓ docs/openapi.json 与运行中的服务一致
- ✓ 操作会产生契约规定的签名事件，事件里没有个人信息

## 单元用例

- ✓ 同意之前不保存、不发送任何内容
- ✓ 先记录同意再开会话，连点只算一次
- ✓ 开始失败后重试，沿用第一次的同意时间和幂等键
- ✓ 只按契约返回 session_id 的服务也能对接
- ✓ 断网时的消息先保存，恢复后按顺序补发，幂等键不变
- ✓ 断网前就在路上的回复，不算恢复联网；没收到恢复通知也会自己重试
- ✓ 断网重试间隔逐次加长
- ✓ 重新打开后恢复对话，补发没发完的
- ✓ 服务出错先自动重试，再交给求职者点重发
- ✓ 身份证号和手机号不保存、不发送
- ✓ 服务端确认删除后才清本机数据
- ✓ 上次撤回其实已成功时，再点一次也算成功
- ✓ 撤回时还在路上的回复不会把数据带回来
- ✓ 另一个标签页删除后，这一页也清空
- ✓ 登记失效时清空本机数据并说明
- ✓ 本机数据 7 天后自动清除
- ✓ 同一时段重复提交用同一个幂等键；公共 Wi-Fi 登录页算断网
- ✓ 手机不让保存数据时仍可用，并提醒
- ✓ 告知内容改动必须升级版本号
- ✓ English notice has its own version, seven data fields and the same privacy choices
- ✓ 告知内容列全所收集的每一项
- ✓ 正好 7 项，顺序与任务 1 一致
- ✓ 进度字段兼容字段名、对象和异常数据
- ✓ 下一项取第一个没填的
- ✓ 无论手机和服务器在哪个时区，都按北京时间显示
- ✓ 今天、明天按北京时间零点切换，跨年正确
- ✓ 时段按北京时间的日期分组
- ✓ 信息副本包含服务端保存的每一项
- ✓ 所有文字对比度不低于 7:1，阳光下能看清
- ✓ 没有渐变，没有过小的字
- ✓ 老手机不认识的选择器单独成条，不连累别的样式
- ✓ 跟随 iPhone「设置」里的文字大小，最多 150%；微信有自己的字号设置，不叠加
- ✓ 文档里的链接都指向真实存在的文件
- ✓ 政策回答拆成答案、出处和后续问题
- ✓ 出处的几种写法都能识别
- ✓ 有结构化出处字段时优先使用
- ✓ 没有出处的回复按普通消息显示
- ✓ 各种写法的身份证号、银行卡号、手机号都能隐去
- ✓ 正常回答不会被误删
- ✓ 只有号码的消息隐去后不发送
- ✓ 渠道参数不合法时按 direct 处理
- ✓ 手机号打码、距离、电话和导航链接
