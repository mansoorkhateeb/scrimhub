package com.scrimhub.service;

public final class SeriesRules {
    private SeriesRules() {}

    public static int winsRequired(String format) {
        switch (format) {
            case "BO1": return 1;
            case "BO3": return 2;
            case "BO5": return 3;
            default: throw new IllegalArgumentException("Series format must be BO1, BO3, or BO5");
        }
    }

    public static boolean isComplete(String format, int teamAWins, int teamBWins) {
        int required = winsRequired(format);
        if (teamAWins < 0 || teamBWins < 0 || teamAWins > required || teamBWins > required
                || (teamAWins == required && teamBWins == required)) {
            throw new IllegalArgumentException("Series map wins are outside the format limits");
        }
        return teamAWins == required || teamBWins == required;
    }
}
