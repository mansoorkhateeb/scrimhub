"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Shell } from "../../../components/Shell";
import { BracketView } from "../../../components/tournament/BracketView";
import { ConfirmDialog, ScheduleDialog } from "../../../components/tournament/Dialogs";
import { TabList } from "../../../components/tournament/TabList";
import { TeamLogo } from "../../../components/TeamLogo";
import { apiFetch } from "../../../lib/api";
import { downloadBracket } from "../../../lib/bracketExport";
import {
  type BracketMatch, type TournamentDetail, STAGES, TONE_CLASS, TOURNAMENT_STATUS_LABELS, TOURNAMENT_STATUS_TONE, canScheduleMatch,
  championName, formatMatchTime, involvesTeam, matchLabel, matchState, scheduleBuckets, tournamentStage,
} from "../../../lib/tournament";

type TeamOption = { id: number; name: string; tag: string };
type CurrentUser = { id: number; role: string; teamId?: number | null; captainOf?: number | null };
type Notice = { kind: "success" | "error"; text: string; scrimId?: number | null };
type TabKey = "registration" | "seeding" | "bracket" | "schedule" | "settings";
type Confirm = { kind: "seed-random" } | { kind: "seed-manual" } | { kind: "register"; teamId: number; teamName: string };
const TAB_KEYS: TabKey[] = ["registration", "seeding", "bracket", "schedule", "settings"];

