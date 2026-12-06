package com.scrimhub;

import com.scrimhub.service.TournamentService;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.Collections;

import static org.junit.jupiter.api.Assertions.assertThrows;

class TournamentAdminTeamsTest {
    private final TournamentService service = new TournamentService();

    @Test void rejectsEmptyAdminTeamSelection() {
        assertThrows(IllegalArgumentException.class, () -> service.addTeamsAsAdmin(1, 1, Collections.emptyList(), "127.0.0.1"));
    }

    @Test void rejectsDuplicateOrInvalidTeamIdsBeforeDatabaseChanges() {
        assertThrows(IllegalArgumentException.class, () -> service.addTeamsAsAdmin(1, 1, Arrays.asList(2L, 2L), "127.0.0.1"));
        assertThrows(IllegalArgumentException.class, () -> service.addTeamsAsAdmin(1, 1, Collections.singletonList(0L), "127.0.0.1"));
    }
}
