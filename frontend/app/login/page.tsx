"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthLayout } from "../../components/AuthLayout";
import { apiFetch } from "../../lib/api";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await apiFetch("/api/auth/login", { method: "POST", body: JSON.stringify({ username, password }) });
      location.href = "/dashboard";
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to sign in");
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Welcome back, player"
      title="Sign in."
      description="Get your squad back in the server. Your next match is waiting."
      footer={<>New to ScrimHub? <Link href="/register" className="ml-1 font-semibold text-[#ff6875] hover:text-white">Create an account <span aria-hidden="true">→</span></Link></>}
    >
      <form onSubmit={submit} className="space-y-5">
        {error && <p role="alert" className="rounded-md border border-red-400/20 bg-red-500/[.08] px-4 py-3 text-sm text-red-200">{error}</p>}
        <label className="field-label">Username
          <input autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} className="field-control" placeholder="Your in-game handle" />
        </label>
        <label className="field-label">Password
          <input autoComplete="current-password" required type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="field-control" placeholder="Enter your password" />
        </label>
        <button disabled={submitting} className="btn-primary mt-2 w-full !py-3.5">
          {submitting ? "Signing in..." : "Enter ScrimHub"} <span aria-hidden="true">↗</span>
        </button>
      </form>
      <p className="mt-8 text-center text-[.68rem] font-semibold tracking-[.15em] text-zinc-700">BUILT FOR THE GRIND. READY FOR THE CLUTCH.</p>
    </AuthLayout>
  );
}
