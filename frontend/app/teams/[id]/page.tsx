"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Shell } from "../../../components/Shell";
import { apiFetch } from "../../../lib/api";
import { TeamLogo } from "../../../components/TeamLogo";

export default function TeamDetail() {
  const { id } = useParams<{ id: string }>();
  const [team, setTeam] = useState<any>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => { apiFetch(`/api/teams/${id}`).then(setTeam).catch((requestError) => setError(requestError.message)); }, [id]);

  async function rotate() {
    try {
      const data = await apiFetch(`/api/teams/${id}/rotate-code`, { method: "POST", body: "{}" });
      setTeam({ ...team, joinCode: data.joinCode });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to rotate code");
    }
  }

  async function copyCode() {
    if (!team?.joinCode) return;
    await navigator.clipboard.writeText(team.joinCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  if (error) return <Shell><p role="alert" className="rounded-lg border border-red-400/20 bg-red-500/[.07] p-4 text-sm text-red-200">{error}</p></Shell>;
  if (!team) return <Shell><div className="panel h-56 animate-pulse rounded-lg" /></Shell>;

  const stats = team.stats || { played: 0, wins: 0, losses: 0, roundsWon: 0, roundsLost: 0 };
  const winRate = stats.played ? Math.round(stats.wins / stats.played * 100) : 0;

  return (
    <Shell>
      <Link href="/teams" className="mb-6 inline-flex text-xs font-semibold text-zinc-500 hover:text-white">← All teams</Link>
      <section className="hero mb-6 p-6 sm:p-9">
        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div className="flex items-center gap-5">
            <TeamLogo name={team.name} tag={team.tag} size={76} labelled />
            <div><p className="eyebrow mb-1">Team profile / {String(team.id).padStart(3, "0")}</p><h1 className="page-title text-3xl font-bold sm:text-4xl">{team.name}</h1><p className="mt-2 text-xs text-zinc-500">CAPTAIN <span className="ml-1 text-zinc-300">{team.captainName}</span></p></div>
          </div>
          {team.joinCode && <div className="flex items-center gap-2 rounded-md border border-white/[.08] bg-black/20 p-2 pl-3">
            <div><p className="text-[.56rem] font-bold tracking-[.15em] text-zinc-600">INVITE CODE</p><p className="mt-1 font-mono text-sm font-bold tracking-[.18em] text-zinc-200">{team.joinCode}</p></div>
            <button onClick={copyCode} className="btn-secondary !px-3 !py-2 text-xs">{copied ? "Copied" : "Copy"}</button>
            <button onClick={rotate} aria-label="Rotate join code" title="Rotate join code" className="grid size-9 place-items-center rounded border border-white/[.1] text-zinc-400 hover:border-[#ff4655]/40 hover:text-white">↻</button>
          </div>}
        </div>
      </section>

      <section className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Matches", stats.played, "ALL TIME"],
          ["Wins", stats.wins, "VICTORIES"],
          ["Win rate", `${winRate}%`, "MATCH RECORD"],
          ["Rounds", `${stats.roundsWon} : ${stats.roundsLost}`, "WON / LOST"],
        ].map(([label, value, note]) => <article key={label} className="panel rounded-lg p-4"><p className="text-xs text-zinc-500">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p><p className="mt-1 text-[.58rem] font-bold tracking-[.15em] text-zinc-700">{note}</p></article>)}
      </section>

      <section className="panel overflow-hidden rounded-lg">
        <div className="flex items-center justify-between border-b border-white/[.06] px-5 py-4 sm:px-6"><div><p className="eyebrow !text-[.58rem]">The lineup</p><h2 className="mt-1 text-lg font-bold">Roster <span className="ml-1 text-sm font-normal text-zinc-600">{team.roster.length}/5</span></h2></div><Link href="/scrims/new" className="btn-secondary !py-2">Schedule scrim <span aria-hidden="true">↗</span></Link></div>
        {team.roster.length ? <div className="grid gap-px bg-white/[.045] sm:grid-cols-2">
          {team.roster.map((member: any, index: number) => (
            <Link key={member.id} href={`/players/${member.id}`} className="flex items-center gap-3 bg-[#111318] px-5 py-4 transition hover:bg-[#17191f]">
              <span className={`grid size-10 place-items-center rounded-md text-sm font-bold ${index === 0 ? "bg-[#ff4655]/15 text-[#ff6875]" : "bg-white/[.055] text-zinc-400"}`}>{member.username.slice(0, 1).toUpperCase()}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{member.username}</span><span className="mt-1 block text-[.65rem] text-zinc-600">{member.riotId || "VALORANT PLAYER"}</span></span>
              <span className="text-[.58rem] font-bold tracking-[.1em] text-zinc-600">{index === 0 ? "CAPTAIN" : "MEMBER"}</span>
            </Link>
          ))}
        </div> : <p className="px-6 py-10 text-center text-sm text-zinc-600">No roster members yet.</p>}
      </section>
    </Shell>
  );
}
