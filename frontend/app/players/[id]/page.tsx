"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Shell } from "../../../components/Shell";
import { apiFetch } from "../../../lib/api";

export default function PlayerProfile() {
  const { id } = useParams<{ id: string }>();
  const [player, setPlayer] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => { apiFetch(`/api/stats/player/${id}`).then(setPlayer).catch((requestError) => setError(requestError.message)); }, [id]);

  if (error) return <Shell><p role="alert" className="rounded-lg border border-red-400/20 bg-red-500/[.07] p-4 text-sm text-red-200">{error}</p></Shell>;
  if (!player) return <Shell><div className="panel h-56 animate-pulse rounded-lg" /></Shell>;

  const kd = player.deaths ? (player.kills / player.deaths).toFixed(2) : Number(player.kills).toFixed(2);
  return (
    <Shell>
      <section className="relative mb-6 overflow-hidden rounded-xl border border-white/[.08] bg-[#121318] p-6 sm:p-9">
        <div className="absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(ellipse_at_80%_40%,rgba(255,70,85,.16),transparent_65%)]" />
        <div className="relative flex items-center gap-5"><span className="grid size-16 place-items-center rounded-lg border border-[#ff4655]/20 bg-[#ff4655]/[.08] text-2xl font-black text-[#ff6875]">{player.username.slice(0, 1).toUpperCase()}</span><div><p className="eyebrow mb-1">Player profile / #{String(player.id).padStart(4, "0")}</p><h1 className="page-title text-3xl font-bold sm:text-4xl">{player.username}</h1><p className="mt-2 text-xs text-zinc-500">CAREER PERFORMANCE</p></div></div>
      </section>
      <section className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[["Matches", player.matches], ["K/D", kd], ["Kills", player.kills], ["Deaths", player.deaths], ["Average ACS", Math.round(player.averageAcs)]].map(([label, value]) => <article key={label} className="panel rounded-lg p-4"><p className="text-xs text-zinc-500">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums">{value}</p></article>)}
      </section>
      <section className="panel overflow-hidden rounded-lg"><div className="border-b border-white/[.06] px-5 py-4"><p className="eyebrow !text-[.58rem]">Match history</p><h2 className="mt-1 text-lg font-bold">Recent appearances</h2></div>
        {player.recentMatches?.length ? player.recentMatches.map((match: any) => <div key={match.id} className="flex items-center justify-between border-b border-white/[.045] px-5 py-4"><div><p className="text-sm font-semibold">{match.map}</p><p className="mt-1 text-xs text-zinc-600">{new Date(match.recordedAt).toLocaleDateString()}</p></div><span className="text-sm font-bold tabular-nums">{match.teamAScore} : {match.teamBScore}</span></div>) : <p className="px-5 py-10 text-center text-sm text-zinc-600">No recorded matches yet.</p>}
      </section>
    </Shell>
  );
}
