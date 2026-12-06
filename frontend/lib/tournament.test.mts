import { test } from "node:test";
import assert from "node:assert/strict";
import {
  type BracketMatch, type TournamentDetail, canScheduleMatch, championName, fromLocalInputs, loserRoute, matchLabel,
  matchState, nextStepSummary, scheduleBuckets, slotSource, toLocalInputs, tournamentStage, winnerRoute,
} from "./tournament.ts";

function match(overrides: Partial<BracketMatch>): BracketMatch {
  return {
    id: 1, bracketType: "WINNERS", round: 1, number: 1, teamAId: 10, teamBId: 20, teamAName: "Alpha", teamBName: "Bravo",
    winnerTeamId: null, status: "PENDING", scheduledAt: null, scrimId: null, resetFinal: false,
    winnerNextMatchId: null, winnerNextSlot: null, loserNextMatchId: null, loserNextSlot: null, ...overrides,
  };
}

test("routes name the destination match and use slot 0 = top, 1 = bottom", () => {
  const next = match({ id: 2, round: 2, number: 1 });
  const drop = match({ id: 3, bracketType: "LOSERS", round: 1, number: 2 });
  const source = match({ winnerNextMatchId: 2, winnerNextSlot: 1, loserNextMatchId: 3, loserNextSlot: 0 });
  const all = [source, next, drop];
  assert.equal(winnerRoute(source, all), "Winners R2 · Match 1 (bottom slot)");
  assert.equal(loserRoute(source, all), "Losers R1 · Match 2 (top slot)");
});

test("loser routes explain byes and elimination", () => {
  assert.equal(loserRoute(match({ status: "BYE", teamBId: null }), []), "No loss on a bye");
  assert.equal(loserRoute(match({ bracketType: "LOSERS" }), []), "Eliminated");
  assert.equal(winnerRoute(match({ bracketType: "GRAND_FINAL" }), []), "Champion");
  assert.equal(winnerRoute(match({ bracketType: "GRAND_FINAL" }), [match({ id: 9, bracketType: "GRAND_FINAL_RESET" })]), "Champion, unless the reset final is triggered");
});

test("empty slots explain which match feeds them", () => {
  const target = match({ id: 5, bracketType: "LOSERS", round: 2, number: 1, teamAId: null, teamBId: null });
  const all = [
    target,
    match({ id: 1, bracketType: "LOSERS", round: 1, number: 1, winnerNextMatchId: 5, winnerNextSlot: 0 }),
    match({ id: 2, bracketType: "WINNERS", round: 2, number: 1, loserNextMatchId: 5, loserNextSlot: 1 }),
  ];
  assert.equal(slotSource(target, 0, all), "Winner of Losers R1 · Match 1");
  assert.equal(slotSource(target, 1, all), "Loser of Winners R2 · Match 1");
  assert.equal(slotSource(match({ bracketType: "GRAND_FINAL_RESET" }), 0, all), "Only if the losers-bracket team wins the grand final");
});

test("match labels are readable", () => {
  assert.equal(matchLabel({ bracketType: "LOSERS", round: 3, number: 2 }), "Losers R3 · Match 2");
  assert.equal(matchLabel({ bracketType: "GRAND_FINAL_RESET", round: 2, number: 1 }), "Reset final");
});

test("only unfinished matches with both teams can be scheduled", () => {
  assert.equal(canScheduleMatch(match({})), true);
  assert.equal(canScheduleMatch(match({ status: "SCHEDULED", scheduledAt: "2026-12-06T18:00:00Z" })), true);
  assert.equal(canScheduleMatch(match({ teamBId: null })), false);
  assert.equal(canScheduleMatch(match({ status: "COMPLETED" })), false);
  assert.equal(canScheduleMatch(match({ status: "BYE" })), false);
});

