const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  globalShortcut,
  Notification,
  shell,
} = require("electron");
const fs = require("node:fs"),
  path = require("node:path"),
  store = require("./store");
app.setName("ELING");
app.setAppUserModelId("com.ahmadfaiqzidane.eling");
if (!app.isPackaged && process.env.ELING_TEST_DIR)
  app.setPath("userData", process.env.ELING_TEST_DIR);
const file = path.join(app.getPath("userData"), "eling-data.json"),
  icon = path.join(__dirname, "assets/icon.ico");
let main,
  mini,
  data,
  shortcut = false;
function show() {
  if (main.isMinimized()) main.restore();
  main.show();
  main.focus();
}
function send(type, value) {
  for (const w of BrowserWindow.getAllWindows())
    if (!w.isDestroyed()) w.webContents.send(type, value);
}
function commit(next) {
  store.write(file, next);
  if (data.settings.theme !== next.settings.theme)
    main.setTitleBarOverlay(overlay(next.settings.theme));
  data = next;
  send("state", data);
}
function overlay(theme) {
  const light = theme === "light";
  return {
    color: light ? "#F5F8FC" : "#0B0E14",
    symbolColor: light ? "#42516A" : "#9AAAC2",
    height: 34,
  };
}
function windowFor(small) {
  const w = new BrowserWindow({
    icon,
    show: false,
    backgroundColor: small ? "#00000000" : "#0B0E14",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      autoplayPolicy: "no-user-gesture-required",
    },
    ...(small
      ? {
          width: 360,
          height: 80,
          frame: false,
          transparent: true,
          resizable: false,
          alwaysOnTop: true,
          skipTaskbar: true,
        }
      : {
          width: 1280,
          height: 850,
          minWidth: 920,
          minHeight: 640,
          titleBarStyle: "hidden",
          titleBarOverlay: overlay(data.settings.theme),
        }),
  });
  w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  w.webContents.on("will-navigate", (e) => e.preventDefault());
  w.loadFile("renderer/index.html", {
    query: { mode: small ? "mini" : "main" },
  });
  w.once("ready-to-show", () => w.show());
  return w;
}
function notify(title, body, pomodoro = false) {
  if (!Notification.isSupported()) {
    send("fault", "Notifikasi desktop tidak tersedia.");
    return;
  }
  const n = new Notification({ title, body, icon, silent: pomodoro });
  n.on("failed", () => send("fault", "Notifikasi Windows gagal ditampilkan."));
  n.on("click", () => {
    if (pomodoro && mini && !main.isVisible()) {
      if (mini.isMinimized()) mini.restore();
      mini.show();
      mini.focus();
    } else show();
  });
  n.show();
}
let previous = Date.now() - 1000;
function tick() {
  const now = Date.now(),
    t = data.timer;
  if (t.end && now >= t.end) {
    commit(store.change(data, "finish"));
    const focus = t.mode === "focus";
    const name = data.tasks.find((x) => x.id === t.task)?.title || "Sesi fokus";
    const title = focus ? "Sesi Fokus Selesai" : "Waktu Istirahat Selesai";
    const body = focus
      ? `${name} selesai. Waktunya istirahat ${data.settings.rest} menit.`
      : "Istirahat selesai. Siap lanjut fokus kembali?";
    send("bell", { mode: t.mode, title, sound: data.settings.alarm !== false });
    notify(title, body, true);
  }
  const day = new Date(now + 900000),
    today = store.local(day);
  for (const x of [...data.tasks, ...data.classes]) {
    if (!x.remind || x.done) continue;
    const when = x.day
      ? new Date(today + "T" + x.time).getTime() - 900000
      : new Date(x.date + "T" + x.time).getTime();
    if ((!x.day || day.getDay() === x.day) && when > previous && when <= now)
      notify(
        x.day ? "Kuliah 15 menit lagi" : "Tenggat tugas",
        x.title + " • " + x.time + " " + (x.room || ""),
      );
  }
  previous = now;
}
async function action(e, op, v) {
  if (e.sender !== main.webContents && e.sender !== mini?.webContents)
    throw Error("Akses ditolak");
  if (op === "get") return { data, shortcut };
  if (op === "open") {
    if (!store.link(v))
      throw Error("Masukkan tautan HTTP atau HTTPS yang valid.");
    return shell.openExternal(v);
  }
  if (op === "mini") {
    if (!mini) {
      mini = windowFor(true);
      mini.on("closed", () => {
        mini = null;
        if (!main.isDestroyed()) show();
      });
    }
    mini.show();
    main.hide();
    return;
  }
  if (op === "back") {
    mini?.close();
    return;
  }
  if (op === "export") {
    const { filePath } = await dialog.showSaveDialog(main, {
      defaultPath: "ELING-" + store.local() + ".json",
      filters: [{ name: "JSON", extensions: ["json"] }],
    });
    if (filePath) {
      store.write(filePath, data);
      return "Backup tersimpan";
    }
    return;
  }
  if (op === "import") {
    const { filePaths } = await dialog.showOpenDialog(main, {
      properties: ["openFile"],
      filters: [{ name: "JSON", extensions: ["json"] }],
    });
    if (!filePaths.length) return;
    const next = store.read(filePaths[0]);
    const { response } = await dialog.showMessageBox(main, {
      message: "Ganti semua data dengan backup ini?",
      detail: "Salinan data saat ini disimpan di folder data ELING.",
      buttons: ["Batal", "Impor"],
      cancelId: 0,
    });
    if (response === 1) {
      store.write(file + "." + Date.now() + ".bak", data);
      commit(next);
      return "Backup diimpor";
    }
    return;
  }
  tick();
  if (op === "continue") {
    if (data.timer.mode !== v || data.timer.end) return;
    op = "toggle";
  }
  commit(store.change(data, op, v));
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (main) show();
  });
  app.whenReady().then(() => {
    try {
      data = fs.existsSync(file) ? store.read(file) : store.defaults();
      if (!fs.existsSync(file)) store.write(file, data);
    } catch (err) {
      dialog.showErrorBox(
        "ELING • Data tidak dapat dibuka",
        file + "\n" + err.message,
      );
      app.quit();
      return;
    }
    ipcMain.handle("action", action);
    main = windowFor(false);
    main.on("closed", () => app.quit());
    shortcut = globalShortcut.register("Alt+E", () => {
      show();
      main.webContents.send("quick");
    });
    let failed = false;
    let id;
    function poll() {
      try {
        tick();
        failed = false;
      } catch (err) {
        if (!failed) send("fault", err.message);
        failed = true;
      }
    }
    // Wait for the alarm listener when resuming an expired session on launch.
    main.webContents.once("did-finish-load", () => {
      poll();
      id = setInterval(poll, 500);
    });
    app.on("will-quit", () => {
      clearInterval(id);
      globalShortcut.unregisterAll();
    });
  });
}
