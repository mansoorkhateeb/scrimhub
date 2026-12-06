package com.scrimhub.service;

import com.scrimhub.dao.TeamDao;
import com.scrimhub.util.Db;
import java.sql.*;
import java.time.Instant;
import java.util.*;

public class TournamentService {
    private final TeamDao teams = new TeamDao();

    public long create(long organizerId, String name, int capacity, String format, boolean reset, String ip) {
        if (name == null || name.trim().length() < 3 || name.trim().length() > 80) throw new IllegalArgumentException("Tournament name must be 3 to 80 characters");
        if (capacity < 2 || capacity > 100) throw new IllegalArgumentException("Team capacity must be between 2 and 64");
        SeriesRules.winsRequired(format);
        try (Connection con = Db.connection(); PreparedStatement ps = con.prepareStatement(
                "INSERT INTO tournaments(name,organizer_id,team_capacity,series_format,grand_final_reset) VALUES(?,?,?,?,?) RETURNING id")) {
            ps.setString(1, name.trim()); ps.setLong(2, organizerId); ps.setInt(3, capacity); ps.setString(4, format); ps.setBoolean(5, reset);
            try (ResultSet rs = ps.executeQuery()) { rs.next(); long id = rs.getLong(1); audit(con, organizerId, "TOURNAMENT_CREATE", id, ip, "Tournament created"); return id; }
        } catch (SQLException e) { throw new RuntimeException(e); }
    }

    public void updateSettings(long userId, long tournamentId, String name, int capacity, String format, boolean reset, String ip) {
        if (name == null || name.trim().length() < 3 || name.trim().length() > 80) throw new IllegalArgumentException("Tournament name must be 3 to 80 characters");
        try (Connection con = Db.connection()) {
            con.setAutoCommit(false);
            try {
                Tournament tournament = lockTournament(con, tournamentId);
                requireOrganizer(tournament, userId);
                if ("REGISTRATION".equals(tournament.status)) {
                    if (capacity < 2 || capacity > 64) throw new IllegalArgumentException("Team capacity must be between 2 and 64");
                    SeriesRules.winsRequired(format);
                    try (PreparedStatement ps = con.prepareStatement("SELECT count(*) FROM tournament_teams WHERE tournament_id=?")) {
                        ps.setLong(1, tournamentId);
                        try (ResultSet rs = ps.executeQuery()) {
                            rs.next();
                            if (capacity < rs.getInt(1)) throw new Conflict("Capacity cannot be lower than the number of registered teams");
                        }
                    }
                    try (PreparedStatement ps = con.prepareStatement("UPDATE tournaments SET name=?,team_capacity=?,series_format=?,grand_final_reset=? WHERE id=?")) {
                        ps.setString(1, name.trim()); ps.setInt(2, capacity); ps.setString(3, format); ps.setBoolean(4, reset); ps.setLong(5, tournamentId); ps.executeUpdate();
                    }
                } else {
                    try (PreparedStatement ps = con.prepareStatement("UPDATE tournaments SET name=? WHERE id=?")) {
                        ps.setString(1, name.trim()); ps.setLong(2, tournamentId); ps.executeUpdate();
                    }
                }
                audit(con, userId, "TOURNAMENT_UPDATE", tournamentId, ip, "Tournament settings updated");
                con.commit();
            } catch (Exception e) {
                con.rollback();
                if (e instanceof RuntimeException) throw (RuntimeException)e;
                throw new RuntimeException(e);
            }
        } catch (SQLException e) { throw new RuntimeException(e); }
    }

