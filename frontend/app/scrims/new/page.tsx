"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Shell } from "../../../components/Shell";
import { apiFetch } from "../../../lib/api";

export default function NewScrim() {
  const [teams, setTeams] = useState<any[]>([]);
  const [opponentTeamId, setOpponent] = useState("");
  const [scheduledAt, setScheduled] = useState("");
  const [notes, setNotes] = useState("");
  const [seriesFormat, setSeriesFormat] = useState("BO1");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { apiFetch("/api/teams").then((data) => setTeams(data.items || [])).catch((requestError) => setError(requestError.message)); }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const scrim = await apiFetch("/api/scrims", {
        method: "POST",
        body: JSON.stringify({ opponentTeamId: Number(opponentTeamId), scheduledAt: new Date(scheduledAt).toISOString(), notes, seriesFormat }),
      });
      location.href = `/scrims/${scrim.id}`;
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to propose scrim");
      setSubmitting(false);
    }
  }

  const minDate = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

  return (
    <Shell>
      <Link href="/scrims" className="mb-6 inline-flex text-xs font-semibold text-zinc-500 hover:text-white">← Back to scrims</Link>
      <div className="mx-auto grid max-w-4xl overflow-hidden rounded-xl border border-white/[.08] bg-[#111217] lg:grid-cols-[.8fr_1.2fr]">
        <div className="relative hidden min-h-[510px] flex-col justify-between overflow-hidden bg-[#121115] p-8 lg:flex">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_55%_48%,rgba(255,70,85,.2),transparent_58%)]" />
          <div className="relative"><p className="eyebrow">Match setup / 01</p><h2 className="mt-5 text-4xl font-black leading-tight tracking-[-.06em]">GOOD TEAMS<br />DON'T JUST<br /><span className="text-[#ff4655]">QUEUE UP.</span></h2></div>
          <div className="relative border-t border-white/10 pt-4 text-xs leading-5 text-zinc-500">Set a time, challenge another roster, and make the practice count.</div>
        </div>
        <form onSubmit={submit} className="p-6 sm:p-9 lg:p-10">
          <p className="eyebrow mb-2">Challenge a roster</p><h1 className="page-title text-3xl font-bold">Book a scrim.</h1><p className="mt-2 text-sm text-zinc-500">The opposing captain will receive your proposal.</p>
          {error && <p role="alert" className="mt-5 rounded-md border border-red-400/20 bg-red-500/[.08] px-4 py-3 text-sm text-red-200">{error}</p>}
          <div className="mt-7 space-y-5">
            <label className="field-label">Opponent team
              <select required value={opponentTeamId} onChange={(event) => setOpponent(event.target.value)} className="field-control">
                <option value="">Select a roster</option>{teams.map((team) => <option key={team.id} value={team.id}>{team.name} [{team.tag}]</option>)}
              </select>
            </label>
            <label className="field-label">Date and time
              <input required type="datetime-local" min={minDate} value={scheduledAt} onChange={(event) => setScheduled(event.target.value)} className="field-control" />
              <span className="mt-2 block text-[.68rem] font-normal text-zinc-600">Times are shown in your local timezone.</span>
            </label>
            <label className="field-label">Series format
              <select value={seriesFormat} onChange={(event) => setSeriesFormat(event.target.value)} className="field-control">
                <option value="BO1">Best of 1</option><option value="BO3">Best of 3</option><option value="BO5">Best of 5</option>
              </select>
            </label>
            <label className="field-label">Match notes <span className="ml-1 font-normal text-zinc-600">optional</span>
              <textarea maxLength={200} rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} className="field-control resize-y" placeholder="Best of 3, map pool, server preference..." />
            </label>
          </div>
          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link href="/scrims" className="btn-secondary">Cancel</Link>
            <button disabled={submitting} className="btn-primary">{submitting ? "Sending..." : "Send proposal"} <span aria-hidden="true">→</span></button>
          </div>
        </form>
      </div>
    </Shell>
  );
}
