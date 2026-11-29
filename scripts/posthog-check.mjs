// Checks analytics initialization and proxy credential handling without sending events.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const { NextRequest } = require("next/server");
const { unstable_doesMiddlewareMatch } = require("next/experimental/testing/server");

function load(file, env = {}, posthog) {
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports,
    Headers,
    process: { env },
    require: (name) => {
      if (name === "posthog-js") return posthog;
      if (name.startsWith(".")) return load(resolve(dirname(file), `${name}.ts`), env, posthog);
      return require(name);
    },
  });
  return exports;
}

for (const region of ["us", "eu"]) {
  const env = { NEXT_PUBLIC_POSTHOG_HOST: `https://${region}.i.posthog.com` };
  const config = load("next.config.ts", env).default;
  const rewrites = await config.rewrites();
  assert.equal(config.skipTrailingSlashRedirect, true);
  assert.equal(rewrites[0].source, "/ingest/static/:path*");
  assert.equal(rewrites[0].destination, `https://${region}-assets.i.posthog.com/static/:path*`);
  assert.equal(rewrites[1].source, "/ingest/array/:path*");
  assert.equal(rewrites[1].destination, `https://${region}-assets.i.posthog.com/array/:path*`);
  assert.equal(rewrites[2].destination, `https://${region}.i.posthog.com/:path*`);
}

const { middleware, config } = load("middleware.ts");
for (const authorization of ["Bearer site-secret", "Bearer phc_project-key"]) {
  const response = middleware(
    new NextRequest("https://example.com/woc/ingest/e/", {
      headers: { cookie: "pbwoc_admin=secret", authorization },
    }),
  );
  assert.equal(response.headers.get("x-middleware-request-cookie"), null);
  assert.equal(
    response.headers.get("x-middleware-request-authorization"),
    authorization.includes("phc_") ? authorization : null,
  );
}
for (const [url, expected] of [
  ["/woc/ingest/e/", true],
  ["/woc/ingest/static/recorder.js", true],
  ["/woc/admin", false],
  ["/woc/api/apply", false],
]) {
  assert.equal(
    unstable_doesMiddlewareMatch({ config, nextConfig: { basePath: "/woc" }, url }),
    expected,
  );
}

let calls = 0;
const posthog = {
  init(key, options) {
    calls++;
    assert.equal(key, "phc_test");
    assert.equal(options.api_host, "/woc/ingest");
    assert.equal(options.ui_host, "https://eu.posthog.com");
    assert.equal(options.defaults, "2025-05-24");
    assert.equal(options.capture_exceptions, true);
  },
};
load("instrumentation-client.ts", {}, posthog);
assert.equal(calls, 0, "analytics stays disabled without a key");
load(
  "instrumentation-client.ts",
  { NEXT_PUBLIC_POSTHOG_KEY: "phc_test", NEXT_PUBLIC_POSTHOG_HOST: "https://eu.i.posthog.com" },
  posthog,
);
assert.equal(calls, 1);
console.log("ok: PostHog initialization, base path, proxy routes, credential stripping");
