(function () {
  "use strict";

  var Errors = window.Errors;
  var input = document.getElementById("input");
  var rows = document.getElementById("rows");
  var summary = document.getElementById("summary");
  var status = document.getElementById("status");

  var SAMPLE = [
    "2026-12-23T07:58:12+0200 shop nginx[812]: upstream timed out (110: Connection timed out) while reading response header from upstream",
    "2026-12-23T07:59:01+0200 shop postgresql@14-main[902]: FATAL: could not write to file \"pg_wal/xlogtemp.42\": No space left on device",
    "2026-12-23T07:59:44+0200 shop nginx[812]: upstream timed out again, this time on /checkout",
    "2026-12-23T08:00:10+0200 shop kernel: EXT4-fs error (device sda1): unable to read block 12345",
    "2026-12-23T08:00:31+0200 shop nginx[812]: upstream timed out on /cart",
    "2026-12-23T08:01:02+0200 shop cron.service: Failed to start",
    "2026-12-23T08:02:19+0200 shop sshd[2044]: error: kex_exchange_identification: Connection closed by remote host",
    "2026-12-23T08:03:00+0200 shop sshd[2046]: error: kex_exchange_identification: Connection closed by remote host"
  ].join("\n");

  function render() {
    rows.innerHTML = "";
    var text = input.value;
    if (!text.trim()) {
      summary.textContent = "Nothing pasted yet.";
      status.textContent = "";
      return;
    }
    status.textContent = "";
    var result = Errors.parseJournal(text);
    if (!result.total) {
      summary.textContent = "No lines found.";
      status.textContent = "Nothing in there looked like a journal line.";
      return;
    }
    summary.textContent = result.total + " error line(s) from " + result.groups.length + " unit(s).";

    result.groups.forEach(function (group) {
      var row = document.createElement("div");
      row.className = "unit-row";
      row.setAttribute("role", "row");

      var count = document.createElement("span");
      count.className = "ucount";
      count.textContent = group.count;

      var unit = document.createElement("span");
      unit.className = "unit";
      unit.textContent = group.unit;

      var detail = document.createElement("span");
      detail.className = "detail";
      var when = document.createElement("b");
      when.textContent = group.newest ? group.newest.replace("T", " ") : "no time";
      detail.appendChild(when);
      detail.appendChild(document.createTextNode(" " + (group.sample || "")));

      row.appendChild(count);
      row.appendChild(unit);
      row.appendChild(detail);
      rows.appendChild(row);
    });
  }

  input.addEventListener("input", render);
  document.getElementById("sample").addEventListener("click", function () {
    input.value = SAMPLE;
    render();
  });
  document.getElementById("clear").addEventListener("click", function () {
    input.value = "";
    render();
    input.focus();
  });

  render();
})();
