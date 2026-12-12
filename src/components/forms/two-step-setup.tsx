"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { authClient } from "@/lib/auth-client";

export function TwoStepSetup({ alreadyOn }: { alreadyOn: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [qr, setQr] = useState("");
  const [secret, setSecret] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  if (alreadyOn) {
    return (
      <section className="auth-card admin-auth-card">
        <h1>Two-step sign-in is on</h1>
        <p>Your account asks for a code from your authenticator app each time you sign in.</p>
        <button className="button button-dark" onClick={() => router.replace("/admin/dashboard")} type="button">Go to the back office</button>
      </section>
    );
  }

  async function start(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      const result = await authClient.twoFactor.enable({ password });
      if (result.error || !result.data || !("totpURI" in result.data)) {
        setError("That password is not right.");
        return;
      }
      setBackupCodes(result.data.backupCodes);
      setSecret(new URL(result.data.totpURI).searchParams.get("secret") ?? "");
      setQr(await QRCode.toDataURL(result.data.totpURI, { margin: 1, width: 220 }));
    } catch {
      setError("We couldn’t start two-step sign-in. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function confirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      const result = await authClient.twoFactor.verifyTotp({ code: code.replace(/\s/g, "") });
      if (result.error) {
        setError("That code did not match. Check the time on your phone and use the newest code.");
        return;
      }
      router.replace("/admin/dashboard");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="auth-card admin-auth-card two-step-card">
      <h1>Turn on two-step sign-in</h1>
      <p>Owner and GM accounts need a code from an authenticator app (Google Authenticator, Microsoft Authenticator or 1Password) as well as the password.</p>
      {!qr ? (
        <form className="auth-form" onSubmit={start}>
          <label>
            Your password
            <input autoComplete="current-password" onChange={(event) => setPassword(event.target.value)} required type="password" value={password} />
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="button button-dark" disabled={pending} type="submit">{pending ? "Starting…" : "Continue"}</button>
        </form>
      ) : (
        <form className="auth-form" onSubmit={confirm}>
          <p><strong>1.</strong> Scan this with your authenticator app.</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="QR code for your authenticator app" className="two-step-qr" height={220} src={qr} width={220} />
          <p className="two-step-secret">Can’t scan? Enter this key: <code>{secret}</code></p>
          <p><strong>2.</strong> Save these backup codes somewhere safe. Each one works once if you lose your phone.</p>
          <ul className="two-step-codes">{backupCodes.map((item) => <li key={item}><code>{item}</code></li>)}</ul>
          <label>
            <strong>3.</strong> Enter the 6-digit code from the app
            <input autoComplete="one-time-code" inputMode="numeric" onChange={(event) => setCode(event.target.value)} required value={code} />
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="button button-dark" disabled={pending} type="submit">{pending ? "Checking…" : "Turn on"}</button>
        </form>
      )}
    </section>
  );
}
