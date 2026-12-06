package com.scrimhub.service;

import com.scrimhub.dao.TeamDao;
import com.scrimhub.util.Db;
import java.security.SecureRandom;
import java.sql.*;
import java.util.*;

public class VetoService {
    private final TeamDao teams = new TeamDao();
    private final SecureRandom random = new SecureRandom();

    public Map<String,Object> detail(long scrimId, long userId) {
        try (Connection con = Db.connection()) {
            Scrim scrim = loadScrim(con, scrimId);
            requireParticipant(scrim, userId);
            List<Long> maps = activeMaps(con);
            VetoState state = loadState(con, scrimId);
            Map<String,Object> result = new LinkedHashMap<>();
            result.put("scrimId", scrimId); result.put("seriesFormat", scrim.format);
            result.put("teamAId", scrim.teamA); result.put("teamBId", scrim.teamB);
            result.put("tossWinnerTeamId", state.tossWinner); result.put("firstAdvantage", state.advantage);
            result.put("firstTeamId", state.firstTeam); result.put("actions", state.history);
            if (state.advantage != null) {
                VetoEngine.Step next = VetoEngine.next(scrim.format, maps, state.actions, scrim.teamA, scrim.teamB, state.firstTeam, state.advantage, state.tossWinner);
                Map<String,Object> turn = new LinkedHashMap<>(); turn.put("type",next.type); turn.put("teamId",next.teamId);
                turn.put("mapId",next.mapId == 0 ? null : next.mapId); turn.put("decider",next.decider);
                result.put("next",turn);
            } else result.put("next",null);
            return result;
        } catch (SQLException e) { throw new RuntimeException(e); }
    }

    public Map<String,Object> toss(long scrimId,long userId,String ip) {
        try(Connection con=Db.connection()) {
            con.setAutoCommit(false);
            try {
                Scrim scrim=lockScrim(con,scrimId); requireCaptain(scrim,userId);
                if(!"ACCEPTED".equals(scrim.status))throw new ScrimService.Conflict();
                ensureNoResults(con,scrimId);
                try(PreparedStatement ps=con.prepareStatement("SELECT toss_winner_team_id FROM scrim_veto WHERE scrim_id=? FOR UPDATE")){
                    ps.setLong(1,scrimId);try(ResultSet rs=ps.executeQuery()){if(rs.next())throw new ScrimService.Conflict();}
                }
                long winner=random.nextBoolean()?scrim.teamA:scrim.teamB;
                try(PreparedStatement ps=con.prepareStatement("INSERT INTO scrim_veto(scrim_id,toss_winner_team_id) VALUES(?,?)")){
                    ps.setLong(1,scrimId);ps.setLong(2,winner);ps.executeUpdate();
                }
                audit(con,userId,"SCRIM_VETO_TOSS",scrimId,ip,"Toss winner team "+winner);
                con.commit();
                return detail(scrimId,userId);
            }catch(Exception e){con.rollback();if(e instanceof RuntimeException)throw(RuntimeException)e;throw new RuntimeException(e);}
        }catch(SQLException e){throw new RuntimeException(e);}
    }

