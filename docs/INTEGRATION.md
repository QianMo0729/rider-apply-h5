# 对接真实服务

H5 只访问自己的域名 `/api/v1/…`，由 nginx 按路径转给各任务的服务。换掉 mock 不用改代码、不用重新构建，改环境变量后重启即可。

| 路径 | 环境变量 | 归属 |
|---|---|---|
| `/api/v1/agent/` | `AGENT_UPSTREAM` | 任务 1：会话 |
| `/api/v1/stations`、`/api/v1/bookings` | `BOOKING_UPSTREAM` | 任务 3：站点与预约 |
| `/api/v1/consents`、`/api/v1/candidates`、`/api/v1/vault` | `RIGHTS_UPSTREAM` | 任务 5：同意、权利、保险箱 |
| `/api/v1/speech/` | `SPEECH_UPSTREAM` | 语音转文字，由发单方选服务商 |

## 切换步骤

一次换一个，换完跑一遍契约测试。以任务 1 为例：

```bash
AGENT_UPSTREAM=http://agent.internal:8000 docker compose up -d h5
API_ORIGIN=http://localhost:8080 CONTRACT_REAL=1 npm run test:contract
```

第二行直接测 H5 对外的地址，会真的建会话、约面试、删数据，只能对测试环境运行。`CONTRACT_REAL=1` 会跳过两条只对 mock 有意义的用例。用例用的示例区域是「东湖街道」，真实服务要有对应的测试站点。

四个地址全部换掉后，mock 就不需要了：

```bash
docker compose up -d --no-deps h5
```

## 要各任务确认的地方

契约 v1 没写明下面这些。H5 现在按「目前的做法」工作，请和对应任务的开发者逐条确认。完整字段见 [openapi.json](openapi.json)，每个接口标了 `x-contract`：`v1` 是契约原文，`extension` 是本任务提的方案。

| # | 任务 | 契约没写明的 | 目前的做法 | 对方做法不同时改哪里 |
|---|---|---|---|---|
| 1 | 1 | 创建会话的请求体 | 发 `consent_id`、`consent_version`、`consent_at`、`source_channel` | `src/core/api.ts` 的 `createSession` |
| 2 | 1 | 求职者的会话令牌怎么拿、怎么传 | 有 `session_token` 就用它，没有就用 `session_id`；放在 `Authorization: Bearer` | `src/core/app.ts` 的 `doStart` |
| 3 | 1 | 政策出处放在哪个字段 | 从回复文字里识别 `〔出处：《文档名》版本〕`，圆括号、「来源」「依据」也认；如果返回 `sources: [{doc, version}]`，优先用它 | `src/core/text.ts` 的 `splitReply` |
| 4 | 1 | `progress.fields[]` 里是什么 | 字段名字符串或 `{key, label, value}` 都认。只给字段名时，「我的信息」要等接口返回才有内容 | `src/core/fields.ts` 的 `normalizeProgress` |
| 5 | 1 | 重复提交怎么处理 | 每条消息带 `Idempotency-Key`。**服务端必须按它去重**，否则断网重发会记两次。同一个键换了内容，mock 返回 422 `idempotency_key_reused` | 不能省 |
| 6 | 3 | 站点推荐、预约、改约、取消的接口 | `GET /stations/recommendations`、`POST /bookings`、`PATCH /bookings/{id}`、`POST /bookings/{id}/cancel` | `src/core/api.ts` |
| 7 | 3 | 改约对应哪个事件 | mock 发 `booking.cancelled` 加 `booking.created`，都带 `rescheduled: true` | 只影响后端之间 |
| 8 | 5 | 同意、查看、更正、副本、撤回的接口 | `POST /consents`、`GET/PATCH /candidates/me`、`GET /candidates/me/export`、`POST /consents/withdraw` | `src/core/api.ts` |
| 9 | 5 | 求职者能不能换令牌 | 改称呼、留回电号码时调 `POST /vault/tokenize`，只存令牌。还原明文一律拒绝 | `src/core/app.ts` 的 `correct`、`leavePhone` |
| 10 | — | 手机号不在 7 项里 | 选填，只在「找人工」页用来留回电号码；聊天里打的手机号会隐去 | 若改为必填，要同时改告知内容并升级版本 |

## H5 认得的错误码

所有错误都是 `{code, message}`，`message` 会原样给求职者看，请写成大白话。下面这些 `code` 有专门处理：

| HTTP | `code` | H5 会怎么做 |
|---|---|---|
| 401 | 任意 | 清掉本机数据，说明登记已失效，可以重新报名 |
| 404 | `session_not_found` | 同上 |
| 409 | `consent_version_outdated` | 不开始，提示刷新看新的告知内容 |
| 409 / 422 | `slot_full`、`station_full`、`slot_unavailable` | 说明原因，刷新可约时段 |
| 409 | `booking_exists`、`booking_not_active` | 重新读取当前预约 |
| 409 | `minor_not_eligible` | 进入未满 18 周岁页面 |
| 429、5xx | 任意 | 自动重试，还不行就让求职者点重发，原话不丢 |

返回 200 但不是 JSON，按断网处理：公共 Wi-Fi 的登录页就是这样。

## 上线设置

在 `.env` 或环境变量里改，重启 `h5` 生效。

| 变量 | 默认 | 说明 |
|---|---|---|
| `COMPANY_NAME` | 示例招聘方 | 告知页写的「处理方」，要写公司全称 |
| `HOTLINE`、`HOTLINE_HOURS` | 演示号码 | 所有「打电话」按钮用它 |
| `MAP_URL` | 高德骑行导航 | 可用 `{lng}` `{lat}` `{name}`，坐标系要和地图一致 |
| `VOICE` | `server` | 没有语音服务时设 `off`，说话按钮会隐藏 |
| `DEMO` | `true` | 上线设 `false`，去掉「演示号码」提示 |
| `H5_PORT`、`MOCK_PORT` | 8080、8000 | 本机端口 |

## 上线前清单

- [ ] 配 HTTPS。没有它，手机浏览器不给用麦克风，断网后也不能重新打开页面。
- [ ] `DEMO=false`，公司名、热线、服务时间换成真的。
- [ ] 告知内容（`src/core/consent.ts`）请法务看过。改一个字就要升级 `CONSENT_VERSION`，不升级测试会失败；同时让任务 5 接受新版本。
- [ ] 语音服务选境内的，录音转完就删。告知内容如需提到录音，一并改版本。
- [ ] 站长虚拟号、站点坐标用真数据。
- [ ] 在真手机上过一遍 [ACCEPTANCE.md](ACCEPTANCE.md) 的「要在真机上确认」。
