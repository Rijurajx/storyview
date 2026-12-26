import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
const base = "http://127.0.0.1:3821";
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "apps/web",
    "-H",
    "127.0.0.1",
    "-p",
    "3821",
  ],
  { stdio: "inherit", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } },
);
let browser;
try {
  for (let n = 0; n < 40; n++) {
    if (server.exitCode !== null) throw Error("Server exited");
    if (await fetch(base).catch(() => false)) break;
    await delay(250);
  }
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--mute-audio"],
  });
  // Each width has its own browser context, so they can run together.
  const visit = async (width) => {
    const page = await browser.newPage({
      viewport: { width, height: width === 1440 ? 900 : 844 },
      reducedMotion: "reduce",
      colorScheme: "light",
    });
    page.setDefaultTimeout(4000);
    const failures = [];
    page.on("pageerror", (e) => failures.push(e.message));
    page.on("request", (r) => {
      if (!r.url().startsWith(base)) failures.push(r.url());
    });
    // Listens to what the page would send to the speakers.
    await page.addInitScript(() => {
      window.audioMade = 0;
      const Real = AudioContext;
      window.AudioContext = class extends Real {
        constructor() {
          super();
          window.audioMade++;
          window.ears = this.createAnalyser();
        }
      };
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (to, ...rest) {
        if (to === this.context.destination && window.ears)
          connect.call(this, window.ears);
        return connect.call(this, to, ...rest);
      };
    });
    await page.goto(base, { waitUntil: "networkidle" });
    const button = (name) => page.getByRole("button", { name, exact: true });
    const snap = async (tag) =>
      page.screenshot({
        path: "/tmp/river-" + width + tag + ".jpg",
        fullPage: true,
      });
    await snap("day");
    const theme = () =>
      page.evaluate(() => document.documentElement.dataset.theme);
    const paper = () =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue("--paper"),
      );
    const near = async (id) => {
      await page.evaluate(
        (id) => document.getElementById(id).scrollIntoView(),
        id,
      );
    };
    // Silent until asked. Sound is only made after a press.
    assert.equal(await page.evaluate(() => window.audioMade), 0);
    await button("Begin with sound").click();
    await button("Pause the music").waitFor();
    assert.equal(await page.evaluate(() => window.audioMade), 1);
    // Every kind of touch, then proof that the output is alive and finite.
    await page.mouse.click(width * 0.3, 700);
    const heard = await page.evaluate(async () => {
      let peak = 0;
      for (let i = 0; i < 25; i++) {
        const data = new Float32Array(2048);
        window.ears.getFloatTimeDomainData(data);
        for (const x of data) peak = Math.max(peak, Number.isNaN(x) ? 99 : x);
        await new Promise((go) => setTimeout(go, 60));
      }
      return peak;
    });
    assert(heard > 0.01 && heard < 1, "heard " + heard);

    // Day and night change the whole page and are remembered.
    const night = page.getByRole("switch", { name: "Night" });
    assert.equal(await night.getAttribute("aria-checked"), "false");
    const before = await paper();
    await night.click();
    assert.equal(await theme(), "dark");
    await page.waitForFunction(
      (old) =>
        getComputedStyle(document.documentElement).getPropertyValue(
          "--paper",
        ) !== old,
      before,
    );
    await snap("night");
    await button("Sound and light settings").click();
    await page.getByLabel("Overall").press("ArrowLeft");
    await button("Mute everything").click();
    await button("Turn sound on").waitFor();
    await page.getByLabel("Still scene").check();
    await button("Close").click();
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await theme(), "dark");
    assert.equal(await page.evaluate(() => window.audioMade), 0);
    assert(await page.locator("main.still").count());
    await button("Sound and light settings").click();
    assert.equal(await page.getByLabel("Overall").inputValue(), "64");
    await button("Match device").click();
    assert.equal(await theme(), "light");
    await page.keyboard.press("Escape");

    const years = page.getByLabel("Between 2012 and 2026");
    await years.press("End");
    await page.getByText("Prinsep Ghat, 2026").waitFor();
    await button("2012").click();
    await page.getByText("Prinsep Ghat, 2012").waitFor();

    // The table: drag, arrow keys, a tap that opens, and the edges hold.
    await near("boards");
    const boat = button("Open Paper boats");
    const at = () =>
      boat.evaluate((el) => [
        parseFloat(el.style.left),
        parseFloat(el.style.top),
      ]);
    const from = await at();
    const box = await boat.boundingBox();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y + 40, { steps: 5 });
    await page.mouse.up();
    const to = await at();
    assert(to[0] > from[0] && to[1] > from[1]);
    assert.equal(await page.locator("dialog[open]").count(), 0);
    await boat.press("ArrowLeft");
    assert(Math.abs((await at())[0] - (to[0] - 3)) < 0.01);
    for (let i = 0; i < 40; i++) await boat.press("ArrowLeft");
    assert.equal((await at())[0], 0);
    await boat.press("Enter");
    await button("Next memory").click();
    await page.getByRole("heading", { name: "The last ferry" }).waitFor();
    await button("Close memory").click();

    await near("voices");
    const lines = page.locator(".talk li:not(.wait)");
    assert.equal(await lines.count(), 1);
    await button("Let them talk").click();
    await lines.nth(1).waitFor();
    await button("Pause").click();
    await button("Read it all").click();
    assert.equal(await lines.count(), 3);
    await button("The song").click();
    await page.getByRole("heading", { name: "The boatman’s tune" }).waitFor();
    assert.equal(await lines.count(), 1);
    assert.equal(await page.evaluate(() => speechSynthesis.speaking), false);

    await near("app");
    await page.getByRole("button", { name: /^Then & now/ }).click();
    const shown = page.getByAltText(/comparing photographs/);
    await shown.scrollIntoViewIfNeeded();
    await page.waitForFunction(
      (img) => img.complete && img.naturalWidth > 0,
      await shown.elementHandle(),
    );

    await page.getByLabel("Catch the letter").click();
    await page.getByLabel("Your letter").fill("The sound of the oars.");
    const download = page.waitForEvent("download");
    await button("Fold & save").click();
    assert.equal(
      (await download).suggestedFilename(),
      "A letter to Prinsep Ghat.png",
    );
    await page.getByText(/saved to your downloads/).waitFor();

    for (const chapter of ["Boards", "Voices", "Letter", "Get app", "Story"]) {
      const link = page
        .getByRole("navigation")
        .getByRole("link", { name: chapter, exact: true });
      await link.click();
      await page
        .locator(`nav [aria-current][aria-label="${chapter}"]`)
        .waitFor();
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    // Everything pressable is large enough for a thumb.
    const small = await page
      .locator("button:visible, nav a:visible, .actions a:visible")
      .evaluateAll((all) =>
        all
          .map((x) => [
            x.ariaLabel || x.textContent,
            x.offsetWidth,
            x.offsetHeight,
          ])
          .filter(([, w, h]) => w < 44 || h < 42),
      );
    assert.deepEqual(small, []);
    await page.getByText(/There are no\s+downloads yet/).waitFor();
    assert.deepEqual(failures, []);
    console.log(width, "passed");
    await page.close();
  };
  await Promise.all([1440, 390, 320, 820].map(visit));
} finally {
  await browser?.close();
  server.kill();
}
