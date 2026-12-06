"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Shell } from "../../components/Shell";
import { apiFetch } from "../../lib/api";
import { TeamLogo } from "../../components/TeamLogo";

const filters = ["ALL", "PROPOSED", "ACCEPTED", "COMPLETED", "DECLINED", "CANCELLED"];

export default function ScrimsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState("ALL");
  const [error, setError] = useState("");

  useEffect(() => { apiFetch("/api/scrims").then((data) => setItems(data.items || [])).catch((requestError) => setError(requestError.message)); }, []);

  const filtered = useMemo(() => filter === "ALL" ? items : items.filter((scrim) => scrim.status === filter), [filter, items]);
  const badgeColor: Record<string, string> = {
    PROPOSED: "border-amber-400/20 bg-amber-400/[.06] text-amber-200",
    ACCEPTED: "border-emerald-400/20 bg-emerald-400/[.06] text-emerald-200",
    COMPLETED: "border-sky-400/20 bg-sky-400/[.06] text-sky-200",
    DECLINED: "border-white/10 bg-white/[.04] text-zinc-500",
    CANCELLED: "border-white/10 bg-white/[.04] text-zinc-500",
  };

  return (
    <Shell>
      <div className="mb-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div><p className="eyebrow mb-2">Queue up / Play better</p><h1 className="page-title text-4xl font-bold">Scrim center<span className="text-[#ff4655]">.</span></h1><p className="mt-2 text-sm text-zinc-500">Practice matches, sorted and ready to play.</p></div>
        <Link href="/scrims/new" className="btn-primary shrink-0">Propose a scrim <span aria-hidden="true">＋</span></Link>
      </div>

      {error && <p role="alert" className="mb-5 rounded-lg border border-red-400/20 bg-red-500/[.07] px-4 py-3 text-sm text-red-200">{error}</p>}

      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-white/[.07]">
        {filters.map((status) => <button key={status} onClick={() => setFilter(status)} className={`shrink-0 border-b-2 px-3 py-3 text-[.65rem] font-bold tracking-[.1em] transition ${filter === status ? "border-[#ff4655] text-white" : "border-transparent text-zinc-600 hover:text-zinc-300"}`}>{status}</button>)}
      </div>

      {filtered.length ? <div className="space-y-3">
        {filtered.map((scrim, index) => (
          <Link key={scrim.id} href={`/scrims/${scrim.id}`} className="panel panel-hover group flex flex-col gap-4 rounded-lg p-4 sm:flex-row sm:items-center sm:px-5">
            <span className="hidden w-8 text-xs font-bold text-zinc-700 sm:block">{String(index + 1).padStart(2, "0")}</span>
            <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
              <span className="flex min-w-0 flex-1 items-center justify-end gap-3 text-right"><span className="min-w-0"><span className="block truncate text-sm font-bold">{scrim.teamAName}</span><span className="mt-1 block text-[.58rem] font-bold tracking-[.12em] text-zinc-500">HOME</span></span><TeamLogo name={scrim.teamAName} size={36} /></span>
              <span className="grid size-9 shrink-0 place-items-center rounded-full border border-white/[.08] bg-black/20 text-[.58rem] font-black text-[#ff6875]">VS</span>
              <span className="flex min-w-0 flex-1 items-center gap-3"><TeamLogo name={scrim.teamBName} size={36} /><span className="min-w-0"><span className="block truncate text-sm font-bold">{scrim.teamBName}</span><span className="mt-1 block text-[.58rem] font-bold tracking-[.12em] text-zinc-500">AWAY</span></span></span>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-white/[.05] pt-3 sm:border-0 sm:pt-0">
              <span className="text-xs text-zinc-500">{new Date(scrim.scheduledAt).toLocaleString()}</span>
              <span className={`rounded border px-2.5 py-1 text-[.58rem] font-bold tracking-[.08em] ${badgeColor[scrim.status] || badgeColor.CANCELLED}`}>{scrim.status}</span>
              <span className="text-zinc-600 transition group-hover:translate-x-1 group-hover:text-white">→</span>
            </div>
          </Link>
        ))}
      </div> : <div className="panel rounded-lg px-6 py-14 text-center"><div className="mx-auto mb-4 grid size-12 place-items-center rounded-full border border-white/[.08] text-lg text-zinc-600">⌁</div><h2 className="text-sm font-semibold">Nothing in this queue</h2><p className="mt-1 text-xs text-zinc-600">{filter === "ALL" ? "Propose a scrim to get your next practice session on the calendar." : `No ${filter.toLowerCase()} scrims right now.`}</p>{filter === "ALL" && <Link href="/scrims/new" className="mt-4 inline-flex text-xs font-semibold text-[#ff6875] hover:text-white">Set up a match →</Link>}</div>}
    </Shell>
  );
}
