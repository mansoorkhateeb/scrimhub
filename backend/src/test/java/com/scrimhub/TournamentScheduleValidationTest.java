package com.scrimhub;

import com.scrimhub.service.TournamentService;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** The frontend sends match times as UTC ISO-8601 instants; the server rejects anything else before touching the database. */
class TournamentScheduleValidationTest {
    private final TournamentService service = new TournamentService();

    @Test void rejectsMissingMatchTime() {
        IllegalArgumentException error = assertThrows(IllegalArgumentException.class, () -> service.schedule(1, 1, 1, null, "127.0.0.1"));
        assertEquals("Match time must be an ISO-8601 timestamp", error.getMessage());
    }

    @Test void rejectsLocalDateTimeWithoutZone() {
        // A raw <input type="datetime-local"> value has no zone; the client must convert it to an instant first.
        assertThrows(IllegalArgumentException.class, () -> service.schedule(1, 1, 1, "2026-12-06T19:30", "127.0.0.1"));
    }

    @Test void rejectsUnparseableMatchTime() {
        assertThrows(IllegalArgumentException.class, () -> service.schedule(1, 1, 1, "Saturday at 7", "127.0.0.1"));
    }
}
