# iOS 模拟器里的真实 Safari

[English](RESULT.en.md)

在 iPhone 17e 模拟器的 iOS 27.0 系统 Safari 中分两次验证，9 个用例均有通过记录。未使用实体手机或微信客户端。

第一次在 [c81d8be](https://github.com/QianMo0729/rider-apply-h5/commit/c81d8be) 上运行 `npm run test:ios`，8 项通过。主机中途休眠，150% 页面缩放用例在 Xcode 模拟触控事件时超时（956 秒）。

在 [f00a2c7](https://github.com/QianMo0729/rider-apply-h5/commit/f00a2c7) 上运行 `npm run test:ios -- PageZoomTests`，该项单独复测通过。两次的应用、模拟服务、模拟器脚本和 Swift 测试相同。时长包括主机休眠的时间。下表只有页面缩放行和编号 50 至 57 的截图取自复测。

| 范围 | 报告时间（北京时间） | 结果 |
|---|---|---|
| 全量 | 2026-12-31 22:57:04 | 8 项通过，1 项 Xcode 超时 |
| 页面缩放 | 2026-12-31 23:39:09 | 1 项通过 |

## 按用例汇总

| 用例 | 检查什么 | 结果 | 用时 |
|---|---|---|---|
| EnglishTests | 从中文切换英文，完成 7 项报名、政策问答、预约、查看和删除 | ✓ | 71 秒 |
| JourneyTests | 渠道入口 → 同意 → 7 项 → 政策问答 → 选站点 → 预约 → 结果页，含键盘、系统年份菜单、横屏 | ✓ | 80 秒 |
| MicrophoneTests | 不给麦克风权限：说明原因，回到打字 | ✓ | 46 秒 |
| NormalTextTests | 100% 字号走完整个流程，逐屏由程序检查溢出、重叠、裁切，最后转横屏 | ✓ | 62 秒 |
| OfflineTests | 断网超过 10 秒，中途关掉 Safari 再打开；恢复后会话和进度都在，没发出的话自动补发 | ✓ | 42 秒 |
| PageZoomTests | 用 Safari 的「页面缩放」调到 150%，同样逐屏检查 | ✓ | 1008 秒 |
| RightsTests | 查看、更正、下载副本、撤回删除，重新打开是全新的 | ✓ | 87 秒 |
| SystemTextTests | 页面开着，去 iPhone「设置」把文字调大再回来：页面跟着放大到 150%，同样逐屏检查 | ✓ | 78 秒 |
| WeChatTextTests | 像 iPhone 微信那样只把文字放大到 150%（同一个系统设置项，不是真微信），同样逐屏检查 | ✓ | 65 秒 |

实测断网时长 11 秒。

[英文流程](safari-en.jpg) · [全部截图](safari.jpg)
