# 依赖清单与许可证

[English](DEPENDENCIES.en.md)

发单方要求依赖只用 MIT / Apache-2.0 / BSD / PostgreSQL，禁用 GPL / AGPL。`npm run licenses` 会核对清单和锁文件，只对下述 Python 包的 PSF-2.0 许可保留例外，其他超出允许范围的依赖会导致检查失败。检查通过不代表发单方接受例外。

## 发给求职者手机的

只有 react、react-dom、scheduler，都是 MIT。许可证全文随页面发布在 `/licenses.txt`。

## 要你知道的例外

- **typing-extensions 是 PSF-2.0**，不在四种之内。需要发单方明确同意。FastAPI 必须依赖它，而 FastAPI 是契约指定的，去不掉。它只在 mock 里用，不发给求职者。
- **基础镜像的系统软件不在这份清单里。** `node`、`nginx`、`python` 官方镜像基于 Alpine 或 Debian，里面有 BusyBox 等 GPL 系统工具。它们是运行环境，没有和本项目的代码链接。契约指定用 Docker，这一点避免不了。
- **测试用的浏览器不随产品发布。** Playwright 本身是 Apache-2.0，它下载的 Chromium、WebKit、FFmpeg 含 LGPL 部分，只在测试镜像里。

因许可证放弃的：Vite 8（带 MPL-2.0 的 lightningcss）、axe-core（MPL-2.0）。

## 全部依赖

由 `npm run licenses -- --write` 根据锁文件和已安装的包生成，机器可读版本是 [dependencies.json](dependencies.json)。

<!-- inventory -->
| 名称 | 版本 | 许可证 | 用途 |
|---|---|---|---|
| @playwright/test | 1.66.1 | Apache-2.0 | 测试与类型检查 |
| @types/node | 26.6.12 | MIT | 测试与类型检查 |
| @types/react | 19.3.4 | MIT | 测试与类型检查 |
| @types/react-dom | 19.3.0 | MIT | 测试与类型检查 |
| @typescript/typescript-aix-ppc64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-android-arm64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-darwin-arm64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-darwin-x64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-freebsd-arm64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-freebsd-x64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-linux-arm | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-linux-arm64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-linux-loong64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-linux-mips64el | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-linux-ppc64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-linux-riscv64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-linux-s390x | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-linux-x64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-netbsd-arm64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-netbsd-x64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-openbsd-arm64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-openbsd-x64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-sunos-x64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-win32-arm64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| @typescript/typescript-win32-x64 | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| ajv | 8.21.0 | MIT | 测试与类型检查 |
| csstype | 3.2.4 | MIT | 测试与类型检查 |
| fast-deep-equal | 3.1.5 | MIT | 测试与类型检查 |
| fast-uri | 3.1.9 | BSD-3-Clause | 测试与类型检查 |
| json-schema-traverse | 1.1.0 | MIT | 测试与类型检查 |
| playwright | 1.66.1 | Apache-2.0 | 测试与类型检查 |
| playwright-core | 1.66.1 | Apache-2.0 | 测试与类型检查 |
| require-from-string | 2.0.2 | MIT | 测试与类型检查 |
| typescript | 7.1.2 | Apache-2.0 | 测试与类型检查 |
| undici-types | 8.9.0 | MIT | 测试与类型检查 |
| @esbuild/aix-ppc64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/android-arm | 0.28.2 | MIT | H5 构建 |
| @esbuild/android-arm64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/android-x64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/darwin-arm64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/darwin-x64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/freebsd-arm64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/freebsd-x64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/linux-arm | 0.28.2 | MIT | H5 构建 |
| @esbuild/linux-arm64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/linux-ia32 | 0.28.2 | MIT | H5 构建 |
| @esbuild/linux-loong64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/linux-mips64el | 0.28.2 | MIT | H5 构建 |
| @esbuild/linux-ppc64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/linux-riscv64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/linux-s390x | 0.28.2 | MIT | H5 构建 |
| @esbuild/linux-x64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/netbsd-arm64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/netbsd-x64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/openbsd-arm64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/openbsd-x64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/openharmony-arm64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/sunos-x64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/win32-arm64 | 0.28.2 | MIT | H5 构建 |
| @esbuild/win32-ia32 | 0.28.2 | MIT | H5 构建 |
| @esbuild/win32-x64 | 0.28.2 | MIT | H5 构建 |
| esbuild | 0.28.2 | MIT | H5 构建 |
| react | 19.3.1 | MIT | H5 运行时 |
| react-dom | 19.3.1 | MIT | H5 运行时 |
| scheduler | 0.28.0 | MIT | H5 运行时 |
| annotated-doc | 0.0.7 | MIT | mock 服务 |
| annotated-types | 0.9.0 | MIT | mock 服务 |
| anyio | 4.17.0 | MIT | mock 服务 |
| click | 8.5.1 | BSD-3-Clause | mock 服务 |
| fastapi | 0.170.8 | MIT | mock 服务 |
| h11 | 0.16.0 | MIT | mock 服务 |
| idna | 3.22 | BSD-3-Clause | mock 服务 |
| opentelemetry-api | 1.46.2 | Apache-2.0 | mock 服务 |
| pydantic | 2.14.4 | MIT | mock 服务 |
| pydantic-core | 2.50.5 | MIT | mock 服务 |
| segno | 1.6.6 | BSD-3-Clause | mock 服务 |
| starlette | 1.11.2 | BSD-3-Clause | mock 服务 |
| typing-extensions | 4.16.0 | PSF-2.0 | mock 服务 |
| typing-inspection | 0.4.5 | MIT | mock 服务 |
| uvicorn | 0.58.0 | BSD-3-Clause | mock 服务 |
<!-- /inventory -->
