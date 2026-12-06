package com.scrimhub.service;

import com.scrimhub.dao.AuditDao;
import com.scrimhub.dao.UserDao;
import com.scrimhub.util.PasswordHasher;
import com.scrimhub.util.Validator;

import java.time.OffsetDateTime;

public class AuthService {
    private final UserDao users = new UserDao();
    private final AuditDao audit = new AuditDao();

    public long register(String username, String password, String riotId, String ip) {
        username = Validator.trim(username);
        riotId = Validator.trim(riotId);
        if (!Validator.username(username)) throw new ValidationException("Validation failed");
        if (!Validator.password(password)) throw new ValidationException("Password must be at least 10 characters");
        if (!Validator.safeText(riotId, 40)) throw new ValidationException("Invalid riotId");
        if (users.usernameExists(username)) throw new ConflictException("Username already exists");
        long id = users.create(username, PasswordHasher.hash(password), riotId);
        audit.add(id, "REGISTER", "user", id, ip, "Account registered");
        return id;
    }

    public UserDao.User login(String username, String password, String ip) {
        UserDao.User user = users.findByUsername(Validator.trim(username));
        if (user == null) {
            PasswordHasher.verify(password, PasswordHasher.hash("invalid-dummy"));
            audit.add(null, "LOGIN_FAIL", "user", null, ip, "Invalid credentials");
            throw new InvalidCredentialsException();
        }
        if (!user.enabled) {
            audit.add(user.id, "LOGIN_FAIL", "user", user.id, ip, "Disabled account");
            throw new InvalidCredentialsException();
        }
        if (user.lockedUntil != null && user.lockedUntil.isAfter(OffsetDateTime.now())) {
            audit.add(user.id, "LOGIN_LOCKED", "user", user.id, ip, "Account locked");
            throw new LockedException();
        }
        if (!PasswordHasher.verify(password, user.passwordHash)) {
            users.recordFailure(user.id);
            audit.add(user.id, "LOGIN_FAIL", "user", user.id, ip, "Invalid password");
            throw new InvalidCredentialsException();
        }
        users.resetFailures(user.id);
        audit.add(user.id, "LOGIN_OK", "user", user.id, ip, "Login successful");
        int configured = Integer.parseInt(System.getenv().getOrDefault("PBKDF2_ITERATIONS", "600000"));
        if (PasswordHasher.iterations(user.passwordHash) < configured) {
            users.updatePassword(user.id, PasswordHasher.hash(password));
        }
        return user;
    }

    public void changePassword(long id, String currentPassword, String newPassword) {
        if (!Validator.password(newPassword)) throw new ValidationException("Password must be at least 10 characters");
        UserDao.User user = users.findById(id);
        if (user == null || !PasswordHasher.verify(currentPassword, user.passwordHash)) throw new ValidationException("Current password is incorrect");
        users.updatePassword(id, PasswordHasher.hash(newPassword));
        audit.add(id, "PASSWORD_CHANGE", "user", id, "127.0.0.1", "Password changed");
    }

    public static class InvalidCredentialsException extends RuntimeException {}
    public static class LockedException extends RuntimeException {}
    public static class ValidationException extends RuntimeException {
        public ValidationException(String message) { super(message); }
    }
    public static class ConflictException extends RuntimeException {
        public ConflictException(String message) { super(message); }
    }
}
