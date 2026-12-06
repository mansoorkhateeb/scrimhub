// Pure tournament helpers shared by the tournament pages. Kept free of React and
// browser APIs so they can be unit-tested with `npm test`.

export type BracketType = "WINNERS" | "LOSERS" | "GRAND_FINAL" | "GRAND_FINAL_RESET";
export type MatchStatus = "PENDING" | "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "BYE";
export type TournamentStatus = "REGISTRATION" | "SEEDED" | "COMPLETED";

export type TournamentTeam = { id: number; name: string; tag: string; seed?: number | null };
export type BracketMatch = {
  id: number; bracketType: BracketType | string; round: number; number: number;
  teamAId: number | null; teamBId: number | null; teamAName: string | null; teamBName: string | null;
  winnerTeamId: number | null; status: MatchStatus | string; scheduledAt: string | null; scrimId: number | null;
  resetFinal: boolean; winnerNextMatchId: number | null; winnerNextSlot: number | null;
  loserNextMatchId: number | null; loserNextSlot: number | null;
};
export type TournamentDetail = {
  id: number; name: string; organizerId: number; organizer: string; teamCapacity: number; seriesFormat: string;
  grandFinalReset: boolean; status: TournamentStatus | string; teams: TournamentTeam[]; matches: BracketMatch[];
};
export type TournamentSummary = {
  id: number; name: string; teamCapacity: number; seriesFormat: string; status: TournamentStatus | string; grandFinalReset: boolean;
  organizerId?: number; organizer?: string; registeredTeams?: number; matchCount?: number; completedMatches?: number;
  unscheduledMatches?: number; nextMatchAt?: string | null;
};

export const BRACKET_ORDER: BracketType[] = ["WINNERS", "LOSERS", "GRAND_FINAL", "GRAND_FINAL_RESET"];
export const BRACKET_LABELS: Record<string, string> = {
  WINNERS: "Winners bracket", LOSERS: "Losers bracket", GRAND_FINAL: "Grand final", GRAND_FINAL_RESET: "Grand-final reset",
};
const BRACKET_SHORT: Record<string, string> = { WINNERS: "Winners", LOSERS: "Losers", GRAND_FINAL: "Grand final", GRAND_FINAL_RESET: "Reset final" };

export type Tone = "red" | "amber" | "sky" | "emerald" | "zinc";
export const TONE_CLASS: Record<Tone, string> = {
  red: "border-[#ff4655]/30 bg-[#ff4655]/[.08] text-[#ff8a94]",
  amber: "border-amber-400/25 bg-amber-400/[.07] text-amber-200",
  sky: "border-sky-400/25 bg-sky-400/[.07] text-sky-200",
  emerald: "border-emerald-400/25 bg-emerald-400/[.07] text-emerald-200",
  zinc: "border-white/[.1] bg-white/[.03] text-zinc-300",
};

/** Short human-readable label for a match, e.g. "Winners R2 · Match 1" or "Grand final". */
export function matchLabel(match: Pick<BracketMatch, "bracketType" | "round" | "number">) {
  if (match.bracketType === "GRAND_FINAL" || match.bracketType === "GRAND_FINAL_RESET") return BRACKET_SHORT[match.bracketType];
  return `${BRACKET_SHORT[match.bracketType] || match.bracketType} R${match.round} · Match ${match.number}`;
}

export function roundTitle(bracketType: string, round: number, lastRound: number) {
  if (bracketType === "GRAND_FINAL") return "Grand final";
  if (bracketType === "GRAND_FINAL_RESET") return "Reset final";
  if (round === lastRound) return bracketType === "WINNERS" ? `Round ${round} · Winners final` : `Round ${round} · Losers final`;
  return `Round ${round}`;
}

/** Slot 0 is the top (A) team and slot 1 the bottom (B) team, matching TournamentService.placeTeam. */
export function slotName(slot: number | null) {
  return slot === 0 ? "top slot" : slot === 1 ? "bottom slot" : "slot TBD";
}

function routeTo(matches: BracketMatch[], matchId: number, slot: number | null) {
  const target = matches.find((match) => match.id === matchId);
  if (!target) return "Next match";
  return `${matchLabel(target)} (${slotName(slot)})`;
}

export function winnerRoute(match: BracketMatch, matches: BracketMatch[]) {
  if (match.winnerNextMatchId === null) {
    if (match.bracketType === "GRAND_FINAL" && matches.some((other) => other.bracketType === "GRAND_FINAL_RESET")) return "Champion, unless the reset final is triggered";
    return "Champion";
  }
  return routeTo(matches, match.winnerNextMatchId, match.winnerNextSlot);
}

export function loserRoute(match: BracketMatch, matches: BracketMatch[]) {
  if (match.status === "BYE") return "No loss on a bye";
  if (match.loserNextMatchId === null) return "Eliminated";
  return routeTo(matches, match.loserNextMatchId, match.loserNextSlot);
}

/** Describes where an empty slot's team will come from, e.g. "Winner of Winners R1 · Match 2". */
export function slotSource(match: BracketMatch, slot: 0 | 1, matches: BracketMatch[]) {
  if (match.bracketType === "GRAND_FINAL_RESET") return "Only if the losers-bracket team wins the grand final";
  const fromWinner = matches.find((source) => source.winnerNextMatchId === match.id && source.winnerNextSlot === slot);
  if (fromWinner) return `Winner of ${matchLabel(fromWinner)}`;
  const fromLoser = matches.find((source) => source.loserNextMatchId === match.id && source.loserNextSlot === slot);
  if (fromLoser) return `Loser of ${matchLabel(fromLoser)}`;
  return "To be decided";
}

