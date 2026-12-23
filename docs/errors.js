(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Errors = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var UNITS = /\.(service|socket|timer|mount|scope)$/;

  function trim(text) {
    return String(text).replace(/^[ \t]+/, "").replace(/[ \t]+$/, "");
  }

  function parseLine(raw) {
    var line = trim(raw);
    if (!line || line.slice(0, 2) === "--") return null;

    var ts = "";
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(line)) {
      ts = line.slice(0, 19);
      var rest = line.slice(19);
      rest = rest.replace(/^[^\s]*\s+/, "");   // timezone offset
      rest = rest.replace(/^[^\s]*\s+/, "");   // host
      line = trim(rest);
    }

    var unit = "kernel";
    var msg = line;
    var bracket = line.indexOf("[");
    if (bracket > 0) {
      var close = line.indexOf("]:", bracket);
      if (close > bracket) {
        unit = line.slice(0, bracket);
        msg = line.slice(close + 2);
      }
    } else {
      var colon = line.indexOf(": ");
      if (colon > 0) {
        var head = line.slice(0, colon);
        if (UNITS.test(head)) {
          unit = head;
          msg = line.slice(colon + 2);
        }
      }
    }
    msg = trim(msg);
    if (unit === "kernel") msg = msg.replace(/^kernel: /, "");
    return { ts: ts, unit: unit, msg: msg };
  }

  function parseJournal(text) {
    if (typeof text !== "string") return { total: 0, groups: [] };
    var seen = {};
    var total = 0;

    text.split(/\r\n|\r|\n/).forEach(function (raw) {
      var item = parseLine(raw);
      if (!item) return;
      total++;
      if (!seen[item.unit]) seen[item.unit] = { unit: item.unit, count: 0, newest: "", sample: "" };
      var group = seen[item.unit];
      group.count++;
      if (item.ts) {
        if (item.ts > group.newest) {
          group.newest = item.ts;
          group.sample = item.msg;
        }
      } else if (!group.sample) {
        group.sample = item.msg;
      }
    });

    var groups = Object.keys(seen).map(function (key) { return seen[key]; });
    groups.sort(function (a, b) {
      if (b.count !== a.count) return b.count - a.count;
      return a.unit < b.unit ? -1 : a.unit > b.unit ? 1 : 0;
    });
    return { total: total, groups: groups };
  }

  return { parseJournal: parseJournal, parseLine: parseLine };
});
