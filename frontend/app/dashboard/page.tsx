"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Shell } from "../../components/Shell";
import { apiFetch } from "../../lib/api";
import { TeamLogo } from "../../components/TeamLogo";

type Scrim = { id: number; teamAName: string; teamBName: string; scheduledAt: string; status: string };
type Member = { id: number; username: string; riotId?: string };

export default function Dashboard() {
  const [me, setMe] = useState<any>(null);
  const [team, setTeam] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [scrims, setScrims] = useState<Scrim[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/api/auth/me").then(setMe).catch((requestError) => setError(requestError.message));
  }, []);

  useEffect(() => {
    if (!me) return;
    apiFetch(`/api/stats/player/${me.id}`).then(setStats).catch((requestError) => setError(requestError.message));
    if (me.teamId) {
      apiFetch(`/api/teams/${me.teamId}`).then(setTeam).catch((requestError) => setError(requestError.message));
      apiFetch(`/api/scrims?teamId=${me.teamId}`).then((data) => setScrims(data.items || [])).catch((requestError) => setError(requestError.message));
    }
  }, [me]);

  const upcoming = scrims.filter((scrim) => ["PROPOSED", "ACCEPTED"].includes(scrim.status));
  const kd = stats ? (stats.deaths ? (stats.kills / stats.deaths).toFixed(2) : stats.kills.toFixed(2)) : "—";

  return (
    <Shell>
      <section className="hero mb-7 min-h-[260px] p-6 sm:p-9 lg:p-11">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_78%_50%,rgba(255,70,85,.18),transparent_35%),linear-gradient(112deg,transparent_50%,rgba(255,255,255,.025)_50.2%,transparent_50.5%)]" />
        <div className="absolute -right-4 -top-14 select-none text-[14rem] font-black leading-none tracking-[-.14em] text-white/[.025] sm:right-10 sm:text-[17rem]">05</div>
        <div className="relative z-10 max-w-2xl animate-rise">
          <p className="eyebrow mb-4"><span className="mr-2 inline-block h-px w-6 align-middle bg-[#ff4655]" />Competitive operations / Player home</p>
          <h1 className="page-title text-4xl font-black leading-[1.02] sm:text-5xl lg:text-6xl">READY FOR<br /><span className="accent-text">THE NEXT ROUND?</span></h1>
          <p className="mt-4 text-sm text-zinc-400">Good to have you back, <span className="font-semibold text-zinc-200">{me?.username || "player"}</span>. Get the squad together and get in queue.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/scrims/new" className="btn-primary">Find a scrim <span aria-hidden="true">↗</span></Link>
            <Link href={team ? `/teams/${team.id}` : "/teams/new"} className="btn-secondary">{team ? "Manage your team" : "Build your team"}</Link>
          </div>
        </div>
        <div className="absolute bottom-0 right-[14%] hidden h-[2px] w-48 bg-gradient-to-r from-transparent via-[#ff4655]/70 to-transparent lg:block" />
      </section>

      {error && <p role="alert" className="mb-5 rounded-lg border border-red-400/20 bg-red-500/[.07] px-4 py-3 text-sm text-red-200">{error}</p>}

      <section className="mb-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Matches played", value: stats?.matches ?? "—", meta: "Career total", mark: "M" },
          { label: "K / D ratio", value: kd, meta: `${stats?.kills ?? 0} kills · ${stats?.deaths ?? 0} deaths`, mark: "K/D" },
          { label: "Average ACS", value: stats ? Math.round(stats.averageAcs) : "—", meta: `${stats?.assists ?? 0} career assists`, mark: "ACS" },
          { label: "Team record", value: team ? `${team.stats.wins}–${team.stats.losses}` : "—", meta: team?.name || "No team joined", mark: "W/L" },
        ].map((item) => (
          <article key={item.label} className="panel panel-hover rounded-lg p-4 sm:p-5">
            <div className="flex items-start justify-between"><p className="text-xs font-medium text-zinc-500">{item.label}</p><span className="text-[.62rem] font-black tracking-wider text-[#ff6470]/70">{item.mark}</span></div>
            <p className="mt-3 text-3xl font-bold tracking-tight">{item.value}</p>
            <p className="mt-1 truncate text-[.7rem] text-zinc-600">{item.meta}</p>
          </article>
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.35fr_.85fr]">
        <section className="panel overflow-hidden rounded-lg">
          <div className="flex items-center justify-between border-b border-white/[.06] px-5 py-4 sm:px-6">
            <div><p className="eyebrow !text-[.58rem]">Match calendar</p><h2 className="mt-1 text-lg font-bold">Upcoming scrims</h2></div>
            <Link href="/scrims" className="text-xs font-semibold text-zinc-500 transition hover:text-[#ff6875]">View all <span aria-hidden="true">→</span></Link>
          </div>
          {upcoming.length ? <div className="divide-y divide-white/[.05]">
            {upcoming.slice(0, 4).map((scrim) => (
              <Link key={scrim.id} href={`/scrims/${scrim.id}`} className="group flex items-center gap-4 px-5 py-4 transition hover:bg-white/[.025] sm:px-6">
                <span className="flex shrink-0 items-center -space-x-2"><TeamLogo name={scrim.teamAName} size={34} /><TeamLogo name={scrim.teamBName} size={34} className="ring-2 ring-[#101217]" /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{scrim.teamAName} <span className="px-1 text-zinc-600">/</span> {scrim.teamBName}</span><span className="mt-1 block text-xs text-zinc-600">{new Date(scrim.scheduledAt).toLocaleString()}</span></span>
                <span className={`rounded border px-2 py-1 text-[.58rem] font-bold tracking-wide ${scrim.status === "ACCEPTED" ? "border-emerald-500/20 bg-emerald-500/[.07] text-emerald-300" : "border-amber-500/20 bg-amber-500/[.06] text-amber-200"}`}>{scrim.status}</span>
                <span className="hidden text-zinc-600 transition group-hover:translate-x-1 group-hover:text-white sm:block">→</span>
              </Link>
            ))}
          </div> : <div className="px-6 py-10 text-center"><div className="mx-auto mb-3 grid size-11 place-items-center rounded-full border border-white/[.08] text-lg text-zinc-600">⌁</div><p className="text-sm font-semibold text-zinc-300">No scrims on the calendar</p><p className="mt-1 text-xs text-zinc-600">Set up your next practice session.</p><Link href="/scrims/new" className="mt-4 inline-flex text-xs font-semibold text-[#ff6875] hover:text-white">Propose a scrim <span className="ml-1">→</span></Link></div>}
        </section>

        <section className="panel overflow-hidden rounded-lg">
          <div className="flex items-center justify-between border-b border-white/[.06] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">{team && <TeamLogo name={team.name} tag={team.tag} size={40} />}<div><p className="eyebrow !text-[.58rem]">Active roster</p><h2 className="mt-1 text-lg font-bold">{team?.name || "Your team"}</h2></div></div>
            {team && <Link href={`/teams/${team.id}`} className="text-xs font-semibold text-zinc-500 hover:text-[#ff6875]">Details →</Link>}
          </div>
          {team ? <div className="p-5 sm:px-6">
            <div className="mb-4 flex items-center justify-between"><p className="text-xs text-zinc-500">[{team.tag}] · Captain {team.captainName}</p><span className="text-xs text-zinc-600">{team.roster.length} players</span></div>
            <div className="space-y-2">{team.roster.slice(0, 5).map((member: Member, index: number) => (
              <Link key={member.id} href={`/players/${member.id}`} className="flex items-center gap-3 rounded-md border border-white/[.045] bg-white/[.018] px-3 py-2.5 transition hover:border-white/[.1] hover:bg-white/[.04]">
                <span className={`grid size-8 place-items-center rounded text-[.66rem] font-bold ${index === 0 ? "bg-[#ff4655]/15 text-[#ff6875]" : "bg-white/[.055] text-zinc-400"}`}>{member.username.slice(0, 1).toUpperCase()}</span>
                <span className="min-w-0 flex-1 truncate text-xs font-semibold">{member.username}</span>
                <span className="text-[.62rem] text-zinc-600">{index === 0 ? "CAPTAIN" : member.riotId || "PLAYER"}</span>
              </Link>
            ))}</div>
          </div> : <div className="px-6 py-10 text-center"><p className="text-sm font-semibold text-zinc-300">No team yet</p><p className="mt-1 text-xs text-zinc-600">Create a roster or join one with a code.</p><Link href="/teams" className="mt-4 inline-flex text-xs font-semibold text-[#ff6875] hover:text-white">Explore teams <span className="ml-1">→</span></Link></div>}
        </section>

        <section className="panel overflow-hidden rounded-lg xl:col-span-2">
          <div className="flex items-center justify-between border-b border-white/[.06] px-5 py-4 sm:px-6">
            <div><p className="eyebrow !text-[.58rem]">Performance review</p><h2 className="mt-1 text-lg font-bold">Recent matches</h2></div>
            <Link href="/leaderboard" className="text-xs font-semibold text-zinc-500 hover:text-[#ff6875]">Leaderboard →</Link>
          </div>
          {stats?.recentMatches?.length ? <div className="grid gap-px bg-white/[.04] sm:grid-cols-2 lg:grid-cols-3">
            {stats.recentMatches.slice(0, 5).map((match: any) => (
              <article key={match.id} className="flex items-center gap-4 bg-[#111318] px-5 py-4">
                <span className="grid size-10 place-items-center border border-[#ff4655]/20 bg-[#ff4655]/[.07] text-[.58rem] font-bold text-[#ff6875]">{match.map.slice(0, 3).toUpperCase()}</span>
                <span className="min-w-0 flex-1"><span className="block text-xs font-semibold">Match #{match.id}</span><span className="mt-1 block text-[.68rem] text-zinc-600">{match.map} · {new Date(match.recordedAt).toLocaleDateString()}</span></span>
                <span className="text-sm font-bold tabular-nums">{match.teamAScore} : {match.teamBScore}</span>
              </article>
            ))}
          </div> : <p className="px-6 py-7 text-sm text-zinc-600">Your match history will show up here after your first result is recorded.</p>}
        </section>
      </div>
    </Shell>
  );
}