export function canScheduleMatch(match: BracketMatch) {
  return match.status !== "COMPLETED" && match.status !== "BYE" && match.teamAId !== null && match.teamBId !== null;
}

/** What the match card shows as its state; the text is meaningful without colour. */
export function matchState(match: BracketMatch): { label: string; tone: Tone } {
  if (match.status === "BYE") {
    if (match.teamAId === null && match.teamBId === null) return { label: "Not needed", tone: "zinc" };
    return { label: "Bye", tone: "zinc" };
  }
  if (match.status === "COMPLETED") return { label: "Final", tone: "emerald" };
  if (match.status === "IN_PROGRESS") return { label: "In progress", tone: "red" };
  if (match.teamAId === null || match.teamBId === null) return { label: "Waiting for teams", tone: "zinc" };
  if (match.status === "SCHEDULED" || match.scheduledAt) return { label: "Scheduled", tone: "sky" };
  return { label: "Needs a time", tone: "amber" };
}

export type ScheduleBuckets = { needsTime: BracketMatch[]; upcoming: BracketMatch[]; waiting: BracketMatch[]; done: BracketMatch[] };

/** Groups matches for the schedule view. Upcoming matches are sorted by start time. */
export function scheduleBuckets(matches: BracketMatch[]): ScheduleBuckets {
  const buckets: ScheduleBuckets = { needsTime: [], upcoming: [], waiting: [], done: [] };
  for (const match of matches) {
    if (match.status === "BYE") continue;
    if (match.status === "COMPLETED") buckets.done.push(match);
    else if (match.teamAId === null || match.teamBId === null) buckets.waiting.push(match);
    else if (match.scheduledAt) buckets.upcoming.push(match);
    else buckets.needsTime.push(match);
  }
  buckets.upcoming.sort((a, b) => Date.parse(a.scheduledAt || "") - Date.parse(b.scheduledAt || ""));
  return buckets;
}

export function involvesTeam(match: BracketMatch, teamId: number | null | undefined) {
  return teamId !== null && teamId !== undefined && (match.teamAId === teamId || match.teamBId === teamId);
}

/** The champion once the tournament is complete: the reset-final winner if it was played, else the grand-final winner. */
export function championName(tournament: TournamentDetail) {
  if (tournament.status !== "COMPLETED") return null;
  const reset = tournament.matches.find((match) => match.bracketType === "GRAND_FINAL_RESET" && match.status === "COMPLETED");
  const final = reset || tournament.matches.find((match) => match.bracketType === "GRAND_FINAL");
  if (!final || final.winnerTeamId === null) return null;
  return final.winnerTeamId === final.teamAId ? final.teamAName : final.winnerTeamId === final.teamBId ? final.teamBName : null;
}

export type Stage = "REGISTRATION" | "SEEDING" | "MATCHES" | "COMPLETE";
export const STAGES: { key: Stage; label: string }[] = [
  { key: "REGISTRATION", label: "Registration" },
  { key: "SEEDING", label: "Seeding" },
  { key: "MATCHES", label: "Bracket & matches" },
  { key: "COMPLETE", label: "Champion" },
];

export function tournamentStage(status: string, teamCount: number): Stage {
  if (status === "COMPLETED") return "COMPLETE";
  if (status === "SEEDED") return "MATCHES";
  return teamCount >= 2 ? "SEEDING" : "REGISTRATION";
}

/** One-line "what happens next" for the tournament list, based on the list API's counts. */
export function nextStepSummary(item: TournamentSummary): string {
  const teams = item.registeredTeams ?? 0;
  if (item.status === "COMPLETED") return "Completed — view the final bracket";
  if (item.status === "REGISTRATION") {
    if (teams >= item.teamCapacity) return "Full — ready to seed";
    if (teams >= 2) return `Registration open · ${item.teamCapacity - teams} slots left · can be seeded`;
    return `Registration open · needs ${2 - teams} more team${2 - teams === 1 ? "" : "s"} to seed`;
  }
  if ((item.unscheduledMatches ?? 0) > 0) return `${item.unscheduledMatches} match${item.unscheduledMatches === 1 ? "" : "es"} ready to schedule`;
  return "Bracket live — follow the matches";
}

export const TOURNAMENT_STATUS_LABELS: Record<string, string> = { REGISTRATION: "Registration open", SEEDED: "In progress", COMPLETED: "Completed" };
export const TOURNAMENT_STATUS_TONE: Record<string, Tone> = { REGISTRATION: "sky", SEEDED: "red", COMPLETED: "emerald" };

/** Splits an ISO instant into local <input type="date"> and <input type="time"> values. */
export function toLocalInputs(iso: string | null, offsetMinutes?: number): { date: string; time: string } {
  if (!iso) return { date: "", time: "" };
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { date: "", time: "" };
  const offset = offsetMinutes ?? date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

/** Combines local date and time inputs into the UTC ISO instant the API expects, or null if incomplete/invalid. */
export function fromLocalInputs(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  const value = new Date(year, month - 1, day, hours, minutes);
  if (Number.isNaN(value.getTime()) || value.getFullYear() !== year || value.getMonth() !== month - 1 || value.getDate() !== day) return null;
  return value.toISOString();
}

export function formatMatchTime(iso: string | null) {
  if (!iso) return "Not scheduled";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Not scheduled";
  return date.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
