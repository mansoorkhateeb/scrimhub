package com.scrimhub;

import com.scrimhub.util.PasswordHasher;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class PasswordHasherTest {
    @Test void hashesAndVerifiesPasswords() {
        String hash = PasswordHasher.hash("TestPassword123");
        assertTrue(hash.startsWith("pbkdf2$sha256$"));
        assertTrue(PasswordHasher.verify("TestPassword123", hash));
        assertFalse(PasswordHasher.verify("WrongPassword123", hash));
    }
    @Test void usesDifferentSalts() {
        String first = PasswordHasher.hash("SamePassword123");
        String second = PasswordHasher.hash("SamePassword123");
        assertNotEquals(first, second);
    }
}
