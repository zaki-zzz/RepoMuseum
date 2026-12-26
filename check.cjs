const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch({
    channel: process.platform === "win32" ? "msedge" : undefined,
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1320, height: 824 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("request", (r) => {
      if (!r.url().startsWith("file:")) errors.push(r.url());
    });
    await p.goto(pathToFileURL(path.join(__dirname, "gallery.html")).href);
    await p
      .locator("canvas")
      .waitFor({ timeout: 8000 })
      .catch((e) => {
        throw new Error(errors.join("\n") || e.message);
      });
    const repos = await p.locator("#repo option").count();
    assert.ok(repos);
    for (let i = 0; i < repos; i++) {
      await p.selectOption("#repo", String(i));
      const title = await p.textContent("#title");
      const n = Number(await p.getAttribute("#time", "max"));
      const count = await p.locator("#file option").count();
      assert.ok(title && n >= 0);
      console.log(title, n + 1, "snapshots", await p.textContent("#detail"));
      if (!i && process.argv.includes("--screenshot")) {
        await p.waitForTimeout(1200);
        await p.screenshot({ path: path.join(__dirname, "preview.png") });
      }
      if (count > 1) {
        await p.selectOption("#file", { index: 1 });
        assert.match(await p.textContent("#detail"), /bytes/);
        await p.click("#reset");
        assert.equal(await p.inputValue("#file"), "");
      }
      if (n > 0) {
        await p.click("#play");
        await p.waitForFunction(
          () => Number(document.querySelector("#time").value) > 0,
          undefined,
          { timeout: 6500 },
        );
        await p.locator("#time").press("Home");
        assert.equal(await p.inputValue("#time"), "0");
        assert.match(await p.textContent("#subject"), /First recorded/);
        await p.locator("#time").press("End");
        assert.equal(await p.inputValue("#time"), String(n));
      }
    }
    await p.setViewportSize({ width: 375, height: 790 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.click("#language");
    await p.waitForSelector("html[lang=zh-CN] #repo option",{state:"attached"});
    assert.match(await p.textContent("#detail"), /导入关系/);
    await p.locator("#time").press("Home");
    assert.match(await p.textContent("#subject"), /最早记录/);
    await p.click("#home");
    await p.waitForSelector("#chosen");
    assert.equal(await p.getAttribute("html","lang"),"zh-CN");
    await p.click("#gallery");
    await p.waitForSelector("#repo option",{state:"attached"});
    assert.match(await p.textContent("#detail"), /导入关系/);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
