#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
[ "$(sh bin/version.sh)" = 1.0.0 ] || { echo "FAIL version"; exit 1; }
echo "ok version"

out="$(printf 'token=abc123' | sh bin/redact.sh)"
[ "$out" = "token=***" ] || { echo "FAIL redact one at line start"; exit 1; }

out="$(printf 'req token=abc123 end' | sh bin/redact.sh)"
[ "$out" = "req token=*** end" ] || { echo "FAIL redact one mid-line"; exit 1; }

out="$(printf 'token=abc def' | sh bin/redact.sh)"
[ "$out" = "token=*** def" ] || { echo "FAIL redact value ends at space"; exit 1; }

out="$(printf 'a token=x b token=y' | sh bin/redact.sh)"
[ "$out" = "a token=*** b token=***" ] || { echo "FAIL redact multiple per line"; exit 1; }

out="$(printf 'mytoken=secret' | sh bin/redact.sh)"
[ "$out" = "mytoken=secret" ] || { echo "FAIL redact mytoken must not change"; exit 1; }

out="$(printf 'no secret here just text' | sh bin/redact.sh)"
[ "$out" = "no secret here just text" ] || { echo "FAIL redact no match must pass through"; exit 1; }

out="$(printf '' | sh bin/redact.sh)"
[ -z "$out" ] || { echo "FAIL redact empty input"; exit 1; }

echo "ok redact"
