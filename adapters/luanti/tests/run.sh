#!/bin/sh
# Runs the mod's tests and fails unless every line ran.
set -eu
cd "$(dirname "$0")/.."
rm -f luacov.stats.out luacov.report.out
busted --coverage --output=junit -Xoutput /src/reports/tests/luanti.xml tests
luacov
tail -n 6 luacov.report.out
grep -Eq '^Total .* 100\.00%$' luacov.report.out
rm -f luacov.stats.out luacov.report.out
