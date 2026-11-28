import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

/** Reads .env.local without pulling in a dotenv dependency. */
export function loadEnv(file = ".env.local") {
  const env = {};
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const at = line.indexOf("=");
    if (at < 1 || line.startsWith("#")) continue;
    env[line.slice(0, at)] = line.slice(at + 1).replace(/^["']|["']$/g, "");
  }
  return env;
}

/** Drives the Chrome already installed on this machine, so there is no browser download. */
export const launch = () => chromium.launch({ channel: "chrome" });

export const ROUTES = [
  "/",
  "/maintainers",
  "/contributors",
  "/register",
  "/help",
  "/rules",
  "/terms",
  "/apply",
  "/contribute",
  "/sponsor",
  "/contact",
  "/admin/login",
];
