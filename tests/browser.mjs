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
  browser = await chromium.launch({ channel: "chrome" });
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
    await page.goto(base, { waitUntil: "networkidle" });
    const button = (name) => page.getByRole("button", { name, exact: true });
    const snap = async (tag) =>
      page.screenshot({
        path: "/tmp/river-" + width + tag + ".jpg",
        fullPage: true,
      });
    await snap("day");
    const arc = page.locator(".arc input");
    const box = await arc.boundingBox();
    const x = box.x + box.width / 2;
    await page.mouse.move(x, box.y + 4);
    await page.mouse.down();
    await page.mouse.move(x, box.y + box.height * 0.6, { steps: 6 });
    const dusk = Number(
      await page
        .locator(".land")
        .evaluate((el) => getComputedStyle(el).opacity),
    );
    assert(dusk > 0.4 && dusk < 0.8);
    await page.mouse.up();
    await button("Day").click();

    assert(
      await page
        .locator("audio")
        .evaluateAll((xs) => xs.every((x) => x.paused)),
    );
    assert.equal(
      await page
        .locator(".letter")
        .evaluate((el) => getComputedStyle(el).animationName),
      "none",
    );
    await page.getByLabel("Year", { exact: true }).press("ArrowRight");
    await page
      .getByAltText("A folded letter", { exact: false })
      .and(page.locator("[aria-hidden=false]"))
      .waitFor();
    await page.getByLabel("Day or night").press("ArrowDown");
    assert(await page.locator("main.night").count());
    await button("Day").click();
    await button("Night").click();
    await snap("night");
    await button("Play river sounds").click();
    await button("Pause river sounds").click();
    await button("Hear the river").click();
    await button("Pause the river").waitFor();
    await button("Sound and appearance").click();
    await button("Mute all").click();
    assert(
      await page
        .locator("audio")
        .evaluateAll((xs) => xs.every((x) => x.paused)),
    );
    await page.getByLabel("master", { exact: true }).press("ArrowLeft");
    await page.keyboard.press("Escape");
    await page.reload({ waitUntil: "networkidle" });
    assert(await page.locator("main.night").count());
    await button("Sound and appearance").click();
    assert.equal(
      await page.getByLabel("master", { exact: true }).inputValue(),
      "64",
    );
    await button("Unmute").waitFor();
    await page.keyboard.press("Escape");
    for (const chapter of ["Boards", "Voices", "Letter", "Get app"]) {
      if (await page.locator(".menu").isVisible())
        await page.locator(".menu").click();
      await page.locator("nav").getByText(chapter).click();
      await page
        .locator("nav [aria-current]")
        .getByText(chapter)
        .or(page.locator("nav [aria-current]").filter({ hasText: chapter }))
        .waitFor({ state: "attached" });
      if (chapter === "Boards") {
        await button("Day").click();
        await snap("boards");
        await button("Open Paper boats").click();
        await button("Next memory →").click();
        await page.getByRole("heading", { name: "The last ferry" }).waitFor();
        await button("Close memory").click();
        await button("Night").click();
      }
      if (chapter === "Voices") {
        await snap("voices");
        assert.equal(await page.locator(".voices li").count(), 1);
        await button("Let them talk").click();
        await page.locator(".voices li").nth(1).waitFor();
        await button("Pause").click();
        await button("Read it all").click();
        assert.equal(await page.locator(".voices li").count(), 3);
        await button("The song").click();
        await page
          .getByRole("heading", { name: "The boatman’s tune" })
          .waitFor();
        assert.equal(await page.locator(".voices li").count(), 1);
        assert.equal(
          await page.evaluate(() => speechSynthesis.speaking),
          false,
        );
        await button("Read it all").click();
        await snap("voices-read");
      }
      if (chapter === "Letter") {
        await snap("letter");
        await page.getByLabel("Your letter").fill("The sound of the oars.");
        const download = page.waitForEvent("download");
        await button("Fold & save ↓").click();
        assert.equal(
          (await download).suggestedFilename(),
          "A letter to Prinsep Ghat.png",
        );
      }
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await page.goBack();
    await page.locator(".card").waitFor();
    await page.locator(".brand").click();
    await page.locator(".letter").click();
    await page.locator(".card").waitFor();
    await page.locator(".bookmark").click();
    await page.getByText(/No downloads yet/).waitFor();
    assert.deepEqual(failures, []);
    console.log(width, "passed");
    await page.close();
  };
  await Promise.all([1440, 390, 320, 820].map(visit));
} finally {
  await browser?.close();
  server.kill();
}
