# 验证记录

每一步都写了命令、输入、预期和这次的实际结果，照着做就能复现。输入都是编造的数据。

**没有用真手机。** 第 1 到 4 步在 Docker 里跑，第 5 步用 iOS 模拟器。

代码版本：第 1 到 4 步是提交 `7b565df`，之后只加了报告和截图。第 5 步是它前面的 `848f712`，两者只差说明文档和 `.dockerignore`，页面代码一样。

## 1. 从全新克隆启动

```bash
git clone https://github.com/QianMo0729/rider-apply-h5.git
cd rider-apply-h5
docker compose up --build --wait
curl -s -o /dev/null -w '%{http_code}\n' 'http://localhost:8080/?source_channel=poster_metro_01'
curl -s http://localhost:8000/healthz
```

| 预期 | 实际 |
|---|---|
| 两个服务都变成 Healthy | 都是 Healthy。三个镜像不用缓存从零构建用了 101 秒，启动 11 秒（基础镜像已提前下载，依赖包走 README 里的国内源） |
| H5 返回 200 | 200 |
| mock 返回 `{"status":"ok"}` | `{"status":"ok"}` |

## 2. 全套自动化测试

```bash
docker compose run --rm tests
```

| 预期 | 实际 |
|---|---|
| 退出码 0，最后写「全部通过」 | 退出码 0。全部通过：264 项通过，0 项失败，5 项跳过，用时 208 秒。跳过的是语音用例，Linux 版 WebKit 不能录音 |
| 报告写到 `reports/TEST_REPORT.md` | 这次的报告是 [TEST_REPORT.md](TEST_REPORT.md) |

同一套测试在 macOS 上用 `npm test` 跑：269 项全部通过，没有跳过，用时 76 秒，见[报告](evidence/macos/TEST_REPORT.md)。

## 3. 断网 10 秒：真的把服务停掉

先在 http://localhost:8080 报名到一半，填好称呼和出生年月（2/7）。然后：

```bash
docker compose stop h5
# 在页面上发一句「东湖街道」，等 12 秒
docker compose start h5
```

| 预期 | 实际（Chromium 和 WebKit 结果一样，停了 12.1 秒） |
|---|---|
| 出现「网络断了，已填的都在。连上后自动继续。」 | 出现，进度还是 2/7 |
| 「东湖街道」下面写「还没发出，连上网自动发」 | 是 |
| 服务恢复后提示消失，那句话自动发出，进度变成 3/7 | 恢复后 3.3 秒完成 |
| 那句话只有一条，之前的对话都在 | 是 |

## 4. 直接调接口

整段粘贴到终端就能跑。它访问的是 H5 对外的地址，和手机一样经过 nginx。

```bash
API=http://localhost:8080/api/v1
NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
post() { curl -s -X POST "$API$1" -H 'Content-Type: application/json' -H "Authorization: Bearer $TOKEN" -d "$2"; echo; }
pick() { sed -E "s/.*\"$1\":\"([^\"]+)\".*/\1/"; }
WHO="\"consent_version\":\"1.0.0\",\"consent_at\":\"$NOW\",\"source_channel\":\"poster_metro_01\""

post /agent/sessions '{}'
CONSENT=$(post /consents "{$WHO}" | pick consent_id)
SESSION=$(post /agent/sessions "{\"consent_id\":\"$CONSENT\",$WHO}")
TOKEN=$(echo "$SESSION" | pick session_token)
ID=$(echo "$SESSION" | pick session_id)

say() { post "/agent/sessions/$ID/messages" "{\"text\":\"$1\"}"; }
say '我叫王小明，1991年5月，想做全职'
say '要交押金吗'
say '你们老板是谁'
say '东湖街道'
say '有'
say '马上可以'
say '1 到 3 年'
curl -s "$API/candidates/me" -H "Authorization: Bearer $TOKEN"; echo
post /vault/detokenize '{"token":"tok_name_x","reason":"test"}'
post /consents/withdraw
curl -s "$API/candidates/me" -H "Authorization: Bearer $TOKEN"; echo
```

| 输入 | 预期 | 实际 |
|---|---|---|
| 不带同意记录就建会话 | 拒绝 | 403 `consent_required`「要先同意告知内容才能开始」 |
| 我叫王小明，1991年5月，想做全职 | 一句话记下 3 项 | 3/7，称呼显示「王\*\*」，接着问区域 |
| 要交押金吗 | 带出处回答，进度不变 | 「不收押金……〔出处：《装备与押金说明（示例）》v2.0〕」，3/7 |
| 你们老板是谁 | 没有依据就不答，转人工 | 「这个问题我没查到依据，不能乱说」，`actions` 是 `handoff`，3/7 |
| 东湖街道、有、马上可以、1 到 3 年 | 逐项加到 7/7 | 4/7、5/7、6/7、7/7，最后问要不要约面试 |
| 查看我的信息 | 只有令牌和打码后的姓名 | `name_token` 是 `tok_name_…`，`masked.name` 是「王\*\*」 |
| 用求职者令牌还原明文 | 拒绝 | 403 `forbidden`「没有权限」 |
| 撤回同意 | 全部删除，给回执 | 回执 `DEL-D3BC075A`，删除了报名信息、对话记录、面试预约、同意记录 |
| 撤回后再查看 | 令牌失效 | 401 `session_revoked`「授权已撤回，信息已删除」 |

换成真实服务后用的契约测试，这次也对着 nginx 跑了一遍（`API_ORIGIN=http://localhost:8080 CONTRACT_REAL=1 npm run test:contract`）：37 条通过，2 条只对 mock 有意义的跳过。

## 5. 真实的 iOS Safari（模拟器）

要一台装了 Xcode 的 Mac。

```bash
npm ci
npm run test:ios
```

| 预期 | 实际 |
|---|---|
| 退出码 0，每个用例都是 ✓ | 退出码 0，8 个用例都是 ✓，见[结果](evidence/ios/RESULT.md)和[照片](evidence/ios/safari.jpg) |

真实 Safari 查出过五个电脑浏览器上看不到的问题，都已修好并加了自动检查：

- 页面放大到 150% 后，同意勾选框在屏幕外，滑不到。
- 打开着的页面再放大，同意的文字压到按钮上。
- 键盘开着时点「发送」，页面先动了一下，第一下点空。
- 在 iPhone「设置」里把文字调大，页面不跟着变。
- 文字调大后，对话里有一半快捷回答在屏幕外，也没有提示。