    public void addTeamsAsAdmin(long userId, long tournamentId, List<Long> teamIds, String ip) {
        if (teamIds == null || teamIds.isEmpty()) throw new IllegalArgumentException("Select at least one team");
        Set<Long> uniqueIds = new LinkedHashSet<>(teamIds);
        if (uniqueIds.size() != teamIds.size() || uniqueIds.stream().anyMatch(id -> id == null || id <= 0)) {
            throw new IllegalArgumentException("Team selections must be unique valid IDs");
        }
        try (Connection con = Db.connection()) {
            con.setAutoCommit(false);
            try {
                Tournament tournament = lockTournament(con, tournamentId);
                if (!isAdmin(userId)) throw new Forbidden();
                if (!"REGISTRATION".equals(tournament.status)) throw new Conflict("Teams can only be added while registration is open");

                int capacity;
                try (PreparedStatement ps = con.prepareStatement("SELECT team_capacity FROM tournaments WHERE id=?")) {
                    ps.setLong(1, tournamentId);
                    try (ResultSet rs = ps.executeQuery()) { rs.next(); capacity = rs.getInt(1); }
                }
                int registered;
                try (PreparedStatement ps = con.prepareStatement("SELECT count(*) FROM tournament_teams WHERE tournament_id=?")) {
                    ps.setLong(1, tournamentId);
                    try (ResultSet rs = ps.executeQuery()) { rs.next(); registered = rs.getInt(1); }
                }
                if (uniqueIds.size() > capacity - registered) throw new Conflict("Selected teams exceed the remaining tournament capacity");

                List<String> addedIds = new ArrayList<>();
                for (Long teamId : uniqueIds) {
                    String teamName;
                    try (PreparedStatement ps = con.prepareStatement("SELECT name FROM teams WHERE id=?")) {
                        ps.setLong(1, teamId);
                        try (ResultSet rs = ps.executeQuery()) {
                            if (!rs.next()) throw new NotFound();
                            teamName = rs.getString("name");
                        }
                    }
                    try (PreparedStatement ps = con.prepareStatement("SELECT 1 FROM tournament_teams WHERE tournament_id=? AND team_id=?")) {
                        ps.setLong(1, tournamentId); ps.setLong(2, teamId);
                        try (ResultSet rs = ps.executeQuery()) {
                            if (rs.next()) throw new Conflict(teamName + " is already registered");
                        }
                    }
                    try (PreparedStatement ps = con.prepareStatement("INSERT INTO tournament_teams(tournament_id,team_id) VALUES(?,?)")) {
                        ps.setLong(1, tournamentId); ps.setLong(2, teamId); ps.executeUpdate();
                    }
                    addedIds.add(String.valueOf(teamId));
                }
                audit(con, userId, "ADMIN_TOURNAMENT_ADD_TEAMS", tournamentId, ip, "Admin added team IDs " + String.join(",", addedIds));
                con.commit();
            } catch (Exception e) {
                con.rollback();
                if (e instanceof RuntimeException) throw (RuntimeException)e;
                throw new RuntimeException(e);
            }
        } catch (SQLException e) {
            if ("23505".equals(e.getSQLState())) throw new Conflict("One or more teams are already registered");
            throw new RuntimeException(e);
        }
    }

    public void register(long userId, long tournamentId, long teamId, String ip) {
        if (!teams.isCaptain(teamId, userId)) throw new Forbidden();
        try (Connection con = Db.connection()) {
            con.setAutoCommit(false);
            try {
                int capacity;
                try (PreparedStatement ps = con.prepareStatement("SELECT team_capacity,status FROM tournaments WHERE id=? FOR UPDATE")) {
                    ps.setLong(1, tournamentId);
                    try (ResultSet rs = ps.executeQuery()) {
                        if (!rs.next()) throw new NotFound();
                        capacity = rs.getInt(1);
                        if (!"REGISTRATION".equals(rs.getString(2))) throw new Conflict("Registration is closed");
                    }
                }
                try (PreparedStatement ps = con.prepareStatement("SELECT count(*) FROM tournament_teams WHERE tournament_id=?")) {
                    ps.setLong(1, tournamentId); try (ResultSet rs = ps.executeQuery()) { rs.next(); if (rs.getInt(1) >= capacity) throw new Conflict("Tournament is full"); }
                }
                try (PreparedStatement ps = con.prepareStatement("INSERT INTO tournament_teams(tournament_id,team_id) VALUES(?,?)")) {
                    ps.setLong(1, tournamentId); ps.setLong(2, teamId); ps.executeUpdate();
                }
                audit(con, userId, "TOURNAMENT_REGISTER", tournamentId, ip, "Team " + teamId + " registered");
                con.commit();
            } catch (Exception e) { con.rollback(); if (e instanceof RuntimeException) throw (RuntimeException)e; throw new RuntimeException(e); }
        } catch (SQLException e) { if ("23505".equals(e.getSQLState())) throw new Conflict("Team is already registered"); throw new RuntimeException(e); }
    }

