"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Shell } from "../../../components/Shell";
import { apiFetch } from "../../../lib/api";

type AdminTournament = {
  id: number;
  name: string;
  organizer: string;
  teamCapacity: number;
  registeredTeams: number;
  matchCount: number;
  seriesFormat: string;
  status: string;
  grandFinalReset: boolean;
  createdAt: string;
};

const statusClass: Record<string, string> = {
  REGISTRATION: "border-sky-400/20 bg-sky-400/[.06] text-sky-200",
  SEEDED: "border-amber-400/20 bg-amber-400/[.06] text-amber-200",
  COMPLETED: "border-emerald-400/20 bg-emerald-400/[.06] text-emerald-200",
};

export default function AdminTournamentsPage() {
  const [items, setItems] = useState<AdminTournament[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [seedingExamples, setSeedingExamples] = useState(false);
  const [seedMessage, setSeedMessage] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch("/api/auth/me")
      .then((currentUser) => {
        if (currentUser.role !== "ADMIN") throw new Error("Administrator access required.");
        if (active) setIsAdmin(true);
        return apiFetch("/api/admin/tournaments");
      })
      .then((data) => { if (active) setItems(data.items || []); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const registrations = items.filter((item) => item.status === "REGISTRATION").length;
  const seeded = items.filter((item) => item.status === "SEEDED").length;
  const completed = items.filter((item) => item.status === "COMPLETED").length;

  async function syncChampionsRoster() {
    setSeedingExamples(true); setError(""); setSeedMessage("");
    try {
      const result = await apiFetch("/api/admin/demo-teams", { method: "POST", body: "{}" });
      setSeedMessage(`${result.message} ${result.modified} existing teams renamed; ${result.added} added.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to seed example teams");
    } finally { setSeedingExamples(false); }
  }

  return <Shell>
    <div className="mb-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
      <div>
        <p className="eyebrow mb-2">Esports hub / Competition</p>
        <h1 className="page-title text-4xl font-bold">Tournament management<span className="text-[#ff4655]">.</span></h1>
        <p className="mt-2 text-sm text-zinc-500">Review every event and open its bracket to seed or schedule matches.</p>
      </div>
      <Link href="/tournaments" className="btn-primary w-fit">Create tournament <span aria-hidden="true">→</span></Link>
    </div>

    {isAdmin && error && <p role="alert" className="mb-5 rounded-lg border border-red-400/20 bg-red-500/[.07] p-4 text-sm text-red-200">{error}</p>}
    {seedMessage && <p role="status" className="mb-5 rounded-lg border border-emerald-400/20 bg-emerald-500/[.06] p-4 text-sm text-emerald-100">{seedMessage}</p>}

    {isAdmin && <section className="panel mb-6 flex flex-col justify-between gap-4 rounded-lg p-5 sm:flex-row sm:items-center sm:p-6">
      <div><p className="eyebrow mb-2">Champions 2026 / 16 teams</p><h2 className="text-base font-bold">Set the team directory to the 2026 field</h2><p className="mt-1 max-w-2xl text-xs leading-5 text-zinc-500">Renames existing team records in place and adds missing teams from the 16-team Champions 2026 field. Team IDs, memberships, stats, scrims, and match history are preserved. New entries get disabled demo captains; no teams are deleted. Blocked if more than 16 teams exist.</p></div>
      <button disabled={seedingExamples} onClick={syncChampionsRoster} className="btn-secondary w-fit shrink-0">{seedingExamples ? "Updating roster..." : "Set roster to Champions 2026"}</button>
    </section>}

    {!loading && !isAdmin ? <section className="panel rounded-lg p-8 text-center">
      <p className="eyebrow mb-2">Restricted area</p><h2 className="text-lg font-bold">Administrator access required</h2>
      <p role="alert" className="mt-2 text-sm text-zinc-500">{error || "Your account cannot manage tournaments from this page."}</p>
      <Link href="/dashboard" className="mt-4 inline-flex text-xs font-semibold text-[#ff6875] hover:text-white">Return to dashboard →</Link>
    </section> : <>
    <section aria-label="Tournament totals" className="mb-6 grid gap-3 sm:grid-cols-3">
      {[["Registration", registrations], ["Seeded", seeded], ["Completed", completed]].map(([label, count]) => (
        <article key={label} className="panel rounded-lg p-4">
          <p className="eyebrow !text-[.58rem]">{label}</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">{count}</p>
        </article>
      ))}
    </section>

    <section className="panel overflow-hidden rounded-lg">
      <div className="flex items-center justify-between border-b border-white/[.06] px-5 py-4 sm:px-6">
        <div><p className="eyebrow !text-[.58rem]">All events</p><h2 className="mt-1 text-base font-bold">{items.length} tournaments</h2></div>
      </div>
      {loading ? <p className="px-6 py-12 text-center text-sm text-zinc-600">Loading tournaments…</p>
        : items.length ? <div className="divide-y divide-white/[.05]">
          {items.map((item) => <article key={item.id} className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold">{item.name}</h3>
                <span className={`rounded border px-2 py-1 text-[.56rem] font-bold tracking-wider ${statusClass[item.status] || "border-white/[.08] text-zinc-400"}`}>{item.status}</span>
              </div>
              <p className="mt-2 text-xs text-zinc-500">#{String(item.id).padStart(4, "0")} · {item.seriesFormat} · Organized by {item.organizer}</p>
              <p className="mt-1 text-xs text-zinc-600">{item.registeredTeams}/{item.teamCapacity} teams · {item.matchCount} bracket matches · {item.grandFinalReset ? "Grand-final reset enabled" : "Single grand final"}</p>
            </div>
            <div className="flex shrink-0 items-center gap-4">
              <time className="hidden text-[.65rem] text-zinc-600 lg:block">{new Date(item.createdAt).toLocaleDateString()}</time>
              <Link href={`/tournaments/${item.id}${item.status === "REGISTRATION" ? "#registration" : "#bracket"}`} className="btn-secondary" aria-label={`${item.status === "REGISTRATION" ? "Manage and add teams" : "Open bracket"}: ${item.name}`}>{item.status === "REGISTRATION" ? <>Manage &amp; add teams</> : "Open bracket"} <span aria-hidden="true">→</span></Link>
            </div>
          </article>)}
        </div> : <div className="px-6 py-12 text-center">
          <p className="text-sm text-zinc-500">No tournaments have been created yet.</p>
          <Link href="/tournaments" className="mt-3 inline-flex text-xs font-semibold text-[#ff6875] hover:text-white">Create the first tournament →</Link>
        </div>}
    </section>
    </>}
  </Shell>;
}
