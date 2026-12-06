package com.scrimhub;

import com.scrimhub.service.VetoEngine;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class VetoEngineTest {
    private final List<Long> maps = Arrays.asList(1L, 2L, 3L, 4L, 5L, 6L, 7L);

    @Test void enforcesAlternatingTurnsAndPickSideBeforeTheNextAction() {
        List<VetoEngine.Action> actions = new ArrayList<>();
        VetoEngine.Step first = VetoEngine.next("BO3", maps, actions, 10, 20, 10, "FIRST_BAN", 10);
        assertEquals("BAN", first.type);
        assertEquals(10, first.teamId);
        actions.add(new VetoEngine.Action("BAN", 10, 1, null));
        VetoEngine.Step second = VetoEngine.next("BO3", maps, actions, 10, 20, 10, "FIRST_BAN", 10);
        assertEquals(20, second.teamId);
        actions.add(new VetoEngine.Action("BAN", 20, 2, null));
        actions.add(new VetoEngine.Action("PICK", 10, 3, null));
        assertEquals("SIDE", VetoEngine.next("BO3", maps, actions, 10, 20, 10, "FIRST_BAN", 10).type);
        assertThrows(IllegalArgumentException.class,
                () -> VetoEngine.validate("BO3", maps, actions, 10, 20, 10, "FIRST_BAN", 10, 20, "BAN", 4, null));
        actions.add(new VetoEngine.Action("SIDE", 20, 3, "ATTACK"));
        assertEquals("PICK", VetoEngine.next("BO3", maps, actions, 10, 20, 10, "FIRST_BAN", 10).type);
    }

    @Test void refusesRepeatedMapVetoes() {
        List<VetoEngine.Action> actions = Collections.singletonList(new VetoEngine.Action("BAN", 10, 1, null));
        assertThrows(IllegalArgumentException.class,
                () -> VetoEngine.validate("BO3", maps, actions, 10, 20, 10, "FIRST_BAN", 10, 20, "BAN", 1, null));
    }
}
