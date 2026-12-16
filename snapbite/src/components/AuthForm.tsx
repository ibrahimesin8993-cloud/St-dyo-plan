"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { CLOUD_AUTH } from "@/lib/auth";
import { BackIcon } from "./Icons";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function AuthForm({ mode }: { mode: "signup" | "signin" }) {
  const router = useRouter();
  const { signUp, signIn, profile } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState({ email: false, password: false });
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmSent, setConfirmSent] = useState(false);

  const emailError = !EMAIL_RE.test(email.trim()) ? "Enter a valid email address." : null;
  const passwordError = password.length < 8 ? "Password must be at least 8 characters." : null;
  const showEmail = (touched.email || submitted) && emailError;
  const showPassword = (touched.password || submitted) && passwordError;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError(null);
    if (emailError || passwordError) return;
    setBusy(true);
    const fn = mode === "signup" ? signUp : signIn;
    const res = await fn(email.trim().toLowerCase(), password);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    if ("needsConfirm" in res) return setConfirmSent(true);
    router.replace(profile || mode === "signin" ? "/" : "/onboarding");
  };

  if (confirmSent) {
    return (
      <div className="flow">
        <section className="flow-body">
          <h1 className="flow-title">Check your email</h1>
          <p className="lead">
            We sent a confirmation link to <strong>{email}</strong>. Open it, then sign in here.
          </p>
        </section>
        <footer className="flow-foot">
          <Link href="/signin" className="btn btn-primary btn-block">
            Sign in
          </Link>
        </footer>
      </div>
    );
  }

  return (
    <form className="flow" onSubmit={submit} noValidate>
      <header className="flow-head">
        <button type="button" className="icon-btn" aria-label="Back" onClick={() => router.push("/")}>
          <BackIcon />
        </button>
      </header>
      <section className="flow-body">
        <h1 className="flow-title">{mode === "signup" ? "Create your account" : "Welcome back"}</h1>
        <p className="lead">
          {mode === "signup"
            ? "Save your meals and your daily target. Your first 5 scans are free."
            : "Sign in to keep tracking your meals."}
        </p>

        <label className="field">
          <span className="field-label">Email</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, email: true }))}
            aria-invalid={!!showEmail}
            placeholder="you@example.com"
          />
          {showEmail && <span className="field-error">{emailError}</span>}
        </label>

        <label className="field">
          <span className="field-label">Password</span>
          <input
            type="password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, password: true }))}
            aria-invalid={!!showPassword}
            placeholder="At least 8 characters"
          />
          {showPassword && <span className="field-error">{passwordError}</span>}
        </label>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? <span className="spinner spinner-sm spinner-light" /> : mode === "signup" ? "Create account" : "Sign in"}
        </button>

        <p className="switch">
          {mode === "signup" ? (
            <>
              Already have an account? <Link href="/signin">Sign in</Link>
            </>
          ) : (
            <>
              New to Snapbite? <Link href={profile ? "/signup" : "/onboarding"}>Create an account</Link>
            </>
          )}
        </p>
        {!CLOUD_AUTH && <p className="demo-note">Demo mode: accounts are kept on this device only.</p>}
      </section>
    </form>
  );
}
