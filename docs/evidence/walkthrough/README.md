# 一分钟核对报名、断网恢复和撤回

[English](README.en.md) · [下载中文录屏](https://raw.githubusercontent.com/QianMo0729/rider-apply-h5/main/docs/evidence/walkthrough/zh.mp4) · [中文实测记录](zh.json) · [英文录屏](https://raw.githubusercontent.com/QianMo0729/rider-apply-h5/main/docs/evidence/walkthrough/en.mp4) · [逐项验收](../../ACCEPTANCE.md)

录屏取自本机 Chromium 的 390 × 844 模拟视口，使用默认配置、合成数据和 [35a24d0](https://github.com/QianMo0729/rider-apply-h5/commit/35a24d0) 构建的 H5，后端是本地 FastAPI mock。由 Playwright 录制，转为无声 MP4，保留原始顺序和速度。未使用真机或微信。

时间为近似位置。画面显示用户操作。[录制脚本](../../record-review.mjs)同时核对请求、服务端记录和浏览器存储。21 个检查点都验证了顶部 AI 标识文字及三个位置未被遮挡。

| 位置 | 操作 | 画面和脚本核对结果 |
|---|---|---|
| 00:02 | 不勾选，点开始 | 停留在告知页并提示先勾选。未发起业务请求，本地存储为空。 |
| 00:04 | 拒绝后返回 | 电话咨询链接指向演示号码 `tel:00000001807`，可以返回。未实际拨号。 |
| 00:09 | 同意并开始 | 告知页版本 `1.0.0`。先保存同意，再用返回的 `consent_id` 创建会话。核对下方三项。 |
| 00:16 | 断网、回答、刷新 | 填写称呼和出生年月后离线，回答「东湖街道」，刷新仍显示 2/7 和待发消息。 |
| 00:27 | 恢复网络 | 断网 10.357 秒。会话 ID、历史记录不变。进度变为 3/7，服务端地区回答从 0 条变为 1 条。 |
| 00:34 | 填完七项 | 全职、有车、马上可以到岗、1 到 3 年经验。完成后进度为 7/7。 |
| 00:35 | 询问押金 | 示例回答不收押金，列出出处 v2.0 和免责声明。进度仍为 7/7。 |
| 00:39 | 选择站点和时段 | 在东湖一站选择可预约时段，再确认面试。 |
| 00:42 | 查看预约结果 | 状态为 `booked`。结果页地址和时间与服务端匹配，渠道未丢失。 |
| 00:46 | 查看、更正、下载 | 姓名掩码为王**。岗位更正为兼职，服务端更新。下载的副本包含更正后的岗位及同意版本。 |
| 00:56 | 确认撤回 | 删除前仍有本地报名记录、离线缓存及服务工作线程。二次确认后显示 `DEL-` 开头的回执。 |
| 00:59 | 核对清理结果 | 本地存储、会话存储、可读 Cookie、离线缓存和服务工作线程均已清空。旧令牌访问本人资料、副本、预约都返回 `401 session_revoked`。 |
| 01:01 | 刷新 | 回到告知页，无旧会话或资料。 |

## 核对同意版本、时间和渠道

在开发者工具的网络面板比较 `POST /api/v1/consents` 和 `POST /api/v1/agent/sessions`，再查看 `GET /api/v1/candidates/me`。以下是本次实测值。复跑时以实际勾选并提交的时间为准，服务端可用不同时区表示同一时刻。

```text
consent_version=1.0.0
consent_at=2027-01-01T04:12:17.465Z
source_channel=poster_metro_01
```

## 自行复跑

在仓库根目录使用 Docker Compose 和 Node 24。仅在本机默认演示配置下运行。每次使用独立的模拟空间，创建并撤回一条虚构报名。

```sh
docker compose up -d --build --wait
npm ci
npx playwright install chromium
node docs/record-review.mjs
```

成功后查看 `reports/walkthrough/zh/journey.webm` 和同目录的 `checks.json`，命令退出码应为 0。加 `--en` 可录制英文版。全套测试会重建 `reports/`，需要保留时请提前复制。

[同意用例](../../../tests/e2e/consent.spec.ts) · [断网用例](../../../tests/e2e/offline.spec.ts) · [个人信息用例](../../../tests/e2e/rights.spec.ts) · [截图](../../SCREENSHOTS.md) · [完整测试报告](../macos/TEST_REPORT.md)