    public void seed(long userId, long tournamentId, String mode, List<Long> requestedOrder, String ip) {
        try (Connection con = Db.connection()) {
            con.setAutoCommit(false);
            try {
                Tournament tournament = lockTournament(con, tournamentId);
                requireOrganizer(tournament, userId);
                if (!"REGISTRATION".equals(tournament.status)) throw new Conflict("Tournament has already been seeded");
                List<Long> registered = new ArrayList<>();
                try (PreparedStatement ps = con.prepareStatement("SELECT team_id FROM tournament_teams WHERE tournament_id=? ORDER BY registered_at,team_id")) {
                    ps.setLong(1, tournamentId); try (ResultSet rs = ps.executeQuery()) { while (rs.next()) registered.add(rs.getLong(1)); }
                }
                if (registered.size() < 2) throw new Conflict("At least two registered teams are required");
                List<Long> order = new ArrayList<>(registered);
                if ("RANDOM".equalsIgnoreCase(mode)) Collections.shuffle(order, new Random());
                else if ("MANUAL".equalsIgnoreCase(mode)) {
                    if (requestedOrder == null || requestedOrder.size() != registered.size() || new HashSet<>(requestedOrder).size() != registered.size() || !new HashSet<>(requestedOrder).equals(new HashSet<>(registered))) {
                        throw new IllegalArgumentException("Manual seeding must include every registered team exactly once");
                    }
                    order = new ArrayList<>(requestedOrder);
                } else throw new IllegalArgumentException("Seed mode must be MANUAL or RANDOM");

                for (int i = 0; i < order.size(); i++) {
                    try (PreparedStatement ps = con.prepareStatement("UPDATE tournament_teams SET seed_number=? WHERE tournament_id=? AND team_id=?")) {
                        ps.setInt(1, i + 1); ps.setLong(2, tournamentId); ps.setLong(3, order.get(i)); ps.executeUpdate();
                    }
                }
                List<BracketEngine.Node> bracket = BracketEngine.build(order, tournament.reset);
                Map<String, Long> ids = new LinkedHashMap<>();
                for (BracketEngine.Node node : bracket) {
                    try (PreparedStatement ps = con.prepareStatement(
                            "INSERT INTO tournament_matches(tournament_id,bracket_type,round_number,match_number,team_a_id,team_b_id,winner_team_id,status,reset_final) VALUES(?,?,?,?,?,?,?,?,?) RETURNING id")) {
                        ps.setLong(1, tournamentId); ps.setString(2, node.bracketType); ps.setInt(3, node.round); ps.setInt(4, node.number);
                        nullableLong(ps, 5, node.teamA); nullableLong(ps, 6, node.teamB); nullableLong(ps, 7, node.winner);
                        ps.setString(8, node.status); ps.setBoolean(9, "GRAND_FINAL_RESET".equals(node.bracketType));
                        try (ResultSet rs = ps.executeQuery()) { rs.next(); ids.put(node.key, rs.getLong(1)); }
                    }
                }
                for (BracketEngine.Node node : bracket) {
                    try (PreparedStatement ps = con.prepareStatement("UPDATE tournament_matches SET winner_next_match_id=?,winner_next_slot=?,loser_next_match_id=?,loser_next_slot=? WHERE id=?")) {
                        nullableLong(ps, 1, node.winnerNext == null ? null : ids.get(node.winnerNext));
                        if (node.winnerNext == null) ps.setNull(2, Types.SMALLINT); else ps.setInt(2, node.winnerSlot);
                        nullableLong(ps, 3, node.loserNext == null ? null : ids.get(node.loserNext));
                        if (node.loserNext == null) ps.setNull(4, Types.SMALLINT); else ps.setInt(4, node.loserSlot);
                        ps.setLong(5, ids.get(node.key)); ps.executeUpdate();
                    }
                }
                try (PreparedStatement ps = con.prepareStatement("UPDATE tournaments SET status='SEEDED' WHERE id=?")) { ps.setLong(1, tournamentId); ps.executeUpdate(); }
                audit(con, userId, "TOURNAMENT_SEED", tournamentId, ip, "Tournament seeded using " + mode.toUpperCase(Locale.ROOT));
                con.commit();
            } catch (Exception e) { con.rollback(); if (e instanceof RuntimeException) throw (RuntimeException)e; throw new RuntimeException(e); }
        } catch (SQLException e) { throw new RuntimeException(e); }
    }

