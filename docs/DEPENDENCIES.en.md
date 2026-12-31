# Dependencies and licensing

[中文版](DEPENDENCIES.md) · [English README](../README.en.md)

The requested allowlist covers MIT, Apache-2.0, BSD and PostgreSQL. The automated inventory checks the two lock files and both language editions of the dependency list. It flags any additional license outside the allowlist.

**One exception needs the client's approval.** FastAPI in the Python mock requires `typing-extensions` (PSF-2.0). The check records this specific package and license as a known exception. A successful check does not imply client approval. See [the package metadata](https://pypi.org/project/typing-extensions/).

## What ships to the browser

The browser bundle includes React, React DOM and Scheduler, all MIT-licensed. The app serves their license texts at `/licenses.txt`. Build tools include esbuild. The mock uses FastAPI, Pydantic, Uvicorn and Segno. Playwright and Ajv are used in tests.

## Inventory boundaries

- The table covers pinned npm and Python packages. Operating-system packages in the Node, nginx and Python base images are outside that scope. Their distributions can include GPL tools such as BusyBox.
- Playwright is Apache-2.0. Its test browsers and multimedia tools may include LGPL components. They run in the test image and are excluded from the H5 runtime.
- This project avoids Vite 8 with lightningcss and axe-core because their dependency chains would introduce MPL-2.0.

Run `npm run licenses` to check both lists. With the project dependencies installed, run `npm run licenses -- --write` to regenerate them. The [machine-readable inventory](dependencies.en.json) lists the same package names, versions and licenses in the same order.

<!-- inventory -->
| Name | Version | License | Use |
|---|---|---|---|
| @playwright/test | 1.66.1 | Apache-2.0 | Tests and type checking |
| @types/node | 26.6.12 | MIT | Tests and type checking |
| @types/react | 19.3.4 | MIT | Tests and type checking |
| @types/react-dom | 19.3.0 | MIT | Tests and type checking |
| @typescript/typescript-aix-ppc64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-android-arm64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-darwin-arm64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-darwin-x64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-freebsd-arm64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-freebsd-x64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-linux-arm | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-linux-arm64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-linux-loong64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-linux-mips64el | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-linux-ppc64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-linux-riscv64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-linux-s390x | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-linux-x64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-netbsd-arm64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-netbsd-x64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-openbsd-arm64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-openbsd-x64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-sunos-x64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-win32-arm64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| @typescript/typescript-win32-x64 | 7.1.2 | Apache-2.0 | Tests and type checking |
| ajv | 8.21.0 | MIT | Tests and type checking |
| csstype | 3.2.4 | MIT | Tests and type checking |
| fast-deep-equal | 3.1.5 | MIT | Tests and type checking |
| fast-uri | 3.1.9 | BSD-3-Clause | Tests and type checking |
| json-schema-traverse | 1.1.0 | MIT | Tests and type checking |
| playwright | 1.66.1 | Apache-2.0 | Tests and type checking |
| playwright-core | 1.66.1 | Apache-2.0 | Tests and type checking |
| require-from-string | 2.0.2 | MIT | Tests and type checking |
| typescript | 7.1.2 | Apache-2.0 | Tests and type checking |
| undici-types | 8.9.0 | MIT | Tests and type checking |
| @esbuild/aix-ppc64 | 0.28.2 | MIT | H5 build |
| @esbuild/android-arm | 0.28.2 | MIT | H5 build |
| @esbuild/android-arm64 | 0.28.2 | MIT | H5 build |
| @esbuild/android-x64 | 0.28.2 | MIT | H5 build |
| @esbuild/darwin-arm64 | 0.28.2 | MIT | H5 build |
| @esbuild/darwin-x64 | 0.28.2 | MIT | H5 build |
| @esbuild/freebsd-arm64 | 0.28.2 | MIT | H5 build |
| @esbuild/freebsd-x64 | 0.28.2 | MIT | H5 build |
| @esbuild/linux-arm | 0.28.2 | MIT | H5 build |
| @esbuild/linux-arm64 | 0.28.2 | MIT | H5 build |
| @esbuild/linux-ia32 | 0.28.2 | MIT | H5 build |
| @esbuild/linux-loong64 | 0.28.2 | MIT | H5 build |
| @esbuild/linux-mips64el | 0.28.2 | MIT | H5 build |
| @esbuild/linux-ppc64 | 0.28.2 | MIT | H5 build |
| @esbuild/linux-riscv64 | 0.28.2 | MIT | H5 build |
| @esbuild/linux-s390x | 0.28.2 | MIT | H5 build |
| @esbuild/linux-x64 | 0.28.2 | MIT | H5 build |
| @esbuild/netbsd-arm64 | 0.28.2 | MIT | H5 build |
| @esbuild/netbsd-x64 | 0.28.2 | MIT | H5 build |
| @esbuild/openbsd-arm64 | 0.28.2 | MIT | H5 build |
| @esbuild/openbsd-x64 | 0.28.2 | MIT | H5 build |
| @esbuild/openharmony-arm64 | 0.28.2 | MIT | H5 build |
| @esbuild/sunos-x64 | 0.28.2 | MIT | H5 build |
| @esbuild/win32-arm64 | 0.28.2 | MIT | H5 build |
| @esbuild/win32-ia32 | 0.28.2 | MIT | H5 build |
| @esbuild/win32-x64 | 0.28.2 | MIT | H5 build |
| esbuild | 0.28.2 | MIT | H5 build |
| react | 19.3.1 | MIT | H5 runtime |
| react-dom | 19.3.1 | MIT | H5 runtime |
| scheduler | 0.28.0 | MIT | H5 runtime |
| annotated-doc | 0.0.7 | MIT | Mock service |
| annotated-types | 0.9.0 | MIT | Mock service |
| anyio | 4.17.0 | MIT | Mock service |
| click | 8.5.1 | BSD-3-Clause | Mock service |
| fastapi | 0.170.8 | MIT | Mock service |
| h11 | 0.16.0 | MIT | Mock service |
| idna | 3.22 | BSD-3-Clause | Mock service |
| opentelemetry-api | 1.46.2 | Apache-2.0 | Mock service |
| pydantic | 2.14.4 | MIT | Mock service |
| pydantic-core | 2.50.5 | MIT | Mock service |
| segno | 1.6.6 | BSD-3-Clause | Mock service |
| starlette | 1.11.2 | BSD-3-Clause | Mock service |
| typing-extensions | 4.16.0 | PSF-2.0 | Mock service |
| typing-inspection | 0.4.5 | MIT | Mock service |
| uvicorn | 0.58.0 | BSD-3-Clause | Mock service |
<!-- /inventory -->
