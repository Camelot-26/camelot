"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const result = await authClient.requestPasswordReset({
        email,
        redirectTo: "/set-password",
      });
      if (result.error) {
        setError("We couldn’t send the reset email. Please try again.");
      } else {
        setSent(true);
      }
    } catch {
      setError("We couldn’t send the reset email. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="auth-card">
      <p className="eyebrow">Camelot account</p>
      <h1>Reset your password.</h1>
      {sent ? (
        <>
          <p className="auth-intro" role="status">
            If an account exists for that email, we’ve sent a password reset link. Check your inbox and spam folder.
          </p>
          <p className="auth-switch"><Link href="/login">Back to sign in</Link></p>
        </>
      ) : (
        <>
          <p className="auth-intro">Enter the email address on your account and we’ll send you a link to choose a new password.</p>
          <form className="auth-form" onSubmit={handleSubmit}>
            <label>
              Email
              <input autoComplete="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
            </label>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button className="button button-dark auth-submit" disabled={pending} type="submit">
              {pending ? "Sending…" : "Send reset link"}
            </button>
          </form>
          <p className="auth-switch"><Link href="/login">Back to sign in</Link></p>
        </>
      )}
    </section>
  );
}
