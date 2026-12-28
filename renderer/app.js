const $ = (q) => document.querySelector(q),
  api = window.eling,
  mini = location.search.includes("mini"),
  modal = $("dialog");
const cats = ["Semua", "Kuliah", "Kerjaan", "Pribadi", "Hobi", "Lainnya"],
  priorities = ["", "Kritis", "Tinggi", "Sedang", "Rendah"],
  days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const tabs = ["Beranda", "Kalender", "Kuliah", "Statistik"],
  icons = [
    "layout-dashboard",
    "calendar-days",
    "graduation-cap",
    "chart-no-axes-column",
  ];
let d,
  shortcut,
  tab = 0,
  cat = 0,
  query = "",
  att = false,
  toastId,
  editing,
  selected,
  month;
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const pad = (n) => String(n).padStart(2, "0"),
  date = (x) =>
    [x.getFullYear(), pad(x.getMonth() + 1), pad(x.getDate())].join("-"),
  today = () => date(new Date()),
  parse = (s) => new Date(s + "T12:00"),
  fmt = (s, opt = { day: "numeric", month: "short" }) =>
    parse(s).toLocaleDateString("id-ID", opt);
selected = today();
month = parse(selected);
month.setDate(1);
const i = (n) => `<i data-lucide="${n}"></i>`;
const btn = (a, label, icon = "", cls = "", title = "") =>
  `<button type="button" class="${cls}" data-a="${a}" title="${title}">${icon ? i(icon) : ""}${label}</button>`;
const ib = (a, icon, title) => btn(a, "", icon, "icon", title);
const badge = (n) => `<span class="badge">${n}</span>`;
const draw = () => lucide.createIcons();
function toast(msg) {
  (modal.open ? modal : document.body).append($("#toast"));
  $("#toast").textContent = msg;
  clearTimeout(toastId);
  toastId = setTimeout(() => ($("#toast").textContent = ""), 4000);
}
async function run(op, v) {
  try {
    const result = await api.run(op, v);
    if (op === "import" && !result) return false;
    if (op === "import") modal.close();
    if (result) toast(result);
    return true;
  } catch (e) {
    toast(e.message);
    return false;
  }
}
const ordered = (xs) =>
  xs
    .slice()
    .sort(
      (a, b) =>
        (a.date + a.time).localeCompare(b.date + b.time) ||
        a.priority - b.priority,
    );