    public Map<String,Object> chooseAdvantage(long scrimId,long userId,String advantage,String ip) {
        try(Connection con=Db.connection()) {
            con.setAutoCommit(false);
            try {
                Scrim scrim=lockScrim(con,scrimId); requireCaptain(scrim,userId);
                if(!"ACCEPTED".equals(scrim.status))throw new ScrimService.Conflict();
                ensureNoResults(con,scrimId);
                VetoState state=loadState(con,scrimId);
                if(state.tossWinner==null)throw new ScrimService.Conflict();
                if(!teams.isCaptain(state.tossWinner,userId))throw new ScrimService.Forbidden();
                String normalized=advantage==null?"":advantage.toUpperCase(Locale.ROOT);
                boolean valid=("BO1".equals(scrim.format)&&"FIRST_BAN".equals(normalized))
                        ||("BO3".equals(scrim.format)&&Set.of("FIRST_BAN","FIRST_PICK").contains(normalized))
                        ||("BO5".equals(scrim.format)&&Set.of("FIRST_PICK","FIRST_SIDE").contains(normalized));
                if(!valid)throw new ScrimService.Validation();
                if(state.advantage!=null)throw new ScrimService.Conflict();
                long firstTeam="FIRST_SIDE".equals(normalized)?(state.tossWinner==scrim.teamA?scrim.teamB:scrim.teamA):state.tossWinner;
                VetoEngine.next(scrim.format,activeMaps(con),state.actions,scrim.teamA,scrim.teamB,firstTeam,normalized,state.tossWinner);
                try(PreparedStatement ps=con.prepareStatement("UPDATE scrim_veto SET first_advantage=?,first_team_id=? WHERE scrim_id=? AND first_advantage IS NULL")){
                    ps.setString(1,normalized);ps.setLong(2,firstTeam);ps.setLong(3,scrimId);
                    if(ps.executeUpdate()!=1)throw new ScrimService.Conflict();
                }
                audit(con,userId,"SCRIM_VETO_ADVANTAGE",scrimId,ip,"Toss winner selected "+normalized);
                con.commit();
                return detail(scrimId,userId);
            }catch(Exception e){con.rollback();if(e instanceof RuntimeException)throw(RuntimeException)e;throw new RuntimeException(e);}
        }catch(SQLException e){throw new RuntimeException(e);}
    }

    public Map<String,Object> action(long scrimId,long userId,String type,long mapId,String side,String ip) {
        try(Connection con=Db.connection()) {
            con.setAutoCommit(false);
            try {
                Scrim scrim=lockScrim(con,scrimId); requireCaptain(scrim,userId);
                if(!"ACCEPTED".equals(scrim.status))throw new ScrimService.Conflict();
                ensureNoResults(con,scrimId);
                VetoState state=loadState(con,scrimId);
                if(state.advantage==null)throw new ScrimService.Conflict();
                Long actorTeam=teams.memberTeamId(userId);
                if(actorTeam==null)throw new ScrimService.Forbidden();
                List<Long> maps=activeMaps(con);
                String normalized=type==null?"":type.toUpperCase(Locale.ROOT);
                String normalizedSide=side==null?null:side.toUpperCase(Locale.ROOT);
                VetoEngine.validate(scrim.format,maps,state.actions,scrim.teamA,scrim.teamB,state.firstTeam,state.advantage,state.tossWinner,
                        actorTeam,normalized,mapId,normalizedSide);
                try(PreparedStatement ps=con.prepareStatement("INSERT INTO scrim_veto_actions(scrim_id,action_number,action_type,team_id,map_id,side) VALUES(?,?,?,?,?,?)")){
                    ps.setLong(1,scrimId);ps.setInt(2,state.actions.size()+1);ps.setString(3,normalized);ps.setLong(4,actorTeam);ps.setLong(5,mapId);
                    if(normalizedSide==null)ps.setNull(6,Types.VARCHAR);else ps.setString(6,normalizedSide);
                    ps.executeUpdate();
                }
                audit(con,userId,"SCRIM_VETO_ACTION",scrimId,ip,normalized+" on map "+mapId);
                con.commit();
                return detail(scrimId,userId);
            }catch(Exception e){con.rollback();if(e instanceof RuntimeException)throw(RuntimeException)e;throw new RuntimeException(e);}
        }catch(SQLException e){throw new RuntimeException(e);}
    }

