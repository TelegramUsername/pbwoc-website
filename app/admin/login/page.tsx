"use client";

import { useActionState } from "react";
import { login } from "./actions";
import { LogoMark } from "@/components/Logo";

export default function AdminLogin() {
  const [state, action, pending] = useActionState(login, { error: null as string | null });

  return (
    <div className="adm adm-login">
      <form action={action} className="adm-login-card">
        <p className="brand">
          <LogoMark />
          PBWoC admin
        </p>
        <label htmlFor="password" className="adm-label mt-8">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          className="adm-input mt-2"
        />
        {state.error && (
          <p role="alert" className="mt-3 text-[0.875rem] text-danger">
            {state.error}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn btn-green mt-6 w-full">
          {pending ? "Signing in" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
