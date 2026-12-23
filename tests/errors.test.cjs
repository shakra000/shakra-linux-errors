const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const E = require("../docs/errors.js");

let pass = 0;
function t(name, fn) { fn(); pass++; console.log("ok  " + name); }

const sample = fs.readFileSync(path.join(__dirname, "sample-journal.log"), "utf8");

t("groups the sample journal by unit", () => {
  const r = E.parseJournal(sample);
  assert.equal(r.total, 5);
  assert.deepEqual(r.groups.map((g) => g.unit), ["nginx", "cron.service", "kernel", "postgresql@14-main"]);
  assert.equal(r.groups[0].count, 2);
});

t("keeps the newest message for a unit", () => {
  const r = E.parseJournal(sample);
  assert.equal(r.groups[0].newest, "2026-12-23T08:00:00");
  assert.match(r.groups[0].sample, /upstream timed out again/);
});

t("ignores the boot separator", () => {
  assert.equal(E.parseJournal("-- Boot 9f3c2a --\n").total, 0);
});

t("parses a unit with an at-sign and a pid", () => {
  const r = E.parseJournal("2026-12-23T07:59:01+0200 shop postgresql@14-main[902]: FATAL: nope\n");
  assert.equal(r.groups[0].unit, "postgresql@14-main");
  assert.equal(r.groups[0].sample, "FATAL: nope");
});

t("parses a .service line without a pid", () => {
  const r = E.parseJournal("2026-12-23T08:01:02+0200 shop cron.service: Failed to start\n");
  assert.equal(r.groups[0].unit, "cron.service");
  assert.equal(r.groups[0].sample, "Failed to start");
});

t("kernel lines lose the kernel prefix", () => {
  const r = E.parseJournal("2026-12-23T08:00:10+0200 shop kernel: EXT4-fs error\n");
  assert.equal(r.groups[0].unit, "kernel");
  assert.equal(r.groups[0].sample, "EXT4-fs error");
});

t("a plain message with no unit is grouped as kernel", () => {
  const r = E.parseJournal("something broke without a unit\n");
  assert.equal(r.groups[0].unit, "kernel");
});

t("sorts by count, then by name", () => {
  const text = [
    "2026-12-23T08:00:00+0200 h b[1]: one",
    "2026-12-23T08:00:01+0200 h a[1]: one",
    "2026-12-23T08:00:02+0200 h a[1]: two"
  ].join("\n");
  const r = E.parseJournal(text);
  assert.deepEqual(r.groups.map((g) => g.unit), ["a", "b"]);
});

t("handles windows line endings", () => {
  const r = E.parseJournal("2026-12-23T08:00:00+0200 h x[1]: one\r\n2026-12-23T08:00:01+0200 h x[1]: two\r\n");
  assert.equal(r.total, 2);
  assert.equal(r.groups[0].count, 2);
});

t("anything that is not text gives nothing", () => {
  assert.deepEqual(E.parseJournal(null), { total: 0, groups: [] });
  assert.deepEqual(E.parseJournal(42), { total: 0, groups: [] });
});

t("matches what the shell script reports", () => {
  const r = E.parseJournal(sample);
  assert.equal(r.groups.find((g) => g.unit === "kernel").sample, "EXT4-fs error (device sda1): unable to read block");
});

console.log("\n" + pass + " checks passed");
