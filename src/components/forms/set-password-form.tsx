"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

/** Opened from the welcome or reset email: the guest chooses a password, then signs in. */
export function SetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const welcome = params.get("welcome") === "1";
  const linkError = params.get("error");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  if (!token || linkError) {
    return (
      <section className="auth-card required-password-card">
        <p className="eyebrow">Camelot account</p>
        <h1>This link has expired.</h1>
        <p className="auth-intro">
          {welcome
            ? "This account setup link has expired. Request a new one by signing up again with the same email and mobile. Your card stays the same."
            : "Password reset links work for 7 days and can only be used once. Request a new link to choose another password."}
        </p>
        <Link className="button button-dark auth-submit" href={welcome ? "/rewards" : "/forgot-password"}>
          {welcome ? "Back to Camelot Rewards" : "Request a new reset link"}
        </Link>
      </section>
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirmation) return setError("The two passwords do not match.");
    setPending(true);
    const { error: resetError } = await authClient.resetPassword({ newPassword: password, token });
    setPending(false);
    if (resetError) return setError("This link has expired. Sign up again to get a new one.");
    router.push("/login?role=customer&ready=1");
  }

  return (
    <section className="auth-card required-password-card">
      <p className="eyebrow">{welcome ? "Camelot Rewards" : "Camelot account"}</p>
      <h1>{welcome ? "Open your account." : "Choose a new password."}</h1>
      <p className="auth-intro">
        {welcome
          ? "Choose a password. Then sign in with your email to see your card, scan code and rewards."
          : "Choose a new password for your Camelot account."}
      </p>
      <form className="auth-form" onSubmit={handleSubmit}>
        <label>
          Password
          <input autoComplete="new-password" minLength={8} onChange={(event) => setPassword(event.target.value)} required type="password" value={password} />
        </label>
        <label>
          Confirm password
          <input autoComplete="new-password" minLength={8} onChange={(event) => setConfirmation(event.target.value)} required type="password" value={confirmation} />
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="button button-dark auth-submit" disabled={pending} type="submit">
          {pending ? "Saving…" : welcome ? "Open my account" : "Save password"}
        </button>
      </form>
    </section>
  );
}
