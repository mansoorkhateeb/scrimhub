package com.scrimhub;

import com.scrimhub.util.Validator;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ValidatorTest {
    @Test void validatesUsernameTeamAndPassword() {
        assertTrue(Validator.username("alpha_1"));
        assertFalse(Validator.username("a"));
        assertTrue(Validator.teamName("Team Alpha"));
        assertTrue(Validator.teamTag("ALPH"));
        assertTrue(Validator.password("0123456789"));
        assertFalse(Validator.password("short"));
    }
    @Test void validatesStandardScores() {
        assertTrue(Validator.scorePair(13, 0));
        assertTrue(Validator.scorePair(13, 11));
        assertTrue(Validator.scorePair(14, 12));
        assertTrue(Validator.scorePair(15, 13));
        assertFalse(Validator.scorePair(13, 12));
        assertFalse(Validator.scorePair(12, 12));
        assertFalse(Validator.scorePair(14, 13));
    }
}