let transition = null;
function render() {
  if (transition && (d.timer.end || transition.next !== d.timer.mode))
    transition = null;

  document.body.className = (mini ? "mini " : "") + d.settings.theme;
  if (mini) {
    $("#shell").innerHTML =
      `<div class="capsule"><img src="../assets/logo.svg" alt="ELING"><strong>${transition ? transition.title : timerTitle()}</strong><b class="clock"></b>${transition ? btn("continue:" + transition.next, "", "play", "primary", transition.action) : play(true)}${ib("back", "maximize-2", "Kembali")}</div>`;
  } else {
    const scroll = $("main")?.scrollTop || 0;
    $("#shell").innerHTML =
      `<aside><div class="brand"><img src="../assets/logo.svg" alt="">ELING</div>
${tabs.map((x, k) => btn("tab:" + k, x, icons[k], tab === k ? "active" : "")).join("")}
<footer>${btn("settings", "Pengaturan", "settings")}<div>© 2026 Ahmad Faiq Zidane</div></footer></aside>
<main><header><div><h1>${tab ? tabs[tab] : "Halo, <span>" + esc(d.settings.name) + "</span>"}</h1>
<p>${fmt(today(), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p></div>
<div class="row"><span class="local">${i("shield-check")} Penyimpanan 100% lokal</span>${btn("add", "Tambah tugas", "plus", "primary", "Alt + E")}</div></header>
${[home, calendar, college, stats][tab]()}</main>`;
    $("main").scrollTop = scroll;
    if (transition) {
      $("#shell").insertAdjacentHTML(
        "beforeend",
        `<section class="session-alert row" role="status">
      <strong>${transition.title}</strong>
      ${btn("continue:" + transition.next, transition.action, "play", "primary")}
      ${ib("dismiss", "x", "Tutup pemberitahuan")}</section>`,
      );
    }
  }
  draw();
  clock();
}
function weekStrip() {
  const now = new Date();
  const monday = now.getDate() - ((now.getDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(now);
    day.setDate(monday + index);
    const key = date(day);
    const due = d.tasks.filter((t) => !t.done && t.date === key);
    const priority = Math.min(...due.map((t) => t.priority));
    return btn(
      "agenda:" + key,
      `<span>${days[day.getDay()].slice(0, 3)}</span><b>${pad(day.getDate())}</b>${due.length ? `<em class="p${priority}" title="${priorities[priority]}"></em>` : ""}`,
      "",
      key === today() ? "current" : "",
      fmt(key) + " · " + due.length + " tugas aktif",
    );
  }).join("");
}
function home() {
  return `<div class="columns"><section>
<div class="week">${weekStrip()}</div><div class="search">${i("search")}<input id="search" placeholder="Cari tugas" value="${esc(query)}"><kbd>/</kbd></div>
<div class="filters">${cats.map((x, k) => btn("cat:" + k, x, "", cat === k ? "active" : "")).join("")}</div>
<div id="list">${list()}</div></section>
<section class="right">${timer()}<article><h3>${i("graduation-cap")} Kuliah hari ini ${ib("tab:2", "arrow-up-right", "Lihat jadwal")}</h3>
${classes(new Date().getDay()) || '<p class="quiet">' + "Tidak ada kelas hari ini</p>"}</article></section></div>`;
}
function list() {
  const xs = ordered(
    d.tasks.filter(
      (x) =>
        (!cat || x.category === cat) &&
        (x.title + " " + x.notes).toLowerCase().includes(query.toLowerCase()),
    ),
  );
  const active = xs.filter((x) => !x.done),
    done = xs.filter((x) => x.done);
  const empty =
    cat || query
      ? "Tidak ada tugas yang cocok"
      : done.length
        ? "Semua tugas sudah selesai"
        : "Belum ada tugas aktif";
  return `<h2>Tugas aktif ${badge(active.length)}</h2>
${active.map(task).join("") || `<div class="empty"><span>${empty}</span>${cat || query ? btn("clear", "Hapus filter") : btn("add", "<kbd>Alt</kbd> + <kbd>E</kbd>", "", "", "Tambah tugas")}</div>`}
<details ${done.length ? "open" : ""}><summary><h2>Tugas selesai ${badge(done.length)}${i("chevron-down")}</h2></summary>${done.map(task).join("") || "<p>Belum ada tugas selesai.</p>"}</details>`;
}
function deadlineLabel(stamp) {
  const day = stamp.slice(0, 10);
  if (Date.parse(stamp) < Date.now())
    return '<span class="overdue">Terlambat</span>';
  if (day === today())
    return `<span class="due-today" data-deadline="${stamp}">Hari ini</span>`;
  return `<span>${fmt(day)}</span>`;
}
function task(x) {
  const stamp = x.date + "T" + x.time;
  return `<article class="task row ${x.done ? "done" : ""}" data-a="tasks:${x.id}">
 <time datetime="${stamp}" title="${fmt(x.date, { day: "numeric", month: "long", year: "numeric" })}">${x.time}${x.done ? `<span>${fmt(x.date)}</span>` : deadlineLabel(stamp)}</time>
 ${ib("done:" + x.id, x.done ? "circle-check" : "circle", "Ubah status")}
 <div><strong>${esc(x.title)}</strong><p>${cats[x.category]} <em class="priority p${x.priority}">${priorities[x.priority]}</em>${x.remind ? i("bell") : ""}${x.steps.length ? i("list-checks") + x.steps.filter((y) => y.done).length + "/" + x.steps.length : ""}</p></div>
 ${x.done ? "" : btn("focus:" + x.id, "Fokus", "play", "outline", "Mulai fokus")}</article>`;
}
const timerTitle = () =>
  esc(
    d.tasks.find((x) => x.id === d.timer.task)?.title ||
      (d.timer.mode === "focus" ? "Sesi Fokus" : "Istirahat"),
  );
const play = (small) =>
  btn(
    "toggle",
    small ? "" : d.timer.end ? "Jeda" : "Mulai",
    d.timer.end ? "pause" : "play",
    "primary",
    "Mulai / Jeda",
  );
