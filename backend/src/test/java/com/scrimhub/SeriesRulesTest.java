package com.scrimhub;

import com.scrimhub.service.SeriesRules;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class SeriesRulesTest {
    @Test void seriesCompletesOnlyAtTheFormatWinThreshold() {
        assertFalse(SeriesRules.isComplete("BO3", 1, 0));
        assertTrue(SeriesRules.isComplete("BO3", 2, 0));
        assertTrue(SeriesRules.isComplete("BO5", 1, 3));
        assertTrue(SeriesRules.isComplete("BO1", 1, 0));
    }

    @Test void rejectsMapWinsBeyondSeriesThreshold() {
        assertThrows(IllegalArgumentException.class, () -> SeriesRules.isComplete("BO3", 3, 1));
    }
}
