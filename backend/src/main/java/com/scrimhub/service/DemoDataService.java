package com.scrimhub.service;

import com.scrimhub.util.Db;
import com.scrimhub.util.PasswordHasher;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

public class DemoDataService {
    private static final String[][] CHAMPIONS_2026_TEAMS = {
            {"LOUD", "LOUD"},
            {"Team Vitality", "VIT"},
            {"100 Thieves", "100T"},
            {"G2 Esports", "G2"},
            {"NRG", "NRG"},
            {"T1", "T1"},
            {"Nongshim RedForce", "NS"},
            {"Paper Rex", "PRX"},
            {"FUT Esports", "FUT"},
            {"Global Esports", "GE"},
            {"Team Liquid", "TL"},
            {"Karmine Corp", "KC"},
            {"JD Gaming", "JDG"},
            {"EDward Gaming", "EDG"},
            {"TYLOO", "TYL"},
            {"Xi Lai Gaming", "XLG"}
    };

    public Map<String,Object> syncChampions2026Teams(long adminId, String ip) {
        try (Connection con = Db.connection()) {
            con.setAutoCommit(false);
            try {
                if (!isEnabledAdmin(con, adminId)) throw new Forbidden();
                List<TeamRecord> existing = loadTeamsForUpdate(con);
                if (existing.size() > CHAMPIONS_2026_TEAMS.length) throw new TooManyTeams();

                int[] targets = assignTargets(existing);
                for (TeamRecord team : existing) {
                    try (PreparedStatement ps = con.prepareStatement("UPDATE teams SET name=? WHERE id=?")) {
                        ps.setString(1, "c26_" + team.id + "_" + UUID.randomUUID().toString().substring(0, 4));
                        ps.setLong(2, team.id);
                        ps.executeUpdate();
                    }
                }

                String demoPasswordHash = null;
                int added = 0;
                int modified = 0;
                int alreadyMatched = 0;
                for (int i = 0; i < existing.size(); i++) {
                    TeamRecord team = existing.get(i);
                    String[] target = CHAMPIONS_2026_TEAMS[targets[i]];
                    if (team.name.equals(target[0]) && team.tag.equalsIgnoreCase(target[1])) alreadyMatched++;
                    else modified++;
                    try (PreparedStatement ps = con.prepareStatement("UPDATE teams SET name=?,tag=? WHERE id=?")) {
                        ps.setString(1, target[0]);
                        ps.setString(2, target[1]);
                        ps.setLong(3, team.id);
                        ps.executeUpdate();
                    }
                }

                for (int i = 0; i < CHAMPIONS_2026_TEAMS.length; i++) {
                    if (isAssigned(targets, i)) continue;
                    if (demoPasswordHash == null) demoPasswordHash = PasswordHasher.hash(UUID.randomUUID().toString());
                    String[] team = CHAMPIONS_2026_TEAMS[i];
                    long captainId = createDisabledDemoCaptain(con, team[1], demoPasswordHash);
                    long teamId = createTeam(con, team[0], team[1], captainId);
                    addTeamStats(con, teamId);
                    added++;
                }

                if (added > 0 || modified > 0) {
                    String detail = "Champions 2026 roster: " + added + " added, " + modified + " existing teams updated";
                    try (PreparedStatement ps = con.prepareStatement(
                            "INSERT INTO audit_log(user_id,action,entity,detail,ip) VALUES(?,'ADMIN_CHAMPIONS_2026_SYNC','teams',?,?)")) {
                        ps.setLong(1, adminId); ps.setString(2, detail); ps.setString(3, ip); ps.executeUpdate();
                    }
                }
                con.commit();
                Map<String,Object> result = new LinkedHashMap<>();
                result.put("total", CHAMPIONS_2026_TEAMS.length);
                result.put("added", added);
                result.put("modified", modified);
                result.put("alreadyMatched", alreadyMatched);
                result.put("message", added == 0 && modified == 0
                        ? "All 16 Champions 2026 teams are already set."
                        : "Set the team directory to the 16 Champions 2026 teams.");
                return result;
            } catch (Exception e) {
                con.rollback();
                if (e instanceof RuntimeException) throw (RuntimeException)e;
                throw new RuntimeException(e);
            }
        } catch (SQLException e) {
            throw new RuntimeException(e);
        }
    }