test("match state labels cover every status", () => {
  assert.equal(matchState(match({})).label, "Needs a time");
  assert.equal(matchState(match({ status: "SCHEDULED", scheduledAt: "2026-12-06T18:00:00Z" })).label, "Scheduled");
  assert.equal(matchState(match({ status: "IN_PROGRESS" })).label, "In progress");
  assert.equal(matchState(match({ status: "COMPLETED", winnerTeamId: 10 })).label, "Final");
  assert.equal(matchState(match({ teamBId: null })).label, "Waiting for teams");
  assert.equal(matchState(match({ status: "BYE", teamBId: null })).label, "Bye");
  assert.equal(matchState(match({ status: "BYE", teamAId: null, teamBId: null, bracketType: "GRAND_FINAL_RESET" })).label, "Not needed");
});

test("schedule buckets skip byes and sort upcoming matches by time", () => {
  const later = match({ id: 1, status: "SCHEDULED", scheduledAt: "2026-12-07T18:00:00Z" });
  const sooner = match({ id: 2, status: "SCHEDULED", scheduledAt: "2026-12-06T18:00:00Z" });
  const buckets = scheduleBuckets([later, sooner, match({ id: 3 }), match({ id: 4, teamBId: null }), match({ id: 5, status: "BYE" }), match({ id: 6, status: "COMPLETED" })]);
  assert.deepEqual(buckets.upcoming.map((item) => item.id), [2, 1]);
  assert.deepEqual(buckets.needsTime.map((item) => item.id), [3]);
  assert.deepEqual(buckets.waiting.map((item) => item.id), [4]);
  assert.deepEqual(buckets.done.map((item) => item.id), [6]);
});

test("stage follows status and entrant count", () => {
  assert.equal(tournamentStage("REGISTRATION", 1), "REGISTRATION");
  assert.equal(tournamentStage("REGISTRATION", 2), "SEEDING");
  assert.equal(tournamentStage("SEEDED", 8), "MATCHES");
  assert.equal(tournamentStage("COMPLETED", 8), "COMPLETE");
});

test("list next-step summaries", () => {
  const base = { id: 1, name: "Open", teamCapacity: 8, seriesFormat: "BO3", grandFinalReset: true };
  assert.equal(nextStepSummary({ ...base, status: "REGISTRATION", registeredTeams: 1 }), "Registration open · needs 1 more team to seed");
  assert.equal(nextStepSummary({ ...base, status: "REGISTRATION", registeredTeams: 8 }), "Full — ready to seed");
  assert.equal(nextStepSummary({ ...base, status: "SEEDED", unscheduledMatches: 3 }), "3 matches ready to schedule");
  assert.equal(nextStepSummary({ ...base, status: "COMPLETED" }), "Completed — view the final bracket");
});

test("champion comes from the reset final when it was played", () => {
  const tournament: TournamentDetail = {
    id: 1, name: "Open", organizerId: 1, organizer: "org", teamCapacity: 2, seriesFormat: "BO1", grandFinalReset: true, status: "COMPLETED", teams: [],
    matches: [
      match({ id: 1, bracketType: "GRAND_FINAL", status: "COMPLETED", winnerTeamId: 20 }),
      match({ id: 2, bracketType: "GRAND_FINAL_RESET", status: "COMPLETED", winnerTeamId: 10 }),
    ],
  };
  assert.equal(championName(tournament), "Alpha");
  tournament.matches[1] = match({ id: 2, bracketType: "GRAND_FINAL_RESET", status: "BYE", teamAId: null, teamBId: null, winnerTeamId: 20 });
  assert.equal(championName(tournament), "Bravo");
  assert.equal(championName({ ...tournament, status: "SEEDED" }), null);
});

test("local date/time inputs round-trip through the API's ISO instant", () => {
  const iso = fromLocalInputs("2026-12-06", "19:30");
  assert.ok(iso && iso.endsWith("Z"));
  assert.deepEqual(toLocalInputs(iso), { date: "2026-12-06", time: "19:30" });
  assert.deepEqual(toLocalInputs("2026-12-06T18:00:00Z", 0), { date: "2026-12-06", time: "18:00" });
  assert.equal(fromLocalInputs("2026-02-30", "10:00"), null);
  assert.equal(fromLocalInputs("2026-12-06", ""), null);
  assert.deepEqual(toLocalInputs(null), { date: "", time: "" });
});
