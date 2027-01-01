# 骑手报名 H5

[English README](README.en.md) · [英文演示入口](http://localhost:8080/en/?source_channel=poster_metro_01)

[操作录屏和逐步核对记录](docs/evidence/walkthrough/README.md) · [本机 317 项测试](docs/evidence/macos/TEST_REPORT.md) · [三种宽度与大字截图](docs/SCREENSHOTS.md)

**默认中文。** 点击每页顶部的 **English** 切换英文，点击 **中文** 切回。已提交的回答、会话和来源渠道沿用原记录，历史对话保留原文，新回复和快捷选项使用当前语言。有未发出的文字或录音时，页面会先提醒。确认切换后会丢弃草稿。

求职者扫海报上的码，看完告知内容点同意，和 AI 助手对话填完 7 项，问清政策，选站点约面试。自己能查看、更正、下载、撤回删除信息，随时能转人工。

对应 [ClawHunt #1807](https://clawhunt.store/p/1807)，按共用接口契约 v1 开发。任务 1（会话）、任务 3（预约）、任务 5（同意与权利）用自带的 mock 代替。

![关键画面](docs/evidence/cover.jpg)

## 启动

要先装 Docker（带 Compose 插件）。

```bash
docker compose up
```

| 打开 | 看什么 |
|---|---|
| http://localhost:8080/?source_channel=poster_metro_01 | H5，地址里带渠道参数 |
| http://localhost:8000 | 渠道二维码，用手机扫码进入 |
| http://localhost:8000/docs | mock 的接口文档 |
| http://localhost:8080/en/?source_channel=poster_metro_01 | 英文报名页 |
| http://localhost:8000/en/ | 英文渠道二维码页 |
| http://localhost:8000/en/docs | 英文 API 文档 |

用手机看：手机和电脑连同一个网络，用电脑的局域网地址打开二维码页，例如 `http://192.168.1.20:8000`，再扫码。这种地址是 http，手机浏览器通常会限制麦克风和离线重开。测试这两项请先配 HTTPS。

国内下载慢，就先换源构建，再 `docker compose up`：

```bash
docker compose --profile test build \
  --build-arg NPM_REGISTRY=https://registry.npmmirror.com/ \
  --build-arg PIP_INDEX_URL=https://mirrors.aliyun.com/pypi/simple/
```

下载依赖时仍会校验锁文件中的哈希。基础镜像也能换，参数名见 [Dockerfile](Dockerfile) 开头。不跑测试就去掉 `--profile test`，少下载 1 GB。

**试走一次报名。** 只用合成资料。勾选同意并开始，输入 `我叫王小明，1991年5月，想做全职`，应显示 3/7。问 `要交押金吗` 查看出处和免责声明。依次选择东湖街道、是否有电动车、到岗时间和经验，填至 7/7 后选站点、约面试。

### 核对提交给招聘专员的记录

用一句话提交称呼、出生年月和岗位意向，确认进度变成 3/7。问押金时保留已填内容。再问没有依据的问题，应触发转人工。完成七项后，模拟网络重试，同一笔预约请求发送两次。检查一份完整报名、一次转人工请求和一次预约，最后撤回该条测试报名。

启动默认本地演示后，在同一目录另开终端运行。只需 Docker Compose，首次运行需下载测试镜像。

```sh
docker compose run --rm tests node docs/check-demo.mjs --handoff
```

实测输出见[中文记录](docs/evidence/handoff/zh.log)和[英文记录](docs/evidence/handoff/en.log)。这验证了本地 mock 产生的交接数据，真实工作台接收事件需要另行联调。

### 核验同意与撤回

| 操作 | 应看到的结果 | Playwright 验证 |
|---|---|---|
| 不勾选同意，或勾选后取消，再尝试开始。另试「不同意，打电话咨询」 | 无法直接进入报名。拒绝页保留电话入口，不创建会话，也不保存求职者数据 | [未同意](tests/e2e/consent.spec.ts#L5-L30) · [拒绝出口](tests/e2e/consent.spec.ts#L79-L89) |
| 从带渠道的链接进入，勾选同意并开始 | 先提交同意记录，再创建会话。请求中的 `consent_version`、`consent_at` 和 `source_channel` 与服务端记录一致 | [请求和记录对照](tests/e2e/consent.spec.ts#L49-L77) |
| 在两个标签页打开同一份合成报名。先在「我的信息」查看、更正、下载副本，再撤回并确认删除 | 出现删除回执，另一页会话失效。返回或刷新后看不到旧资料。浏览器存储与离线缓存清空，旧令牌再次访问返回 `401 session_revoked` | [资料自助与删除](tests/e2e/rights.spec.ts#L118-L154) · [离线缓存](tests/e2e/offline.spec.ts#L64-L85) |

在[容器测试报告](docs/TEST_REPORT.md#浏览器用例)中查找 `consent` 和 `rights`，可对照两个浏览器的实测结果。

## 测试

一条命令跑完全部测试，不用装别的：

```bash
docker compose run --rm tests
```

第一次会下载约 1 GB 的浏览器镜像，解开后约 3.6 GB；具体耗时取决于机器配置。中文和英文报告分别写入 `reports/TEST_REPORT.md`、`reports/TEST_REPORT.en.md`，截图和原始日志也在 `reports/`。

本机有 Node 24 和 Python 3.12 的话，也可在本机运行：

```bash
npm ci
npx playwright install chromium webkit
npm test
```

- 机器负载较高时可以用 `H5_TEST_WORKERS=3 npm test` 限制浏览器并行数量。容器命令为 `docker compose run --rm -e H5_TEST_WORKERS=2 tests`。用例、超时时间和性能标准保持不变。
- 英文命令输出可用 `npm run test:en`。运行模拟器或许可检查时可用 `REPORT_LANG=en npm run test:ios` 或 `REPORT_LANG=en npm run licenses`。
- 提示找不到 Python 3.12：在命令前加上它的位置，例如 `PYTHON=/opt/python3.12/bin/python3.12 npm test`。
- Python 依赖下载慢：同样可以换源，例如 `PIP_INDEX_URL=https://mirrors.aliyun.com/pypi/simple/ npm test`。

在 Mac 上还可以跑真实的 iOS Safari（模拟器，要装 Xcode）：`npm run test:ios`。

## 文档

在 [macOS](docs/evidence/macos/TEST_REPORT.md) 上，317 项检查全部通过，零跳过。[Docker](docs/TEST_REPORT.md) 通过 311 项，失败 0 项。Linux WebKit 跳过的 6 项录音检查在 macOS WebKit 上通过。可按[浏览器用例逐项核对](docs/evidence/browser-results.json)，运行环境及此前超时记录见[验证记录](docs/VERIFICATION.md)。

下表按语言对应。同一次测试生成两种语言的报告，原始日志保留工具输出。用 Node 24 执行 `node docs/check-demo.mjs` 或 `node docs/check-demo.mjs --en` 可直接检查正在运行的本机 Docker 演示环境。这个[示例](docs/check-demo.mjs)只创建和撤回自己的合成报名记录，无需安装 npm 包。

| 中文 | English | 内容 |
|---|---|---|
| [ACCEPTANCE.md](docs/ACCEPTANCE.md) | [Acceptance](docs/ACCEPTANCE.en.md) | 逐条验收表，包括没做的和要在真机上确认的 |
| [VERIFICATION.md](docs/VERIFICATION.md) | [Verification](docs/VERIFICATION.en.md) | 验证记录：命令、输入、预期、实际 |
| [TEST_REPORT.md](docs/TEST_REPORT.md) | [Docker report](docs/TEST_REPORT.en.md) | Docker 全套测试的自动报告 |
| [macOS](docs/evidence/macos/TEST_REPORT.md) | [macOS report](docs/evidence/macos/TEST_REPORT.en.md) | Mac 本机全套测试 |
| [iOS 模拟器](docs/evidence/ios/RESULT.md) | [Safari results](docs/evidence/ios/RESULT.en.md) | 模拟器自带 Safari 的流程与布局测试 |
| [SCREENSHOTS.md](docs/SCREENSHOTS.md) | [Screenshots](docs/SCREENSHOTS.en.md) | 各种屏幕宽度、字号的截图 |
| [INTEGRATION.md](docs/INTEGRATION.md) | [Integration](docs/INTEGRATION.en.md) | 怎么换成真实服务，要和其他任务确认什么 |
| [openapi.json](docs/openapi.json) | [OpenAPI](docs/openapi.en.json) | 接口说明（OpenAPI 3.1） |
| [STRUCTURE.md](docs/STRUCTURE.md) | [Project structure](docs/STRUCTURE.en.md) | 项目结构和取舍 |
| [DEPENDENCIES.md](docs/DEPENDENCIES.md) | [Dependencies](docs/DEPENDENCIES.en.md) | 依赖清单和许可证 |

## 先知道这几件事

- **许可例外需发单方同意。** FastAPI 模拟服务依赖 `typing-extensions`（PSF-2.0），超出原许可清单，浏览器端不打包此依赖。
- **没有在真手机和真微信里测过。** 测试用的是电脑上的 Chromium、WebKit 和 iOS 模拟器里的 Safari。微信只模拟了 UA 和文字放大方式。
- **没有交付微信小程序。** 它在需求里是加分项。
- **语音识别是模拟的。** 录音、上传是真的，识别结果由 mock 给出，页面上会注明。真实录音没有用真麦克风测过。
- **政策条目、站点、电话都是编的。** mock 的数据在内存里，重启就清空。
- **契约没写明的接口由我提了方案，** 要和其他任务的开发者确认，清单在 [INTEGRATION.md](docs/INTEGRATION.md)。

## English quick start

[Full English guide](README.en.md) · [Open the English H5 after startup](http://localhost:8080/en/?source_channel=poster_metro_01)

Mobile web app for delivery-rider applicants: consent, a seven-field chat registration, policy answers with sources, interview booking, and self-service over personal data. Services from the sibling tasks are mocked per shared contract v1.

```bash
docker compose up                  # H5 on :8080, mock API and poster QR codes on :8000
docker compose run --rm tests      # automated tests and reports/TEST_REPORT.en.md
```

All results come from emulated browsers and an iOS simulator. No physical phone, real Android system or WeChat client was used.
