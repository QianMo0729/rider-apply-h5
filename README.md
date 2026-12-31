# 骑手报名 H5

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

用手机看：手机和电脑连同一个网络，用电脑的局域网地址打开二维码页，例如 `http://192.168.1.20:8000`，再扫码。这种地址是 http，手机浏览器不开放麦克风，所以语音会提示改用打字；其他功能正常。

国内下载慢，就先换源构建，再 `docker compose up`：

```bash
docker compose --profile test build \
  --build-arg NPM_REGISTRY=https://registry.npmmirror.com/ \
  --build-arg PIP_INDEX_URL=https://mirrors.aliyun.com/pypi/simple/
```

每个包都核对哈希，换源不影响安全。基础镜像也能换，参数名见 [Dockerfile](Dockerfile) 开头。不跑测试就去掉 `--profile test`，少下载 1 GB。

## 测试

一条命令跑完全部测试，不用装别的：

```bash
docker compose run --rm tests
```

第一次会下载约 1 GB 的浏览器镜像，解开后约 3.6 GB；之后每次约 4 分钟。结果在 `reports/TEST_REPORT.md`，截图和日志也在 `reports/`。

本机有 Node 24 和 Python 3.12 的话，这样更快，一分多钟：

```bash
npm ci
npx playwright install chromium webkit
npm test
```

- 提示找不到 Python 3.12：在命令前加上它的位置，例如 `PYTHON=/opt/python3.12/bin/python3.12 npm test`。
- Python 依赖下载慢：同样可以换源，例如 `PIP_INDEX_URL=https://mirrors.aliyun.com/pypi/simple/ npm test`。

在 Mac 上还可以跑真实的 iOS Safari（模拟器，要装 Xcode）：`npm run test:ios`。

## 文档

| 文档 | 内容 |
|---|---|
| [ACCEPTANCE.md](docs/ACCEPTANCE.md) | 逐条验收表，包括没做的和要在真机上确认的 |
| [VERIFICATION.md](docs/VERIFICATION.md) | 验证记录：命令、输入、预期、实际 |
| [TEST_REPORT.md](docs/TEST_REPORT.md) | 全套测试的自动报告 |
| [SCREENSHOTS.md](docs/SCREENSHOTS.md) | 各种屏幕宽度、字号的截图 |
| [INTEGRATION.md](docs/INTEGRATION.md) | 怎么换成真实服务，要和其他任务确认什么 |
| [openapi.json](docs/openapi.json) | 接口说明（OpenAPI 3.1） |
| [STRUCTURE.md](docs/STRUCTURE.md) | 项目结构和取舍 |
| [DEPENDENCIES.md](docs/DEPENDENCIES.md) | 依赖清单和许可证 |

## 先知道这几件事

- **没有在真手机和真微信里测过。** 测试用的是电脑上的 Chromium、WebKit 和 iOS 模拟器里的 Safari。微信只模拟了 UA 和文字放大方式。
- **没有交付微信小程序。** 它在需求里是加分项。
- **语音识别是模拟的。** 录音、上传是真的，识别结果由 mock 给出，页面上会注明。真实录音没有用真麦克风测过。
- **政策条目、站点、电话都是编的。** mock 的数据在内存里，重启就清空。
- **契约没写明的接口由我提了方案，** 要和其他任务的开发者确认，清单在 [INTEGRATION.md](docs/INTEGRATION.md)。

## English quick start

Mobile web app for delivery-rider applicants: consent, a seven-field chat registration, policy answers with sources, interview booking, and self-service over personal data. Services from the sibling tasks are mocked per shared contract v1.

```bash
docker compose up                  # H5 on :8080, mock API and poster QR codes on :8000
docker compose run --rm tests      # every automated test; report in reports/TEST_REPORT.md
```

All results come from emulated browsers and an iOS simulator. No physical phone and no real WeChat client was used.
