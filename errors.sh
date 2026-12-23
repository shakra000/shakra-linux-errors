#!/usr/bin/env bash
# errors.sh — what is broken on this machine, in one screen.
#
#   ./errors.sh                    # read the live journal and systemctl
#   ./errors.sh --journal FILE     # parse a saved journalctl output instead
#   ./errors.sh --limit 50         # how many journal lines to read (default 300)
#
# It groups error-level journal lines by unit, counts them, and shows the
# newest message from each. Then it lists failed units and how full the disk is.

set -uo pipefail

LIMIT=300
JOURNAL=""
while [ $# -gt 0 ]; do
  case "$1" in
    --journal) JOURNAL="${2:-}"; shift 2 ;;
    --limit)   LIMIT="${2:-300}"; shift 2 ;;
    -h|--help) sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "errors: unknown option $1" >&2; exit 2 ;;
  esac
done

have() { command -v "$1" >/dev/null 2>&1; }

report_errors() {
  tmp=$(mktemp)
  cat > "$tmp"

  total=$(awk '
    { line = $0; sub(/^[ \t]+/, "", line); sub(/[ \t]+$/, "", line)
      if (line == "" || substr(line, 1, 2) == "--") next
      n++ }
    END { print n + 0 }
  ' "$tmp")
  printf "journal errors: %s line(s)\n" "$total"

  awk '
    function trim(t) { sub(/^[ \t]+/, "", t); sub(/[ \t]+$/, "", t); return t }
    {
      line = trim($0)
      if (line == "" || substr(line, 1, 2) == "--") next
      ts = ""
      if (substr(line, 5, 1) == "-" && substr(line, 8, 1) == "-" && substr(line, 11, 1) == "T") {
        ts = substr(line, 1, 19)
        rest = substr(line, 20)
        p = index(rest, " "); if (p > 0) rest = substr(rest, p + 1)
        p = index(rest, " "); if (p > 0) rest = substr(rest, p + 1)
        line = trim(rest)
      }
      unit = "kernel"
      msg = line
      b = index(line, "[")
      if (b > 1) {
        e = index(line, "]:")
        if (e > b) { unit = substr(line, 1, b - 1); msg = substr(line, e + 2) }
      } else {
        c = index(line, ": ")
        if (c > 1) {
          head = substr(line, 1, c - 1)
          if (head ~ /\.(service|socket|timer|mount|scope)$/) { unit = head; msg = substr(line, c + 2) }
        }
      }
      msg = trim(msg)
      if (unit == "kernel") sub(/^kernel: /, "", msg)
      count[unit]++
      units[unit] = 1
      if (ts != "") {
        if (ts > newest[unit]) { newest[unit] = ts; sample[unit] = msg }
      } else if (sample[unit] == "") sample[unit] = msg
    }
    END {
      for (u in units) printf "%09d\t%s\t%s\t%s\n", count[u], u, newest[u], sample[u]
    }
  ' "$tmp" | sort -t"	" -k1,1nr | awk -F'\t' '
    NF == 4 {
      printf "  %4d  %-26s %s\n", $1 + 0, $2, ($3 == "" ? "(no timestamp)" : $3)
      if ($4 != "") printf "        %s\n", substr($4, 1, 96)
    }'

  rm -f "$tmp"
}

echo "errors: $(hostname 2>/dev/null || echo this machine)"

if [ -n "$JOURNAL" ]; then
  if [ ! -f "$JOURNAL" ]; then echo "errors: $JOURNAL is not a file" >&2; exit 2; fi
  head -n "$LIMIT" "$JOURNAL" | report_errors
elif have journalctl; then
  journalctl -p err -n "$LIMIT" --no-pager -o short-iso 2>/dev/null | report_errors
else
  echo "no journalctl on this machine, and no --journal file given" >&2
fi

echo
if have systemctl; then
  FAILED=$(systemctl --failed --no-legend --plain 2>/dev/null | awk '{print $1}' | grep -v '^$' || true)
  COUNT=$(printf '%s\n' "$FAILED" | grep -c '[^[:space:]]' || true)
  echo "failed units: $COUNT"
  [ "$COUNT" -gt 0 ] && printf '%s\n' "$FAILED" | sed 's/^/  /'
else
  echo "failed units: systemctl not found"
fi

echo
if have df; then
  echo "disk:"
  df -h / 2>/dev/null | awk 'NR == 2 { printf "  / %s used of %s (%s)\n", $3, $2, $5 }'
  df -i / 2>/dev/null | awk 'NR == 2 { printf "  inodes %s used (%s)\n", $3, $5 }'
fi