    public void schedule(long userId, long tournamentId, long matchId, String time, String ip) {
        Instant instant;
        try { instant = Instant.parse(time); } catch (Exception e) { throw new IllegalArgumentException("Match time must be an ISO-8601 timestamp"); }
        try (Connection con = Db.connection()) {
            con.setAutoCommit(false);
            try {
                Tournament tournament = lockTournament(con, tournamentId);
                requireOrganizer(tournament, userId);
                Long teamA, teamB, scrimId;
                String bracketType, status;
                try (PreparedStatement ps = con.prepareStatement("SELECT team_a_id,team_b_id,scrim_id,bracket_type,status FROM tournament_matches WHERE id=? AND tournament_id=? FOR UPDATE")) {
                    ps.setLong(1, matchId); ps.setLong(2, tournamentId);
                    try (ResultSet rs = ps.executeQuery()) {
                        if (!rs.next()) throw new NotFound();
                        teamA = nullable(rs, 1); teamB = nullable(rs, 2); scrimId = nullable(rs, 3); bracketType = rs.getString(4); status = rs.getString(5);
                    }
                }
                if ("COMPLETED".equals(status) || "BYE".equals(status)) throw new Conflict("This bracket match cannot be scheduled");
                if (teamA == null || teamB == null) throw new Conflict("Both teams must be determined before scheduling");
                Timestamp timestamp = Timestamp.from(instant);
                if (scrimId == null) {
                    long newScrim;
                    try (PreparedStatement ps = con.prepareStatement(
                            "INSERT INTO scrims(team_a_id,team_b_id,proposed_by,scheduled_at,notes,status,series_format,tournament_id) VALUES(?,?,?,?,?,'ACCEPTED',?,?) RETURNING id")) {
                        ps.setLong(1, teamA); ps.setLong(2, teamB); ps.setLong(3, tournament.organizerId); ps.setTimestamp(4, timestamp);
                        ps.setString(5, tournament.name + " / " + bracketType); ps.setString(6, tournament.format); ps.setLong(7, tournamentId);
                        try (ResultSet rs = ps.executeQuery()) { rs.next(); newScrim = rs.getLong(1); }
                    }
                    try (PreparedStatement ps = con.prepareStatement("UPDATE tournament_matches SET scrim_id=?,scheduled_at=?,status='SCHEDULED' WHERE id=?")) {
                        ps.setLong(1, newScrim); ps.setTimestamp(2, timestamp); ps.setLong(3, matchId); ps.executeUpdate();
                    }
                } else {
                    try (PreparedStatement ps = con.prepareStatement("UPDATE scrims SET scheduled_at=? WHERE id=? AND status='ACCEPTED'")) {
                        ps.setTimestamp(1, timestamp); ps.setLong(2, scrimId);
                        if (ps.executeUpdate() != 1) throw new Conflict("Only unfinished matches can be rescheduled");
                    }
                    try (PreparedStatement ps = con.prepareStatement("UPDATE tournament_matches SET scheduled_at=?,status=CASE WHEN status='IN_PROGRESS' THEN status ELSE 'SCHEDULED' END WHERE id=?")) {
                        ps.setTimestamp(1, timestamp); ps.setLong(2, matchId); ps.executeUpdate();
                    }
                }
                audit(con, userId, "TOURNAMENT_SCHEDULE", matchId, ip, "Tournament match scheduled or rescheduled");
                con.commit();
            } catch (Exception e) { con.rollback(); if (e instanceof RuntimeException) throw (RuntimeException)e; throw new RuntimeException(e); }
        } catch (SQLException e) { throw new RuntimeException(e); }
    }

