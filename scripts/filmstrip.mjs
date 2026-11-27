// Records a click and lays the frames out as one image, so motion can be judged
// instead of guessed at.
//   node scripts/filmstrip.mjs <out.png> <base-url> <click-selector> [scroll-to-bottom]
import { launch } from "./lib.mjs";

const [out, base, selector, scroll] = process.argv.slice(2);
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(base, { waitUntil: "networkidle" });
await page.waitForTimeout(1800);
if (scroll) {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(600);
}

const cdp = await page.context().newCDPSession(page);
const frames = [];
cdp.on("Page.screencastFrame", async (frame) => {
  frames.push({ t: frame.metadata.timestamp, data: frame.data });
  await cdp.send("Page.screencastFrameAck", { sessionId: frame.sessionId }).catch(() => {});
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 60, everyNthFrame: 1 });
await page.waitForTimeout(150);
const clickedAt = Date.now() / 1000;
await page.click(selector);
await page.waitForTimeout(1900);
await cdp.send("Page.stopScreencast");

// Keep at most 24 frames, evenly spread, labelled with milliseconds since the click.
const after = frames.filter((f) => f.t >= clickedAt - 0.1);
const step = Math.max(1, Math.ceil(after.length / 24));
const picked = after.filter((_, i) => i % step === 0).slice(0, 24);
const cells = picked
  .map(
    (f) =>
      `<figure><img src="data:image/jpeg;base64,${f.data}"><figcaption>${Math.round((f.t - clickedAt) * 1000)} ms</figcaption></figure>`,
  )
  .join("");
const sheet = await browser.newPage({ viewport: { width: 1800, height: 900 } });
await sheet.setContent(`<style>body{margin:0;background:#333;font:12px monospace;color:#fff}
  main{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;padding:4px}figure{margin:0}img{width:100%;display:block}
  figcaption{padding:2px 4px;background:#000}</style><main>${cells}</main>`);
await sheet.waitForTimeout(300);
await sheet.screenshot({ path: out, fullPage: true });
await browser.close();
console.log(`${frames.length} frames captured, ${picked.length} shown`);
