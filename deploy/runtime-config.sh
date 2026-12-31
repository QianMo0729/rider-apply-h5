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
COMPANY_NAME_EN=${COMPANY_NAME_EN:-$COMPANY_NAME}
HOTLINE_HOURS_EN=${HOTLINE_HOURS_EN:-$HOTLINE_HOURS}
for name in COMPANY_NAME COMPANY_NAME_EN HOTLINE HOTLINE_HOURS HOTLINE_HOURS_EN MAP_URL VOICE DEMO; do
  eval "value=\${$name:-}"
  [ -n "$value" ] || fail "$name 不能为空 / Value required"
  case $value in
    *[\"\<\>\\]* | *'
'*) fail "$name 里不能有引号、尖括号、反斜杠或换行 / Quotes, angle brackets, backslashes and newlines are forbidden" ;;
  esac
done
case $VOICE in server | off) ;; *) fail "VOICE 只能是 server 或 off / Expected server or off" ;; esac
case $DEMO in true | false) ;; *) fail "DEMO 只能是 true 或 false / Expected true or false" ;; esac

export COMPANY_NAME COMPANY_NAME_EN HOTLINE HOTLINE_HOURS HOTLINE_HOURS_EN MAP_URL VOICE DEMO
for dir in "$root" "$root/en"; do
  envsubst '$COMPANY_NAME $COMPANY_NAME_EN $HOTLINE $HOTLINE_HOURS $HOTLINE_HOURS_EN $MAP_URL $VOICE $DEMO' \
    < "$dir/index.template.html" > "$dir/index.html"
done