function timer() {
  return `<article class="timer"><h3>${i("timer")} Pomodoro ${ib("mini", "picture-in-picture-2", "Timer melayang")}</h3>
<div class="segment">${["focus", "rest"].map((m, k) => btn("mode:" + m, k ? "Istirahat" : "Fokus", "", d.timer.mode === m ? "active" : "")).join("")}</div>
<div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true">
${Array.from({ length: 60 }, (_, n) => `<path transform="rotate(${n * 6} 100 100)" d="M100 2v${n % 5 ? 4 : 9}" stroke-width="${n % 5 ? 1 : 2}"/>`).join("")}
<circle cx="100" cy="100" r="82"/><circle id="arc" cx="100" cy="100" r="82" pathLength="100"/></svg><b class="clock"></b><small>${d.timer.end ? "Berjalan" : d.timer.left === d.settings[d.timer.mode] * 60000 ? "Siap" : "Dijeda"}</small></div>
${d.timer.task ? "<p>" + timerTitle() + "</p>" : ""}<div class="row">${play(false)}${ib("reset", "rotate-ccw", "Atur ulang")}</div></article>`;
}
function clock() {
  if (!d || !$(".clock")) return;
  const t = d.timer,
    ms = t.end ? Math.max(0, t.end - Date.now()) : t.left,
    n = Math.ceil(ms / 1000);
  $(".clock").textContent = pad(Math.floor(n / 60)) + ":" + pad(n % 60);
  if ($("#arc"))
    $("#arc").style.strokeDasharray =
      (100 * ms) / (60000 * d.settings[t.mode]) + " 100";
}
setInterval(clock, 250);
function calendar() {
  let cursor = new Date(month);
  cursor.setDate(1 - ((month.getDay() + 6) % 7));
  let grid = "";
  for (let k = 0; k < 42; k++) {
    const day = date(cursor);
    grid += btn(
      "day:" + day,
      cursor.getDate() +
        "<div>" +
        [
          ...new Set(
            d.tasks.filter((x) => x.date === day).map((x) => x.priority),
          ),
        ]
          .map((n) => `<b class="p${n}" title="${priorities[n]}"></b>`)
          .join("") +
        "</div>",
      "",
      [
        day === selected ? "active" : "",
        cursor.getMonth() !== month.getMonth() ? "muted" : "",
        day === today() ? "today" : "",
      ].join(" "),
    );
    cursor.setDate(cursor.getDate() + 1);
  }
  return `<div class="columns"><section><article><h3>${fmt(date(month), { month: "long", year: "numeric" })}<span></span>${ib("prev", "chevron-left", "Sebelumnya")}${ib("next", "chevron-right", "Berikutnya")}</h3>
<div class="grid">${[1, 2, 3, 4, 5, 6, 0].map((n) => "<small>" + days[n].slice(0, 3) + "</small>").join("")}${grid}</div></article>
<h2>${fmt(selected, { day: "numeric", month: "long", year: "numeric" })}${ib("add", "plus", "Tambah pada tanggal ini")}</h2>
${
  ordered(d.tasks.filter((x) => x.date === selected))
    .map(task)
    .join("") || "<p>Tidak ada tenggat.</p>"
}</section>
<article><h3>${i("flag")} Countdown Event ${ib("events", "plus", "Tambah event")}</h3>
${
  d.events
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((x) => {
      const diff = (Date.parse(x.date) - Date.parse(today())) / 86400000;
      return btn(
        "events:" + x.id,
        `<div>${esc(x.title)}<p>${fmt(x.date)}</p></div><b>${diff === 0 ? "Hari ini" : diff > 0 ? "H-" + diff : "H+" + -diff}</b>`,
        "",
        "event",
      );
    })
    .join("") || "<p>Belum ada event.</p>"
}</article></div>`;
}
function classes(n) {
  return d.classes
    .filter((x) => x.day === n)
    .sort((a, b) => a.time.localeCompare(b.time))
    .map((x) =>
      btn(
        "classes:" + x.id,
        `<div><b>${x.time} – ${x.until}</b><strong>${esc(x.title)} ${x.remind ? i("bell") : ""}</strong><p>${esc([x.room, x.teacher].filter(Boolean).join(" · "))}</p></div>`,
        "",
        "event",
      ),
    )
    .join("");
}
const rate = (x) =>
  (100 * x.attendance.filter((a) => a === "H").length) / x.attendance.length;
