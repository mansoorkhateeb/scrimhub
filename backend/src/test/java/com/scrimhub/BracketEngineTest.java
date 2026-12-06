package com.scrimhub;

import com.scrimhub.service.BracketEngine;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class BracketEngineTest {
    @Test void buildsLosersRoutesAndAwardsByesForNonPowerOfTwoEntrants() {
        List<BracketEngine.Node> bracket = BracketEngine.build(Arrays.asList(1L, 2L, 3L, 4L, 5L), true);
        assertEquals(4, bracket.stream().filter(n -> "WINNERS".equals(n.bracketType) && n.round == 1).count());
        assertEquals(3, bracket.stream().filter(n -> "BYE".equals(n.status)).count());
        assertTrue(bracket.stream().filter(n -> "WINNERS".equals(n.bracketType) && n.round == 1)
                .allMatch(n -> n.winnerNext != null && n.loserNext != null));
        BracketEngine.Node firstRound = bracket.stream().filter(n -> "WINNERS".equals(n.bracketType) && n.round == 1).findFirst().orElseThrow();
        assertEquals(0, firstRound.winnerSlot);
        assertEquals(0, firstRound.loserSlot);
        assertTrue(bracket.stream().anyMatch(n -> "GRAND_FINAL_RESET".equals(n.bracketType)));
    }

    @Test void supportsTwoTeamFinalAndOptionalReset() {
        List<BracketEngine.Node> bracket = BracketEngine.build(Arrays.asList(7L, 9L), false);
        BracketEngine.Node first = bracket.stream().filter(n -> "WINNERS".equals(n.bracketType)).findFirst().orElseThrow();
        assertEquals("GRAND_FINAL", bracket.stream().filter(n -> n.key.equals(first.winnerNext)).findFirst().orElseThrow().bracketType);
        assertEquals("GRAND_FINAL", bracket.stream().filter(n -> n.key.equals(first.loserNext)).findFirst().orElseThrow().bracketType);
        assertFalse(bracket.stream().anyMatch(n -> "GRAND_FINAL_RESET".equals(n.bracketType)));
    }

    @Test void losersBracketWinnerTriggersResetOnlyWhenResetIsConfigured() {
        BracketEngine.FinalOutcome reset = BracketEngine.finalOutcome(true, 20, 10, 20);
        assertTrue(reset.resetRequired);
        assertNull(reset.championTeamId);
        BracketEngine.FinalOutcome champion = BracketEngine.finalOutcome(true, 10, 10, 20);
        assertFalse(champion.resetRequired);
        assertEquals(10L, champion.championTeamId);
        assertEquals(20L, BracketEngine.finalOutcome(false, 20, 10, 20).championTeamId);
    }
}
