#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
[ "$(sh bin/version.sh)" = 1.0.0 ] || { echo "FAIL version"; exit 1; }
echo "ok version"
