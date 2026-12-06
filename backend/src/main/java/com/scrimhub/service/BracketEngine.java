package com.scrimhub.service;

import java.util.*;

public final class BracketEngine {
    private BracketEngine() {}

    public static List<Node> build(List<Long> seeds, boolean grandFinalReset) {
        if (seeds == null || seeds.size() < 2 || seeds.size() > 64) {
            throw new IllegalArgumentException("Register between 2 and 64 teams before seeding");
        }
        int size = 1;
        while (size < seeds.size()) size *= 2;
        int rounds = Integer.numberOfTrailingZeros(size);
        List<Node> nodes = new ArrayList<>();
        Map<String, Node> byKey = new LinkedHashMap<>();
        List<List<Node>> winners = new ArrayList<>();
        for (int round = 1; round <= rounds; round++) {
            List<Node> roundNodes = new ArrayList<>();
            for (int match = 0; match < size / (1 << round); match++) {
                Node node = add(nodes, byKey, new Node("W-" + round + "-" + match, "WINNERS", round, match + 1));
                roundNodes.add(node);
            }
            winners.add(roundNodes);
        }

        List<Node> losers = new ArrayList<>();
        Map<Integer, List<Node>> losersByRound = new LinkedHashMap<>();
        for (int round = 1; round <= 2 * rounds - 2; round++) {
            int count = size / (1 << ((round + 3) / 2));
            List<Node> roundNodes = new ArrayList<>();
            for (int match = 0; match < count; match++) {
                Node node = add(nodes, byKey, new Node("L-" + round + "-" + match, "LOSERS", round, match + 1));
                roundNodes.add(node);
                losers.add(node);
            }
            losersByRound.put(round, roundNodes);
        }
        Node grandFinal = add(nodes, byKey, new Node("GF-1-0", "GRAND_FINAL", 1, 1));
        Node reset = grandFinalReset ? add(nodes, byKey, new Node("GF-2-0", "GRAND_FINAL_RESET", 2, 1)) : null;

        for (int round = 0; round < winners.size(); round++) {
            List<Node> current = winners.get(round);
            for (int i = 0; i < current.size(); i++) {
                Node node = current.get(i);
                if (round + 1 < winners.size()) {
                    node.winnerNext = winners.get(round + 1).get(i / 2).key;
                    node.winnerSlot = i % 2;
                } else {
                    node.winnerNext = grandFinal.key;
                    node.winnerSlot = 0;
                }
                if (round == 0) {
                    if (rounds == 1) {
                        node.loserNext = grandFinal.key;
                        node.loserSlot = 1;
                    } else {
                        node.loserNext = losersByRound.get(1).get(i / 2).key;
                        node.loserSlot = i % 2;
                    }
                } else {
                    int loserRound = 2 * (round + 1) - 2;
                    node.loserNext = losersByRound.get(loserRound).get(i).key;
                    node.loserSlot = 1;
                }
            }
        }
        for (int round = 1; round <= losersByRound.size(); round++) {
            List<Node> current = losersByRound.get(round);
            for (int i = 0; i < current.size(); i++) {
                Node node = current.get(i);
                if (round == losersByRound.size()) {
                    node.winnerNext = grandFinal.key;
                    node.winnerSlot = 1;
                } else {
                    List<Node> next = losersByRound.get(round + 1);
                    node.winnerNext = next.get(round % 2 == 1 ? i : i / 2).key;
                    node.winnerSlot = 0;
                }
            }
        }
        if (reset != null) {
            grandFinal.winnerNext = reset.key;
            grandFinal.winnerSlot = 0;
        }

        int[] positions = seedPositions(size);
        Long[] slots = new Long[size];
        for (int seed = 0; seed < seeds.size(); seed++) slots[positions[seed] - 1] = seeds.get(seed);
        List<Node> firstRound = winners.get(0);
        for (int i = 0; i < firstRound.size(); i++) {
            Node node = firstRound.get(i);
            node.teamA = slots[2 * i];
            node.teamB = slots[2 * i + 1];
            if ((node.teamA == null) != (node.teamB == null)) {
                node.status = "BYE";
                node.winner = node.teamA == null ? node.teamB : node.teamA;
                Node next = byKey.get(node.winnerNext);
                if (node.winnerSlot == 0) next.teamA = node.winner;
                else next.teamB = node.winner;
            }
        }
        return nodes;
    }

    public static FinalOutcome finalOutcome(boolean resetEnabled, long winnerTeamId, long winnersBracketTeamId, long losersBracketTeamId) {
        if (winnerTeamId != winnersBracketTeamId && winnerTeamId != losersBracketTeamId) {
            throw new IllegalArgumentException("Final winner must be one of the finalists");
        }
        boolean reset = resetEnabled && winnerTeamId == losersBracketTeamId;
        return new FinalOutcome(reset, reset ? null : winnerTeamId);
    }

    private static int[] seedPositions(int size) {
        List<Integer> positions = new ArrayList<>(Arrays.asList(1, 2));
        for (int half = 2; half < size; half *= 2) {
            List<Integer> expanded = new ArrayList<>();
            for (int seed : positions) {
                expanded.add(seed);
                expanded.add(2 * half + 1 - seed);
            }
            positions = expanded;
        }
        return positions.stream().mapToInt(Integer::intValue).toArray();
    }

    private static Node add(List<Node> nodes, Map<String, Node> byKey, Node node) {
        nodes.add(node);
        byKey.put(node.key, node);
        return node;
    }

    public static final class Node {
        public final String key;
        public final String bracketType;
        public final int round;
        public final int number;
        public Long teamA;
        public Long teamB;
        public Long winner;
        public String status = "PENDING";
        public String winnerNext;
        public int winnerSlot;
        public String loserNext;
        public int loserSlot;

        Node(String key, String bracketType, int round, int number) {
            this.key = key; this.bracketType = bracketType; this.round = round; this.number = number;
        }

    }

    public static final class FinalOutcome {
        public final boolean resetRequired;
        public final Long championTeamId;
        FinalOutcome(boolean resetRequired, Long championTeamId) {
            this.resetRequired = resetRequired; this.championTeamId = championTeamId;
        }
    }
}
