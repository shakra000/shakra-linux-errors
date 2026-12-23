# errors — what is shouting on your server

**بالعربي:** أداة لينكس تقرأ سجل الأخطاء (journalctl) وتجمّعها حسب الخدمة: أي خدمة عم تشتكي، كم مرة، وآخر شي قالته — ومعها قائمة الخدمات الفاشلة وحالة القرص. ومعها صفحة تلصق فيها السجل وتشوف نفس التجميع.

Live page: **https://shakra000.github.io/shakra-linux-errors/**

A journal full of errors is hard to read line by line. This turns it into a short list: which unit is complaining, how many times, and the newest thing it said. Then it adds the two things people forget to check: failed units, and how full the disk is.

## Use it

```bash
curl -fsSL https://raw.githubusercontent.com/shakra000/shakra-linux-errors/main/errors.sh -o errors.sh
chmod +x errors.sh

./errors.sh                    # live journal, failed units, disk
./errors.sh --limit 50         # read fewer journal lines (default 300)
./errors.sh --journal saved.log   # parse a saved journalctl output
```

Output:

```
errors: shop
journal errors: 5 line(s)
     2  nginx                      2026-12-23T08:00:00
        upstream timed out again, this time on /checkout
     1  cron.service               2026-12-23T08:02:00
        Failed to start
     1  kernel                     2026-12-23T08:01:00
        EXT4-fs error (device sda1): unable to read block
     1  postgresql@14-main         2026-12-23T07:59:01
        FATAL: could not write to file "pg_wal/xlogtemp.42"

failed units: 0

disk:
  / 8.0G used of 504G (2%)
  inodes 178119 used (1%)
```

## How a line is grouped

- `nginx[812]: upstream timed out` becomes unit `nginx`, and the message is what came after the colon.
- `cron.service: Failed to start` becomes unit `cron.service`.
- A line with no unit, like a kernel message, is grouped as `kernel`, and the `kernel: ` prefix is dropped.
- Lines that only mark a boot (`-- Boot 1234 --`) are ignored.
- The newest timestamp wins, so each unit shows the most recent message, not the first one.

## Permissions

It runs `journalctl -p err`, so it sees what that command sees: your own services as a normal user, everything with `sudo`. Failed units come from `systemctl --failed`, which needs no root to read.

## The page

The page in `docs/` does the same grouping on text you paste, with the same rules. It cannot read the journal itself, so the reading is the script's job.

## Tests

```bash
bash tests/test_errors.sh     # 14 checks
node tests/errors.test.cjs    # 11 checks
```

The shell tests run the script against a saved journal and check the counts, the newest message, the unit parsing, the boot separator, `--limit`, an empty journal, a missing file and an unknown option. The Node tests check the same rules on the page's copy of the parser, plus sorting and Windows line endings.

## Files

- `errors.sh` — the tool
- `docs/index.html`, `docs/styles.css`, `docs/app.js` — the page
- `docs/errors.js` — the parser the page uses (plain script, also loads in Node)
- `tests/test_errors.sh`, `tests/errors.test.cjs`, `tests/sample-journal.log` — the tests and their fixture
- `docs/logo.png` — the Shakra mark

## Licence

MIT. Copyright (c) 2026 Majida Shakra.