    public Map<String,Object> get(long tournamentId) {
        try (Connection con = Db.connection()) {
            Map<String,Object> result = new LinkedHashMap<>();
            try (PreparedStatement ps = con.prepareStatement("SELECT t.*,u.username organizer FROM tournaments t JOIN users u ON u.id=t.organizer_id WHERE t.id=?")) {
                ps.setLong(1, tournamentId);
                try (ResultSet rs = ps.executeQuery()) {
                    if (!rs.next()) throw new NotFound();
                    result.put("id", rs.getLong("id")); result.put("name", rs.getString("name")); result.put("organizerId", rs.getLong("organizer_id"));
                    result.put("organizer", rs.getString("organizer")); result.put("teamCapacity", rs.getInt("team_capacity")); result.put("seriesFormat", rs.getString("series_format"));
                    result.put("grandFinalReset", rs.getBoolean("grand_final_reset")); result.put("status", rs.getString("status"));
                }
            }
            List<Map<String,Object>> registered = new ArrayList<>();
            try (PreparedStatement ps = con.prepareStatement("SELECT t.id,t.name,t.tag,tt.seed_number FROM tournament_teams tt JOIN teams t ON t.id=tt.team_id WHERE tt.tournament_id=? ORDER BY tt.seed_number NULLS LAST,tt.registered_at")) {
                ps.setLong(1, tournamentId); try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) { Map<String,Object> team = new LinkedHashMap<>(); team.put("id", rs.getLong("id")); team.put("name", rs.getString("name")); team.put("tag", rs.getString("tag")); team.put("seed", (Integer)rs.getObject("seed_number")); registered.add(team); }
                }
            }
            result.put("teams", registered);
            List<Map<String,Object>> matches = new ArrayList<>();
            String sql = "SELECT tm.*,ta.name team_a_name,tb.name team_b_name,s.scheduled_at scrim_time FROM tournament_matches tm LEFT JOIN teams ta ON ta.id=tm.team_a_id LEFT JOIN teams tb ON tb.id=tm.team_b_id LEFT JOIN scrims s ON s.id=tm.scrim_id WHERE tm.tournament_id=? ORDER BY CASE tm.bracket_type WHEN 'WINNERS' THEN 1 WHEN 'LOSERS' THEN 2 WHEN 'GRAND_FINAL' THEN 3 ELSE 4 END,tm.round_number,tm.match_number";
            try (PreparedStatement ps = con.prepareStatement(sql)) {
                ps.setLong(1, tournamentId); try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) {
                        Map<String,Object> match = new LinkedHashMap<>();
                        match.put("id", rs.getLong("id")); match.put("bracketType", rs.getString("bracket_type")); match.put("round", rs.getInt("round_number"));
                        match.put("number", rs.getInt("match_number")); match.put("teamAId", nullable(rs, "team_a_id")); match.put("teamBId", nullable(rs, "team_b_id"));
                        match.put("teamAName", rs.getString("team_a_name")); match.put("teamBName", rs.getString("team_b_name"));
                        match.put("winnerTeamId", nullable(rs, "winner_team_id")); match.put("status", rs.getString("status"));
                        match.put("winnerNextMatchId", nullable(rs, "winner_next_match_id")); match.put("winnerNextSlot", rs.getObject("winner_next_slot"));
                        match.put("loserNextMatchId", nullable(rs, "loser_next_match_id")); match.put("loserNextSlot", rs.getObject("loser_next_slot"));
                        match.put("scheduledAt", rs.getTimestamp("scheduled_at") == null ? null : rs.getTimestamp("scheduled_at").toInstant().toString());
                        match.put("scrimId", nullable(rs, "scrim_id")); match.put("resetFinal", rs.getBoolean("reset_final")); matches.add(match);
                    }
                }
            }
            result.put("matches", matches);
            return result;
        } catch (SQLException e) { throw new RuntimeException(e); }
    }

    public List<Map<String,Object>> list() {
        List<Map<String,Object>> rows = new ArrayList<>();
        String sql = "SELECT t.id,t.name,t.organizer_id,u.username organizer,t.team_capacity,t.series_format,t.status,t.grand_final_reset,"
                + "(SELECT count(*) FROM tournament_teams tt WHERE tt.tournament_id=t.id) registered_teams,"
                + "(SELECT count(*) FROM tournament_matches tm WHERE tm.tournament_id=t.id AND tm.status<>'BYE') match_count,"
                + "(SELECT count(*) FROM tournament_matches tm WHERE tm.tournament_id=t.id AND tm.status='COMPLETED') completed_matches,"
                + "(SELECT count(*) FROM tournament_matches tm WHERE tm.tournament_id=t.id AND tm.status='PENDING' AND tm.team_a_id IS NOT NULL AND tm.team_b_id IS NOT NULL) unscheduled_matches,"
                + "(SELECT min(tm.scheduled_at) FROM tournament_matches tm WHERE tm.tournament_id=t.id AND tm.status IN ('SCHEDULED','IN_PROGRESS')) next_match_at "
                + "FROM tournaments t JOIN users u ON u.id=t.organizer_id ORDER BY t.created_at DESC";
        try (Connection con = Db.connection(); PreparedStatement ps = con.prepareStatement(sql); ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                Map<String,Object> row = new LinkedHashMap<>();
                row.put("id",rs.getLong("id")); row.put("name",rs.getString("name")); row.put("teamCapacity",rs.getInt("team_capacity"));
                row.put("seriesFormat",rs.getString("series_format")); row.put("status",rs.getString("status")); row.put("grandFinalReset",rs.getBoolean("grand_final_reset"));
                row.put("organizerId",rs.getLong("organizer_id")); row.put("organizer",rs.getString("organizer"));
                row.put("registeredTeams",rs.getInt("registered_teams")); row.put("matchCount",rs.getInt("match_count"));
                row.put("completedMatches",rs.getInt("completed_matches")); row.put("unscheduledMatches",rs.getInt("unscheduled_matches"));
                Timestamp next = rs.getTimestamp("next_match_at");
                row.put("nextMatchAt", next == null ? null : next.toInstant().toString());
                rows.add(row);
            }
            return rows;
        } catch (SQLException e) { throw new RuntimeException(e); }
    }

    public List<Map<String,Object>> listForAdmin() {
        List<Map<String,Object>> rows = new ArrayList<>();
        String sql = "SELECT t.id,t.name,t.organizer_id,u.username organizer,t.team_capacity,t.series_format,t.status,t.grand_final_reset,t.created_at,"
                + "(SELECT count(*) FROM tournament_teams tt WHERE tt.tournament_id=t.id) registered_teams,"
                + "(SELECT count(*) FROM tournament_matches tm WHERE tm.tournament_id=t.id) match_count "
                + "FROM tournaments t JOIN users u ON u.id=t.organizer_id ORDER BY t.created_at DESC";
        try (Connection con = Db.connection(); PreparedStatement ps = con.prepareStatement(sql); ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                Map<String,Object> row = new LinkedHashMap<>();
                row.put("id",rs.getLong("id")); row.put("name",rs.getString("name")); row.put("organizerId",rs.getLong("organizer_id"));
                row.put("organizer",rs.getString("organizer")); row.put("teamCapacity",rs.getInt("team_capacity"));
                row.put("seriesFormat",rs.getString("series_format")); row.put("status",rs.getString("status"));
                row.put("grandFinalReset",rs.getBoolean("grand_final_reset")); row.put("registeredTeams",rs.getInt("registered_teams"));
                row.put("matchCount",rs.getInt("match_count")); row.put("createdAt",rs.getTimestamp("created_at").toInstant().toString());
                rows.add(row);
            }
            return rows;
        } catch (SQLException e) { throw new RuntimeException(e); }
    }

    public static void advanceAfterSeries(Connection con, long scrimId, long winnerId, long loserId, long userId, String ip) throws SQLException {
        long matchId, tournamentId; Long teamA, teamB, winnerNext, loserNext; int winnerSlot, loserSlot; String type;
        try (PreparedStatement ps = con.prepareStatement("SELECT id,tournament_id,team_a_id,team_b_id,winner_next_match_id,winner_next_slot,loser_next_match_id,loser_next_slot,bracket_type FROM tournament_matches WHERE scrim_id=? FOR UPDATE")) {
            ps.setLong(1,scrimId); try(ResultSet rs=ps.executeQuery()) {
                if (!rs.next()) return;
                matchId=rs.getLong(1); tournamentId=rs.getLong(2); teamA=nullable(rs,3); teamB=nullable(rs,4);
                winnerNext=nullable(rs,5); winnerSlot=rs.getInt(6); loserNext=nullable(rs,7); loserSlot=rs.getInt(8); type=rs.getString(9);
            }
        }
        if ((teamA == null || winnerId != teamA) && (teamB == null || winnerId != teamB)) throw new SQLException("Series winner is not in the tournament match");
        try (PreparedStatement ps=con.prepareStatement("UPDATE tournament_matches SET winner_team_id=?,status='COMPLETED' WHERE id=?")) { ps.setLong(1,winnerId); ps.setLong(2,matchId); ps.executeUpdate(); }
        if ("GRAND_FINAL".equals(type)) {
            BracketEngine.FinalOutcome outcome=BracketEngine.finalOutcome(winnerNext!=null,winnerId,teamA,teamB);
            Long resetId = null;
            try (PreparedStatement ps=con.prepareStatement("SELECT id FROM tournament_matches WHERE tournament_id=? AND bracket_type='GRAND_FINAL_RESET' FOR UPDATE")) {
                ps.setLong(1,tournamentId); try(ResultSet rs=ps.executeQuery()){if(rs.next())resetId=rs.getLong(1);}
            }
            if (resetId != null && outcome.resetRequired) {
                try (PreparedStatement ps=con.prepareStatement("UPDATE tournament_matches SET team_a_id=?,team_b_id=? WHERE id=?")) { ps.setLong(1,teamA); ps.setLong(2,teamB); ps.setLong(3,resetId); ps.executeUpdate(); }
            } else {
                if (resetId != null) try (PreparedStatement ps=con.prepareStatement("UPDATE tournament_matches SET status='BYE',winner_team_id=? WHERE id=?")) { ps.setLong(1,outcome.championTeamId); ps.setLong(2,resetId); ps.executeUpdate(); }
                completeTournament(con,tournamentId);
            }
            return;
        }
        if ("GRAND_FINAL_RESET".equals(type)) {
            completeTournament(con,tournamentId);
            return;
        }
        if (winnerNext != null) placeTeam(con,winnerNext,winnerSlot,winnerId);
        if (loserNext != null) placeTeam(con,loserNext,loserSlot,loserId);
        audit(con,userId,"TOURNAMENT_ADVANCE",tournamentId,ip,"Tournament bracket advanced after series result");
    }

    private static void placeTeam(Connection con,long matchId,int slot,long teamId)throws SQLException{
        String column=slot==0?"team_a_id":"team_b_id";
        try(PreparedStatement ps=con.prepareStatement("UPDATE tournament_matches SET "+column+"=?,status=CASE WHEN team_a_id IS NOT NULL AND team_b_id IS NOT NULL THEN 'PENDING' ELSE status END WHERE id=? AND status NOT IN ('COMPLETED','BYE')")){
            ps.setLong(1,teamId);ps.setLong(2,matchId);if(ps.executeUpdate()!=1)throw new SQLException("Bracket destination is no longer available");
        }
    }
    private static void completeTournament(Connection con,long tournamentId)throws SQLException{
        try(PreparedStatement ps=con.prepareStatement("UPDATE tournaments SET status='COMPLETED' WHERE id=?")){ps.setLong(1,tournamentId);ps.executeUpdate();}
    }
    private Tournament lockTournament(Connection con,long id)throws SQLException{
        try(PreparedStatement ps=con.prepareStatement("SELECT organizer_id,name,series_format,grand_final_reset,status FROM tournaments WHERE id=? FOR UPDATE")){
            ps.setLong(1,id);try(ResultSet rs=ps.executeQuery()){if(!rs.next())throw new NotFound();return new Tournament(rs.getLong(1),rs.getString(2),rs.getString(3),rs.getBoolean(4),rs.getString(5));}
        }
    }
    private void requireOrganizer(Tournament t,long userId){
        if(t.organizerId!=userId&&!isAdmin(userId))throw new Forbidden();
    }
    private boolean isAdmin(long userId){
        try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("SELECT role='ADMIN' FROM users WHERE id=?")){ps.setLong(1,userId);try(ResultSet rs=ps.executeQuery()){return rs.next()&&rs.getBoolean(1);}}
        catch(SQLException e){throw new RuntimeException(e);}
    }
    private static void audit(Connection con,long userId,String action,long entityId,String ip,String detail)throws SQLException{
        try(PreparedStatement ps=con.prepareStatement("INSERT INTO audit_log(user_id,action,entity,entity_id,ip,detail) VALUES(?,?,?,?,?,?)")){
            ps.setLong(1,userId);ps.setString(2,action);ps.setString(3,"tournament");ps.setLong(4,entityId);ps.setString(5,ip);ps.setString(6,detail);ps.executeUpdate();
        }
    }
    private static void nullableLong(PreparedStatement ps,int index,Long value)throws SQLException{if(value==null)ps.setNull(index,Types.BIGINT);else ps.setLong(index,value);}
    private static Long nullable(ResultSet rs,int index)throws SQLException{long value=rs.getLong(index);return rs.wasNull()?null:value;}
    private static Long nullable(ResultSet rs,String column)throws SQLException{long value=rs.getLong(column);return rs.wasNull()?null:value;}
    private static final class Tournament{
        final long organizerId;final String name,format,status;final boolean reset;
        Tournament(long organizerId,String name,String format,boolean reset,String status){this.organizerId=organizerId;this.name=name;this.format=format;this.reset=reset;this.status=status;}
    }
    public static class Forbidden extends RuntimeException{}
    public static class NotFound extends RuntimeException{}
    public static class Conflict extends RuntimeException{public Conflict(String message){super(message);}}
}
