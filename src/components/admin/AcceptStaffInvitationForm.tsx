"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { AUTH_MAX_PASSWORD_LENGTH, AUTH_MIN_PASSWORD_LENGTH } from "@citywalk/traveler-core";

import { acceptStaffInvitationAction } from "@/app/admin/invite/actions";

const MESSAGES = {
  INVITATION_INVALID: "This invitation link is invalid, expired or already used. Ask an admin for a new invitation.",
  EMAIL_IN_USE: "An account already exists for this email address. Ask an admin for help.",
  INVALID_INPUT: `Enter your name and a password of ${AUTH_MIN_PASSWORD_LENGTH} to ${AUTH_MAX_PASSWORD_LENGTH} characters.`,
  MISMATCH: "The two passwords do not match.",
  FAILED: "Something went wrong. Try again later.",
} as const;

const inputClass =
  "min-h-12 w-full rounded-xl border border-border bg-white px-4 text-base shadow-sm outline-none transition focus:border-primary focus:ring-3 focus:ring-primary/15";

export function AcceptStaffInvitationForm({ signInPath = "/admin/login" }: Readonly<{
  signInPath?: "/admin/login" | "/partner/login";
}> = {}) {
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<keyof typeof MESSAGES | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    // The token lives in the fragment; drop it from the address bar at once.
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (value) window.history.replaceState(null, "", window.location.pathname);
    // Keep a token already read: React StrictMode runs this effect twice in
    // development, and the second run finds the fragment already removed.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the browser-only fragment
    setToken((current) => current || (value ?? ""));
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    if (password !== String(formData.get("confirmPassword") ?? "")) {
      setError("MISMATCH");
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const result = await acceptStaffInvitationAction(token ?? "", String(formData.get("name") ?? ""), password);
      if (result.ok) setAccepted(true);
      else setError(result.error);
    } catch {
      setError("FAILED");
    } finally {
      setIsLoading(false);
    }
  }

  if (accepted) {
    return (
      <div className="mt-8 space-y-4" role="status">
        <p className="text-sm leading-6">Your staff account is ready.</p>
        <Link className="button-primary min-h-12 w-full justify-center" href={signInPath}>Sign in</Link>
      </div>
    );
  }
  if (token === null) return null;
  if (!token) {
    return <p className="mt-8 rounded-xl bg-red-50 p-4 text-sm text-red-800" role="alert">{MESSAGES.INVITATION_INVALID}</p>;
  }

  return (
    <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
      <div>
        <label className="mb-2 block text-sm font-semibold text-text-primary" htmlFor="invite-name">Name</label>
        <input autoComplete="name" className={inputClass} disabled={isLoading} id="invite-name" maxLength={100} name="name" required />
      </div>
      <div>
        <label className="mb-2 block text-sm font-semibold text-text-primary" htmlFor="invite-password">Password</label>
        <input autoComplete="new-password" className={inputClass} disabled={isLoading} id="invite-password" maxLength={AUTH_MAX_PASSWORD_LENGTH} minLength={AUTH_MIN_PASSWORD_LENGTH} name="password" required type="password" />
      </div>
      <div>
        <label className="mb-2 block text-sm font-semibold text-text-primary" htmlFor="invite-password-confirm">Confirm password</label>
        <input autoComplete="new-password" className={inputClass} disabled={isLoading} id="invite-password-confirm" maxLength={AUTH_MAX_PASSWORD_LENGTH} minLength={AUTH_MIN_PASSWORD_LENGTH} name="confirmPassword" required type="password" />
      </div>
      {error ? <p className="rounded-xl bg-red-50 p-4 text-sm text-red-800" role="alert">{MESSAGES[error]}</p> : null}
      <button className="button-primary min-h-12 w-full justify-center" disabled={isLoading} type="submit">
        {isLoading ? "Creating account…" : "Create staff account"}
      </button>
    </form>
  );
}
