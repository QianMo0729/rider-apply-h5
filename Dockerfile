# Base images can be swapped for a mirror, for example:
#   docker compose build --build-arg NODE_IMAGE=registry.example.cn/node:24-alpine
ARG NODE_IMAGE=node:24-alpine
ARG NGINX_IMAGE=nginx:1.30-alpine
ARG PYTHON_IMAGE=python:3.12-slim
ARG PLAYWRIGHT_IMAGE=mcr.microsoft.com/playwright:v1.66.1-noble

# ---- H5: build once, serve static files -----------------------------------------
FROM ${NODE_IMAGE} AS build
ARG NPM_REGISTRY=https://registry.npmjs.org/
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund --registry=${NPM_REGISTRY}
COPY scripts/build.mjs scripts/
COPY src src
RUN node scripts/build.mjs

FROM ${NGINX_IMAGE} AS h5
ENV COMPANY_NAME=示例招聘方 \
    COMPANY_NAME_EN="Demo Riders" \
    HOTLINE_HOURS_EN="Daily 09:00–18:00 (UTC+8)" \
    HOTLINE=000-0000-1807 \
    HOTLINE_HOURS="每天 9:00–18:00" \
    VOICE=server \
    DEMO=true \
    AGENT_UPSTREAM=http://mock:8000 \
    BOOKING_UPSTREAM=http://mock:8000 \
    RIGHTS_UPSTREAM=http://mock:8000 \
    SPEECH_UPSTREAM=http://mock:8000 \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
COPY deploy/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --chmod=755 deploy/runtime-config.sh /docker-entrypoint.d/30-runtime-config.sh
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=5s --timeout=3s --start-period=5s --retries=10 \
  CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1

# ---- Mock of tasks 1, 3 and 5 ------------------------------------------------------
FROM ${PYTHON_IMAGE} AS mock
ARG PIP_INDEX_URL=https://pypi.org/simple
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv
COPY mock/requirements.txt ./
RUN pip install --no-cache-dir --disable-pip-version-check --root-user-action=ignore --require-hashes \
      --index-url ${PIP_INDEX_URL} -r requirements.txt
COPY mock/app app
USER nobody
EXPOSE 8000
HEALTHCHECK --interval=5s --timeout=3s --start-period=10s --retries=10 \
  CMD ["python", "-c", "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/healthz', timeout=2)"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]

# ---- Automated tests, with browsers -------------------------------------------------
FROM ${PLAYWRIGHT_IMAGE} AS tests
ARG NPM_REGISTRY=https://registry.npmjs.org/
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund --registry=${NPM_REGISTRY}
COPY . .
CMD ["node", "scripts/test.mjs"]
