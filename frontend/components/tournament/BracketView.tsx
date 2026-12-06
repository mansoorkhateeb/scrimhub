"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  type BracketMatch, type TournamentDetail, TONE_CLASS, canScheduleMatch, formatMatchTime, involvesTeam, loserRoute,
  matchLabel, matchState, roundTitle, slotSource, winnerRoute,
} from "../../lib/tournament";
import { TabList } from "./TabList";
import { TeamLogo } from "../TeamLogo";

type GroupKey = "WINNERS" | "LOSERS" | "FINALS";
const GROUPS: { key: GroupKey; label: string; types: string[]; help: string }[] = [
  { key: "WINNERS", label: "Winners bracket", types: ["WINNERS"], help: "Every team starts here. A loss drops a team to the losers bracket." },
  { key: "LOSERS", label: "Losers bracket", types: ["LOSERS"], help: "Teams with one loss. A second loss eliminates the team." },
  { key: "FINALS", label: "Finals", types: ["GRAND_FINAL", "GRAND_FINAL_RESET"], help: "Winners-bracket champion vs losers-bracket champion. The reset final is only played if the losers-bracket team wins the first final." },
];

export function groupOf(match: BracketMatch): GroupKey {
  return match.bracketType === "WINNERS" ? "WINNERS" : match.bracketType === "LOSERS" ? "LOSERS" : "FINALS";
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function BracketView({ tournament, canManage, myTeamId, focusRequest, onSchedule }: {
  tournament: TournamentDetail; canManage: boolean; myTeamId: number | null;
  focusRequest: { matchId: number; nonce: number } | null; onSchedule: (match: BracketMatch) => void;
}) {
  const groups = GROUPS.filter((group) => tournament.matches.some((match) => group.types.includes(match.bracketType)));
  const [selected, setSelected] = useState<GroupKey>(() => {
    const live = tournament.matches.find((match) => canScheduleMatch(match));
    return live ? groupOf(live) : groups[0]?.key ?? "WINNERS";
  });
  const [pendingFocus, setPendingFocus] = useState<number | null>(null);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const columnRefs = useRef<Record<string, HTMLElement | null>>({});
  const highlightTimer = useRef<number | null>(null);
  const group = groups.find((entry) => entry.key === selected) || groups[0];
  const seeds = new Map(tournament.teams.map((team) => [team.id, team.seed]));

  function jumpTo(matchId: number) {
    const target = tournament.matches.find((match) => match.id === matchId);
    if (!target) return;
    setSelected(groupOf(target));
    setPendingFocus(matchId);
  }

  // Requests from outside the bracket (e.g. "Show in bracket" on the schedule tab).
  useEffect(() => {
    if (!focusRequest) return;
    const target = tournament.matches.find((match) => match.id === focusRequest.matchId);
    if (!target) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelected(groupOf(target));
    setPendingFocus(focusRequest.matchId);
  }, [focusRequest, tournament.matches]);

  useEffect(() => {
    if (pendingFocus === null) return;
    const element = document.getElementById(`bracket-match-${pendingFocus}`);
    if (!element) return;
    element.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center", inline: "center" });
    element.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHighlighted(pendingFocus);
    setPendingFocus(null);
    if (highlightTimer.current) window.clearTimeout(highlightTimer.current);
    highlightTimer.current = window.setTimeout(() => setHighlighted(null), 2200);
  }, [pendingFocus, selected]);

  useEffect(() => () => { if (highlightTimer.current) window.clearTimeout(highlightTimer.current); }, []);

  if (!group) return null;
  const groupMatches = tournament.matches.filter((match) => group.types.includes(match.bracketType));
  const columns = group.key === "FINALS"
    ? group.types.map((type) => ({ key: type, title: roundTitle(type, 1, 1), matches: groupMatches.filter((match) => match.bracketType === type) })).filter((column) => column.matches.length)
    : (() => {
      const rounds = Array.from(new Set(groupMatches.map((match) => match.round))).sort((a, b) => a - b);
      const last = rounds[rounds.length - 1];
      return rounds.map((round) => ({ key: `R${round}`, title: roundTitle(group.key, round, last), matches: groupMatches.filter((match) => match.round === round).sort((a, b) => a.number - b.number) }));
    })();

  function scrollToColumn(key: string) {
    columnRefs.current[key]?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest", inline: "start" });
    columnRefs.current[key]?.querySelector<HTMLElement>("article")?.focus({ preventScroll: true });
  }

  return <div>
    <TabList idPrefix="bracket" label="Bracket section" value={group.key} onChange={(key) => setSelected(key as GroupKey)}
      items={groups.map((entry) => {
        const open = tournament.matches.filter((match) => entry.types.includes(match.bracketType) && canScheduleMatch(match)).length;
        return { key: entry.key, label: entry.label, badge: open ? `${open} open` : null };
      })} className="mb-3" />
    <div role="tabpanel" id={`bracket-panel-${group.key}`} aria-labelledby={`bracket-tab-${group.key}`}>
      <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-xs leading-5 text-zinc-400">{group.help}</p>
        {columns.length > 1 && <nav aria-label="Jump to round" className="flex shrink-0 flex-wrap gap-1.5">
          {columns.map((column) => <button key={column.key} type="button" onClick={() => scrollToColumn(column.key)} className="rounded border border-white/[.1] px-2.5 py-1 text-[.68rem] font-semibold text-zinc-300 hover:border-white/25 hover:text-white">{column.title.replace(" · ", " – ")}</button>)}
        </nav>}
      </div>
      <div className="snap-x snap-mandatory overflow-x-auto rounded-lg border border-white/[.05] bg-[#0b0c10]/50 [scrollbar-color:#3f3f46_transparent] focus-visible:outline-2 focus-visible:outline-[#ff6470]" tabIndex={0} role="region" aria-label={`${group.label}, scrollable`}>
        <ol className="flex min-w-max items-stretch gap-4 p-3 sm:p-4" aria-label={`${group.label} rounds`}>
          {columns.map((column, index) => <li key={column.key} ref={(element) => { columnRefs.current[column.key] = element; }}
            className="flex w-[min(84vw,300px)] shrink-0 snap-start flex-col" aria-label={`${column.title}, ${column.matches.length} match${column.matches.length === 1 ? "" : "es"}`}>
            <div className="mb-3 flex items-center justify-between border-b border-white/[.08] pb-2">
              <h3 className="text-[.68rem] font-bold tracking-[.12em] text-zinc-200 uppercase">{column.title}</h3>
              <span className="text-[.65rem] text-zinc-400">{column.matches.length} match{column.matches.length === 1 ? "" : "es"}{index < columns.length - 1 && <span aria-hidden="true"> →</span>}</span>
            </div>
            <ul className="flex flex-1 flex-col justify-around gap-4">
              {column.matches.map((match) => <li key={match.id}>
                <MatchCard match={match} tournament={tournament} seeds={seeds} canManage={canManage} mine={involvesTeam(match, myTeamId)}
                  highlighted={highlighted === match.id} onJump={jumpTo} onSchedule={onSchedule} />
              </li>)}
            </ul>
          </li>)}
        </ol>
      </div>
      <p className="mt-2 text-[.68rem] text-zinc-500 sm:hidden">Swipe sideways or use the round buttons to see later rounds.</p>
    </div>
  </div>;
}

function MatchCard({ match, tournament, seeds, canManage, mine, highlighted, onJump, onSchedule }: {
  match: BracketMatch; tournament: TournamentDetail; seeds: Map<number, number | null | undefined>; canManage: boolean; mine: boolean;
  highlighted: boolean; onJump: (matchId: number) => void; onSchedule: (match: BracketMatch) => void;
}) {
  const state = matchState(match);
  const label = matchLabel(match);
  const isBye = match.status === "BYE";
  const notNeeded = isBye && match.teamAId === null && match.teamBId === null;
  const teamRow = (slot: 0 | 1) => {
    const teamId = slot === 0 ? match.teamAId : match.teamBId;
    const name = slot === 0 ? match.teamAName : match.teamBName;
    const won = match.winnerTeamId !== null && teamId !== null && match.winnerTeamId === teamId;
    const lost = match.status === "COMPLETED" && teamId !== null && !won;
    const seed = teamId !== null ? seeds.get(teamId) : null;
    return <div className={`flex items-center justify-between gap-2 rounded px-2 py-1.5 ${won ? "bg-emerald-400/[.08] font-bold text-white" : lost ? "text-zinc-500" : "text-zinc-200"}`}>
      <span className="flex min-w-0 items-center gap-2">
        {seed ? <span className="w-5 shrink-0 text-right font-mono text-[.62rem] text-zinc-500" aria-label={`Seed ${seed}`}>{seed}</span> : <span className="w-5 shrink-0" aria-hidden="true" />}
        {name ? <><TeamLogo name={name} size={22} /><span className="truncate">{name}</span></> : <span className="truncate text-xs italic text-zinc-400">{isBye ? "Bye" : `TBD · ${slotSource(match, slot, tournament.matches)}`}</span>}
      </span>
      {won && <span className="shrink-0 text-[.6rem] font-bold tracking-wider text-emerald-300">{isBye ? "ADVANCES" : "WIN"}</span>}
    </div>;
  };
  const routeButton = (kind: "Winner" | "Loser", targetId: number | null, text: string) => <p className={`flex gap-1.5 ${kind === "Winner" ? "text-emerald-200" : "text-amber-200"}`}>
    <span className="shrink-0 font-bold">{kind} →</span>
    {targetId !== null ? <button type="button" onClick={() => onJump(targetId)} className="text-left underline decoration-dotted underline-offset-2 hover:text-white" aria-label={`${kind} goes to ${text}. Show that match.`}>{text}</button> : <span>{text}</span>}
  </p>;

  return <article id={`bracket-match-${match.id}`} tabIndex={-1} aria-label={`${label}: ${match.teamAName || "TBD"} versus ${match.teamBName || "TBD"}, ${state.label}`}
    className={`panel rounded-lg p-3.5 outline-none transition focus-visible:ring-2 focus-visible:ring-[#ff6470] ${highlighted ? "ring-2 ring-[#ff6470]" : mine ? "ring-1 ring-sky-400/40" : ""} ${notNeeded ? "opacity-60" : ""}`}>
    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <span className="whitespace-nowrap text-[.64rem] font-bold tracking-wider text-zinc-400 uppercase">{label}</span>
      <span className="ml-auto flex items-center gap-1.5">
        {mine && <span className="rounded border border-sky-400/30 px-1.5 py-0.5 text-[.56rem] font-bold tracking-wider text-sky-200">YOUR TEAM</span>}
        <span className={`rounded border px-1.5 py-0.5 text-[.58rem] font-bold tracking-wider ${TONE_CLASS[state.tone]}`}>{state.label.toUpperCase()}</span>
      </span>
    </div>
    {notNeeded ? <p className="px-2 py-3 text-xs text-zinc-400">Not needed — the winners-bracket team won the grand final.</p> : <>
      <div className="space-y-1 text-sm">{teamRow(0)}<div className="border-t border-white/[.06]" />{teamRow(1)}</div>
      {!isBye && <p className="mt-2.5 flex items-center gap-1.5 text-xs text-zinc-300">
        <span aria-hidden="true">🕒</span>
        {match.scheduledAt ? <time dateTime={match.scheduledAt}>{formatMatchTime(match.scheduledAt)}</time> : <span className="text-zinc-400">{match.status === "COMPLETED" ? "Played" : "Not scheduled yet"}</span>}
      </p>}
      {isBye && <p className="mt-2.5 text-xs text-zinc-400">{(match.teamAName || match.teamBName) ?? "Team"} advances automatically — no match is played.</p>}
      <div className="mt-2.5 space-y-1 border-t border-white/[.06] pt-2.5 text-[.68rem] leading-4">
        {routeButton("Winner", match.winnerNextMatchId, winnerRoute(match, tournament.matches))}
        {!isBye && routeButton("Loser", match.loserNextMatchId, loserRoute(match, tournament.matches))}
      </div>
      {(match.scrimId || (canManage && canScheduleMatch(match))) && <div className="mt-3 flex flex-wrap gap-2 border-t border-white/[.06] pt-3">
        {match.scrimId && <Link href={`/scrims/${match.scrimId}`} className="btn-secondary !px-2.5 !py-1.5 text-xs" aria-label={`Open match room for ${label}`}>Match room <span aria-hidden="true">→</span></Link>}
        {canManage && canScheduleMatch(match) && <button type="button" onClick={() => onSchedule(match)} className={`${match.scheduledAt ? "btn-secondary" : "btn-primary"} !px-2.5 !py-1.5 text-xs`} aria-label={`${match.scheduledAt ? "Reschedule" : "Schedule"} ${label}`}>{match.scheduledAt ? "Reschedule" : "Schedule"}</button>}
      </div>}
    </>}
  </article>;
}
