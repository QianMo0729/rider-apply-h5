# 项目结构

[English](STRUCTURE.en.md)

入口默认中文 `/`，英文为 `/en/`。两份 HTML 都会预渲染，使用同一个客户端脚本、同一份浏览器存储和两份独立版本的告知内容。`src/core/locale.ts` 负责语言和快捷选项，`mock/app/language.py` 处理请求语言，`mock/app/openapi_en.py` 生成英文接口说明。

```
├── docker-compose.yml     一条命令启动 H5 + mock；tests 服务跑全部测试
├── Dockerfile             四个阶段：构建、H5（nginx）、mock、测试
├── deploy/                nginx 配置模板；启动时把公司名、热线等写进页面
├── src/                   H5 源码（React + TypeScript）
│   ├── index.html         外壳：AI 标识、内联样式、安全策略。脚本没加载也能看到
│   ├── boot.js            首屏之前运行：跟随 iPhone 的系统文字大小，回来的人不闪告知页
│   ├── main.tsx app.tsx   启动、按地址选页面
│   ├── ui.tsx router.ts   共用组件、保留按钮位置的滚动提示、页面跳转
│   ├── browser.ts         可见区域跟随键盘、复制、下载、清理缓存
│   ├── recorder.ts        录音
│   ├── sw.js              断网时也能打开页面。只缓存页面，不缓存个人信息
│   ├── prerender.tsx      构建时把告知页写进 HTML，首屏不等脚本
│   ├── core/              和界面无关的逻辑，单元测试直接测这里
│   │   ├── app.ts         会话、消息队列、断网重发、预约、撤回删除
│   │   ├── api.ts         全部接口调用，对接时主要看它
│   │   ├── consent.ts     告知内容和版本号
│   │   ├── fields.ts      7 项的定义
│   │   ├── text.ts        识别政策出处、隐去证件号和手机号
│   │   └── time.ts copy.ts types.ts
│   ├── pages/             start 告知与结束页，chat 对话，stations 站点与预约，me 个人信息
│   └── styles/app.css     全部样式
├── mock/app/              任务 1、3、5 的模拟服务（FastAPI）
│   ├── agent.py dialog.py 会话接口、7 项问答规则
│   ├── booking.py         站点、预约、名额
│   ├── rights.py          同意、查看、更正、副本、撤回、保险箱
│   ├── policy.py store.py 合成的政策条目、站点和内存数据
│   └── tools.py           渠道二维码页、事件查询，只供演示和测试
├── mock/tests/            在进程内单独验证服务异常时的提示和响应语言
├── tests/
│   ├── unit/              核心逻辑，不开浏览器
│   ├── contract/          对运行中的接口逐条核对，可以指向真实服务
│   ├── e2e/               浏览器测试；h5.ts 是操作页面的统一入口，layout-check.ts 检查版面
│   └── ios/               iOS 模拟器里的真实 Safari（要 Mac + Xcode）
├── scripts/               构建、本地服务、测试总命令、报告、许可证检查
└── docs/                  文档、接口说明、测试证据
```

## 一句话怎么走

求职者点「发送」→ `core/app.ts` 先隐去证件号和手机号，存进本机队列 → 按顺序逐条发，每条带固定的 `Idempotency-Key` → 没连上就等，连上自动重发，服务端按键去重 → 回复里的 `progress` 更新进度条，`actions` 决定出站点卡、预约卡还是转人工。

## 改代码时

mock 在 Docker 里跑，页面在本机跑。改完刷新就能看到，不用重启：

```bash
docker compose up -d mock
npm ci
npm run dev                    # http://localhost:8080
```

8080 被占用就换一个：`PORT=8090 npm run dev`。

改了告知内容、接口或依赖，要跟着做一件事，忘了测试会失败：

| 改了什么 | 还要做 |
|---|---|
| `src/core/consent.ts` | 更新对应语言的 `CONSENT_VERSION` 和测试里的内容哈希，让任务 5 接受新版本 |
| `mock/app/` 的接口 | `npm run openapi`，同时更新 `docs/openapi.json` 与 `docs/openapi.en.json` |
| 依赖 | `npm run licenses -- --write`，更新依赖清单。改的是 Python 依赖，还要删掉 `mock/.venv` 重装 |
| 模拟服务的错误处理 | 装好本机依赖后执行 `(cd mock && .venv/bin/python -m unittest discover -s tests)` |
| 语言或布局 | 用浏览器测试检查中英文的常规和放大字号 |
| 测试的名字 | 同步改 `docs/ACCEPTANCE.md` 里的引用，以及 `scripts/test-labels.mjs` 的英文名称 |

## 几个取舍

- **AI 标识不归 React 管。** 它写在 HTML 外壳里，脚本出错或没加载时也在。
- **没用 Vite。** Vite 8 依赖 lightningcss（MPL-2.0），不在允许的许可证里，所以直接用 esbuild。
- **同意前不创建报名会话，不发送求职者信息。** 本机数据最多留 7 天，撤回时先等服务端确认删除，再清本机。
- **样式和告知页内联进 HTML。** 首屏只要一个请求。
- **切换语言。** 渠道参数和当前步骤随地址保留。浏览器禁止本地存储时，切换前会警告可能丢失进度。有未发送的草稿时也会先提醒，已保存的聊天记录保留原文。
