const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  s = require("./store");
const { _electron } = require("playwright-core");
test("Sintaks HTML, CSS, JS", async () => {
  const { HtmlValidate } = await import("html-validate");
  const report = await new HtmlValidate().validateFile("renderer/index.html");
  assert.ok(report.valid, JSON.stringify(report.results));
  require("css-tree").parse(fs.readFileSync("renderer/style.css", "utf8"), {
    onParseError(e) {
      throw e;
    },
  });
  for (const file of [
    "main.js",
    "store.js",
    "preload.js",
    "renderer/app.js",
    "assets/lucide.min.js",
    "assets.cjs",
    "test.cjs",
  ])
    require("node:child_process").execFileSync(process.execPath, [
      "--check",
      file,
    ]);
});
test("Validasi JSON, batas absensi, waktu dan sesi", () => {
  const d = s.defaults();
  assert.equal(d.settings.alarm, true);
  assert.throws(() =>
    s.change(d, "settings", { ...d.settings, alarm: "false" }),
  );
  assert.throws(() => s.validate({ ...d, version: 2 }));
  assert.throws(() => s.change(d, "settings", { ...d.settings, focus: -1 }));
  assert.throws(() =>
    s.change(d, "events", { title: "Invalid", date: "2026-02-29" }),
  );
  assert.throws(() =>
    s.change(d, "classes", {
      title: "Test",
      teacher: "",
      room: "",
      remind: false,
      time: "07:00",
      until: "09:00",
      day: 1,
      attendance: Array(17).fill("H"),
    }),
  );
  assert.equal(s.link("javascript:alert(1)"), false);
  const started = s.change(d, "toggle"),
    finished = s.change(started, "finish", null, started.timer.end);
  assert.equal(finished.sessions[0].minutes, 25);
  assert.throws(() => s.change(finished, "finish"));
});
test("Electron UI → IPC → JSON → restart", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eling-test-")),
    file = path.join(dir, "eling-data.json");
  const launch = () =>
    _electron.launch({
      args: ["."],
      env: { ...process.env, ELING_TEST_DIR: dir },
      timeout: 15000,
    });
  let app = await launch();
  const errors = [];
  try {
    const page = await app.firstWindow();
    page.on("pageerror", (err) => {
      console.error(err);
      errors.push(err.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text());
    });
    page.setDefaultTimeout(3500);
    const click = (a) =>
        page
          .locator('[data-a="' + a + '"]')
          .first()
          .click(),
      fill = (k, v) => page.fill('[name="' + k + '"]', v),
      save = async () => {
        await page.click("form .primary");
        await page.waitForSelector("dialog", { state: "hidden" });
      },
      state = () => s.read(file);
    await page.waitForSelector("#search");
    const registered = await app.evaluate(({ globalShortcut }) =>
      globalShortcut.isRegistered("Alt+E"),
    );
    assert.equal(
      await page.evaluate(async () => (await window.eling.run("get")).shortcut),
      registered,
    );
    await click("settings");
    assert.ok(
      (await page.innerText("dialog")).includes(
        registered ? "Tambah tugas cepat" : "Pintasan tidak tersedia",
      ),
    );
    await click("close");
    console.log("Alt+E terdaftar pada profil uji:", registered);
    assert.equal(await app.evaluate(({ app }) => app.getPath("userData")), dir);
    await page.waitForTimeout(350);
    await page.screenshot({
      path: path.join(os.tmpdir(), "eling-preview.png"),
    });
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].webContents.send("quick"),
    );
    await fill("title", "Uji <aman>");
    await click("step");
    await page.fill(".step input:nth-child(2)", "Baca");
    await save();
    const id = state().tasks[0].id;
    await click("cat:5");
    await click("clear");
    await page.waitForSelector(".week .current em");
    const snapshot = state();
    await click("agenda:" + snapshot.tasks[0].date);
    await page.waitForSelector(".grid .active");
    await page.waitForSelector(".task time");
    assert.deepEqual(state(), snapshot);
    await click("tab:0");
    await click("tasks:" + id);
    await page.check(".step input[type=checkbox]");
    await save();
    assert.ok(state().tasks[0].steps[0].done);
    await click("focus:" + id);
    const spawned = app.waitForEvent("window");
    await click("mini");
    const small = await spawned;
    await small.click("[data-a=toggle]", { timeout: 3500 });
    await small.click("[data-a=back]");
    assert.equal(state().timer.end, 0);
    await click("done:" + id);
    await click("tab:1");
    await click("events");
    await fill("title", "UTS");
    await save();
    await click("tab:2");
    await click("classes");
    await fill("title", "Kalkulus");
    await save();
    await click("attendance");
    await click("I:" + state().classes[0].id);
    await page.waitForSelector(".p1");
    await click("tab:3");
    await page.waitForSelector(".chart");
    await page.evaluate(() => {
      window.tones = [];
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (at) {
        window.tones.push(Math.round(this.frequency.value));
        return start.call(this, at);
      };
    });
    const tones = () =>
      page.evaluate(() => window.tones.filter((_, i) => i % 3 === 0));
    await click("settings");
    assert.ok(await page.isChecked("[name=alarm]"));
    await click("preview");
    await page.waitForFunction(() => window.tones.length === 15);
    assert.deepEqual(await tones(), [660, 880, 660, 880, 1047]);
    await page.evaluate(() => (window.tones = []));
    await fill("name", "Tamu");
    await page.selectOption("[name=theme]", "2");
    await save();
    await page.waitForSelector(".light");
    const backup = path.join(dir, "backup.json");
    await app.evaluate(({ dialog, Notification }, file) => {
      globalThis.alerts = [];
      Notification.prototype.show = function () {
        globalThis.lastAlert = this;
        globalThis.alerts.push([this.title, this.body, this.silent]);
      };
      dialog.showSaveDialog = async () => ({ filePath: file });
      dialog.showOpenDialog = async () => ({ filePaths: [file] });
      dialog.showMessageBox = async () => ({ response: 1 });
    }, backup);
    await click("settings");
    await click("export");
    await page.waitForFunction(() =>
      document.querySelector("#toast").textContent.includes("tersimpan"),
    );
    assert.deepEqual(s.read(backup), state());
    const snap = state();
    fs.writeFileSync(backup, "{}");
    await click("import");
    await page.waitForFunction(() =>
      document.querySelector("#toast").textContent.includes("tidak valid"),
    );
    assert.deepEqual(state(), snap);
    delete snap.settings.alarm;
    s.write(backup, {
      ...snap,
      timer: { ...snap.timer, end: Date.now() - 500 },
    });
    await click("import");
    await page.waitForSelector("dialog", { state: "hidden" });
    await page.waitForTimeout(1200);
    assert.equal(state().sessions.length, 1);
    assert.equal(state().timer.mode, "rest");
    assert.equal(state().sessions[0].minutes, 25);
    assert.equal(await page.locator(".kpi").nth(1).innerText(), "25");
    assert.deepEqual(await tones(), [660, 880, 660, 880]);
    assert.deepEqual(await app.evaluate(() => globalThis.alerts), [
      [
        "Sesi Fokus Selesai",
        "Uji <aman> selesai. Waktunya istirahat 5 menit.",
        true,
      ],
    ]);
    await click("continue:rest");
    assert.ok(state().timer.end > 0);
    const expireRest = async () => {
      const current = state();
      s.write(backup, {
        ...current,
        timer: {
          ...current.timer,
          mode: "rest",
          left: 5000,
          end: Date.now() + 1200,
        },
      });
      await click("settings");
      await click("import");
      await page.waitForSelector("dialog", { state: "hidden" });
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()[0].minimize(),
      );
      await page.waitForFunction(
        () => !!document.querySelector('[data-a="continue:focus"]'),
        null,
        { polling: 100 },
      );
      await app.evaluate(() => {
        globalThis.lastAlert.emit("click");
      });
      assert.equal(
        await app.evaluate(({ BrowserWindow }) =>
          BrowserWindow.getAllWindows()[0].isMinimized(),
        ),
        false,
      );
      assert.equal(state().sessions.length, 1);
    };
    await expireRest();
    assert.deepEqual(await tones(), [660, 880, 660, 880, 1047]);
    assert.deepEqual(await app.evaluate(() => globalThis.alerts[1]), [
      "Waktu Istirahat Selesai",
      "Istirahat selesai. Siap lanjut fokus kembali?",
      true,
    ]);
    await click("continue:focus");
    assert.ok(state().timer.end > 0);
    await click("settings");
    await page.uncheck("[name=alarm]");
    await save();
    assert.equal(state().settings.alarm, false);
    await expireRest();
    assert.equal(await app.evaluate(() => globalThis.alerts.length), 3);
    assert.equal((await tones()).length, 5);
    assert.ok(fs.readdirSync(dir).some((x) => x.endsWith(".bak")));
    await app.close();
    app = await launch();
    const reopened = await app.firstWindow();
    await reopened.waitForSelector(".done", { timeout: 4000 });
    assert.equal(await reopened.textContent(".done strong"), "Uji <aman>");
    assert.equal(state().sessions.length, 1);
    assert.deepEqual(errors, []);
  } finally {
    await app.close();
  }
});
