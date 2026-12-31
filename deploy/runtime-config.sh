#!/bin/sh
# Fills the deployer's settings into index.html each time the container starts, so one image serves every environment.
# Installed as /docker-entrypoint.d/30-runtime-config.sh in the h5 image.
set -eu

root=${HTML_ROOT:-/usr/share/nginx/html}

# The default holds braces, which a compose file cannot express, so it lives here.
[ -n "${MAP_URL:-}" ] || MAP_URL='https://uri.amap.com/navigation?to={lng},{lat},{name}&mode=ride&callnative=1'

fail() {
  echo "runtime-config: $1" >&2
  exit 1
}

# These values land inside HTML and JSON, so characters that could break out of a string are refused.
for name in COMPANY_NAME HOTLINE HOTLINE_HOURS MAP_URL VOICE DEMO; do
  eval "value=\${$name:-}"
  [ -n "$value" ] || fail "$name 不能为空"
  case $value in
    *[\"\<\>\\]* | *'
'*) fail "$name 里不能有引号、尖括号、反斜杠或换行" ;;
  esac
done
case $VOICE in server | off) ;; *) fail "VOICE 只能是 server 或 off" ;; esac
case $DEMO in true | false) ;; *) fail "DEMO 只能是 true 或 false" ;; esac

export COMPANY_NAME HOTLINE HOTLINE_HOURS MAP_URL VOICE DEMO
envsubst '$COMPANY_NAME $HOTLINE $HOTLINE_HOURS $MAP_URL $VOICE $DEMO' \
  < "$root/index.template.html" > "$root/index.html"
