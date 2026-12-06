package com.scrimhub.service;

import com.scrimhub.dao.AuditDao;
import com.scrimhub.dao.ScrimDao;
import com.scrimhub.dao.TeamDao;
import com.scrimhub.util.Db;
import com.scrimhub.util.Validator;

import java.sql.*;
import java.time.OffsetDateTime;
import java.util.*;

public class ScrimService {
    private final ScrimDao scrims=new ScrimDao();
    private final TeamDao teams=new TeamDao();
    private final AuditDao audit=new AuditDao();

    public long propose(long callerId,String role,long opponentId,String scheduled,String notes,String format,String ip){
        Long teamId=teams.memberTeamId(callerId);
        if(teamId==null||!teams.isCaptain(teamId,callerId))throw new Forbidden();
        if(teamId.equals(opponentId))throw new Conflict();
        SeriesRules.winsRequired(format);
        OffsetDateTime date=Validator.futureDate(scheduled);
        if(!Validator.safeText(notes,200))throw new Validation();
        long id=scrims.propose(teamId,opponentId,callerId,Timestamp.from(date.toInstant()),notes,format);
        audit.add(callerId,"SCRIM_PROPOSE","scrim",id,ip,"Scrim proposed");
        return id;
    }
    public long propose(long callerId,String role,long opponentId,String scheduled,String notes,String ip){
        return propose(callerId,role,opponentId,scheduled,notes,"BO1",ip);
    }
    public void transition(long callerId,String role,long id,String action,String ip){
        Map<String,Object> s=scrims.find(id);if(s==null)throw new NotFound();
        long a=(Long)s.get("teamAId"),b=(Long)s.get("teamBId"),c=callerId;
        boolean captainA=teams.isCaptain(a,c),captainB=teams.isCaptain(b,c);
        String status=(String)s.get("status");
        if("accept".equals(action)||"decline".equals(action)){if(!captainB)throw new Forbidden();if(!"PROPOSED".equals(status))throw new Conflict();}
        if("cancel".equals(action)){if(!captainA&&!captainB&&! "ADMIN".equals(role))throw new Forbidden();if(!"PROPOSED".equals(status)&&!"ACCEPTED".equals(status))throw new Conflict();}
        scrims.transition(id,"accept".equals(action)?"ACCEPTED":"decline".equals(action)?"DECLINED":"CANCELLED");
        audit.add(callerId,"SCRIM_"+action.toUpperCase(Locale.ROOT),"scrim",id,ip,"Scrim "+action+"ed");
    }
    public Map<String,Object> detail(long id){return detail(id,null);}
    public Map<String,Object> detail(long id,Long viewerId){
        Map<String,Object> s=scrims.find(id);if(s==null)throw new NotFound();
        List<Map<String,Object>> results=scrims.results(id);
        s.put("results",results);
        if(!results.isEmpty())s.put("result",results.get(results.size()-1));
        if(viewerId!=null){
            Long viewerTeam=teams.memberTeamId(viewerId);
            long teamA=(Long)s.get("teamAId"),teamB=(Long)s.get("teamBId");
            if(viewerTeam!=null&&(viewerTeam==teamA||viewerTeam==teamB)&&
                    ("ACCEPTED".equals(s.get("status"))||"COMPLETED".equals(s.get("status")))) {
                try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("SELECT lobby_code FROM scrims WHERE id=?")){
                    ps.setLong(1,id);try(ResultSet rs=ps.executeQuery()){if(rs.next()&&rs.getString(1)!=null)s.put("lobbyCode",rs.getString(1));}
                }catch(SQLException e){throw new RuntimeException(e);}
            }
        }
        return s;
    }
    public ScrimDao dao(){return scrims;}

    public void updateLobbyCode(long callerId,long scrimId,String code,String ip){
        Map<String,Object> scrim=scrims.find(scrimId);if(scrim==null)throw new NotFound();
        long teamA=(Long)scrim.get("teamAId"),teamB=(Long)scrim.get("teamBId");
        if(!teams.isCaptain(teamA,callerId)&&!teams.isCaptain(teamB,callerId))throw new Forbidden();
        if(!"ACCEPTED".equals(scrim.get("status")))throw new Conflict();
        String normalized=code==null||code.trim().isEmpty()?null:code.trim();
        if(normalized!=null&&!normalized.matches("[A-Za-z0-9][A-Za-z0-9 _-]{0,63}"))throw new IllegalArgumentException("Lobby code must be 1 to 64 letters, numbers, spaces, underscores, or hyphens");
        try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("UPDATE scrims SET lobby_code=? WHERE id=? AND status='ACCEPTED'")){
            ps.setString(1,normalized);ps.setLong(2,scrimId);
            if(ps.executeUpdate()!=1)throw new Conflict();
            audit.add(callerId,"SCRIM_LOBBY_CODE","scrim",scrimId,ip,normalized==null?"Lobby code cleared":"Lobby code updated");
        }catch(SQLException e){throw new RuntimeException(e);}
    }

    public long recordResult(long callerId,long scrimId,ResultRequest request,boolean simulateFailure,String ip){
        Map<String,Object> initial=scrims.find(scrimId);if(initial==null)throw new NotFound();
        long teamA=(Long)initial.get("teamAId"),teamB=(Long)initial.get("teamBId");
        if(!teams.isCaptain(teamA,callerId)&&!teams.isCaptain(teamB,callerId))throw new Forbidden();
        if(!"ACCEPTED".equals(initial.get("status")))throw new Conflict();
        if(request==null||request.players==null||!Validator.scorePair(request.teamAScore,request.teamBScore))throw new Validation();
        Connection con=null;
        try{
            con=Db.connection();con.setAutoCommit(false);
            try{
                long lockedA,lockedB;String status,format;Long tournamentId;
                try(PreparedStatement ps=con.prepareStatement("SELECT team_a_id,team_b_id,status,series_format,tournament_id FROM scrims WHERE id=? FOR UPDATE")){
                    ps.setLong(1,scrimId);try(ResultSet rs=ps.executeQuery()){if(!rs.next())throw new NotFound();lockedA=rs.getLong(1);lockedB=rs.getLong(2);status=rs.getString(3);format=rs.getString(4);tournamentId=(Long)rs.getObject(5);}
                }
                if(!"ACCEPTED".equals(status))throw new Conflict();
                int mapsPlayed=0,teamAWins=0,teamBWins=0;
                try(PreparedStatement ps=con.prepareStatement("SELECT map_number,winner_team_id FROM matches WHERE scrim_id=? ORDER BY map_number")){
                    ps.setLong(1,scrimId);try(ResultSet rs=ps.executeQuery()){while(rs.next()){mapsPlayed++;if(rs.getLong("winner_team_id")==lockedA)teamAWins++;else teamBWins++;}}
                }
                int mapNumber=request.mapNumber<=0?mapsPlayed+1:request.mapNumber;
                int winsRequired=SeriesRules.winsRequired(format);
                if(mapNumber!=mapsPlayed+1||mapNumber>2*winsRequired-1||teamAWins>=winsRequired||teamBWins>=winsRequired)throw new Conflict();
                try(PreparedStatement ps=con.prepareStatement("SELECT active FROM maps WHERE id=?")){
                    ps.setLong(1,request.mapId);try(ResultSet rs=ps.executeQuery()){if(!rs.next()||!rs.getBoolean(1))throw new Validation();}
                }
                validateVetoMap(con,scrimId,mapNumber,request.mapId);
                try(PreparedStatement ps=con.prepareStatement("SELECT 1 FROM matches WHERE scrim_id=? AND map_id=? LIMIT 1")){
                    ps.setLong(1,scrimId);ps.setLong(2,request.mapId);try(ResultSet rs=ps.executeQuery()){if(rs.next())throw new Validation();}
                }
                long winner=request.teamAScore>request.teamBScore?lockedA:lockedB;
                long matchId;
                try(PreparedStatement ps=con.prepareStatement("INSERT INTO matches(scrim_id,map_id,map_number,team_a_score,team_b_score,winner_team_id,recorded_by) VALUES(?,?,?,?,?,?,?) RETURNING id")){
                    ps.setLong(1,scrimId);ps.setLong(2,request.mapId);ps.setInt(3,mapNumber);ps.setInt(4,request.teamAScore);ps.setInt(5,request.teamBScore);ps.setLong(6,winner);ps.setLong(7,callerId);try(ResultSet rs=ps.executeQuery()){rs.next();matchId=rs.getLong(1);}
                }
                int sideA=0,sideB=0;
                Set<Long> seen=new HashSet<>();
                try(PreparedStatement ps=con.prepareStatement("INSERT INTO match_player_stats(match_id,user_id,team_id,agent_id,kills,deaths,assists,acs) VALUES(?,?,?,?,?,?,?,?)")){
                    for(Player p:request.players){
                        if(!validPlayerRange(p)||seen.contains(p.userId))throw new Validation();
                        long teamId=memberTeam(con,p.userId);
                        if(teamId!=lockedA&&teamId!=lockedB)throw new Validation();
                        if(teamId==lockedA)sideA++;else sideB++;
                        ps.setLong(1,matchId);ps.setLong(2,p.userId);ps.setLong(3,teamId);ps.setLong(4,p.agentId);ps.setInt(5,p.kills);ps.setInt(6,p.deaths);ps.setInt(7,p.assists);ps.setInt(8,p.acs);ps.addBatch();seen.add(p.userId);
                    }
                    ps.executeBatch();
                }
                if(request.players.size()==0||sideA<1||sideA>5||sideB<1||sideB>5)throw new Validation();
                for(Player p:request.players)updatePlayerStats(con,p.userId,p);
                if(simulateFailure && "true".equalsIgnoreCase(System.getenv("DEMO_MODE"))) throw new DemoFailure();
                if(winner==lockedA)teamAWins++;else teamBWins++;
                boolean complete=SeriesRules.isComplete(format,teamAWins,teamBWins);
                if(complete){
                    int roundsA=0,roundsB=0;
                    try(PreparedStatement ps=con.prepareStatement("SELECT COALESCE(SUM(team_a_score),0),COALESCE(SUM(team_b_score),0) FROM matches WHERE scrim_id=?")){
                        ps.setLong(1,scrimId);try(ResultSet rs=ps.executeQuery()){rs.next();roundsA=rs.getInt(1);roundsB=rs.getInt(2);}
                    }
                    updateTeamStats(con,lockedA,roundsA,roundsB,teamAWins>teamBWins);
                    updateTeamStats(con,lockedB,roundsB,roundsA,teamBWins>teamAWins);
                    try(PreparedStatement ps=con.prepareStatement("UPDATE scrims SET status='COMPLETED' WHERE id=?")){ps.setLong(1,scrimId);ps.executeUpdate();}
                    TournamentService.advanceAfterSeries(con,scrimId,teamAWins>teamBWins?lockedA:lockedB,teamAWins>teamBWins?lockedB:lockedA,callerId,ip);
                }else if(tournamentId!=null){
                    try(PreparedStatement ps=con.prepareStatement("UPDATE tournament_matches SET status='IN_PROGRESS' WHERE scrim_id=? AND status IN ('PENDING','SCHEDULED')")){ps.setLong(1,scrimId);ps.executeUpdate();}
                }
                try(PreparedStatement ps=con.prepareStatement("INSERT INTO audit_log(user_id,action,entity,entity_id,ip,detail) VALUES(?,?,?,?,?,?)")){
                    ps.setLong(1,callerId);ps.setString(2,"RESULT_RECORD");ps.setString(3,"scrim");ps.setLong(4,scrimId);ps.setString(5,ip);ps.setString(6,"Match result recorded");ps.executeUpdate();
                }
                con.commit();return matchId;
            }catch(Exception e){con.rollback();if(e instanceof Conflict)throw (Conflict)e;if(e instanceof Validation)throw (Validation)e;if(e instanceof Forbidden)throw (Forbidden)e;if(e instanceof DemoFailure)throw (DemoFailure)e;if(e instanceof SQLException&&((SQLException)e).getSQLState()!=null&&"23505".equals(((SQLException)e).getSQLState()))throw new Conflict();throw new RuntimeException(e);}
        }catch(SQLException e){throw new RuntimeException(e);}finally{if(con!=null)try{con.close();}catch(Exception ignored){}}
    }
    private long memberTeam(Connection con,long userId) throws SQLException{
        try(PreparedStatement ps=con.prepareStatement("SELECT team_id FROM team_members WHERE user_id=?")){ps.setLong(1,userId);try(ResultSet rs=ps.executeQuery()){return rs.next()?rs.getLong(1):-1;}}
    }
    private void validateVetoMap(Connection con,long scrimId,int mapNumber,long mapId)throws SQLException{
        String advantage;
        try(PreparedStatement ps=con.prepareStatement("SELECT first_advantage FROM scrim_veto WHERE scrim_id=?")){
            ps.setLong(1,scrimId);try(ResultSet rs=ps.executeQuery()){if(!rs.next())return;advantage=rs.getString(1);}
        }
        if(advantage==null)throw new Conflict("Choose the toss advantage before entering results");
        List<Long> selected=new ArrayList<>();boolean complete=false;
        try(PreparedStatement ps=con.prepareStatement("SELECT action_type,map_id FROM scrim_veto_actions WHERE scrim_id=? ORDER BY action_number")){
            ps.setLong(1,scrimId);try(ResultSet rs=ps.executeQuery()){while(rs.next()){
                String type=rs.getString(1);long selectedMap=rs.getLong(2);
                if("PICK".equals(type))selected.add(selectedMap);
                if("DECIDER_SIDE".equals(type)){selected.add(selectedMap);complete=true;}
            }}
        }
        if(!complete)throw new Conflict("Complete the map veto before entering results");
        if(mapNumber<1||mapNumber>selected.size()||selected.get(mapNumber-1)!=mapId)throw new Validation();
    }
    private boolean validPlayerRange(Player p){return p.kills>=0&&p.kills<=100&&p.deaths>=0&&p.deaths<=100&&p.assists>=0&&p.assists<=100&&p.acs>=0&&p.acs<=1000;}
    private void updateTeamStats(Connection con,long teamId,int won,int lost,boolean win) throws SQLException{
        try(PreparedStatement ps=con.prepareStatement("INSERT INTO team_stats(team_id,played,wins,losses,rounds_won,rounds_lost) VALUES(?,?,?,?,?,?) ON CONFLICT(team_id) DO UPDATE SET played=team_stats.played+1,wins=team_stats.wins+?,losses=team_stats.losses+?,rounds_won=team_stats.rounds_won+?,rounds_lost=team_stats.rounds_lost+?")){
            ps.setLong(1,teamId);ps.setInt(2,1);ps.setInt(3,win?1:0);ps.setInt(4,win?0:1);ps.setInt(5,won);ps.setInt(6,lost);ps.setInt(7,win?1:0);ps.setInt(8,win?0:1);ps.setInt(9,won);ps.setInt(10,lost);ps.executeUpdate();
        }
    }
    private void updatePlayerStats(Connection con,long userId,Player p)throws SQLException{
        try(PreparedStatement ps=con.prepareStatement("INSERT INTO player_stats(user_id,matches,kills,deaths,assists,acs_sum) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET matches=player_stats.matches+1,kills=player_stats.kills+?,deaths=player_stats.deaths+?,assists=player_stats.assists+?,acs_sum=player_stats.acs_sum+?")){
            ps.setLong(1,userId);ps.setInt(2,1);ps.setInt(3,p.kills);ps.setInt(4,p.deaths);ps.setInt(5,p.assists);ps.setInt(6,p.acs);ps.setInt(7,p.kills);ps.setInt(8,p.deaths);ps.setInt(9,p.assists);ps.setInt(10,p.acs);ps.executeUpdate();
        }
    }
    public static class ResultRequest{public long mapId;public int mapNumber;public int teamAScore;public int teamBScore;public List<Player> players=new ArrayList<>();}
    public static class Player{public long userId;public long agentId;public int kills,deaths,assists,acs;}
    public static class Forbidden extends RuntimeException{}
    public static class Conflict extends RuntimeException{public Conflict(){}public Conflict(String message){super(message);}}
    public static class NotFound extends RuntimeException{}
    public static class Validation extends RuntimeException{}
    public static class DemoFailure extends RuntimeException{}
}
