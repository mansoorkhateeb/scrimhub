"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Shell } from "../../components/Shell";
import { apiFetch } from "../../lib/api";
import { TeamLogo } from "../../components/TeamLogo";

export default function Leaderboard() {
  const [tab, setTab] = useState<"teams" | "players">("teams");
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setError("");
    apiFetch(`/api/leaderboard/${tab}`).then((data) => setItems(data.items || []))
      .catch((requestError) => setError(requestError.message)).finally(() => setLoading(false));
  }, [tab]);

  return (
    <Shell>
      <div className="mb-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div><p className="eyebrow mb-2">The climb / Season 01</p><h1 className="page-title text-4xl font-bold">Leaderboards<span className="text-[#ff4655]">.</span></h1><p className="mt-2 text-sm text-zinc-500">The numbers speak. Keep putting in the work.</p></div>
        <div className="flex w-fit rounded-md border border-white/[.08] bg-white/[.025] p-1">
          {(["teams", "players"] as const).map((value) => <button key={value} onClick={() => setTab(value)} className={`rounded px-4 py-2 text-xs font-bold capitalize transition ${tab === value ? "bg-[#ff4655] text-white shadow-lg shadow-red-950/30" : "text-zinc-500 hover:text-white"}`}>{value}</button>)}
        </div>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="panel rounded-lg p-4"><p className="eyebrow !text-[.56rem]">Ranked category</p><p className="mt-2 text-lg font-bold capitalize">{tab}</p></div>
        <div className="panel rounded-lg p-4"><p className="eyebrow !text-[.56rem]">Ranked entries</p><p className="mt-2 text-lg font-bold">{items.length}</p></div>
        <div className="panel rounded-lg p-4"><p className="eyebrow !text-[.56rem]">Leaderboard status</p><p className="mt-2 flex items-center gap-2 text-sm font-semibold"><span className="size-1.5 rounded-full bg-emerald-400" /> Live rankings</p></div>
      </div>

      {!loading && items.length >= 3 && <section aria-label="Top three" className="mb-5 grid gap-3 sm:grid-cols-3">
        {items.slice(0, 3).map((item, index) => <Link key={item.id} href={tab === "teams" ? `/teams/${item.id}` : `/players/${item.id}`}
          className={`panel panel-hover flex items-center gap-4 rounded-lg p-4 ${index === 0 ? "sm:order-2 !border-[#ff4655]/35" : index === 1 ? "sm:order-1" : "sm:order-3"}`}>
          {tab === "teams" ? <TeamLogo name={item.name} tag={item.tag} size={index === 0 ? 60 : 48} /> : <span className="grid size-12 place-items-center rounded-xl bg-white/[.06] text-lg font-bold" aria-hidden="true">{item.username?.slice(0, 1).toUpperCase()}</span>}
          <span className="min-w-0 flex-1">
            <span className={`block text-[.62rem] font-black tracking-[.16em] ${index === 0 ? "text-[#ff6b78]" : "text-zinc-400"}`}>#{index + 1}{index === 0 ? " · LEADER" : ""}</span>
            <span className="mt-1 block truncate font-bold">{tab === "teams" ? item.name : item.username}</span>
            <span className="mt-0.5 block text-xs tabular-nums text-zinc-400">{tab === "teams" ? `${item.wins}–${item.losses} · ${((item.winRate || 0) * 100).toFixed(0)}% win rate` : `${Number(item.kd).toFixed(2)} K/D · ${Math.round(item.averageAcs)} ACS`}</span>
          </span>
        </Link>)}
      </section>}

      {error && <p role="alert" className="mb-5 rounded-lg border border-red-400/20 bg-red-500/[.07] px-4 py-3 text-sm text-red-200">{error}</p>}
      <div className="panel overflow-hidden rounded-lg">
        <div className="flex items-center justify-between border-b border-white/[.06] px-5 py-4"><div><p className="eyebrow !text-[.56rem]">Rankings</p><h2 className="mt-1 text-base font-bold">{tab === "teams" ? "Top teams" : "Top players"}</h2></div><span className="text-[.62rem] font-semibold tracking-wider text-zinc-600">UPDATED LIVE</span></div>
        {loading ? <div className="space-y-3 p-5">{[1, 2, 3].map((n) => <div key={n} className="skeleton h-12" />)}</div> : items.length ? <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left">
            <thead className="bg-white/[.018] text-[.58rem] font-bold tracking-[.13em] text-zinc-600"><tr><th className="px-5 py-3">RANK</th><th className="py-3">{tab === "teams" ? "TEAM" : "PLAYER"}</th><th className="py-3">PLAYED</th><th className="py-3">WINS</th><th className="py-3">LOSSES</th><th className="py-3">{tab === "teams" ? "WIN RATE" : "K/D"}</th><th className="py-3 pr-5">{tab === "teams" ? "ROUNDS" : "AVG ACS"}</th></tr></thead>
            <tbody>{items.map((item, index) => <tr key={item.id} className="border-t border-white/[.045] transition hover:bg-white/[.02]">
              <td className="px-5 py-4"><span className={`grid size-7 place-items-center rounded text-[.68rem] font-black ${index === 0 ? "bg-[#ff4655]/15 text-[#ff6875]" : index < 3 ? "bg-white/[.06] text-zinc-300" : "text-zinc-600"}`}>{String(index + 1).padStart(2, "0")}</span></td>
              <td className="py-4"><Link href={tab === "teams" ? `/teams/${item.id}` : `/players/${item.id}`} className="inline-flex items-center gap-3 font-semibold hover:text-[#ff6875]">{tab === "teams" ? <><TeamLogo name={item.name} tag={item.tag} size={30} />{item.name} <span className="text-xs text-zinc-500">[{item.tag}]</span></> : item.username}</Link></td>
              <td className="py-4 text-sm tabular-nums text-zinc-400">{item.played ?? item.matches}</td>
              <td className="py-4 text-sm tabular-nums text-zinc-300">{item.wins ?? item.kills}</td>
              <td className="py-4 text-sm tabular-nums text-zinc-500">{item.losses ?? item.deaths}</td>
              <td className="py-4 text-sm font-semibold tabular-nums">{tab === "teams" ? `${((item.winRate || 0) * 100).toFixed(1)}%` : Number(item.kd).toFixed(2)}</td>
              <td className="py-4 pr-5 text-sm tabular-nums text-zinc-400">{tab === "teams" ? `${item.roundsWon} : ${item.roundsLost}` : Math.round(item.averageAcs)}</td>
            </tr>)}</tbody>
          </table>
        </div> : <div className="px-6 py-14 text-center"><p className="text-sm font-semibold">No rankings yet</p><p className="mt-1 text-xs text-zinc-600">Play and record matches to get on the board.</p></div>}
      </div>
    </Shell>
  );
}
