// Renders every logo asset from one definition: favicon, touch icon, share image, and files for the team.
//   pnpm build && node scripts/brand.mjs <brand-dir>   (reads the built font out of .next)
import { launch } from "./lib.mjs";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const BRAND = process.argv[2];
const G = "#37FF00",
  K = "#0D0D0D";
const shape = JSON.parse(readFileSync("components/logo-shape.json", "utf8"));
const art = `<path d="${shape.flake}" fill="#fff" fill-rule="evenodd"/><g transform="translate(${shape.glyph.x} ${shape.glyph.y})" fill="${G}"><path d="${shape.glyph.left}"/><path d="${shape.glyph.right}"/><circle cx="${shape.glyph.dot.cx}" cy="${shape.glyph.dot.cy}" r="${shape.glyph.dot.r}"/></g>`;
// The mark on its own (for dark backgrounds), and on a black square for anywhere else.
const bare = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${shape.width} ${shape.height}">${art}</svg>`;
const tile = () => {
  const side = 1200;
  const scale = (side * 0.8) / Math.max(shape.width, shape.height);
  const x = (side - shape.width * scale) / 2;
  const y = (side - shape.height * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}"><rect width="${side}" height="${side}" fill="${K}"/><g transform="translate(${x} ${y}) scale(${scale})">${art}</g></svg>`;
};
writeFileSync("app/icon.svg", tile());
writeFileSync(`${BRAND}/pbwoc-mark.svg`, bare);
writeFileSync(`${BRAND}/pbwoc-tile.svg`, tile());

const fonts = readdirSync(".next/static/media")
  .filter((f) => f.endsWith(".woff2"))
  .map(
    (f) =>
      `@font-face{font-family:A;font-weight:100 900;src:url(data:font/woff2;base64,${readFileSync(".next/static/media/" + f).toString("base64")})}`,
  )
  .join("");
const browser = await launch();
async function shot(html, w, h, path, scale = 1, transparent = false) {
  const page = await browser.newPage({
    viewport: { width: w, height: h },
    deviceScaleFactor: scale,
  });
  await page.setContent(
    `<style>${fonts}*{margin:0}body{font-family:A,sans-serif;${transparent ? "background:transparent" : ""}}svg{display:block}</style>${html}`,
  );
  await page.waitForTimeout(300);
  await page.screenshot({ path, omitBackground: transparent });
  await page.close();
}
const sized = (svg, px) => svg.replace("<svg", `<svg width="${px}" height="${px}"`);
const mark = (h) =>
  bare.replace("<svg", `<svg height="${h}" width="${(h * shape.width) / shape.height}"`);
await shot(sized(tile(), 32), 32, 32, `${BRAND}/favicon-32.png`);
await shot(sized(tile(), 180), 180, 180, "app/apple-icon.png");
await shot(sized(tile(), 512), 512, 512, `${BRAND}/pbwoc-tile-512.png`);
const lockup = (color) =>
  `<div style="display:flex;align-items:center;gap:22px;padding:30px;font-weight:700;font-size:96px;letter-spacing:-.045em;color:${color};width:max-content">${color === K ? sized(tile(), 104) : mark(104)}PBWoC</div>`;
await shot(lockup("#fff"), 560, 170, `${BRAND}/pbwoc-lockup-on-dark.png`, 2, true);
await shot(lockup(K), 560, 170, `${BRAND}/pbwoc-lockup-on-light.png`, 2, true);
await shot(
  `<div style="width:1200px;height:630px;background:${K};color:#fff;padding:72px 80px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between">
  <div style="display:flex;align-items:center;gap:18px;font-weight:700;font-size:40px;letter-spacing:-.04em">${mark(52)}PBWoC</div>
  <div><div style="font-weight:700;font-size:86px;line-height:.96;letter-spacing:-.045em">Most winter of code programs will take anything. <span style="color:${G}">This one will not.</span></div>
  <div style="margin-top:34px;font-size:28px;color:#9ba199">Point Blank Winter of Code. Maintainer registration is open.</div></div></div>`,
  1200,
  630,
  "app/opengraph-image.png",
);
writeFileSync(
  "app/opengraph-image.alt.txt",
  "PBWoC: Most winter of code programs will take anything. This one will not.",
);
// A PNG wrapped in an ICO container, for browsers that still ask for /favicon.ico.
const png = readFileSync(`${BRAND}/favicon-32.png`);
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(1, 4);
head[6] = 32;
head[7] = 32;
head.writeUInt16LE(1, 10);
head.writeUInt16LE(32, 12);
head.writeUInt32LE(png.length, 14);
head.writeUInt32LE(22, 18);
writeFileSync("app/favicon.ico", Buffer.concat([head, png]));
// One sheet to look at everything together.
await shot(
  `<div style="display:grid;grid-template-columns:1fr 1fr"><div style="background:${K};padding:40px;display:flex;align-items:center;gap:36px">${lockup("#fff")}${sized(tile(), 32)}${sized(tile(), 16)}</div><div style="background:#f1f3f0;padding:40px;display:flex;align-items:center;gap:36px">${lockup(K)}${sized(tile(), 32)}${sized(tile(), 16)}</div></div>`,
  1500,
  240,
  `${BRAND}/logo-final.png`,
  2,
);
await browser.close();
console.log("assets written");
