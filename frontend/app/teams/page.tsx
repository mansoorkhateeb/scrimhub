"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Shell } from "../../components/Shell";
import { apiFetch } from "../../lib/api";
import { TeamLogo } from "../../components/TeamLogo";

export default function TeamsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      apiFetch(`/api/teams?q=${encodeURIComponent(query)}`).then((data) => setItems(data.items || []))
        .catch((requestError) => setError(requestError.message)).finally(() => setLoading(false));
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  async function joinTeam(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      const team = await apiFetch("/api/teams/join", { method: "POST", body: JSON.stringify({ code: joinCode }) });
      location.href = `/teams/${team.id}`;
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to join team");
    }
  }

  return (
    <Shell>
      <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div><p className="eyebrow mb-2">Find your five</p><h1 className="page-title text-4xl font-bold">Team hub<span className="text-[#ff4655]">.</span></h1><p className="mt-2 text-sm text-zinc-500">Build your roster or find a squad to run with.</p></div>
        <Link className="btn-primary shrink-0" href="/teams/new">Create a team <span aria-hidden="true">＋</span></Link>
      </div>

      {error && <p role="alert" className="mb-5 rounded-lg border border-red-400/20 bg-red-500/[.07] px-4 py-3 text-sm text-red-200">{error}</p>}

      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_350px]">
        <label className="relative block">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600">⌕</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} className="field-control !mt-0 !pl-11" placeholder="Search teams by name..." aria-label="Search teams" />
        </label>
        <form onSubmit={joinTeam} className="flex gap-2">
          <input value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} className="field-control !mt-0 min-w-0 flex-1 tracking-[.12em]" placeholder="JOIN CODE" aria-label="Team join code" />
          <button className="btn-secondary shrink-0">Join team</button>
        </form>
      </div>

      <div className="mb-3 flex items-center justify-between"><p className="eyebrow !text-[.6rem]">Open rosters</p><span className="text-xs text-zinc-600">{items.length} teams</span></div>
      {loading ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="panel h-40 animate-pulse rounded-lg" />)}</div> :
        items.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((team, index) => (
            <Link key={team.id} href={`/teams/${team.id}`} className="panel panel-hover group relative overflow-hidden rounded-lg p-5">
              <span className="absolute right-0 top-0 h-20 w-20 translate-x-7 -translate-y-7 rotate-45 border-b border-l border-[#ff4655]/20 transition group-hover:border-[#ff4655]/45" />
              <div className="flex items-start justify-between">
                <TeamLogo name={team.name} tag={team.tag} size={52} />
                <span className="chip !text-[.6rem] tracking-[.1em]">{team.tag}</span>
              </div>
              <h2 className="mt-5 text-lg font-bold">{team.name}</h2>
              <p className="mt-0.5 text-[.62rem] font-semibold tracking-[.12em] text-zinc-500">ROSTER {String(index + 1).padStart(2, "0")}</p>
              <div className="mt-3 flex items-center justify-between border-t border-white/[.06] pt-3 text-xs text-zinc-600">
                <span>CAPTAIN <span className="ml-1 text-zinc-400">{team.captainName}</span></span><span>{team.rosterSize || 0} / 5</span>
              </div>
            </Link>
          ))}
        </div> : <div className="panel rounded-lg px-6 py-14 text-center"><p className="text-sm font-semibold text-zinc-300">No teams found</p><p className="mt-1 text-xs text-zinc-600">Try another search, create a roster, or join with a code.</p></div>}
    </Shell>
  );
}