    private boolean isEnabledAdmin(Connection con, long userId) throws SQLException {
        try (PreparedStatement ps = con.prepareStatement("SELECT 1 FROM users WHERE id=? AND role='ADMIN' AND enabled=true")) {
            ps.setLong(1, userId);
            try (ResultSet rs = ps.executeQuery()) { return rs.next(); }
        }
    }

    private List<TeamRecord> loadTeamsForUpdate(Connection con) throws SQLException {
        List<TeamRecord> teams = new ArrayList<>();
        try (PreparedStatement ps = con.prepareStatement("SELECT id,name,tag FROM teams ORDER BY id FOR UPDATE");
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) teams.add(new TeamRecord(rs.getLong("id"), rs.getString("name"), rs.getString("tag")));
        }
        return teams;
    }

    private int[] assignTargets(List<TeamRecord> teams) {
        int[] targets = new int[teams.size()];
        java.util.Arrays.fill(targets, -1);
        boolean[] assigned = new boolean[CHAMPIONS_2026_TEAMS.length];
        for (int i = 0; i < teams.size(); i++) {
            TeamRecord team = teams.get(i);
            for (int target = 0; target < CHAMPIONS_2026_TEAMS.length; target++) {
                if (!assigned[target] && (team.name.equalsIgnoreCase(CHAMPIONS_2026_TEAMS[target][0])
                        || team.tag.equalsIgnoreCase(CHAMPIONS_2026_TEAMS[target][1]))) {
                    targets[i] = target;
                    assigned[target] = true;
                    break;
                }
            }
        }
        for (int i = 0; i < teams.size(); i++) {
            if (targets[i] >= 0) continue;
            for (int target = 0; target < assigned.length; target++) {
                if (!assigned[target]) {
                    targets[i] = target;
                    assigned[target] = true;
                    break;
                }
            }
        }
        return targets;
    }

    private boolean isAssigned(int[] targets, int target) {
        for (int assigned : targets) if (assigned == target) return true;
        return false;
    }

    private long createDisabledDemoCaptain(Connection con, String tag, String passwordHash) throws SQLException {
        String username = "demo_" + tag.toLowerCase(Locale.ROOT) + "_" + UUID.randomUUID().toString().replace("-", "").substring(0, 6);
        try (PreparedStatement ps = con.prepareStatement(
                "INSERT INTO users(username,password_hash,role,riot_id,enabled) VALUES(?,?,'PLAYER','DEMO',false) RETURNING id")) {
            ps.setString(1, username); ps.setString(2, passwordHash);
            try (ResultSet rs = ps.executeQuery()) {
                rs.next();
                long userId = rs.getLong(1);
                try (PreparedStatement stats = con.prepareStatement("INSERT INTO player_stats(user_id) VALUES(?)")) {
                    stats.setLong(1, userId); stats.executeUpdate();
                }
                return userId;
            }
        }
    }

    private long createTeam(Connection con, String name, String tag, long captainId) throws SQLException {
        String joinCode = UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase(Locale.ROOT);
        try (PreparedStatement ps = con.prepareStatement(
                "INSERT INTO teams(name,tag,captain_id,join_code) VALUES(?,?,?,?) RETURNING id")) {
            ps.setString(1, name); ps.setString(2, tag); ps.setLong(3, captainId); ps.setString(4, joinCode);
            try (ResultSet rs = ps.executeQuery()) {
                rs.next();
                long teamId = rs.getLong(1);
                try (PreparedStatement member = con.prepareStatement("INSERT INTO team_members(team_id,user_id) VALUES(?,?)")) {
                    member.setLong(1, teamId); member.setLong(2, captainId); member.executeUpdate();
                }
                return teamId;
            }
        }
    }

    private void addTeamStats(Connection con, long teamId) throws SQLException {
        try (PreparedStatement ps = con.prepareStatement("INSERT INTO team_stats(team_id) VALUES(?)")) {
            ps.setLong(1, teamId); ps.executeUpdate();
        }
    }

    private static class TeamRecord {
        final long id;
        final String name;
        final String tag;
        TeamRecord(long id, String name, String tag) { this.id = id; this.name = name; this.tag = tag; }
    }

    public static class Forbidden extends RuntimeException {}
    public static class TooManyTeams extends RuntimeException {}
}
