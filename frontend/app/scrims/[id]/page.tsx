"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Shell } from "../../../components/Shell";
import { apiFetch } from "../../../lib/api";
import { TeamLogo } from "../../../components/TeamLogo";

type MapOption = { id: number; name: string };
type User = { id: number; username: string; role: string; captainOf?: number | null };
type RosterMember = { id: number; username: string };
type TeamDetail = { id: number; name: string; roster: RosterMember[] };
type AgentOption = { id: number; name: string };
type MapResult = { id: number; mapNumber: number; map: string; teamAScore: number; teamBScore: number; winnerTeamId: number; recordedBy: string };
type Scrim = {
  id: number; teamAId: number; teamBId: number; teamAName: string; teamBName: string; scheduledAt: string;
  notes: string | null; status: string; seriesFormat: string; lobbyCode?: string; results: MapResult[]; tournamentId?: number | null;
};
type VetoAction = { number: number; type: string; teamId: number; mapId: number; map: string; side: string | null };
type VetoRoom = {
  teamAId: number; teamBId: number; tossWinnerTeamId: number | null; firstAdvantage: string | null;
  actions: VetoAction[]; next: { type: string; teamId: number; mapId: number | null; decider: boolean } | null;
};
type PlayerLine = { userId: number; agentId: string | number; kills: number; deaths: number; assists: number; acs: number };

