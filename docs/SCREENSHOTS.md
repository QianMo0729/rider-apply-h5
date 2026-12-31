# 截图

图片由自动化测试拍下，没有修过。WebKit 模拟 iPhone Safari，Chromium 模拟安卓 Chrome。**都不是真手机拍的。**

## 报名全流程和各种状态

从告知同意到预约结果，再到个人信息、断网、语音、出错、横屏和弹出键盘。

![WebKit：全流程](evidence/screens/webkit-journey.jpg)

Chromium 的同一组画面：[打开](evidence/screens/chromium-journey.jpg)

## 真实的 iOS Safari

iOS 模拟器里系统自带的 Safari，键盘、年份菜单、下载和麦克风的询问都是系统画的。40 开头是 100% 字号，50 开头是 Safari 页面缩放 150%，60 开头是微信那种 150%，70 开头是在 iPhone「设置」里把文字调大，页面跟着放大到 150%。结果见 [RESULT.md](evidence/ios/RESULT.md)。

![iOS 模拟器里的 Safari](evidence/ios/safari.jpg)

## 三种宽度 × 四种字号

每张图有同样的 27 个画面。每个画面拍照前都由程序检查过有没有溢出、重叠、裁切。

| 宽度 | 100% | 150% 页面缩放 | 150% 系统字号 | 150% 微信字号 |
|---|---|---|---|---|
| 375 px | [WebKit](evidence/screens/webkit-375-100.jpg)、[Chromium](evidence/screens/chromium-375-100.jpg) | [WebKit](evidence/screens/webkit-375-150-zoom.jpg)、[Chromium](evidence/screens/chromium-375-150-zoom.jpg) | [WebKit](evidence/screens/webkit-375-150-font.jpg)、[Chromium](evidence/screens/chromium-375-150-font.jpg) | [WebKit](evidence/screens/webkit-375-150-wechat.jpg)、[Chromium](evidence/screens/chromium-375-150-wechat.jpg) |
| 390 px | [WebKit](evidence/screens/webkit-390-100.jpg)、[Chromium](evidence/screens/chromium-390-100.jpg) | [WebKit](evidence/screens/webkit-390-150-zoom.jpg)、[Chromium](evidence/screens/chromium-390-150-zoom.jpg) | [WebKit](evidence/screens/webkit-390-150-font.jpg)、[Chromium](evidence/screens/chromium-390-150-font.jpg) | [WebKit](evidence/screens/webkit-390-150-wechat.jpg)、[Chromium](evidence/screens/chromium-390-150-wechat.jpg) |
| 414 px | [WebKit](evidence/screens/webkit-414-100.jpg)、[Chromium](evidence/screens/chromium-414-100.jpg) | [WebKit](evidence/screens/webkit-414-150-zoom.jpg)、[Chromium](evidence/screens/chromium-414-150-zoom.jpg) | [WebKit](evidence/screens/webkit-414-150-font.jpg)、[Chromium](evidence/screens/chromium-414-150-font.jpg) | [WebKit](evidence/screens/webkit-414-150-wechat.jpg)、[Chromium](evidence/screens/chromium-414-150-wechat.jpg) |

单张原图不进仓库。跑一遍测试，它们会出现在 `reports/screenshots/`。