async function fetchAllTeams(): Promise<TeamOption[]> {
  const teams: TeamOption[] = [];
  for (let page = 1; ; page += 1) {
    const data = await apiFetch(`/api/teams?page=${page}&size=50`);
    const currentPage: TeamOption[] = data.items || [];
    teams.push(...currentPage);
    if (currentPage.length < 50) return teams;
  }
}

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export default function TournamentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [tournament, setTournament] = useState<TournamentDetail | null>(null);
  const [me, setMe] = useState<CurrentUser | null>(null);
  const [loadError, setLoadError] = useState<{ text: string; notFound: boolean } | null>(null);
  const [teamOptions, setTeamOptions] = useState<TeamOption[]>([]);
  const [teamsError, setTeamsError] = useState("");
  const [tab, setTab] = useState<TabKey | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [scheduleTarget, setScheduleTarget] = useState<BracketMatch | null>(null);
  const [scheduleError, setScheduleError] = useState("");
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ matchId: number; nonce: number } | null>(null);
  const [manualOrder, setManualOrder] = useState<number[]>([]);
  const [adminTeamIds, setAdminTeamIds] = useState<number[]>([]);
  const [teamSearch, setTeamSearch] = useState("");
  const [settings, setSettings] = useState({ name: "", teamCapacity: 8, seriesFormat: "BO3", grandFinalReset: true });
  const [onlyMine, setOnlyMine] = useState(false);

  const apply = useCallback((data: TournamentDetail) => {
    setTournament(data);
    setSettings({ name: data.name, teamCapacity: data.teamCapacity, seriesFormat: data.seriesFormat, grandFinalReset: data.grandFinalReset });
    setManualOrder((current) => {
      const valid = current.filter((teamId) => data.teams.some((entry) => entry.id === teamId));
      return [...valid, ...data.teams.filter((entry) => !valid.includes(entry.id)).map((entry) => entry.id)];
    });
  }, []);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [data, currentUser] = await Promise.all([apiFetch(`/api/tournaments/${id}`), apiFetch("/api/auth/me")]);
      apply(data); setMe(currentUser);
      if (data.status === "REGISTRATION") {
        fetchAllTeams().then((teams) => { setTeamOptions(teams); setTeamsError(""); }).catch((error) => setTeamsError(errorText(error, "Unable to load teams")));
      }
      setTab((current) => {
        if (current) return current;
        const hash = window.location.hash.slice(1) as TabKey;
        if (TAB_KEYS.includes(hash)) return hash;
        return data.status === "REGISTRATION" ? (data.teams.length >= 2 ? "seeding" : "registration") : "bracket";
      });
    } catch (error) {
      const code = (error as { code?: string }).code;
      setLoadError({ text: errorText(error, "Unable to load the tournament"), notFound: code === "NOT_FOUND" || code === "VALIDATION_ERROR" });
    }
  }, [id, apply]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    const onHash = () => { const hash = window.location.hash.slice(1) as TabKey; if (TAB_KEYS.includes(hash)) setTab(hash); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function openTab(key: TabKey) {
    setTab(key);
    window.history.replaceState(null, "", `#${key}`);
  }

  function showInBracket(matchId: number) {
    openTab("bracket");
    setFocusRequest((current) => ({ matchId, nonce: (current?.nonce ?? 0) + 1 }));
  }

  async function mutate(path: string, body: object, success: string, errorFallback: string) {
    setBusy(true); setNotice(null);
    try {
      const data = await apiFetch(path, { method: "POST", body: JSON.stringify(body) });
      apply(data);
      setNotice({ kind: "success", text: success });
      return data as TournamentDetail;
    } catch (error) {
      setNotice({ kind: "error", text: errorText(error, errorFallback) });
      return null;
    } finally { setBusy(false); }
  }

  async function submitSchedule(iso: string) {
    if (!scheduleTarget) return;
    const target = scheduleTarget;
    setBusy(true); setScheduleError("");
    try {
      const data: TournamentDetail = await apiFetch(`/api/tournaments/${id}/matches/${target.id}/schedule`, { method: "POST", body: JSON.stringify({ scheduledAt: iso }) });
      apply(data);
      const updated = data.matches.find((match) => match.id === target.id);
      setScheduleTarget(null);
      setNotice({ kind: "success", text: `${matchLabel(target)} (${target.teamAName} vs ${target.teamBName}) ${target.scheduledAt ? "rescheduled" : "scheduled"} for ${formatMatchTime(iso)}.`, scrimId: updated?.scrimId });
    } catch (error) {
      setScheduleError(errorText(error, "Unable to schedule the match"));
    } finally { setBusy(false); }
  }

  async function runConfirmed() {
    if (!confirm) return;
    let result: TournamentDetail | null = null;
    if (confirm.kind === "seed-random") result = await mutate(`/api/tournaments/${id}/seed`, { mode: "RANDOM" }, "Bracket seeded randomly. Registration is closed — schedule the first matches next.", "Unable to seed the bracket");
    else if (confirm.kind === "seed-manual") result = await mutate(`/api/tournaments/${id}/seed`, { mode: "MANUAL", teamIds: manualOrder }, "Bracket seeded in your order. Registration is closed — schedule the first matches next.", "Unable to seed the bracket");
    else result = await mutate(`/api/tournaments/${id}/register`, { teamId: confirm.teamId }, `${confirm.teamName} is registered.`, "Unable to register the team");
    setConfirm(null);
    if (result && confirm.kind !== "register") openTab("bracket");
  }

  async function exportBracket(format: "png" | "svg") {
    if (!tournament) return;
    setExporting(true); setNotice(null);
    try { await downloadBracket(tournament, format); setNotice({ kind: "success", text: `Bracket downloaded as ${format.toUpperCase()}.` }); }
    catch (error) { setNotice({ kind: "error", text: errorText(error, "Unable to download bracket") }); }
    finally { setExporting(false); }
  }

  async function addTeamsFromDatabase() {
    const count = adminTeamIds.length;
    const data = await mutate(`/api/admin/tournaments/${id}/teams`, { teamIds: adminTeamIds }, `${count} team${count === 1 ? "" : "s"} added to the tournament.`, "Unable to add teams");
    if (data) setAdminTeamIds([]);
  }

  function moveSeed(index: number, direction: -1 | 1) {
    setManualOrder((current) => {
      const next = [...current]; const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  if (!tournament || !tab) return <Shell>
    <Link href="/tournaments" className="mb-6 inline-flex text-xs font-semibold text-zinc-400 hover:text-white">← Tournaments</Link>
    {loadError ? <section role="alert" className="panel rounded-lg p-8 text-center">
      <h1 className="text-lg font-bold">{loadError.notFound ? "Tournament not found" : "Couldn't load this tournament"}</h1>
      <p className="mt-2 text-sm text-zinc-400">{loadError.notFound ? "It may have been removed or the link is incorrect." : loadError.text}</p>
      {!loadError.notFound && <button type="button" onClick={() => void load()} className="btn-secondary mt-4">Try again</button>}
    </section> : <div aria-busy="true" aria-label="Loading tournament"><div className="panel mb-6 h-40 rounded-xl p-8"><div className="skeleton mb-4 h-3 w-32" /><div className="skeleton h-8 w-1/2" /></div><div className="skeleton h-72" /></div>}
  </Shell>;

  const canManage = me?.role === "ADMIN" || Number(me?.id) === Number(tournament.organizerId);
  const isAdmin = me?.role === "ADMIN";
  const myTeamId = me?.teamId ?? null;
  const myTeamEntered = myTeamId !== null && tournament.teams.some((team) => team.id === myTeamId);
  const captainTeamId = me?.captainOf ?? null;
  const captainTeam = captainTeamId !== null ? teamOptions.find((team) => team.id === captainTeamId) : undefined;
  const captainRegistered = captainTeamId !== null && tournament.teams.some((team) => team.id === captainTeamId);
  const open = tournament.status === "REGISTRATION";
  const stage = tournamentStage(tournament.status, tournament.teams.length);
  const stageIndex = STAGES.findIndex((entry) => entry.key === stage);
  const buckets = scheduleBuckets(tournament.matches);
  const champion = championName(tournament);
  const unregisteredTeams = teamOptions.filter((team) => !tournament.teams.some((registered) => registered.id === team.id));
  const availableSlots = Math.max(0, tournament.teamCapacity - tournament.teams.length);
  const filteredUnregisteredTeams = unregisteredTeams.filter((team) => `${team.name} ${team.tag}`.toLowerCase().includes(teamSearch.toLowerCase()));
  const myNextMatch = myTeamEntered ? [...buckets.upcoming, ...buckets.needsTime].find((match) => involvesTeam(match, myTeamId)) : undefined;

  // What should this viewer do next? One clear call to action per stage and role.
  const next: { title: string; detail: string; action?: { label: string; onClick?: () => void; href?: string } } = (() => {
    if (stage === "COMPLETE") return { title: champion ? `${champion} won the tournament` : "Tournament complete", detail: "All series are final. The bracket shows every result.", action: { label: "View final bracket", onClick: () => openTab("bracket") } };
    if (open) {
      if (canManage) return tournament.teams.length < 2
        ? { title: "Add teams to get started", detail: `${tournament.teams.length}/${tournament.teamCapacity} teams registered. At least two are needed before you can seed.`, action: { label: "Go to registration", onClick: () => openTab("registration") } }
        : { title: "Ready to seed the bracket", detail: `${tournament.teams.length}/${tournament.teamCapacity} teams registered. Seeding closes registration and builds the bracket.`, action: { label: "Go to seeding", onClick: () => openTab("seeding") } };
      if (captainTeamId !== null && !captainRegistered) return { title: "Registration is open", detail: "As team captain, you can enter your team.", action: { label: "Register your team", onClick: () => openTab("registration") } };
      if (myTeamEntered) return { title: "Your team is registered", detail: "The organizer will seed the bracket when registration closes." };
      return { title: "Registration is open", detail: "Team captains can register their team. The bracket appears after seeding." };
    }
    if (canManage && buckets.needsTime.length) return { title: `${buckets.needsTime.length} match${buckets.needsTime.length === 1 ? " needs" : "es need"} a time`, detail: "Both teams are known. Schedule them to open their match rooms.", action: { label: "Schedule matches", onClick: () => openTab("schedule") } };
    if (myNextMatch) return { title: `Your next match: ${matchLabel(myNextMatch)}`, detail: `${myNextMatch.teamAName} vs ${myNextMatch.teamBName} · ${formatMatchTime(myNextMatch.scheduledAt)}`, action: myNextMatch.scrimId ? { label: "Open match room", href: `/scrims/${myNextMatch.scrimId}` } : { label: "Show in bracket", onClick: () => showInBracket(myNextMatch.id) } };
    if (buckets.upcoming.length) return { title: `Next up: ${matchLabel(buckets.upcoming[0])}`, detail: `${buckets.upcoming[0].teamAName} vs ${buckets.upcoming[0].teamBName} · ${formatMatchTime(buckets.upcoming[0].scheduledAt)}`, action: { label: "Show in bracket", onClick: () => showInBracket(buckets.upcoming[0].id) } };
    return { title: "Bracket in progress", detail: "Waiting for current series to finish before the next matches are set.", action: { label: "View bracket", onClick: () => openTab("bracket") } };
  })();

  const tabs = [
    { key: "registration", label: "Registration", badge: `${tournament.teams.length}/${tournament.teamCapacity}` },
    { key: "seeding", label: "Seeding", badge: open ? null : "Done" },
    { key: "bracket", label: "Bracket", badge: null },
    { key: "schedule", label: "Schedule", badge: !open && buckets.needsTime.length ? `${buckets.needsTime.length} to schedule` : null },
    ...(canManage ? [{ key: "settings", label: "Settings", badge: null }] : []),
  ];
  const activeTab = tabs.some((entry) => entry.key === tab) ? tab : "bracket";
  const filterMine = (matches: BracketMatch[]) => onlyMine ? matches.filter((match) => involvesTeam(match, myTeamId)) : matches;

  return <Shell>
    <Link href="/tournaments" className="mb-6 inline-flex text-xs font-semibold text-zinc-400 hover:text-white">← Tournaments</Link>
    <section className="hero mb-5 p-6 sm:p-8"><div className="relative z-10">
      <p className="eyebrow mb-3">Tournament / #{String(tournament.id).padStart(4, "0")}</p>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0"><h1 className="page-title break-words text-3xl font-bold sm:text-4xl">{tournament.name}</h1>
          <p className="mt-3 text-sm text-zinc-400">{tournament.seriesFormat.replace("BO", "Best of ")} · {tournament.teams.length}/{tournament.teamCapacity} teams · {tournament.grandFinalReset ? "Grand-final reset" : "Single grand final"} · Organized by {tournament.organizer}</p></div>
        <span className={`w-fit shrink-0 rounded border px-3 py-1.5 text-[.65rem] font-bold tracking-[.13em] ${TONE_CLASS[TOURNAMENT_STATUS_TONE[tournament.status] || "zinc"]}`}>{(TOURNAMENT_STATUS_LABELS[tournament.status] || tournament.status).toUpperCase()}</span>
      </div>
      <ol aria-label="Tournament progress" className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STAGES.map((entry, index) => {
          const done = index < stageIndex || stage === "COMPLETE";
          const current = index === stageIndex;
          return <li key={entry.key} aria-current={current ? "step" : undefined} className={`rounded-md border px-3 py-2 text-xs ${current ? "border-[#ff4655]/45 bg-[#ff4655]/[.1] text-white" : done ? "border-emerald-400/20 text-emerald-200" : "border-white/[.07] text-zinc-400"}`}>
            <span className="mr-1.5 font-mono text-[.62rem]" aria-hidden="true">{done && !current ? "✓" : String(index + 1).padStart(2, "0")}</span>{entry.label}
            <span className="sr-only">{current ? " (current stage)" : done ? " (done)" : " (upcoming)"}</span>
          </li>;
        })}
      </ol>
      {tournament.teams.length > 0 && <div className="mt-5 flex items-center gap-3" aria-label={`${tournament.teams.length} teams entered`}>
        <span className="flex flex-wrap gap-1.5">{tournament.teams.slice(0, 10).map((team) => <TeamLogo key={team.id} name={team.name} tag={team.tag} size={30} />)}</span>
        {tournament.teams.length > 10 && <span className="text-xs text-zinc-400">+{tournament.teams.length - 10} more</span>}
      </div>}
    </div></section>

    <section aria-label="Next step" className="panel mb-5 flex flex-col justify-between gap-4 rounded-lg border-l-2 !border-l-[#ff4655] p-5 sm:flex-row sm:items-center">
      <div><p className="eyebrow mb-1">{stage === "COMPLETE" ? "Champion" : "Next step"}</p><h2 className="text-base font-bold">{next.title}</h2><p className="mt-1 text-sm text-zinc-400">{next.detail}</p></div>
      {next.action && (next.action.href
        ? <Link href={next.action.href} className="btn-primary w-fit shrink-0">{next.action.label} <span aria-hidden="true">→</span></Link>
        : <button type="button" onClick={next.action.onClick} className="btn-primary w-fit shrink-0">{next.action.label} <span aria-hidden="true">→</span></button>)}
    </section>

    <div aria-live="polite">{notice && <div role={notice.kind === "error" ? "alert" : "status"} className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${notice.kind === "error" ? "border-red-400/25 bg-red-500/[.07] text-red-200" : "border-emerald-400/25 bg-emerald-500/[.06] text-emerald-100"}`}>
      <span>{notice.text}</span>
      <span className="flex items-center gap-3">
        {notice.scrimId && <Link href={`/scrims/${notice.scrimId}`} className="font-semibold text-white underline underline-offset-2">Open match room →</Link>}
        <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss message" className="text-zinc-400 hover:text-white">✕</button>
      </span>
    </div>}</div>

    <TabList idPrefix="tournament" label="Tournament sections" items={tabs} value={activeTab} onChange={(key) => openTab(key as TabKey)} className="mb-4 border-b border-white/[.06] pb-3" />

    <div role="tabpanel" id={`tournament-panel-${activeTab}`} aria-labelledby={`tournament-tab-${activeTab}`} tabIndex={-1}>
      {activeTab === "registration" && <div className="grid gap-5 lg:grid-cols-2">
        <section className="panel rounded-lg p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3"><div><p className="eyebrow mb-2">Entrants</p><h2 className="text-lg font-bold">Registered teams</h2></div><span className="rounded border border-white/[.08] px-2.5 py-1 text-xs tabular-nums text-zinc-300">{tournament.teams.length}/{tournament.teamCapacity}</span></div>
          {tournament.teams.length ? <ul className="space-y-2">{tournament.teams.map((team) => <li key={team.id} className={`flex items-center justify-between rounded border px-3 py-2 text-sm ${team.id === myTeamId ? "border-sky-400/30" : "border-white/[.06]"}`}>
            <span className="flex items-center gap-3"><TeamLogo name={team.name} tag={team.tag} size={28} /><span>{team.name} <span className="text-xs text-zinc-400">[{team.tag}]</span></span>{team.id === myTeamId && <span className="ml-2 text-[.6rem] font-bold tracking-wider text-sky-200">YOUR TEAM</span>}</span>
            <span className="text-xs text-zinc-400">{team.seed ? `Seed ${team.seed}` : "Registered"}</span></li>)}</ul>
            : <p className="rounded border border-dashed border-white/[.1] px-3 py-6 text-center text-sm text-zinc-400">No teams yet. {canManage ? "Share this page with team captains, or add teams below as an admin." : "Team captains can register while registration is open."}</p>}
        </section>
        <div className="space-y-5">
          <section className="panel rounded-lg p-5 sm:p-6">
            <p className="eyebrow mb-2">{open ? "Registration open" : "Registration closed"}</p><h2 className="mb-3 text-lg font-bold">Enter your team</h2>
            {!open ? <p className="text-sm text-zinc-400">Registration closed when the bracket was seeded.</p>
              : captainRegistered ? <p className="text-sm text-emerald-200">✓ Your team is registered. The organizer seeds the bracket when registration closes.</p>
              : captainTeamId === null ? <p className="text-sm text-zinc-400">Only a team captain can register a team. {myTeamId ? "Ask your captain to register." : <>Create or join a team on the <Link href="/teams" className="font-semibold text-[#ff8a94] hover:text-white">Teams page</Link> first.</>}</p>
              : availableSlots === 0 ? <p className="text-sm text-amber-200">The tournament is full ({tournament.teamCapacity} teams). Contact the organizer if a slot opens up.</p>
              : <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-zinc-300">Register <strong className="text-white">{captainTeam?.name || "your team"}</strong>{captainTeam && <span className="text-zinc-400"> [{captainTeam.tag}]</span>}</p>
                <button type="button" disabled={busy} onClick={() => setConfirm({ kind: "register", teamId: captainTeamId, teamName: captainTeam?.name || "Your team" })} className="btn-primary w-fit">Register team <span aria-hidden="true">→</span></button>
              </div>}
          </section>
          {isAdmin && open && <section className="panel rounded-lg p-5 sm:p-6">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div><p className="eyebrow mb-2">Admin tools</p><h2 className="text-lg font-bold">Add teams from the database</h2><p className="mt-1 text-xs text-zinc-400">Registers existing teams directly. This does not create teams or accounts.</p></div>
              <span className="w-fit shrink-0 rounded border border-white/[.08] px-2.5 py-1.5 text-[.65rem] font-semibold text-zinc-300">{availableSlots} slot{availableSlots === 1 ? "" : "s"} left</span>
            </div>
            {teamsError ? <p role="alert" className="text-sm text-red-200">Couldn&apos;t load teams: {teamsError}</p>
              : availableSlots > 0 && unregisteredTeams.length > 0 ? <>
                <div className="mb-3 flex flex-col gap-2 sm:flex-row">
                  <input type="search" value={teamSearch} onChange={(event) => setTeamSearch(event.target.value)} aria-label="Search available teams" placeholder="Search teams by name or tag" className="field-control !mt-0 flex-1" />
                  <button type="button" onClick={() => setAdminTeamIds(filteredUnregisteredTeams.slice(0, availableSlots).map((team) => team.id))} className="btn-secondary !px-3">Select up to {availableSlots}</button>
                </div>
                {filteredUnregisteredTeams.length ? <fieldset className="max-h-100 space-y-1 overflow-y-auto rounded border border-white/[.06] p-2"><legend className="sr-only">Teams to add</legend>
                  {filteredUnregisteredTeams.map((team) => {
                    const checked = adminTeamIds.includes(team.id);
                    return <label key={team.id} className="flex cursor-pointer items-center gap-3 rounded px-2 py-2 text-sm hover:bg-white/[.04]">
                      <input type="checkbox" checked={checked} disabled={!checked && adminTeamIds.length >= availableSlots} onChange={(event) => setAdminTeamIds((current) => event.target.checked ? [...current, team.id] : current.filter((teamId) => teamId !== team.id))} />
                      <TeamLogo name={team.name} tag={team.tag} size={24} /><span>{team.name} <span className="text-xs text-zinc-400">[{team.tag}]</span></span>
                    </label>;
                  })}
                </fieldset> : <p className="rounded border border-white/[.06] px-3 py-4 text-sm text-zinc-400">No database teams match that search.</p>}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button type="button" disabled={busy || !adminTeamIds.length} onClick={addTeamsFromDatabase} className="btn-primary">{busy ? "Adding teams..." : `Add selected teams (${adminTeamIds.length})`}</button>
                  <button type="button" disabled={busy || !adminTeamIds.length} onClick={() => setAdminTeamIds([])} className="text-xs text-zinc-400 hover:text-white">Clear selection</button>
                </div>
              </> : <p className="rounded border border-white/[.06] px-3 py-4 text-sm text-zinc-400">{availableSlots === 0 ? "Tournament capacity is full. Increase the capacity in Settings to add more." : teamOptions.length ? "All existing database teams are already registered." : "Loading teams…"}</p>}
          </section>}
        </div>
      </div>}

      {activeTab === "seeding" && <section className="panel rounded-lg p-5 sm:p-6">
        {open ? <>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div><p className="eyebrow mb-2">Bracket setup</p><h2 className="text-lg font-bold">{canManage ? "Set the seeds" : "Seeding"}</h2>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-zinc-400">Seed 1 is the top seed. Byes go automatically to the top seeds when the entrant count isn&apos;t a power of two. Seeding closes registration and locks capacity, format, and reset settings.</p></div>
            {canManage && tournament.teams.length >= 2 && <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => setConfirm({ kind: "seed-random" })} className="btn-secondary">Random seeding…</button>
              <button type="button" disabled={busy} onClick={() => setConfirm({ kind: "seed-manual" })} className="btn-primary">Seed in this order…</button>
            </div>}
          </div>
          {tournament.teams.length < 2 ? <p className="mt-4 rounded border border-dashed border-white/[.1] px-3 py-6 text-center text-sm text-zinc-400">At least two teams must register before seeding. Current entrants: {tournament.teams.length}/{tournament.teamCapacity}. <button type="button" onClick={() => openTab("registration")} className="font-semibold text-[#ff8a94] hover:text-white">Go to registration</button></p>
            : !canManage ? <p className="mt-4 text-sm text-zinc-400">The organizer will seed the {tournament.teams.length} registered teams when registration closes.</p>
            : <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label="Seed order">{manualOrder.map((teamId, index) => {
              const entry = tournament.teams.find((registered) => registered.id === teamId);
              return <li key={teamId} className="flex items-center justify-between rounded border border-white/[.06] px-3 py-2 text-sm">
                <span className="flex items-center gap-3"><span className="font-mono text-xs text-[#ff6875]" aria-label={`Seed ${index + 1}`}>{String(index + 1).padStart(2, "0")}</span><TeamLogo name={entry?.name} tag={entry?.tag} size={24} />{entry?.name || "Team"}</span>
                <span className="flex gap-1">
                  <button type="button" aria-label={`Move ${entry?.name} up to seed ${index}`} disabled={index === 0} onClick={() => moveSeed(index, -1)} className="rounded px-2.5 py-1 text-zinc-300 hover:bg-white/[.06] disabled:opacity-30">↑</button>
                  <button type="button" aria-label={`Move ${entry?.name} down to seed ${index + 2}`} disabled={index === manualOrder.length - 1} onClick={() => moveSeed(index, 1)} className="rounded px-2.5 py-1 text-zinc-300 hover:bg-white/[.06] disabled:opacity-30">↓</button>
                </span>
              </li>;
            })}</ol>}
        </> : <>
          <p className="eyebrow mb-2">Seeding complete</p><h2 className="mb-4 text-lg font-bold">Final seeds</h2>
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{tournament.teams.map((team) => <li key={team.id} className="flex items-center gap-3 rounded border border-white/[.06] px-3 py-2 text-sm"><span className="font-mono text-xs text-[#ff6875]">{String(team.seed ?? 0).padStart(2, "0")}</span><TeamLogo name={team.name} tag={team.tag} size={24} />{team.name}</li>)}</ol>
        </>}
      </section>}

      {activeTab === "bracket" && (tournament.matches.length ? <>
        <div className="mb-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <details className="text-sm text-zinc-300">
            <summary className="cursor-pointer text-xs font-semibold text-zinc-300 hover:text-white">How to read this bracket</summary>
            <p className="mt-2 max-w-3xl text-xs leading-5 text-zinc-400">Each column is a round, read left to right. Seeds appear left of team names. <span className="text-emerald-200">Winner →</span> shows where the winner goes next; <span className="text-amber-200">Loser →</span> shows where the loser drops to, or that they are eliminated. Select a route to jump to that match. A bye advances its team without a match. Empty slots say which match will fill them.</p>
          </details>
          <div className="flex shrink-0 flex-wrap gap-2"><button type="button" disabled={exporting} onClick={() => exportBracket("png")} className="btn-secondary !px-3 !py-2 text-xs">{exporting ? "Preparing image..." : "Download PNG"}</button><button type="button" disabled={exporting} onClick={() => exportBracket("svg")} className="btn-secondary !px-3 !py-2 text-xs">Download SVG</button></div>
        </div>
        <BracketView tournament={tournament} canManage={canManage} myTeamId={myTeamId} focusRequest={focusRequest} onSchedule={(match) => { setScheduleError(""); setScheduleTarget(match); }} />
      </> : <section className="panel rounded-lg p-8 text-center">
        <h2 className="text-base font-bold">No bracket yet</h2>
        <p className="mt-2 text-sm text-zinc-400">The bracket is generated when the organizer seeds the tournament ({tournament.teams.length}/{tournament.teamCapacity} teams registered so far).</p>
        {canManage && <button type="button" onClick={() => openTab(tournament.teams.length >= 2 ? "seeding" : "registration")} className="btn-primary mt-4">{tournament.teams.length >= 2 ? "Go to seeding" : "Go to registration"}</button>}
      </section>)}

      {activeTab === "schedule" && (tournament.matches.length ? <div className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <p className="text-sm text-zinc-400">{canManage ? "Set a start time when both teams are known. Rescheduling keeps the match room, veto, and results." : "Match times are set by the organizer and shown in your local time."}</p>
          {myTeamEntered && <label className="flex shrink-0 items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={onlyMine} onChange={(event) => setOnlyMine(event.target.checked)} /> Only my team&apos;s matches</label>}
        </div>
        <ScheduleSection title="Needs a time" hint="Both teams known, no start time yet." matches={filterMine(buckets.needsTime)} empty={canManage ? "Nothing to schedule right now." : "No matches are waiting for a time."} canManage={canManage} myTeamId={myTeamId} onSchedule={(match) => { setScheduleError(""); setScheduleTarget(match); }} onShow={showInBracket} />
        <ScheduleSection title="Upcoming & in progress" hint="Soonest first." matches={filterMine(buckets.upcoming)} empty="No matches scheduled yet." canManage={canManage} myTeamId={myTeamId} onSchedule={(match) => { setScheduleError(""); setScheduleTarget(match); }} onShow={showInBracket} />
        <ScheduleSection title="Waiting for teams" hint="These fill in as earlier series finish." matches={filterMine(buckets.waiting)} empty="None." canManage={canManage} myTeamId={myTeamId} onSchedule={() => {}} onShow={showInBracket} collapsed />
        <ScheduleSection title="Completed" matches={filterMine(buckets.done)} empty="No completed series yet." canManage={canManage} myTeamId={myTeamId} onSchedule={() => {}} onShow={showInBracket} collapsed />
      </div> : <section className="panel rounded-lg p-8 text-center"><h2 className="text-base font-bold">Nothing to schedule yet</h2><p className="mt-2 text-sm text-zinc-400">Matches can be scheduled once the bracket is seeded and both teams in a match are known.</p></section>)}

      {activeTab === "settings" && canManage && <section className="panel rounded-lg p-5 sm:p-6">
        <div className="mb-4"><p className="eyebrow mb-2">Organizer controls</p><h2 className="text-lg font-bold">Tournament settings</h2><p className="mt-1 text-xs text-zinc-400">{open ? "Capacity, format, and grand-final rules lock once the bracket is seeded." : "The bracket is seeded, so only the name can change."}</p></div>
        <form onSubmit={(event) => { event.preventDefault(); void mutate(`/api/tournaments/${id}/settings`, settings, "Tournament settings saved.", "Unable to save settings"); }} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="field-label sm:col-span-2">Tournament name<input required minLength={3} maxLength={80} value={settings.name} onChange={(event) => setSettings((current) => ({ ...current, name: event.target.value }))} className="field-control" /></label>
          <label className="field-label">Team capacity<input required type="number" min={Math.max(2, tournament.teams.length)} max={100} disabled={!open} value={settings.teamCapacity} onChange={(event) => setSettings((current) => ({ ...current, teamCapacity: Number(event.target.value) }))} className="field-control disabled:opacity-50" aria-describedby="capacity-note" /><span id="capacity-note" className="mt-1 block text-[.68rem] font-normal text-zinc-400">Minimum {Math.max(2, tournament.teams.length)} (registered teams), maximum 100</span></label>
          <label className="field-label">Series format<select disabled={!open} value={settings.seriesFormat} onChange={(event) => setSettings((current) => ({ ...current, seriesFormat: event.target.value }))} className="field-control disabled:opacity-50"><option value="BO1">Best of 1</option><option value="BO3">Best of 3</option><option value="BO5">Best of 5</option></select></label>
          <label className={`flex items-center gap-3 rounded border border-white/[.08] px-3 py-3 text-xs text-zinc-300 sm:col-span-2 ${!open ? "opacity-50" : ""}`}><input type="checkbox" disabled={!open} checked={settings.grandFinalReset} onChange={(event) => setSettings((current) => ({ ...current, grandFinalReset: event.target.checked }))} /> Grand-final reset (losers-bracket team must win twice)</label>
          <div className="sm:col-span-2 lg:col-span-4"><button disabled={busy} className="btn-primary">{busy ? "Saving..." : "Save settings"}</button></div>
        </form>
      </section>}
    </div>

    <ScheduleDialog match={scheduleTarget} busy={busy} error={scheduleError} onSubmit={submitSchedule} onClose={() => setScheduleTarget(null)} />
    <ConfirmDialog open={confirm !== null} busy={busy} onClose={() => setConfirm(null)} onConfirm={() => void runConfirmed()}
      title={confirm?.kind === "register" ? `Register ${confirm.teamName}?` : confirm?.kind === "seed-random" ? "Seed the bracket randomly?" : "Seed the bracket in this order?"}
      confirmLabel={confirm?.kind === "register" ? "Register team" : "Seed and close registration"}
      body={confirm?.kind === "register"
        ? <p>{confirm.teamName} will be entered into <strong>{tournament.name}</strong>. There is no self-service withdrawal, so contact the organizer if plans change.</p>
        : <><p>This builds the double-elimination bracket for all {tournament.teams.length} registered teams and <strong>closes registration</strong>.</p><p className="mt-2">It can&apos;t be undone: capacity, format, and reset settings lock, and seeds can&apos;t be changed afterwards.</p>
          {confirm?.kind === "seed-manual" && <ol className="mt-3 max-h-40 list-decimal overflow-y-auto pl-6 text-xs text-zinc-400">{manualOrder.map((teamId) => <li key={teamId}>{tournament.teams.find((team) => team.id === teamId)?.name}</li>)}</ol>}</>} />
  </Shell>;
}

function ScheduleSection({ title, hint, matches, empty, canManage, myTeamId, onSchedule, onShow, collapsed = false }: {
  title: string; hint?: string; matches: BracketMatch[]; empty: string; canManage: boolean; myTeamId: number | null;
  onSchedule: (match: BracketMatch) => void; onShow: (matchId: number) => void; collapsed?: boolean;
}) {
  const list = matches.length ? <ul className="divide-y divide-white/[.05]">{matches.map((match) => {
    const state = matchState(match);
    const label = matchLabel(match);
    return <li key={match.id} className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${involvesTeam(match, myTeamId) ? "bg-sky-400/[.03]" : ""}`}>
      <div className="min-w-0">
        <p className="text-[.65rem] font-bold tracking-wider text-zinc-400 uppercase">{label}</p>
        <p className="mt-1 flex min-w-0 items-center gap-2 text-sm font-semibold"><TeamLogo name={match.teamAName} size={22} /><span className="truncate">{match.teamAName || "TBD"}</span> <span className="text-[#ff6875]">vs</span> <TeamLogo name={match.teamBName} size={22} /><span className="truncate">{match.teamBName || "TBD"}</span></p>
        <p className="mt-0.5 text-xs text-zinc-300">{match.scheduledAt ? <time dateTime={match.scheduledAt}>{formatMatchTime(match.scheduledAt)}</time> : match.status === "COMPLETED" ? `Winner: ${match.winnerTeamId === match.teamAId ? match.teamAName : match.teamBName}` : "No start time"}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded border px-1.5 py-0.5 text-[.58rem] font-bold tracking-wider ${TONE_CLASS[state.tone]}`}>{state.label.toUpperCase()}</span>
        <button type="button" onClick={() => onShow(match.id)} className="btn-secondary !px-2.5 !py-1.5 text-xs" aria-label={`Show ${label} in the bracket`}>Show in bracket</button>
        {match.scrimId && <Link href={`/scrims/${match.scrimId}`} className="btn-secondary !px-2.5 !py-1.5 text-xs" aria-label={`Open match room for ${label}`}>Match room →</Link>}
        {canManage && canScheduleMatch(match) && <button type="button" onClick={() => onSchedule(match)} className={`${match.scheduledAt ? "btn-secondary" : "btn-primary"} !px-2.5 !py-1.5 text-xs`} aria-label={`${match.scheduledAt ? "Reschedule" : "Schedule"} ${label}`}>{match.scheduledAt ? "Reschedule" : "Schedule"}</button>}
      </div>
    </li>;
  })}</ul> : <p className="px-5 py-4 text-sm text-zinc-400">{empty}</p>;
  const heading = <span className="flex items-baseline gap-2"><span className="text-sm font-bold">{title}</span><span className="text-xs tabular-nums text-zinc-400">{matches.length}</span>{hint && <span className="hidden text-xs text-zinc-500 sm:inline">· {hint}</span>}</span>;
  if (collapsed) return <details className="panel rounded-lg"><summary className="cursor-pointer px-5 py-3">{heading}</summary><div className="border-t border-white/[.06]">{list}</div></details>;
  return <section className="panel overflow-hidden rounded-lg"><h3 className="border-b border-white/[.06] px-5 py-3">{heading}</h3>{list}</section>;
}
