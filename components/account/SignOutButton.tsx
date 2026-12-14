"use client";

import { useState } from "react";
import { BASE_PATH } from "@/content/site";
import { signOut } from "@/lib/account/firebase";

/** Signs out and goes to the home page. `quiet` is the small text link, for a corner of a page. */
export default function SignOutButton({ quiet = false }: { quiet?: boolean }) {
  const [leaving, setLeaving] = useState(false);
  return (
    <button
      type="button"
      className={quiet ? "dash-quiet" : "btn btn-line"}
      disabled={leaving}
      onClick={async () => {
        setLeaving(true);
        await signOut();
        // replace(), so the back button does not return to a signed-in page.
        window.location.replace(BASE_PATH || "/");
      }}
    >
      {leaving ? "Signing out" : "Sign out"}
    </button>
  );
}
