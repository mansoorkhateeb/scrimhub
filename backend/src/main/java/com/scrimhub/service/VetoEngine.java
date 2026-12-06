package com.scrimhub.service;

import java.util.*;

public final class VetoEngine {
    private VetoEngine() {}

    public static Step next(String format, List<Long> activeMapIds, List<Action> actions,
                            long teamAId, long teamBId, long firstTeamId, String firstAdvantage, long tossWinnerId) {
        int pickCount;
        switch (format) {
            case "BO1": pickCount = 0; break;
            case "BO3": pickCount = 2; break;
            case "BO5": pickCount = 4; break;
            default: throw new IllegalArgumentException("Unsupported series format");
        }
        if (activeMapIds.size() < pickCount + 1) throw new IllegalArgumentException("Not enough active maps for this series format");
        if (!Set.of("FIRST_BAN", "FIRST_PICK", "FIRST_SIDE").contains(firstAdvantage)) {
            throw new IllegalArgumentException("Invalid toss advantage");
        }
        Set<Long> used = new HashSet<>();
        int mainActions = 0;
        Action last = null;
        Action lastMain = null;
        for (Action action : actions) {
            if (action.mapId <= 0 || !activeMapIds.contains(action.mapId)) throw new IllegalArgumentException("Veto action uses an inactive map");
            if (!used.add(action.mapId) && !"SIDE".equals(action.type)) throw new IllegalArgumentException("A map cannot be banned or picked twice");
            if ("BAN".equals(action.type) || "PICK".equals(action.type)) {
                mainActions++;
                lastMain = action;
            }
            last = action;
        }

        if (actions.stream().anyMatch(a -> "DECIDER_SIDE".equals(a.type))) {
            return new Step("DONE", 0, 0, true);
        }
        if (lastMain != null && "PICK".equals(lastMain.type) && last == lastMain) {
            return new Step("SIDE", other(lastMain.teamId, teamAId, teamBId), lastMain.mapId, false);
        }

        int totalMain = activeMapIds.size() - 1;
        if (mainActions < totalMain) {
            long actor = mainActions % 2 == 0 ? firstTeamId : other(firstTeamId, teamAId, teamBId);
            String type = actionType(format, mainActions, pickCount, firstAdvantage);
            return new Step(type, actor, 0, false);
        }

        Set<Long> selected = new HashSet<>();
        for (Action action : actions) if (!"SIDE".equals(action.type)) selected.add(action.mapId);
        List<Long> remaining = new ArrayList<>();
        for (Long mapId : activeMapIds) if (!selected.contains(mapId)) remaining.add(mapId);
        if (remaining.size() != 1) throw new IllegalArgumentException("Veto must leave exactly one decider map");
        long sideTeam = "FIRST_SIDE".equals(firstAdvantage) ? tossWinnerId : other(firstTeamId, teamAId, teamBId);
        return new Step("DECIDER_SIDE", sideTeam, remaining.get(0), true);
    }

    public static void validate(String format, List<Long> activeMapIds, List<Action> actions,
                                long teamAId, long teamBId, long firstTeamId, String firstAdvantage, long tossWinnerId,
                                long actorTeamId, String type, long mapId, String side) {
        Step expected = next(format, activeMapIds, actions, teamAId, teamBId, firstTeamId, firstAdvantage, tossWinnerId);
        if (expected.teamId != actorTeamId || !expected.type.equals(type)) {
            throw new IllegalArgumentException("It is not your turn; expected " + expected.type);
        }
        if (!"SIDE".equals(type) && !"DECIDER_SIDE".equals(type)) {
            if (!activeMapIds.contains(mapId)) throw new IllegalArgumentException("Choose an active map");
            if (actions.stream().anyMatch(a -> a.mapId == mapId && !"SIDE".equals(a.type))) {
                throw new IllegalArgumentException("That map has already been banned or picked");
            }
        } else {
            if (expected.mapId != mapId) throw new IllegalArgumentException("Choose the required map");
            if (!"ATTACK".equals(side) && !"DEFENSE".equals(side)) throw new IllegalArgumentException("Side must be ATTACK or DEFENSE");
        }
    }

    private static String actionType(String format, int index, int pickCount, String firstAdvantage) {
        if ("BO1".equals(format)) return "BAN";
        if ("BO3".equals(format)) {
            if ("FIRST_PICK".equals(firstAdvantage)) return index == 0 || index == 3 ? "PICK" : "BAN";
            return index == 2 || index == 3 ? "PICK" : "BAN";
        }
        if ("FIRST_PICK".equals(firstAdvantage)) return index == 0 || index == 2 || index == 4 || index == 5 ? "PICK" : "BAN";
        return index < 2 || index >= 2 + pickCount ? "BAN" : "PICK";
    }

    private static long other(long teamId, long teamAId, long teamBId) {
        if (teamId == teamAId) return teamBId;
        if (teamId == teamBId) return teamAId;
        throw new IllegalArgumentException("Unknown team in veto");
    }

    public static final class Action {
        public final String type;
        public final long teamId;
        public final long mapId;
        public final String side;
        public Action(String type, long teamId, long mapId, String side) {
            this.type = type; this.teamId = teamId; this.mapId = mapId; this.side = side;
        }
    }

    public static final class Step {
        public final String type;
        public final long teamId;
        public final long mapId;
        public final boolean decider;
        Step(String type, long teamId, long mapId, boolean decider) {
            this.type = type; this.teamId = teamId; this.mapId = mapId; this.decider = decider;
        }
    }
}