function college() {
  return `<div class="row toolbar"><div class="segment">${btn("schedule", "Jadwal Mingguan", "", att ? "" : "active")}${btn("attendance", "Rekap Absensi", "", att ? "active" : "")}</div>${btn("classes", "Mata Kuliah", "plus", "outline")}</div>
<div class="cards">${
    att
      ? d.classes
          .map((x) => {
            const a = x.attendance,
              r = rate(x);
            return `<article><h3>${esc(x.title)}<span></span><b>${a.length ? Math.round(r) + "%" : "—"}</b></h3>
<p>${a.length}/16 pertemuan · ${a.filter((z) => z === "H").length} hadir · ${a.filter((z) => z === "I").length} izin</p>
<progress max="16" value="${a.length}"></progress>
<div class="row">${a.length < 16 ? btn("H:" + x.id, "Hadir", "plus", "outline") + btn("I:" + x.id, "Izin", "plus", "outline") : "Lengkap"}${a.length ? ib("undo:" + x.id, "undo-2", "Batalkan terakhir") : ""}</div>
${r < 75 ? '<p class="p1">Kehadiran di bawah 75%</p>' : ""}</article>`;
          })
          .join("") || "<p>Tambahkan mata kuliah terlebih dahulu.</p>"
      : days
          .slice(1)
          .map(
            (day, k) =>
              `<article class="${k + 1 === new Date().getDay() ? "today" : ""}"><h3>${day}${ib("classes::" + (k + 1), "plus", "Tambah kelas")}</h3>${classes(k + 1) || "<p>Tidak ada kelas</p>"}</article>`,
          )
          .join("")
  }</div>`;
}
function stats() {
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const done = d.tasks.filter((x) => x.done),
    courses = d.classes.filter((x) => x.attendance.length);
  const values = [
    Math.round((100 * done.length) / (d.tasks.length || 1)) + "%",
    d.sessions.reduce(
      (sum, x) =>
        sum + (x.date >= date(monday) && x.date <= today() ? x.minutes : 0),
      0,
    ),
    courses.length
      ? Math.round(courses.reduce((s, x) => s + rate(x), 0) / courses.length) +
        "%"
      : "—",
  ];
  const week = Array.from({ length: 7 }, (_, k) => {
    const x = new Date();
    x.setDate(x.getDate() - 6 + k);
    return {
      label: days[x.getDay()].slice(0, 3),
      n: done.filter((y) => y.done === date(x)).length,
    };
  });
  return `<div class="cards">${["Penyelesaian Keseluruhan", "Menit Fokus Minggu Ini", "Rata-rata Kehadiran Kuliah"].map((s, k) => `<article><p>${s}</p><b class="kpi">${values[k]}</b></article>`).join("")}</div>
<article><h3>${i("chart-column")} Tugas Selesai per Hari · 7 Hari Terakhir</h3><div class="chart">${week.map((x) => `<div><b>${x.n}</b><div style="height:${Math.max(2, (200 * x.n) / Math.max(1, ...week.map((y) => y.n)))}px"></div>${x.label}</div>`).join("")}</div></article>`;
}
const input = (
  label,
  key,
  value = "",
  type = "text",
  extra = 'required maxlength="120"',
) =>
  `<label>${label}<input type="${type}" name="${key}" value="${esc(value)}" ${extra}></label>`;
const check = (label, key, value) =>
  `<label class="check"><input type="checkbox" name="${key}" ${value ? "checked" : ""}>${label}</label>`;
const select = (label, key, values, v) =>
  `<label>${label}<select name="${key}">${values.map((s, k) => `<option ${key === "priority" ? `class="p${k + 1}"` : ""} value="${k + 1}" ${v === k + 1 ? "selected" : ""}>${s}</option>`).join("")}</select></label>`;
const step = (s = {}) =>
  `<div class="row step"><input type="checkbox" ${s.done ? "checked" : ""}><input maxlength="200" placeholder="Langkah kecil" value="${esc(s.text || "")}">${ib("drop", "x", "Hapus langkah")}</div>`;
