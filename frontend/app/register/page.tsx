"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthLayout } from "../../components/AuthLayout";
import { apiFetch } from "../../lib/api";

export default function RegisterPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [riotId, setRiotId] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await apiFetch("/api/auth/register", { method: "POST", body: JSON.stringify({ username, password, riotId }) });
      location.href = "/login";
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to create account");
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Start your climb"
      title="Join the squad."
      description="Create your player account and get your team match-ready."
      footer={<>Already on the roster? <Link href="/login" className="ml-1 font-semibold text-[#ff6875] hover:text-white">Sign in <span aria-hidden="true">→</span></Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        {error && <p role="alert" className="rounded-md border border-red-400/20 bg-red-500/[.08] px-4 py-3 text-sm text-red-200">{error}</p>}
        <label className="field-label">Username
          <input autoComplete="username" required minLength={3} maxLength={20} value={username} onChange={(event) => setUsername(event.target.value)} className="field-control" placeholder="3–20 characters" />
        </label>
        <label className="field-label">Password
          <input autoComplete="new-password" required minLength={10} type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="field-control" placeholder="At least 10 characters" />
        </label>
        <label className="field-label">Riot ID <span className="ml-1 font-normal text-zinc-600">optional</span>
          <input value={riotId} maxLength={40} onChange={(event) => setRiotId(event.target.value)} className="field-control" placeholder="Player#TAG" />
        </label>
        <button disabled={submitting} className="btn-primary mt-2 w-full !py-3.5">{submitting ? "Creating account..." : "Create player account"} <span aria-hidden="true">↗</span></button>
      </form>
    </AuthLayout>
  );
}
