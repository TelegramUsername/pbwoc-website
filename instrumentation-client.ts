import posthog from "posthog-js";
import { BASE_PATH } from "./content/site";

const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

if (key) {
  posthog.init(key, {
    api_host: `${BASE_PATH}/ingest`,
    ui_host: (process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com").replace(
      ".i.posthog.com",
      ".posthog.com",
    ),
    defaults: "2025-05-24",
    capture_exceptions: true,
    debug: process.env.NODE_ENV === "development",
  });
}