function edit(op, x = {}, day) {
  editing = { op, x };
  let fields = "",
    title = "";
  const reminder = (label) => check(label, "remind", x.remind);
  if (op === "settings") {
    title = "Pengaturan";
    const s = d.settings;
    fields =
      input("Nama sapaan", "name", s.name, "text", 'required maxlength="40"') +
      select("Tema", "theme", ["Gelap", "Terang"], s.theme === "dark" ? 1 : 2) +
      `<h3>Pomodoro</h3><div class="row">${[
        [25, 5],
        [50, 10],
        [15, 3],
      ]
        .map(([f, r]) =>
          btn("preset:" + f + ":" + r, f + "/" + r, "", "outline"),
        )
        .join("")}</div>
<div class="pair">${["focus", "rest"].map((key, k) => input((k ? "Istirahat" : "Fokus") + " (menit)", key, s[key], "number", 'min="1" max="180" required')).join("")}</div><p>Mengubah durasi sesi aktif akan mengatur ulang timer.</p>
<div class="row alarm-settings">${check("Suara alarm Pomodoro", "alarm", s.alarm !== false)}${btn("preview", "Uji suara", "volume-2", "outline", "Dengarkan nada akhir fokus, lalu istirahat")}</div>
<h3>Backup JSON</h3><div class="row">${btn("export", "Ekspor", "download", "outline")}${btn("import", "Impor", "upload", "outline")}</div><p>Alt + E · ${shortcut ? "Tambah tugas cepat" : "Pintasan tidak tersedia"}</p>`;
  } else {
    title =
      op === "tasks"
        ? x.id
          ? "Detail Tugas"
          : "Tambah tugas"
        : op === "events"
          ? "Countdown Event"
          : "Mata Kuliah";
    fields = input(op === "tasks" ? "Nama tugas" : "Nama", "title", x.title);
    const dt = input(
      "Tanggal",
      "date",
      x.date || (tab === 1 ? selected : today()),
      "date",
    );
    if (op === "tasks")
      fields += `<div class="pair">${dt}${input("Tenggat", "time", x.time || "23:59", "time")}${select("Kategori", "category", cats.slice(1), x.category || cat || 1)}${select("Prioritas", "priority", priorities.slice(1), x.priority || 3)}</div>
${reminder("Ingatkan saat tenggat")}<label>Catatan<textarea name="notes" maxlength="5000">${esc(x.notes || "")}</textarea></label>
<div class="row">${input("Link", "url", x.url, "url", 'maxlength="2048" placeholder="https://"')}${ib("open", "external-link", "Buka link")}</div>
<h3>Langkah Kecil ${ib("step", "plus", "Tambah langkah")}</h3><div id="steps">${(x.steps || []).map(step).join("")}</div>`;
    if (op === "events") fields += dt;
    if (op === "classes")
      fields +=
        select("Hari", "day", days.slice(1), x.day || +day || 1) +
        `<div class="pair">${input("Mulai", "time", x.time || "08:00", "time")}${input("Selesai", "until", x.until || "09:40", "time")}${input("Ruangan", "room", x.room, "text", 'maxlength="120"')}${input("Dosen", "teacher", x.teacher, "text", 'maxlength="120"')}</div>` +
        reminder("Pengingat 15 menit sebelum kelas");
  }
  document.body.append($("#toast"));
  modal.innerHTML = `<form><h2>${title}${ib("close", "x", "Tutup")}</h2>${fields}<div class="row actions">${x.id ? btn("delete", "Hapus", "trash-2", "p1") : ""}<span></span>${btn("close", "Batal")}<button class="primary">Simpan</button></div></form>`;
  modal.showModal();
  modal.scrollTop = 0;
  draw();
}
modal.onsubmit = async (e) => {
  e.preventDefault();
  const { op, x } = editing,
    form = e.target,
    v = Object.fromEntries(new FormData(form));
  for (const key in v) v[key] = v[key].trim();
  for (const k of ["category", "priority", "day", "focus", "rest"])
    if (k in v) v[k] = +v[k];
  if (op === "settings") {
    v.theme = v.theme === "1" ? "dark" : "light";
    v.alarm = form.elements.alarm.checked;
  }
  if (op === "tasks" || op === "classes") v.remind = !!v.remind;
  if (op === "tasks") {
    v.done = x.done || "";
    v.steps = Array.from(document.querySelectorAll(".step"), (el) => ({
      text: el.children[1].value.trim(),
      done: el.children[0].checked,
    })).filter((y) => y.text);
  }
  if (op === "classes") {
    if (v.until <= v.time) return toast("Jam selesai harus setelah jam mulai.");
    v.attendance = x.attendance || [];
  }
  if (x.id) v.id = x.id;
  e.submitter.disabled = true;
  if (await run(op, v)) {
    modal.close();
    if (op === "tasks" && !x.id && tab === 0) {
      query = "";
      cat = 0;
      render();
    }
  } else e.submitter.disabled = false;
};
document.onclick = async (e) => {
  const el = e.target.closest("[data-a]");
  if (!el) return;
  const [a, k, z] = el.dataset.a.split(":"),
    find = (key) => d[key].find((x) => x.id === k);
  if (["classes", "tasks", "events"].includes(a)) return edit(a, find(a), z);
  switch (a) {
    case "preview":
      return playAlarm("preview");
    case "dismiss":
      transition = null;
      break;
    case "tab":
      tab = +k;
      query = "";
      cat = 0;
      $("main").scrollTop = 0;
      break;
    case "clear":
      query = "";
      cat = 0;
      break;
    case "cat":
      cat = +k;
      break;
    case "agenda":
      selected = k;
      month = parse(k);
      month.setDate(1);
      tab = 1;
      $("main").scrollTop = 0;
      break;
    case "day":
      selected = k;
      break;
    case "prev":
    case "next":
      month.setMonth(month.getMonth() + (a === "next" ? 1 : -1));
      selected = date(month);
      break;
    case "attendance":
    case "schedule":
      att = a === "attendance";
      break;
    case "settings":
      return edit(a);
    case "add":
      return edit("tasks");
    case "close":
      return modal.close();
    case "step":
      $("#steps").insertAdjacentHTML("beforeend", step());
      draw();
      return $(".step:last-child input:nth-child(2)").focus();
    case "drop":
      return el.parentElement.remove();
    case "preset":
      $("[name=focus]").value = k;
      $("[name=rest]").value = z;
      return;
    case "open":
      return run(a, $("[name=url]").value);
    case "import":
      return run(a);
    case "focus":
      if (await run(a, k)) {
        tab = 0;
        render();
        $("main").scrollTop = 0;
      }
      return;
    case "delete":
      if (
        confirm("Hapus data ini?") &&
        (await run(editing.op, { id: editing.x.id, remove: true }))
      )
        modal.close();
      return;
    case "done": {
      const x = find("tasks");
      return run("tasks", { ...x, done: x.done ? "" : today() });
    }
    case "H":
    case "I":
    case "undo": {
      const x = find("classes");
      return run("classes", {
        ...x,
        attendance:
          a === "undo" ? x.attendance.slice(0, -1) : [...x.attendance, a],
      });
    }
    case "mode":
      if (k === d.timer.mode) return;
      return run(a, k);
    default:
      return run(a, k);
  }
  render();
};
document.oninput = (e) => {
  if (e.target.id === "search") {
    query = e.target.value;
    $("#list").innerHTML = list();
    draw();
  }
};
document.onkeydown = (e) => {
  if (
    !mini &&
    !modal.open &&
    tab === 0 &&
    e.key === "/" &&
    document.activeElement !== $("#search")
  ) {
    e.preventDefault();
    $("#search").focus();
  }
};
api.on("state", (value) => {
  d = value;
  render();
});
api.on("fault", toast);
if (!mini) {
  api.on("quick", () => {
    if (!modal.open) edit("tasks");
  });
}
// Only the main renderer owns audio, including while the floating timer is active.
let audioContext;
async function playAlarm(mode) {
  try {
    if (audioContext && audioContext.state !== "closed")
      await audioContext.close();
    const ctx = (audioContext = new AudioContext());
    await ctx.resume();
    let lastTone;
    function strike(at, hz, duration) {
      for (const [ratio, level] of [
        [1, 0.14],
        [2.01, 0.025],
        [3.03, 0.008],
      ]) {
        const osc = ctx.createOscillator(),
          gain = ctx.createGain();
        osc.frequency.value = hz * ratio;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(level, at + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
        osc.connect(gain).connect(ctx.destination);
        osc.start(at);
        osc.stop(at + duration);
        lastTone = osc;
      }
    }
    const start = ctx.currentTime + 0.04;
    if (mode !== "rest") {
      for (const delay of [0, 1.1]) {
        strike(start + delay, 660, 0.8);
        strike(start + delay + 0.29, 880, 1.05);
      }
    }
    if (mode !== "focus")
      strike(start + (mode === "preview" ? 2.9 : 0), 1046.5, 1.25);
    lastTone.onended = () => {
      if (ctx.state !== "closed") ctx.close();
    };
  } catch {
    toast("Suara alarm gagal diputar. Periksa perangkat audio Windows.");
  }
}
api.on("bell", ({ mode, title, sound }) => {
  const focus = mode === "focus";
  transition = {
    title,
    next: focus ? "rest" : "focus",
    action: focus ? "Mulai Istirahat" : "Lanjut Fokus",
  };
  if (!mini && sound) playAlarm(mode);
  if (d) render();
});
let last = today();
setInterval(() => {
  if (d && last !== today()) {
    last = today();
    render();
  } else if (!mini) {
    for (const el of document.querySelectorAll(".due-today[data-deadline]")) {
      if (Date.parse(el.dataset.deadline) < Date.now())
        el.outerHTML = deadlineLabel(el.dataset.deadline);
    }
  }
}, 10000);
api.run("get").then((v) => {
  d = v.data;
  shortcut = v.shortcut;
  render();
});