    private Scrim loadScrim(Connection con,long id)throws SQLException{
        try(PreparedStatement ps=con.prepareStatement("SELECT team_a_id,team_b_id,status,series_format FROM scrims WHERE id=?")){
            ps.setLong(1,id);try(ResultSet rs=ps.executeQuery()){if(!rs.next())throw new ScrimService.NotFound();return new Scrim(rs.getLong(1),rs.getLong(2),rs.getString(3),rs.getString(4));}
        }
    }
    private Scrim lockScrim(Connection con,long id)throws SQLException{
        try(PreparedStatement ps=con.prepareStatement("SELECT team_a_id,team_b_id,status,series_format FROM scrims WHERE id=? FOR UPDATE")){
            ps.setLong(1,id);try(ResultSet rs=ps.executeQuery()){if(!rs.next())throw new ScrimService.NotFound();return new Scrim(rs.getLong(1),rs.getLong(2),rs.getString(3),rs.getString(4));}
        }
    }
    private List<Long> activeMaps(Connection con)throws SQLException{
        List<Long> result=new ArrayList<>();try(PreparedStatement ps=con.prepareStatement("SELECT id FROM maps WHERE active=true ORDER BY id");ResultSet rs=ps.executeQuery()){while(rs.next())result.add(rs.getLong(1));}return result;
    }
    private void ensureNoResults(Connection con,long scrimId)throws SQLException{
        try(PreparedStatement ps=con.prepareStatement("SELECT 1 FROM matches WHERE scrim_id=? LIMIT 1")){
            ps.setLong(1,scrimId);try(ResultSet rs=ps.executeQuery()){if(rs.next())throw new ScrimService.Conflict();}
        }
    }
    private VetoState loadState(Connection con,long scrimId)throws SQLException{
        VetoState state=new VetoState();
        try(PreparedStatement ps=con.prepareStatement("SELECT toss_winner_team_id,first_advantage,first_team_id FROM scrim_veto WHERE scrim_id=?")){
            ps.setLong(1,scrimId);try(ResultSet rs=ps.executeQuery()){if(rs.next()){state.tossWinner=rs.getLong(1);state.advantage=rs.getString(2);long first=rs.getLong(3);state.firstTeam=rs.wasNull()?0:first;}}
        }
        try(PreparedStatement ps=con.prepareStatement("SELECT va.action_type,va.team_id,va.map_id,va.side,m.name FROM scrim_veto_actions va JOIN maps m ON m.id=va.map_id WHERE va.scrim_id=? ORDER BY va.action_number")){
            ps.setLong(1,scrimId);try(ResultSet rs=ps.executeQuery()){while(rs.next()){
                String type=rs.getString(1);long team=rs.getLong(2),map=rs.getLong(3);String side=rs.getString(4);
                state.actions.add(new VetoEngine.Action(type,team,map,side));
                Map<String,Object> row=new LinkedHashMap<>();row.put("number",state.actions.size());row.put("type",type);row.put("teamId",team);row.put("mapId",map);row.put("map",rs.getString(5));row.put("side",side);state.history.add(row);
            }}
        }
        state.publicActions=state.history;
        return state;
    }
    private void requireParticipant(Scrim scrim,long userId){
        Long team=teams.memberTeamId(userId);
        if(team==null||(team!=scrim.teamA&&team!=scrim.teamB))throw new ScrimService.Forbidden();
    }
    private void requireCaptain(Scrim scrim,long userId){
        if(!teams.isCaptain(scrim.teamA,userId)&&!teams.isCaptain(scrim.teamB,userId))throw new ScrimService.Forbidden();
    }
    private static void audit(Connection con,long userId,String action,long id,String ip,String detail)throws SQLException{
        try(PreparedStatement ps=con.prepareStatement("INSERT INTO audit_log(user_id,action,entity,entity_id,ip,detail) VALUES(?,?,?,?,?,?)")){
            ps.setLong(1,userId);ps.setString(2,action);ps.setString(3,"scrim");ps.setLong(4,id);ps.setString(5,ip);ps.setString(6,detail);ps.executeUpdate();
        }
    }
    private static final class Scrim{final long teamA,teamB;final String status,format;Scrim(long a,long b,String s,String f){teamA=a;teamB=b;status=s;format=f;}}
    private static final class VetoState{
        Long tossWinner;String advantage;long firstTeam;final List<VetoEngine.Action> actions=new ArrayList<>();final List<Map<String,Object>> history=new ArrayList<>();List<Map<String,Object>> publicActions;
    }
}
