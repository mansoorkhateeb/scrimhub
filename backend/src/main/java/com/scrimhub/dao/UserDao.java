package com.scrimhub.dao;

import com.scrimhub.util.Db;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Timestamp;
import java.time.OffsetDateTime;

public class UserDao {
    public static class User {
        public long id;
        public String username;
        public String passwordHash;
        public String role;
        public String riotId;
        public boolean enabled;
        public int failedLogins;
        public OffsetDateTime lockedUntil;
    }

    public boolean usernameExists(String username) {
        try (Connection con = Db.connection();
             PreparedStatement ps = con.prepareStatement("SELECT 1 FROM users WHERE lower(username)=lower(?)")) {
            ps.setString(1, username);
            try (ResultSet rs = ps.executeQuery()) { return rs.next(); }
        } catch (Exception e) { throw new RuntimeException(e); }
    }

    public long create(String username, String passwordHash, String riotId) {
        String sql = "INSERT INTO users(username,password_hash,role,riot_id) VALUES(?,?,'PLAYER',?) RETURNING id";
        try (Connection con = Db.connection(); PreparedStatement ps = con.prepareStatement(sql)) {
            ps.setString(1, username);
            ps.setString(2, passwordHash);
            if (riotId == null) ps.setNull(3, java.sql.Types.VARCHAR); else ps.setString(3, riotId);
            try (ResultSet rs = ps.executeQuery()) {
                rs.next();
                long id = rs.getLong(1);
                try (PreparedStatement ps2 = con.prepareStatement("INSERT INTO player_stats(user_id) VALUES(?) ON CONFLICT DO NOTHING")) {
                    ps2.setLong(1, id); ps2.executeUpdate();
                }
                return id;
            }
        } catch (Exception e) { throw new RuntimeException(e); }
    }

    public User findByUsername(String username) {
        String sql = "SELECT id,username,password_hash,role,riot_id,enabled,failed_logins,locked_until FROM users WHERE lower(username)=lower(?)";
        try (Connection con = Db.connection(); PreparedStatement ps = con.prepareStatement(sql)) {
            ps.setString(1, username);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) return null;
                User u = new User();
                u.id = rs.getLong("id"); u.username = rs.getString("username"); u.passwordHash = rs.getString("password_hash");
                u.role = rs.getString("role"); u.riotId = rs.getString("riot_id"); u.enabled = rs.getBoolean("enabled");
                u.failedLogins = rs.getInt("failed_logins");
                Timestamp locked = rs.getTimestamp("locked_until");
                u.lockedUntil = locked == null ? null : locked.toInstant().atOffset(java.time.ZoneOffset.UTC);
                return u;
            }
        } catch (Exception e) { throw new RuntimeException(e); }
    }

    public User findById(long id) {
        String sql = "SELECT id,username,password_hash,role,riot_id,enabled,failed_logins,locked_until FROM users WHERE id=?";
        try (Connection con = Db.connection(); PreparedStatement ps = con.prepareStatement(sql)) {
            ps.setLong(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) return null;
                User u = new User();
                u.id = rs.getLong("id"); u.username = rs.getString("username"); u.passwordHash = rs.getString("password_hash");
                u.role = rs.getString("role"); u.riotId = rs.getString("riot_id"); u.enabled = rs.getBoolean("enabled");
                u.failedLogins = rs.getInt("failed_logins");
                Timestamp locked = rs.getTimestamp("locked_until");
                u.lockedUntil = locked == null ? null : locked.toInstant().atOffset(java.time.ZoneOffset.UTC);
                return u;
            }
        } catch (Exception e) { throw new RuntimeException(e); }
    }

    public void resetFailures(long id) {
        try (Connection con = Db.connection();
             PreparedStatement ps = con.prepareStatement("UPDATE users SET failed_logins=0,locked_until=NULL,last_login_at=now() WHERE id=?")) {
            ps.setLong(1, id); ps.executeUpdate();
        } catch (Exception e) { throw new RuntimeException(e); }
    }

    public void recordFailure(long id) {
        try (Connection con = Db.connection();
             PreparedStatement ps = con.prepareStatement("UPDATE users SET failed_logins=failed_logins+1, locked_until=CASE WHEN failed_logins+1>=5 THEN now()+interval '15 minutes' ELSE locked_until END WHERE id=?")) {
            ps.setLong(1, id); ps.executeUpdate();
        } catch (Exception e) { throw new RuntimeException(e); }
    }

    public void updatePassword(long id, String hash) {
        try (Connection con = Db.connection();
             PreparedStatement ps = con.prepareStatement("UPDATE users SET password_hash=? WHERE id=?")) {
            ps.setString(1, hash); ps.setLong(2, id); ps.executeUpdate();
        } catch (Exception e) { throw new RuntimeException(e); }
    }
}
