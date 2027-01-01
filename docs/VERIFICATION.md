# 验证记录

[English](VERIFICATION.en.md) · [逐条验收](ACCEPTANCE.md) · [截图](SCREENSHOTS.md)

Docker 全套复测和交接检查使用 [60afaa0](https://github.com/QianMo0729/rider-apply-h5/commit/60afaa0)，macOS 全套测试及[操作录屏](evidence/walkthrough/README.md)使用 [35a24d0](https://github.com/QianMo0729/rider-apply-h5/commit/35a24d0)。两个版本仅有文档、证据和演示检查脚本的差异。图库及停服检查使用 [5b6c4a0](https://github.com/QianMo0729/rider-apply-h5/commit/5b6c4a0)，前端、模拟服务、构建逻辑及浏览器断言一致。第 5 节列出 iOS 模拟器所用的版本。

姓名、号码、站点、对话和录音均为合成数据。没有连接生产业务系统，也没有使用实体手机、真实 Android 或微信客户端。

## 1. 从干净源码启动

```sh
git clone https://github.com/QianMo0729/rider-apply-h5.git
cd rider-apply-h5
docker compose up --build -d --wait
curl -fsS http://localhost:8080/healthz
curl -fsS http://localhost:8000/healthz
```

预期 H5 和 mock 均为 `healthy`。实际从 Git 导出的干净副本在隔离的 Docker 环境中构建，默认 npm 和 PyPI 源、README 中的备用源分别启动成功。测试时把宿主机端口改成了 18088/18089 和 18087/18086，以下命令按仓库默认的 8080/8000 编写。

| 测试内容 | 结果 |
|---|---|
| `/?source_channel=poster_metro_01` 与 `/en/?source_channel=poster_metro_01` | 均为 HTTP 200，默认中文，英文页可直接打开 |
| mock 的 `/`、`/en/`、`/docs`、`/en/docs`、`/en/openapi.json` | 二维码、两种语言的接口界面和英文契约均可访问 |
| `/index.template.html` 和 `/en/index.template.html` | 两个配置模板都返回 404 |

另用 `/en?source_channel=poster_metro_01` 验证省略末尾斜杠的入口。修复前 nginx 返回的绝对地址会丢弃映射端口，修复后返回 `302 Location: /en/?source_channel=poster_metro_01`，浏览器沿用原端口并收到 200。独立容器还验证了两种语言分别使用自己的公司名和热线时间，共用 `VOICE=off`。

另从 [60afaa0](https://github.com/QianMo0729/rider-apply-h5/commit/60afaa0) 的干净导出副本使用 Docker 29.5.2 和 Compose 5.8.1 复测，只将宿主机端口绑定至回环地址 18438 和 18439。两项服务均为 `healthy`。保留应用默认设置，在该环境执行下述容器全套检查，598 秒内完成，退出码为 0。另用匿名克隆的相同源码运行中英文交接检查，结果见第 4 节。

## 2. 全套检查

先保持上面的服务运行。在仓库根目录执行第一条命令即可在容器里测试。另两条是可选的本机复查命令，依赖安装步骤见 [README](../README.md)。

```sh
docker compose run --rm tests
npm test
npm run test:en
```

| 环境 | 通过 | 失败 | 跳过 | 报告 |
|---|---:|---:|---:|---|
| Docker，nginx + FastAPI mock | 311 | 0 | 6 | [测试报告](TEST_REPORT.md) · [原始日志](evidence/docker/logs) |
| macOS，Node 24.21.0 + Python 3.12.14，开发服务器提供构建产物 | 317 | 0 | 0 | [测试报告](evidence/macos/TEST_REPORT.md) · [原始日志](evidence/macos/logs) |
| iPhone 17e 模拟器，iOS 27.0，以前的双语版本 | 8 | 1 | 0 | [首次运行](evidence/ios/RESULT.md) |
| 同一模拟器环境，仅复测 150% 页面缩放 | 1 | 0 | 0 | [复测说明](evidence/ios/RESULT.md) · [截图](evidence/ios/safari.jpg) |

Docker 的 317 项包括 42 项单元测试、42 项契约测试、232 项浏览器测试和 1 项性能测试。验收表引用的 117 个不同用例都在容器内找到通过记录。Linux WebKit 缺少测试所需的录音能力，因此跳过 6 项。相同的 6 项在 macOS WebKit 全部通过。

本机从 Git 导出的源码副本复用已安装的锁定依赖，服务只监听本机地址。执行 `H5_TEST_WORKERS=3 npm run test:en`，247 秒内通过 317 项，未重试、未缩减用例或放宽时限。中文命令 `npm test` 使用相同的检查。[早期 Mac 报告](https://github.com/QianMo0729/rider-apply-h5/blob/35a24d071a3bac2410333412387013f951c017b5/docs/evidence/macos/TEST_REPORT.md)保留了主机休眠期间 9 项布局检查未通过的记录。这 9 项在最新完整运行和容器运行中都已通过。下表按最新两份报告统计。

### 跨环境逐项核对

[浏览器结果明细](evidence/browser-results.json)按 Playwright 用例编号和浏览器项目共同匹配，也核对了文件名和完整标题。每项保留原始标题、英文说明、两次结果和耗时。所有 232 项至少在一个环境通过。

| Docker | macOS | 浏览器用例数 |
|---|---|---:|
| 通过 | 通过 | 226 |
| 跳过 | 通过 | 6 |

如需复核，分别保存两次完整运行生成的 `reports/` 目录，执行以下命令。[对照脚本](compare-browsers.mjs)遇到用例不匹配或任一项在两边都没有通过记录时会以非零状态退出。

```sh
node docs/compare-browsers.mjs docker-reports mac-reports > browser-results.json
```

### 录音与语音识别

录制和上传走应用的真实代码路径。测试音源由程序生成，识别文字由 mock 返回。

复测时，Mac 休眠曾令 Web Audio 合成音源只产生文件头，服务端按原有的 800 字节下限拒收了四次上传，限速和布局检查也曾在休眠期间超时。现在 Chromium 测试使用静音输出，WebKit 使用 Playwright 的虚拟麦克风。两种语言都检查实际上传的 `Content-Length` 和识别结果，应用内的录制逻辑及服务端门槛保持原样。

[依赖检查](DEPENDENCIES.md)核对了 80 个包。FastAPI 模拟服务的 `typing-extensions`（PSF-2.0）是已披露的例外，仍需发单方确认。

### 大字号下的按钮位置

旧版在 390 像素英文页和 414 像素中文页模拟微信文字放大到 150% 时，滚动提示消失后，确认区会移动 51 个 CSS 像素。一次自动化点击「不取消」时误取消了合成预约。现在提示原位切换为「回到顶部」，保留该行高度。

[逐屏检查](../tests/e2e/layout.spec.ts)记录「不取消」和「先不删」按钮的中心坐标。页面需要滚动且有提示时，要求提示切换后按钮纵向偏移不超过 1 个 CSS 像素，原点击坐标仍命中同一按钮。保留操作后再核对服务端记录，并确认没有发出取消或撤回请求。主动确认取消和删除另有检查。

### 两个异常场景

年龄更正检查属于接口测试。修改出生年月后未满 18 岁时，旧版对英文请求返回中文。修正后返回 409 `minor_not_eligible`，英文说明包含年龄要求和 24 小时删除期限。

另有一项[独立的模拟服务检查](https://github.com/QianMo0729/rider-apply-h5/blob/main/mock/tests/test_errors.py)，不计入 317 项。先在本机运行 `npm test` 或 `npm run test:en` 安装 Python 依赖，再从仓库根目录执行以下命令。它只在进程内的测试应用抛出异常，演示服务不开放触发错误的接口。

```sh
(cd mock && .venv/bin/python -m unittest discover -s tests)
```

实测 1 项通过。此前未处理异常会丢失语言设置，英文请求也收到中文。修正后中英文请求各自收到相应的 500 提示，未指定语言时默认中文。响应包含 `Content-Language` 和 `Vary: Accept-Language`，不会把内部错误详情返回给申请人。

### 两种语言的首屏

Chromium 使用网络限速和 4 倍 CPU 降速。每组 5 次冷启动。以下取自 [macOS 数据](evidence/macos/performance.json)，单位为毫秒，记录中位数和最慢一次。另附 [Docker 数据](evidence/docker/performance.json)。

| 语言和网络 | 首次出现内容 | 最大内容出现 | 可以操作 |
|---|---|---|---|
| 中文 Fast 4G | 224 / 292 | 224 / 292 | 483 / 529 |
| 英文 Fast 4G | 232 / 236 | 232 / 236 | 487 / 490 |
| 中文 Slow 4G | 628 / 632 | 648 / 648 | 1722 / 1726 |
| 英文 Slow 4G | 628 / 632 | 628 / 632 | 1722 / 1727 |

两档网络的最大内容出现时间和 Fast 4G 可操作时间均按最慢一次不超过 2 秒验收。最新 Docker 复测中，两档网络的最大内容最迟在 664 毫秒出现。Slow 4G 下从导航到可以操作的最慢时间为中文 1,733 毫秒、英文 1,741 毫秒。两种环境均为本地模拟，未经过公网 DNS、TLS 和运营商网络，不能代替上线后的真机测速。

## 3. 停掉 H5 持续 12 秒

让 mock 一直运行。在 Chromium 和 WebKit 中分别打开中文和英文报名，使用不同渠道。同意后依次填写「王小明」或 `Sam`、`1991-05`，停在 2/7。

```sh
docker compose stop h5
# 在网页上提交「东湖街道」或 East Lake，保持服务停止至少 12 秒
docker compose start h5
```

实测从停止完成到发出启动命令间隔 12.002 秒。四个会话都显示等待发送，进度保持 2/7。通过 mock 的副本接口核对，停机时待发地区出现 0 次。恢复后四个页面都到达 3/7。会话编号、姓名、出生年月、来源渠道保持不变，服务端记录各有且只有一条地区回答。重启 mock 会清空内存记录，本项仅停止 H5。

## 4. 直接验证接口

在本机 Docker 演示环境启动后，用 Node 24 执行[独立示例](check-demo.mjs)。无需安装 npm 依赖。脚本使用不同测试空间，各自创建合成报名，只撤回自己刚创建的记录。请勿连接生产服务。

```sh
node docs/check-demo.mjs
node docs/check-demo.mjs --en
```

| 输入或操作 | 预期及实测（两种语言都通过） |
|---|---|
| 无同意记录直接建会话 | 403 `consent_required`，按当前语言解释 |
| 同意并提交「我叫王小明，1991年5月，想做全职」或 `My name is Alex, May 1991, full-time` | 3/7，渠道、同意时间和对应语言版本正确 |
| 问是否交押金，再问公司所有者 | 首个回答有 v2.0 依据，第二个返回 `handoff`，进度仍为 3/7 |
| 地区、车辆、到岗时间、经验 | 依次 4/7、5/7、6/7、7/7 |
| 查看资料，尝试用求职者身份还原令牌 | 姓名显示 `王**` 或 `A**`，还原被拒绝并返回 403 |
| 预约最近站点 | 东湖一站或 East Lake Station，状态 `booked` |
| 撤回后再查看 | 收到删除回执，旧令牌返回 401 `session_revoked` |

另从公开仓库匿名克隆上述提交，复用本机已安装的锁定依赖，经 nginx 访问本地 mock。执行 `API_ORIGIN=http://localhost:8080 CONTRACT_REAL=1 npm run test:contract` 后，[代理转发测试](evidence/handoff/proxy-contract.log)通过 37 项、失败 0 项，5 项仅适用于直接连接 mock 的检查按配置跳过。命令列出默认端口，本次将 H5 映射到回环端口 18438。真实服务仍需按[对接说明](INTEGRATION.md)联调。

### 核对同一线索、转人工和预约去重

只在本地默认 mock 下操作。首次运行会构建测试镜像。已在旧版运行过容器时，用 `docker compose --profile test build tests` 刷新测试镜像。

```sh
docker compose run --rm tests node docs/check-demo.mjs --handoff
```

实测使用 Docker 29.5.2、Compose 5.8.1。H5 和 mock 的宿主机地址只绑定回环端口 18438 和 18439，应用配置使用默认值。中文与英文命令均以 0 退出。两种语言又分别使用本机 Node 24 运行，标准输出与容器内各自逐字节一致。

| 触发操作 | 接口或事件断言 |
|---|---|
| 同意后在地铁海报渠道建立会话 | 一个 `candidate.created`，渠道为 `poster_metro_01` |
| 一句话填三项，问两个问题后补齐四项 | 进度依次为 3、3、3、4、5、6、7。七个字段各更新一次，只有一个 `candidate.completed` |
| 问题没有政策依据 | 一次 `handoff.requested`，原因为 `no_policy_source`。事件无明文姓名或会话令牌 |
| 用相同的 `Idempotency-Key` 重试预约 | 同一候选人、预约编号、站点和时段，只有一个 `booking.created` |
| 撤回后用原会话再查 | `401 session_revoked` |

查看[中文原始输出](evidence/handoff/zh.log)、[英文原始输出](evidence/handoff/en.log)和[断言](check-demo.mjs)。仅供测试的 `/mock/events` 用于按本次合成候选人核对事件。未调用生产工作台，也未向真人推送消息。该检查独立于 317 项测试。

## 5. iOS 模拟器

Mac 安装 Xcode 和 iOS 模拟器运行时后执行 `npm run test:ios`。脚本创建一次性设备，调用系统 Safari，结束后删除设备。英文用例从中文入口切到英文，完成 7 项报名、政策问答、预约、查看资料和撤回。中文用例覆盖键盘、系统菜单、横屏、下载、拒绝麦克风、断网重开和放大字号。模拟器实测断网 11 秒，关闭再打开 Safari 后保留进度并补发消息。

[c81d8be](https://github.com/QianMo0729/rider-apply-h5/commit/c81d8be) 的首次运行有 8 项通过。主机休眠期间，150% 页面缩放检查在模拟点击时超时。在 [f00a2c7](https://github.com/QianMo0729/rider-apply-h5/commit/f00a2c7) 上执行 `npm run test:ios -- PageZoomTests` 后，该项通过。这两次运行之间仅调整了 nginx 的英文短链接和相应的浏览器测试，模拟器使用的前端和测试脚本相同。截图和 9 项结果均来自这两次运行。之后的确认按钮位置和异常语言修正由本次容器测试覆盖，未在 iOS 模拟器上重新完成全套验收。

[英文流程截图](evidence/ios/safari-en.jpg) · [模拟器测试结果](evidence/ios/RESULT.md) · [真机待验清单](ACCEPTANCE.md)

## 6. 复现报告

每次完整测试都会重建 `reports/`。若要保留多次结果，在开始下一轮前执行对应的 `npm run evidence -- docker`、`npm run evidence -- macos` 或 `npm run evidence -- ios`。该命令将本次结果复制到文档目录。原始输出保留测试使用的语言，报告提供中英文对照。完成后执行 `docker compose down` 关闭本地演示服务。
