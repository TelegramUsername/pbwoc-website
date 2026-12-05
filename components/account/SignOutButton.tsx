"use client";

import { useState } from "react";
import { BASE_PATH } from "@/content/site";
import { signOut } from "@/lib/account/firebase";

export default function SignOutButton() {
  const [leaving, setLeaving] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-line"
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
