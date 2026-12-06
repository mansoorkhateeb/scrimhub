package com.scrimhub.util;

import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

public final class Validator {
    private static final Pattern USERNAME = Pattern.compile("[A-Za-z0-9_]{3,20}");
    private static final Pattern TEAM_NAME = Pattern.compile("[A-Za-z0-9 _-]{3,30}");
    private static final Pattern TEAM_TAG = Pattern.compile("[A-Za-z0-9]{2,5}");

    private Validator() {}
    public static boolean username(String value) { return value != null && USERNAME.matcher(value).matches(); }
    public static boolean password(String value) { return value != null && value.length() >= 10; }
    public static boolean teamName(String value) { return value != null && TEAM_NAME.matcher(value.trim()).matches(); }
    public static boolean teamTag(String value) { return value != null && TEAM_TAG.matcher(value.trim()).matches(); }

    public static OffsetDateTime futureDate(String value) {
        if (value == null) throw new IllegalArgumentException("scheduledAt is required");
        try {
            OffsetDateTime date = OffsetDateTime.parse(value);
            if (date.isBefore(OffsetDateTime.now())) throw new IllegalArgumentException("scheduledAt must be in the future");
            return date;
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("scheduledAt must be a valid ISO-8601 date");
        }
    }

    public static boolean scorePair(int a, int b) {
        if (a < 0 || b < 0 || a > 50 || b > 50 || a == b) return false;
        String strict = System.getenv("STRICT_SCORE_VALIDATION");
        boolean enabled = strict == null || !"false".equalsIgnoreCase(strict);
        if (!enabled) return true;
        int winner = Math.max(a, b);
        int loser = Math.min(a, b);
        if (winner == 13) return loser <= 11;
        return winner > 13 && winner - loser == 2 && loser >= 12;
    }

    public static boolean safeText(String value, int max) {
        return value == null || (value.length() <= max && value.chars().noneMatch(Character::isISOControl));
    }

    public static String trim(String value) { return value == null ? null : value.trim(); }
    public static String upper(String value) { return value == null ? null : value.trim().toUpperCase(Locale.ROOT); }
}
