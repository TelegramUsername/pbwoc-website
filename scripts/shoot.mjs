// Full-page screenshots of every public route at desktop and phone width.
//   node scripts/shoot.mjs <out-dir> [base-url]
// Motion is switched off so two runs of the same build produce identical files,
// which makes this usable as a before/after check for refactors.
import { mkdirSync } from "node:fs";
import { ROUTES, launch } from "./lib.mjs";

const [out, base = "http://localhost:3000/woc"] = process.argv.slice(2);
if (!out) throw new Error("usage: node scripts/shoot.mjs <out-dir> [base-url]");
mkdirSync(out, { recursive: true });

const browser = await launch();
for (const [width, tag] of [
  [1440, "desktop"],
  [390, "phone"],
]) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    reducedMotion: "reduce",
  });
  for (const route of ROUTES) {
    const page = await context.newPage();
    await page.goto(base + route, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    if (overflow > 0) console.warn(`${tag} ${route}: ${overflow}px of sideways overflow`);
    const name = route === "/" ? "home" : route.slice(1).replace(/\//g, "-");
    await page.screenshot({ path: `${out}/${tag}-${name}.png`, fullPage: true });
    await page.close();
  }
}
await browser.close();
console.log(`wrote ${ROUTES.length * 2} screenshots to ${out}`);
