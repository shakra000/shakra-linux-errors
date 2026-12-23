#!/usr/bin/env bash
# Tests for errors.sh. Run: bash tests/test_errors.sh
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

pass=0
fail=0

check() { # check <name> <haystack> <needle>
  if printf '%s' "$2" | grep -qF -- "$3"; then
    pass=$((pass + 1)); printf 'ok  %s\n' "$1"
  else
    fail=$((fail + 1)); printf 'FAIL %s\n     wanted: %s\n     got: %s\n' "$1" "$3" "$(printf '%s' "$2" | head -8)"
  fi
}

refute() {
  if printf '%s' "$2" | grep -qF -- "$3"; then
    fail=$((fail + 1)); printf 'FAIL %s\n     should not contain: %s\n' "$1" "$3"
  else
    pass=$((pass + 1)); printf 'ok  %s\n' "$1"
  fi
}

OUT=$(./errors.sh --journal tests/sample-journal.log)

check "counts a unit that logs twice" "$OUT" "2  nginx"
check "keeps the newest timestamp for a unit" "$OUT" "2026-12-23T08:00:00"
check "shows the newest message, not the oldest" "$OUT" "upstream timed out again, this time on /checkout"
check "parses a unit with an at-sign" "$OUT" "postgresql@14-main"
check "parses a .service line without a pid" "$OUT" "cron.service"
check "groups kernel lines" "$OUT" "kernel"
check "drops the kernel prefix from the message" "$OUT" "EXT4-fs error (device sda1): unable to read block"
check "counts the journal lines" "$OUT" "journal errors: 5 line(s)"
refute "ignores the boot separator" "$OUT" "Boot 9f3c2a"
check "prints a disk line" "$OUT" "used of"

OUT2=$(./errors.sh --journal tests/sample-journal.log --limit 2)
check "honours --limit" "$OUT2" "journal errors: 2 line(s)"

EMPTY=$(mktemp)
./errors.sh --journal "$EMPTY" > /tmp/err-empty.out 2>&1
check "an empty journal says zero" "$(cat /tmp/err-empty.out)" "journal errors: 0 line(s)"
rm -f "$EMPTY"

./errors.sh --journal /nope/nope.log > /tmp/err-missing.out 2>&1
if [ $? -eq 2 ]; then pass=$((pass + 1)); printf 'ok  %s\n' "a missing file exits 2"; else fail=$((fail + 1)); printf 'FAIL %s\n' "a missing file exits 2"; fi

./errors.sh --bogus > /tmp/err-bogus.out 2>&1
if [ $? -eq 2 ]; then pass=$((pass + 1)); printf 'ok  %s\n' "an unknown option exits 2"; else fail=$((fail + 1)); printf 'FAIL %s\n' "an unknown option exits 2"; fi

printf '\n%d passed, %d failed\n' "$pass" "$fail"
[ "$fail" -eq 0 ]
