// Samples a looping animation at even intervals and lays the frames out as one image.
//   node scripts/storyboard.mjs <out.png> <url> <selector> <total-seconds> [frames]
import { launch } from "./lib.mjs";

const [out, url, selector, total, count = "24"] = process.argv.slice(2);
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(url, { waitUntil: "networkidle" });
const target = page.locator(selector);
const frames = [];
const started = Date.now();
for (let i = 0; i < Number(count); i++) {
  const due = started + (i * Number(total) * 1000) / Number(count);
  await page.waitForTimeout(Math.max(0, due - Date.now()));
  frames.push({
    at: (Date.now() - started) / 1000,
    data: (await target.screenshot()).toString("base64"),
  });
}
const sheet = await browser.newPage({ viewport: { width: 1800, height: 900 } });
await sheet.setContent(`<style>body{margin:0;background:#333;font:12px monospace;color:#fff}
  main{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;padding:6px}figure{margin:0}img{width:100%;display:block}
  figcaption{padding:2px 4px;background:#000}</style><main>${frames
    .map(
      (f) =>
        `<figure><img src="data:image/png;base64,${f.data}"><figcaption>${f.at.toFixed(1)} s</figcaption></figure>`,
    )
    .join("")}</main>`);
await sheet.waitForTimeout(300);
await sheet.screenshot({ path: out, fullPage: true });
await browser.close();
console.log(`${frames.length} frames over ${total}s`);
