const { _electron } = require("playwright-core"),
  s = require("./store"),
  fs = require("fs"),
  assert = require("node:assert/strict"),
  path = require("path");
async function verify() {
  const dir = fs.mkdtempSync(
      path.join(require("os").tmpdir(), "eling-priority-"),
    ),
    file = path.join(dir, "eling-data.json");
  let data = s.defaults();
  for (const [k, title] of [
    "Kirim revisi proposal",
    "Baca jurnal untuk seminar",
    "Susun anggaran bulanan",
    "Kembalikan buku",
  ].entries()) {
    const day = new Date();
    day.setDate(day.getDate() + k - 1);
    data = s.change(data, "tasks", {
      title,
      date: s.local(day),
      time: k === 1 ? "23:59" : "10:00",
      category: k + 1,
      priority: k + 1,
      notes: "",
      url: "",
      done: "",
      steps: [],
      remind: k === 1,
    });
  }
  data = s.change(data, "classes", {
    day: 1,
    title: "Kalkulus",
    teacher: "",
    room: "A.01",
    time: "08:00",
    until: "10:00",
    remind: false,
    attendance: ["H", "I"],
  });
  s.write(file, data);
  const app = await _electron.launch({
    args: ["."],
    env: { ...process.env, ELING_TEST_DIR: dir },
  });
  try {
    const p = await app.firstWindow();
    p.setDefaultTimeout(5000);
    const click = (a) =>
      p
        .locator('[data-a="' + a + '"]')
        .first()
        .click();
    await p.waitForSelector(".priority");
    for (const theme of ["dark", "light"]) {
      if (theme === "light")
        await p.evaluate(async () => {
          const { data } = await eling.run("get");
          await eling.run("settings", { ...data.settings, theme: "light" });
        });
      await p.waitForSelector("body." + theme);
      const snap = async (label) => {
        await p.waitForTimeout(200);
        const errors = await p.evaluate(async () => {
          await document.fonts.ready;
          const bad = Array.from(
            document.querySelectorAll(
              "time,.clock,.week b,.badge,.grid button,.kpi,.event b,select,.priority",
            ),
          ).filter((el) => {
            const c = getComputedStyle(el);
            return (
              !c.fontFamily.includes("Plus Jakarta Sans") ||
              !c.fontFeatureSettings.includes('"zero" 0') ||
              c.fontVariantNumeric !== "tabular-nums"
            );
          });
          return [
            bad.length,
            document.fonts.check('600 16px "Plus Jakarta Sans"'),
            document.querySelector("main").scrollWidth <=
              document.querySelector("main").clientWidth,
          ];
        });
        assert.deepEqual(errors, [0, true, true]);
        await p.screenshot({
          path: "previews/" + theme + "-" + label + ".png",
          scale: "css",
        });
        console.log(theme, label, "OK");
      };
      await click("tab:0");
      await p.hover('aside [data-a="tab:1"]');
      await snap("home");
      assert.equal(await p.locator("aside .active").count(), 1);
      assert.notEqual(
        ...(await p.evaluate(() =>
          Array.from(document.querySelectorAll("aside button"))
            .slice(0, 2)
            .map((el) => getComputedStyle(el).backgroundColor),
        )),
      );
      assert.ok((await p.locator("time .overdue").count()) >= 1);
      assert.equal(await p.locator(".task p .deadline").count(), 0);
      if (new Date().getHours() !== 23 || new Date().getMinutes() < 59)
        assert.equal(
          await p.locator("time .due-today").innerText(),
          "Hari ini",
        );
      const colors = await p
        .locator(".priority")
        .evaluateAll((els) =>
          els.map((e) => [
            getComputedStyle(e).color,
            getComputedStyle(e, "::before").backgroundColor,
            getComputedStyle(e.closest("article").querySelector(".icon")).color,
          ]),
        );
      console.log(colors);
      assert.equal(new Set(colors.map((c) => c[0])).size, 4);
      for (const c of colors)
        assert.equal(
          c[2],
          theme === "dark" ? "rgb(51, 65, 85)" : "rgb(203, 213, 225)",
        );
      await click("tasks:" + data.tasks[0].id);
      await snap("detail");
      await click("close");
      await click("add");
      for (let n = 1; n <= 4; n++) {
        await p.selectOption("[name=priority]", String(n));
        assert.equal(
          await p
            .locator("[name=priority]")
            .evaluate((e) => getComputedStyle(e).color),
          colors[n - 1][0],
        );
      }
      await p.click("[name=priority]");
      await snap("form");
      await p.keyboard.press("Escape");
      if (await p.locator("dialog").isVisible()) await click("close");
      for (const k of [1, 2, 3]) {
        await click("tab:" + k);
        await snap(["", "calendar", "classes", "stats"][k]);
        assert.ok(
          await p.evaluate(() =>
            Array.from(document.querySelectorAll("article")).every(
              (el) =>
                getComputedStyle(el, "::before").content === "none" &&
                getComputedStyle(el).borderLeftWidth ===
                  getComputedStyle(el).borderRightWidth,
            ),
          ),
        );
      }
    }
    assert.deepEqual(s.read(file).tasks, data.tasks);
  } finally {
    await app.close();
  }
}
verify();
