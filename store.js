const fs = require("node:fs");
const { randomUUID } = require("node:crypto");
const defaults = () => ({
  version: 1,
  settings: { name: "Faiq", theme: "dark", focus: 25, rest: 5, alarm: true },
  tasks: [],
  classes: [],
  events: [],
  sessions: [],
  timer: { mode: "focus", left: 1500000, end: 0, task: "" },
});
function check(ok) {
  if (!ok)
    throw Error(
      "Data tidak valid atau format backup tidak cocok dengan ELING v1.",
    );
}
const str = (v, n = 120) => typeof v === "string" && v.length <= n;
const int = (v, n = 180) => Number.isInteger(v) && v > 0 && v <= n;
const date = (v) =>
  str(v, 10) &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const time = (v) =>
  typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
function link(v) {
  return (
    str(v, 2048) &&
    URL.canParse(v) &&
    ["http:", "https:"].includes(new URL(v).protocol)
  );
}
function validate(d) {
  check(d?.version === 1);
  const s = d.settings,
    t = d.timer;
  check(
    str(s.name, 40) &&
      s.name.trim() &&
      ["light", "dark"].includes(s.theme) &&
      (s.alarm === undefined || typeof s.alarm === "boolean") &&
      int(s.focus) &&
      int(s.rest),
  );
  const ids = new Set();
  for (const key of ["tasks", "classes", "events"]) {
    check(Array.isArray(d[key]));
    for (const x of d[key]) {
      check(
        str(x.id, 64) &&
          /^[a-zA-Z0-9_-]+$/.test(x.id) &&
          !ids.has(x.id) &&
          str(x.title) &&
          x.title.trim(),
      );
      ids.add(x.id);
      if (key === "tasks")
        check(
          date(x.date) &&
            time(x.time) &&
            int(x.priority, 4) &&
            int(x.category, 5) &&
            str(x.notes, 5000) &&
            (!x.url ? x.url === "" : link(x.url)) &&
            typeof x.remind === "boolean" &&
            (!x.done ? x.done === "" : date(x.done)) &&
            Array.isArray(x.steps) &&
            x.steps.every(
              (y) =>
                str(y.text, 200) &&
                y.text.trim() &&
                typeof y.done === "boolean",
            ),
        );
      if (key === "classes")
        check(
          int(x.day, 6) &&
            time(x.time) &&
            time(x.until) &&
            x.time < x.until &&
            str(x.room) &&
            str(x.teacher) &&
            typeof x.remind === "boolean" &&
            Array.isArray(x.attendance) &&
            x.attendance.length <= 16 &&
            x.attendance.every((a) => ["H", "I"].includes(a)),
        );
      if (key === "events") check(date(x.date));
    }
  }
  check(
    Array.isArray(d.sessions) &&
      d.sessions.every((a) => date(a.date) && int(a.minutes)),
  );
  check(
    ["focus", "rest"].includes(t.mode) &&
      int(t.left, s[t.mode] * 60000) &&
      Number.isSafeInteger(t.end) &&
      t.end >= 0 &&
      t.end <= Date.now() + t.left + 60000 &&
      (t.task === "" || d.tasks.some((x) => x.id === t.task)),
  );
  return d;
}
function read(path) {
  if (fs.statSync(path).size > 16777216) throw Error("Backup melebihi 16 MB.");
  return validate(
    JSON.parse(fs.readFileSync(path, "utf8").replace(/^\uFEFF/, "")),
  );
}
function write(path, d) {
  const raw = JSON.stringify(validate(d), null, 2);
  check(Buffer.byteLength(raw) <= 16777216);
  const temp = path + "." + randomUUID() + ".tmp";
  fs.writeFileSync(temp, raw, { flush: true, flag: "wx" });
  fs.renameSync(temp, path);
}
function local(day = new Date()) {
  return [
    day.getFullYear(),
    String(day.getMonth() + 1).padStart(2, "0"),
    String(day.getDate()).padStart(2, "0"),
  ].join("-");
}
function change(data, op, v, now = Date.now()) {
  const d = structuredClone(data),
    t = d.timer;
  function reset(mode, task = t.task) {
    d.timer = { mode, task, left: d.settings[mode] * 60000, end: 0 };
  }
  if (["tasks", "classes", "events"].includes(op)) {
    const i = d[op].findIndex((x) => x.id === v.id);
    if (!v.id) d[op].push({ ...v, id: randomUUID() });
    else {
      check(i >= 0);
      if (v.remove) {
        d[op].splice(i, 1);
        if (t.task === v.id) t.task = "";
      } else d[op][i] = v;
    }
  } else if (op === "settings") {
    const changed = d.settings[t.mode] !== v[t.mode];
    d.settings = v;
    if (changed) reset(t.mode);
  } else if (op === "toggle") {
    if (t.end) {
      t.left = Math.max(1, t.end - now);
      t.end = 0;
    } else t.end = now + t.left;
  } else if (op === "reset") reset(t.mode);
  else if (op === "mode") reset(v);
  else if (op === "focus") {
    reset("focus", v);
    d.timer.end = now + d.timer.left;
  } else if (op === "finish") {
    check(t.end && t.end <= now);
    if (t.mode === "focus")
      d.sessions.push({
        date: local(new Date(t.end)),
        minutes: d.settings.focus,
      });
    reset(t.mode === "focus" ? "rest" : "focus");
  } else check(false);
  return validate(d);
}
module.exports = { defaults, change, read, write, link, local, validate };
