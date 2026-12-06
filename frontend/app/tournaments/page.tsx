"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Shell } from "../../components/Shell";
import { apiFetch } from "../../lib/api";
import {
  type TournamentSummary, TONE_CLASS, TOURNAMENT_STATUS_LABELS, TOURNAMENT_STATUS_TONE, formatMatchTime, nextStepSummary,
} from "../../lib/tournament";

type CurrentUser = { id: number; role: string };
const FILTERS = [
  { key: "ALL", label: "All" },
  { key: "REGISTRATION", label: "Registration open" },
  { key: "SEEDED", label: "In progress" },
  { key: "COMPLETED", label: "Completed" },
];

function primaryAction(item: TournamentSummary, canManage: boolean) {
  if (item.status === "REGISTRATION") return canManage ? { label: "Manage registration", hash: "#registration" } : { label: "View & register", hash: "#registration" };
  if (item.status === "SEEDED" && canManage && (item.unscheduledMatches ?? 0) > 0) return { label: "Schedule matches", hash: "#schedule" };
  return { label: item.status === "COMPLETED" ? "View results" : "Open bracket", hash: "#bracket" };
}

export default function TournamentsPage() {
  const router = useRouter();
  const [items, setItems] = useState<TournamentSummary[]>([]);
  const [me, setMe] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState(8);
  const [format, setFormat] = useState("BO3");
  const [reset, setReset] = useState(true);
  const [createError, setCreateError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setLoadError("");
    try {
      const [data, currentUser] = await Promise.all([apiFetch("/api/tournaments"), apiFetch("/api/auth/me").catch(() => null)]);
      setItems(data.items || []); setMe(currentUser);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Unable to load tournaments");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    // Initial fetch; state updates happen after the awaited requests resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setCreateError("");
    try {
      const tournament = await apiFetch("/api/tournaments", {
        method: "POST",
        body: JSON.stringify({ name, teamCapacity: capacity, seriesFormat: format, grandFinalReset: reset }),
      });
      router.push(`/tournaments/${tournament.id}#registration`);
    } catch (error) { setCreateError(error instanceof Error ? error.message : "Unable to create tournament"); setBusy(false); }
  }

  const counts = useMemo(() => ({
    ALL: items.length,
    REGISTRATION: items.filter((item) => item.status === "REGISTRATION").length,
    SEEDED: items.filter((item) => item.status === "SEEDED").length,
    COMPLETED: items.filter((item) => item.status === "COMPLETED").length,
  } as Record<string, number>), [items]);
  const visible = items.filter((item) => (filter === "ALL" || item.status === filter)
    && `${item.name} ${item.organizer || ""}`.toLowerCase().includes(query.trim().toLowerCase()));

  return <Shell>
    <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
      <div><p className="eyebrow mb-2">Competitive circuit / 04</p><h1 className="page-title text-4xl font-bold">Tournaments.</h1><p className="mt-2 text-sm text-zinc-400">Build a bracket, schedule matches, and track a champion.</p></div>
    </div>

    <details className="panel group mb-8 rounded-lg" open={!loading && !items.length ? true : undefined}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff10070] sm:px-7">
        <span><span className="eyebrow mb-1 block">New event</span><span className="text-lg font-bold">Create a tournament</span></span>
        <span aria-hidden="true" className="text-xl text-[#ff6875] transition group-open:rotate-45">+</span>
      </summary>
      <form onSubmit={create} className="grid gap-4 border-t border-white/[.06] p-5 sm:grid-cols-2 sm:p-7 lg:grid-cols-5">
        <label className="field-label sm:col-span-2">Tournament name<input required minLength={3} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} className="field-control" placeholder="VALORANT Open #1" /></label>
        <label className="field-label">Team capacity<input required type="number" min={2} max={100} value={capacity} onChange={(event) => setCapacity(Number(event.target.value))} className="field-control" aria-describedby="capacity-help" /><span id="capacity-help" className="mt-1 block text-[.68rem] font-normal text-zinc-500">2–100 teams</span></label>
        <label className="field-label">Series format<select value={format} onChange={(event) => setFormat(event.target.value)} className="field-control"><option value="BO1">Best of 1</option><option value="BO3">Best of 3</option><option value="BO5">Best of 5</option></select></label>
        <label className="flex items-center gap-3 self-center rounded border border-white/[.08] px-3 py-3 text-xs text-zinc-300"><input type="checkbox" checked={reset} onChange={(event) => setReset(event.target.checked)} /> Grand-final reset</label>
        {createError && <p role="alert" className="rounded-lg border border-red-400/20 bg-red-500/[.07] p-3 text-sm text-red-200 sm:col-span-2 lg:col-span-5">{createError}</p>}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-5"><button disabled={busy} className="btn-primary">{busy ? "Creating..." : "Create tournament"} <span aria-hidden="true">→</span></button><span className="text-xs text-zinc-500">You become the organizer. Teams register next, then you seed the bracket.</span></div>
      </form>
    </details>

    <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div role="group" aria-label="Filter tournaments by status" className="flex flex-wrap gap-2">
        {FILTERS.map((option) => <button key={option.key} type="button" aria-pressed={filter === option.key} onClick={() => setFilter(option.key)}
          className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${filter === option.key ? "border-[#ff4655]/40 bg-[#ff4655]/[.12] text-white" : "border-white/[.08] text-zinc-400 hover:text-white"}`}>
          {option.label} <span className="ml-1 tabular-nums text-zinc-500">{counts[option.key] ?? 0}</span>
        </button>)}
      </div>
      <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search tournaments by name or organizer" placeholder="Search tournaments" className="field-control !mt-0 lg:max-w-xs" />
    </div>

    {loadError && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-400/20 bg-red-500/[.07] p-4 text-sm text-red-200"><span>Couldn&apos;t load tournaments: {loadError}</span><button type="button" onClick={() => void load()} className="btn-secondary !py-1.5">Try again</button></div>}

    {loading ? <div className="grid gap-3 md:grid-cols-2" aria-busy="true" aria-label="Loading tournaments">
      {[0, 1, 2, 3].map((index) => <div key={index} className="panel rounded-lg p-5"><div className="skeleton mb-3 h-3 w-24" /><div className="skeleton mb-5 h-5 w-2/3" /><div className="skeleton h-2 w-full" /></div>)}
    </div> : <ul className="grid gap-3 md:grid-cols-2" aria-label="Tournaments">
      {visible.map((item) => {
        const teams = item.registeredTeams ?? 0;
        const canManage = me?.role === "ADMIN" || (item.organizerId !== undefined && Number(me?.id) === Number(item.organizerId));
        const action = primaryAction(item, canManage);
        const tone = TOURNAMENT_STATUS_TONE[item.status] || "zinc";
        const matchCount = item.matchCount ?? 0;
        return <li key={item.id} className="panel flex flex-col rounded-lg p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0"><p className="eyebrow mb-2">#{String(item.id).padStart(4, "0")} · {item.seriesFormat}{item.organizer ? ` · ${item.organizer}` : ""}</p>
              <h2 className="truncate text-lg font-bold"><Link href={`/tournaments/${item.id}`} className="hover:text-[#ff8a94]">{item.name}</Link></h2></div>
            <span className={`shrink-0 rounded border px-2 py-1 text-[.6rem] font-bold tracking-wider ${TONE_CLASS[tone]}`}>{TOURNAMENT_STATUS_LABELS[item.status] || item.status}</span>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
            <div><dt className="text-zinc-500">Teams</dt><dd className="mt-1 font-semibold tabular-nums text-zinc-200">{teams}/{item.teamCapacity}</dd>
              <div className="mt-1.5 h-1 overflow-hidden rounded bg-white/[.06]" aria-hidden="true"><div className="h-full bg-[#ff4655]" style={{ width: `${Math.min(100, (teams / Math.max(1, item.teamCapacity)) * 100)}%` }} /></div></div>
            <div><dt className="text-zinc-500">Matches</dt><dd className="mt-1 font-semibold tabular-nums text-zinc-200">{matchCount ? `${item.completedMatches ?? 0}/${matchCount} played` : "Not seeded"}</dd></div>
            <div className="col-span-2 sm:col-span-1"><dt className="text-zinc-500">Next match</dt><dd className="mt-1 font-semibold text-zinc-200">{item.nextMatchAt ? <time dateTime={item.nextMatchAt}>{formatMatchTime(item.nextMatchAt)}</time> : "None scheduled"}</dd></div>
          </dl>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[.06] pt-4">
            <p className="text-xs text-zinc-400"><span className="sr-only">Next step: </span>{nextStepSummary(item)}</p>
            <Link href={`/tournaments/${item.id}${action.hash}`} className={canManage && action.label !== "View results" && action.label !== "Open bracket" ? "btn-primary !py-2 text-xs" : "btn-secondary !py-2 text-xs"} aria-label={`${action.label}: ${item.name}`}>{action.label} <span aria-hidden="true">→</span></Link>
          </div>
        </li>;
      })}
      {!visible.length && !loadError && <li className="panel rounded-lg p-8 text-center text-sm text-zinc-400 md:col-span-2">
        {items.length ? <>No tournaments match these filters. <button type="button" onClick={() => { setFilter("ALL"); setQuery(""); }} className="font-semibold text-[#ff8a94] hover:text-white">Clear filters</button></> : "No tournaments yet. Create the first event above."}
      </li>}
    </ul>}
  </Shell>;
}
