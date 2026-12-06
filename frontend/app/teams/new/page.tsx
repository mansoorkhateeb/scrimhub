"use client";

import Link from "next/link";
import { useState } from "react";
import { Shell } from "../../../components/Shell";
import { apiFetch } from "../../../lib/api";

export default function NewTeam() {
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const team = await apiFetch("/api/teams", { method: "POST", body: JSON.stringify({ name, tag }) });
      location.href = `/teams/${team.id}`;
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to create team");
      setSubmitting(false);
    }
  }

  return (
    <Shell>
      <Link href="/teams" className="mb-6 inline-flex text-xs font-semibold text-zinc-500 hover:text-white">← Back to teams</Link>
      <div className="mx-auto grid max-w-4xl overflow-hidden rounded-xl border border-white/[.08] bg-[#111217] lg:grid-cols-[.8fr_1.2fr]">
        <div className="relative hidden min-h-[480px] flex-col justify-between overflow-hidden bg-[#171014] p-8 lg:flex">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_55%_48%,rgba(255,70,85,.22),transparent_60%)]" />
          <div className="relative"><p className="eyebrow">Roster setup / 01</p><p className="mt-5 text-4xl font-black leading-tight tracking-[-.06em]">NO SOLO<br />QUEUE.<br /><span className="text-[#ff4655]">BUILD A<br />SQUAD.</span></p></div>
          <div className="relative border-t border-white/10 pt-4 text-xs leading-5 text-zinc-500">Pick a name your squad can stand behind. You'll be captain and first on the roster.</div>
        </div>
        <form onSubmit={submit} className="p-6 sm:p-9 lg:p-10">
          <p className="eyebrow mb-2">Create a roster</p><h1 className="page-title text-3xl font-bold">Your team starts here.</h1><p className="mt-2 text-sm text-zinc-500">You can invite your teammates with a join code.</p>
          {error && <p role="alert" className="mt-5 rounded-md border border-red-400/20 bg-red-500/[.08] px-4 py-3 text-sm text-red-200">{error}</p>}
          <div className="mt-7 space-y-5">
            <label className="field-label">Team name
              <input required minLength={3} maxLength={30} value={name} onChange={(event) => setName(event.target.value)} className="field-control" placeholder="e.g. Radiant Five" />
              <span className="mt-2 block text-[.68rem] font-normal text-zinc-600">3–30 characters. Letters, numbers, spaces, - and _.</span>
            </label>
            <label className="field-label">Team tag
              <input required minLength={2} maxLength={5} value={tag} onChange={(event) => setTag(event.target.value.toUpperCase())} className="field-control uppercase tracking-[.16em]" placeholder="R5" />
              <span className="mt-2 block text-[.68rem] font-normal text-zinc-600">2–5 letters or numbers.</span>
            </label>
          </div>
          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link href="/teams" className="btn-secondary">Cancel</Link>
            <button disabled={submitting} className="btn-primary">{submitting ? "Creating..." : "Create team"} <span aria-hidden="true">→</span></button>
          </div>
        </form>
      </div>
    </Shell>
  );
}
