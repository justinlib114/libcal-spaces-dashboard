"use strict";

function partsAt(value, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date(value));
  return Object.fromEntries(parts.filter(p => p.type !== "literal").map(p => [p.type, p.value]));
}
function dateKey(value, timeZone) {
  const p = partsAt(value, timeZone);
  return p.year + "-" + p.month + "-" + p.day;
}
function localDateTimeToInstant(value, timeZone) {
  // Parse a wall clock date in the library zone; reject ambiguous DST folds and nonexistent times.
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value || "");
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  if (y < 2015 || mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  const offsets = new Set();
  for (const hours of [-48, -24, 0, 24, 48]) {
    const sample = wall + hours * 3600000;
    const p = partsAt(sample, timeZone);
    offsets.add(Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - sample);
  }
  const matches = [];
  for (const offset of offsets) {
    const candidate = wall - offset;
    const p = partsAt(candidate, timeZone);
    if (p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute === value)
      matches.push(candidate);
  }
  return matches.length === 1 ? new Date(matches[0]) : null;
}
module.exports = { dateKey, localDateTimeToInstant };