export default function ScrimDetail() {
  const { id } = useParams<{ id: string }>();
  const [scrim, setScrim] = useState<Scrim | null>(null);
  const [me, setMe] = useState<User | null>(null);
  const [maps, setMaps] = useState<MapOption[]>([]);
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [teamA, setTeamA] = useState<TeamDetail | null>(null);
  const [teamB, setTeamB] = useState<TeamDetail | null>(null);
  const [veto, setVeto] = useState<VetoRoom | null>(null);
  const [vetoMap, setVetoMap] = useState("");
  const [mapId, setMapId] = useState("");
  const [aScore, setAScore] = useState("");
  const [bScore, setBScore] = useState("");
  const [lobbyCode, setLobbyCode] = useState("");
  const [players, setPlayers] = useState<PlayerLine[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function reload() {
    const data = await apiFetch(`/api/scrims/${id}`);
    setScrim(data);
    if (data.status === "ACCEPTED") {
      try { setVeto(await apiFetch(`/api/scrims/${id}/veto`)); } catch (error) {
        if (error instanceof Error && !error.message.includes("Not a participant")) setMessage(error.message);
      }
    }
  }

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await apiFetch(`/api/scrims/${id}`);
        const [currentUser, a, b, mapOptions, agentOptions] = await Promise.all([
          apiFetch("/api/auth/me"), apiFetch(`/api/teams/${data.teamAId}`), apiFetch(`/api/teams/${data.teamBId}`),
          apiFetch("/api/maps"), apiFetch("/api/agents"),
        ]);
        if (!active) return;
        setScrim(data); setMe(currentUser); setTeamA(a); setTeamB(b); setMaps(mapOptions); setAgents(agentOptions);
        setLobbyCode(data.lobbyCode || "");
        setPlayers([...a.roster, ...b.roster].map((player) => ({ userId: player.id, agentId: "", kills: 0, deaths: 0, assists: 0, acs: 0 })));
        const captain = Number(currentUser.captainOf);
        if (data.status === "ACCEPTED" && [Number(data.teamAId), Number(data.teamBId)].includes(captain)) {
          setVeto(await apiFetch(`/api/scrims/${id}/veto`));
        }
      } catch (requestError) {
        if (active) setMessage(requestError instanceof Error ? requestError.message : "Unable to load scrim");
      }
    }
    load();
    return () => { active = false; };
  }, [id]);

  async function transition(action: string) {
    setBusy(true); setMessage("");
    try { await apiFetch(`/api/scrims/${id}/${action}`, { method: "POST", body: "{}" }); await reload(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Unable to update scrim"); }
    finally { setBusy(false); }
  }

  async function saveLobby(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try { const updated = await apiFetch(`/api/scrims/${id}/lobby`, { method: "POST", body: JSON.stringify({ code: lobbyCode }) }); setScrim(updated); setMessage("Lobby code updated for both participating teams."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save lobby code"); }
    finally { setBusy(false); }
  }

  async function refreshVeto(path: string, body: object) {
    setBusy(true); setMessage("");
    try { setVeto(await apiFetch(`/api/scrims/${id}/veto/${path}`, { method: "POST", body: JSON.stringify(body) })); setVetoMap(""); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Unable to update veto"); }
    finally { setBusy(false); }
  }

  async function submitResult(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    if (!scrim) { setBusy(false); return; }
    const nextMap = (scrim.results?.length || 0) + 1;
    try {
      await apiFetch(`/api/scrims/${id}/result`, {
        method: "POST",
        body: JSON.stringify({
          mapNumber: nextMap, mapId: Number(mapId), teamAScore: Number(aScore), teamBScore: Number(bScore),
          players: players.map((player) => ({ ...player, agentId: Number(player.agentId) })),
        }),
      });
      await reload();
      setAScore(""); setBScore(""); setMapId("");
      setPlayers((current) => current.map((player) => ({ ...player, agentId: "", kills: 0, deaths: 0, assists: 0, acs: 0 })));
      setMessage("Map result recorded. Series totals and bracket advancement are up to date.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to record map result"); }
    finally { setBusy(false); }
  }

  const captainOf = Number(me?.captainOf);
  const teamAId = Number(scrim?.teamAId);
  const teamBId = Number(scrim?.teamBId);
  const isParticipantCaptain = captainOf === teamAId || captainOf === teamBId;
  const isOpponentCaptain = captainOf === teamBId;
  const showAccept = scrim?.status === "PROPOSED" && isOpponentCaptain;
  const showCancel = scrim !== null && ["PROPOSED", "ACCEPTED"].includes(scrim.status) && isParticipantCaptain;
  const showResultForm = scrim?.status === "ACCEPTED" && isParticipantCaptain;
  const roster = useMemo(() => [...(teamA?.roster || []), ...(teamB?.roster || [])], [teamA, teamB]);
  const wins = useMemo(() => {
    const summary = new Map<number, number>();
    for (const result of scrim?.results || []) summary.set(Number(result.winnerTeamId), (summary.get(Number(result.winnerTeamId)) || 0) + 1);
    return summary;
  }, [scrim]);
  const updatePlayer = (index: number, field: keyof PlayerLine, value: string | number) =>
    setPlayers((current) => current.map((player, position) => position === index ? { ...player, [field]: value } : player));
  const teamName = (teamId: number) => teamId === teamAId ? scrim?.teamAName : scrim?.teamBName;

  if (!scrim) return <Shell>{message ? <p role="alert" className="rounded-lg border border-red-400/20 bg-red-500/[.07] p-4 text-sm text-red-200">{message}</p> : <div className="panel h-64 animate-pulse rounded-lg" />}</Shell>;

  const advantageChoices = scrim.seriesFormat === "BO1" ? [["FIRST_BAN", "First veto"]] :
    scrim.seriesFormat === "BO3" ? [["FIRST_BAN", "First ban"], ["FIRST_PICK", "First pick"]] :
      [["FIRST_PICK", "First pick"], ["FIRST_SIDE", "First side choice"]];
  const next = veto?.next;
  const selectedVetoMap = next?.mapId ? next.mapId : Number(vetoMap);

  return (
    <Shell>
      {scrim.tournamentId
        ? <Link href={`/tournaments/${scrim.tournamentId}#schedule`} className="mb-6 inline-flex text-xs font-semibold text-zinc-400 hover:text-white">← Back to tournament</Link>
        : <Link href="/scrims" className="mb-6 inline-flex text-xs font-semibold text-zinc-500 hover:text-white">← Scrim center</Link>}
      <section className="hero mb-5 p-6 sm:p-9">
        <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="eyebrow mb-4">Match room / #{String(scrim.id).padStart(4, "0")} · {scrim.seriesFormat}</p>
            <h1 className="page-title flex flex-wrap items-center gap-x-4 gap-y-3 text-2xl font-bold sm:text-4xl">
              <span className="flex items-center gap-3"><TeamLogo name={scrim.teamAName} size={52} />{scrim.teamAName}</span>
              <span className="text-lg font-black text-[#ff4655]">vs</span>
              <span className="flex items-center gap-3"><TeamLogo name={scrim.teamBName} size={52} />{scrim.teamBName}</span>
            </h1>
            <p className="mt-4 text-sm text-zinc-400">{new Date(scrim.scheduledAt).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} {scrim.notes && <span className="ml-2 text-zinc-500">· {scrim.notes}</span>}</p></div>
          <span className={`w-fit rounded border px-3 py-1.5 text-[.62rem] font-bold tracking-[.13em] ${scrim.status === "ACCEPTED" ? "border-emerald-400/20 bg-emerald-400/[.06] text-emerald-200" : "border-[#ff4655]/25 bg-[#ff4655]/[.07] text-[#ff6875]"}`}>{scrim.status}</span>
        </div>
      </section>

      {message && <p role="status" className="mb-5 rounded-lg border border-white/[.08] bg-white/[.03] px-4 py-3 text-sm text-zinc-300">{message}</p>}

      {(showAccept || showCancel) && <div className="mb-5 flex flex-wrap gap-2">
        {showAccept && <button disabled={busy} onClick={() => transition("accept")} className="btn-primary">Accept proposal <span aria-hidden="true">→</span></button>}
        {showAccept && <button disabled={busy} onClick={() => transition("decline")} className="btn-secondary">Decline</button>}
        {showCancel && <button disabled={busy} onClick={() => window.confirm("Cancel this scrim?") && transition("cancel")} className="rounded-md border border-red-400/20 px-4 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-400/[.08]">Cancel scrim</button>}
      </div>}

      {(scrim.status === "ACCEPTED" || scrim.status === "COMPLETED") && <section className="panel mb-5 rounded-lg p-5 sm:p-6">
        <p className="eyebrow mb-2">Private party code</p>
        {scrim.lobbyCode ? <p className="mb-3 rounded bg-white/[.035] px-4 py-3 font-mono text-lg tracking-wider text-white">{scrim.lobbyCode}</p> : <p className="mb-3 text-sm text-zinc-500">The captains have not shared a lobby code yet.</p>}
        {isParticipantCaptain && scrim.status === "ACCEPTED" && <form onSubmit={saveLobby} className="flex flex-col gap-2 sm:flex-row">
          <label className="sr-only" htmlFor="party-code">VALORANT lobby code</label>
          <input id="party-code" maxLength={64} pattern="[A-Za-z0-9][A-Za-z0-9 _-]{0,63}" value={lobbyCode} onChange={(event) => setLobbyCode(event.target.value)} className="field-control min-w-0 flex-1 font-mono" placeholder="Enter lobby or party code" />
          <button disabled={busy} className="btn-secondary">{busy ? "Saving..." : "Save code"}</button>
        </form>}
        <p className="mt-2 text-[.67rem] text-zinc-600">Visible only to members of these two teams.</p>
      </section>}

      {scrim.results?.length > 0 && <section className="panel mb-5 rounded-lg p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow mb-2">Series report</p><h2 className="text-xl font-bold">Map results</h2></div><p className="text-sm font-semibold text-zinc-300">{scrim.teamAName} <span className="mx-2 text-[#ff4655]">{wins.get(teamAId) || 0} — {wins.get(teamBId) || 0}</span> {scrim.teamBName}</p></div>
        <div className="space-y-2">{scrim.results.map((result) => <div key={result.id} className="flex flex-wrap items-center justify-between gap-3 rounded border border-white/[.06] bg-white/[.02] px-4 py-3 text-sm">
          <span className="text-xs font-semibold text-zinc-500">MAP {result.mapNumber} · {result.map}</span><span className="font-bold tabular-nums">{result.teamAScore} : {result.teamBScore}</span><span className="text-xs text-zinc-500">Won by {teamName(Number(result.winnerTeamId))} · {result.recordedBy}</span>
        </div>)}</div>
      </section>}

      {showResultForm && <form onSubmit={submitResult} className="panel mb-5 overflow-hidden rounded-lg">
        <div className="border-b border-white/[.07] px-5 py-5 sm:px-7"><p className="eyebrow !text-[.58rem]">Post-match report / map {(scrim.results?.length || 0) + 1}</p><h2 className="mt-1 text-xl font-bold">Record a map result</h2><p className="mt-1 text-xs text-zinc-600">Series ends when a team reaches {scrim.seriesFormat === "BO1" ? "1" : scrim.seriesFormat === "BO3" ? "2" : "3"} map wins. You can submit before the scheduled start.</p></div>
        <div className="grid gap-4 border-b border-white/[.06] p-5 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-end sm:px-7">
          <label className="field-label">Map<select required value={mapId} onChange={(event) => setMapId(event.target.value)} className="field-control"><option value="">Select map</option>{maps.map((map) => <option key={map.id} value={map.id}>{map.name}</option>)}</select></label>
          <label className="field-label">{scrim.teamAName}<input required type="number" min={0} max={50} value={aScore} onChange={(event) => setAScore(event.target.value)} className="field-control text-center text-lg font-bold tabular-nums" placeholder="13" /></label>
          <span className="hidden pb-3 text-center text-xs font-bold text-zinc-700 sm:block">MAP SCORE</span>
          <label className="field-label">{scrim.teamBName}<input required type="number" min={0} max={50} value={bScore} onChange={(event) => setBScore(event.target.value)} className="field-control text-center text-lg font-bold tabular-nums" placeholder="9" /></label>
        </div>
        <div className="px-5 pt-5 sm:px-7"><div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-end"><div><p className="eyebrow !text-[.58rem]">Player performance</p><h3 className="mt-1 font-bold">The box score</h3></div><p className="text-[.68rem] text-zinc-600">One to five players per side · Max ACS 1000</p></div></div>
        <div className="space-y-5 p-5 sm:px-7">
          {[{ team: teamA, id: teamAId, label: scrim.teamAName }, { team: teamB, id: teamBId, label: scrim.teamBName }].map(({ team, id: currentTeamId, label }) => <section key={currentTeamId} className="overflow-hidden rounded-md border border-white/[.07]">
            <div className="flex items-center gap-3 border-b border-white/[.06] bg-white/[.025] px-4 py-3"><span className="h-4 w-1 bg-[#ff4655]" /><h4 className="text-xs font-bold">{label}</h4><span className="text-[.62rem] text-zinc-600">{team?.roster?.length || 0} on roster</span></div>
            <div className="overflow-x-auto"><table className="w-full min-w-[690px] text-left text-xs">
              <thead className="text-[.58rem] font-bold tracking-[.1em] text-zinc-600"><tr><th className="px-4 py-3">PLAYER</th><th className="px-2 py-3">AGENT</th><th className="px-2 py-3">KILLS</th><th className="px-2 py-3">DEATHS</th><th className="px-2 py-3">ASSISTS</th><th className="px-2 py-3">ACS</th></tr></thead>
              <tbody>{players.map((player, index) => playerTeam(player.userId) === currentTeamId && <tr key={player.userId} className="border-t border-white/[.045]">
                <td className="px-4 py-3 font-semibold">{roster.find((member) => member.id === player.userId)?.username}</td>
                <td className="px-2 py-2"><select required value={player.agentId} onChange={(event) => updatePlayer(index, "agentId", event.target.value)} className="max-w-36 rounded border border-white/[.08] px-2 py-2 text-xs"><option value="">Choose agent</option>{agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.name}</option>)}</select></td>
                {(["kills", "deaths", "assists", "acs"] as const).map((field) => <td key={field} className="px-2 py-2"><input required type="number" min={0} max={field === "acs" ? 1000 : 100} value={player[field]} onChange={(event) => updatePlayer(index, field, Number(event.target.value))} aria-label={`${field} for ${roster.find((member) => member.id === player.userId)?.username}`} className="w-[4.3rem] rounded border border-white/[.08] px-2 py-2 text-center tabular-nums" /></td>)}
              </tr>)}</tbody>
            </table></div>
          </section>)}
        </div>
        <div className="flex flex-col justify-between gap-4 border-t border-white/[.06] px-5 py-4 sm:flex-row sm:items-center sm:px-7"><p className="text-[.68rem] text-zinc-600">Player stats accumulate per map; team standings update once the series is finalized.</p><button disabled={busy} className="btn-primary">{busy ? "Submitting..." : `Confirm map ${(scrim.results?.length || 0) + 1}`} <span aria-hidden="true">→</span></button></div>
      </form>}

      {scrim.status === "ACCEPTED" && isParticipantCaptain && <section className="panel mb-5 rounded-lg p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow mb-2">Pre-match protocol</p><h2 className="text-xl font-bold">Map veto room</h2></div><span className="text-[.65rem] font-bold tracking-widest text-zinc-600">{scrim.seriesFormat}</span></div>
        {!veto?.tossWinnerTeamId && <div><p className="mb-3 text-sm text-zinc-500">Run the match toss to decide first advantage.</p><button disabled={busy} onClick={() => refreshVeto("toss", {})} className="btn-primary">Run toss</button></div>}
        {veto?.tossWinnerTeamId && !veto.firstAdvantage && <div className="rounded border border-white/[.07] bg-white/[.025] p-4">
          <p className="mb-3 text-sm"><span className="font-semibold text-white">{teamName(veto.tossWinnerTeamId)}</span><span className="text-zinc-500"> won the toss. Choose their advantage.</span></p>
          {captainOf === Number(veto.tossWinnerTeamId) ? <div className="flex flex-wrap gap-2">{advantageChoices.map(([value, label]) => <button key={value} disabled={busy} onClick={() => refreshVeto("advantage", { advantage: value })} className="btn-secondary">{label}</button>)}</div> : <p className="text-xs text-zinc-600">Waiting for the winning captain to select an advantage.</p>}
        </div>}
        {veto?.firstAdvantage && next && next.type !== "DONE" && <div className="rounded border border-[#ff4655]/20 bg-[#ff4655]/[.04] p-4">
          <p className="eyebrow mb-2 !text-[.58rem]">Captain turn</p><p className="mb-4 text-sm font-semibold text-white">{teamName(next.teamId)} <span className="text-zinc-500">· {next.type === "DECIDER_SIDE" ? "select decider side" : next.type === "SIDE" ? "select side" : `${next.type.toLowerCase()} a map`}</span></p>
          {["BAN", "PICK"].includes(next.type) && <div className="flex flex-wrap gap-2">{maps.filter((map) => !veto.actions.some((action) => action.mapId === map.id && action.type !== "SIDE")).map((map) => <button key={map.id} disabled={busy || captainOf !== next.teamId} onClick={() => refreshVeto("action", { type: next.type, mapId: map.id })} className="btn-secondary">{map.name}</button>)}</div>}
          {["SIDE", "DECIDER_SIDE"].includes(next.type) && <div className="flex flex-wrap items-center gap-2"><span className="mr-2 text-xs text-zinc-500">{maps.find((map) => map.id === selectedVetoMap)?.name}</span>{["ATTACK", "DEFENSE"].map((side) => <button key={side} disabled={busy || captainOf !== next.teamId} onClick={() => refreshVeto("action", { type: next.type, mapId: selectedVetoMap, side })} className="btn-secondary">{side}</button>)}</div>}
          {captainOf !== next.teamId && <p className="mt-3 text-xs text-zinc-600">Waiting for {teamName(next.teamId)} captain.</p>}
        </div>}
        {veto?.firstAdvantage && next?.type === "DONE" && <p className="rounded border border-emerald-400/20 bg-emerald-400/[.05] p-3 text-sm text-emerald-200">Veto complete. The selected maps and side choices are locked in.</p>}
        {!!veto?.actions?.length && <div className="mt-5"><p className="eyebrow mb-2 !text-[.58rem]">Veto history</p><ol className="space-y-1">{veto.actions.map((action) => <li key={action.number} className="flex justify-between gap-3 border-b border-white/[.04] py-2 text-xs"><span className="text-zinc-400">{String(action.number).padStart(2, "0")} · {teamName(action.teamId)}</span><span className="font-semibold text-white">{action.type} {action.map}{action.side ? ` · ${action.side}` : ""}</span></li>)}</ol></div>}
      </section>}
    </Shell>
  );

  function playerTeam(userId: number) {
    if (teamA?.roster?.some((member) => member.id === userId)) return teamAId;
    return teamBId;
  }
}
