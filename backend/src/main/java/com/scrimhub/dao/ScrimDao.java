package com.scrimhub.dao;

import com.scrimhub.util.Db;
import java.sql.*;
import java.time.OffsetDateTime;
import java.util.*;

public class ScrimDao {
    public long propose(long teamA,long teamB,long proposer,Timestamp scheduled,String notes,String format){
        try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("INSERT INTO scrims(team_a_id,team_b_id,proposed_by,scheduled_at,notes,series_format) VALUES(?,?,?,?,?,?) RETURNING id")){
            ps.setLong(1,teamA);ps.setLong(2,teamB);ps.setLong(3,proposer);ps.setTimestamp(4,scheduled);ps.setString(5,notes);ps.setString(6,format);try(ResultSet rs=ps.executeQuery()){rs.next();return rs.getLong(1);}
        }catch(Exception e){throw new RuntimeException(e);}
    }
    public Map<String,Object> find(long id){
        try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("SELECT s.*,ta.name team_a_name,tb.name team_b_name FROM scrims s JOIN teams ta ON ta.id=s.team_a_id JOIN teams tb ON tb.id=s.team_b_id WHERE s.id=?")){
            ps.setLong(1,id);try(ResultSet rs=ps.executeQuery()){if(!rs.next())return null;Map<String,Object> m=new LinkedHashMap<>();m.put("id",id);m.put("teamAId",rs.getLong("team_a_id"));m.put("teamBId",rs.getLong("team_b_id"));m.put("teamAName",rs.getString("team_a_name"));m.put("teamBName",rs.getString("team_b_name"));m.put("scheduledAt",rs.getTimestamp("scheduled_at").toInstant().toString());m.put("notes",rs.getString("notes"));m.put("status",rs.getString("status"));m.put("seriesFormat",rs.getString("series_format"));long tournamentId=rs.getLong("tournament_id");m.put("tournamentId",rs.wasNull()?null:tournamentId);return m;}
        }catch(Exception e){throw new RuntimeException(e);}
    }
    public List<Map<String,Object>> list(Long teamId,String status){
        List<Map<String,Object>> rows=new ArrayList<>();
        String sql="SELECT s.*,ta.name team_a_name,tb.name team_b_name FROM scrims s JOIN teams ta ON ta.id=s.team_a_id JOIN teams tb ON tb.id=s.team_b_id WHERE 1=1 "+
                   (teamId!=null?" AND (s.team_a_id=? OR s.team_b_id=?) ":"")+ (status!=null?" AND s.status=? ":"")+"ORDER BY s.scheduled_at DESC";
        try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement(sql)){int i=1;if(teamId!=null){ps.setLong(i++,teamId);ps.setLong(i++,teamId);}if(status!=null)ps.setString(i++,status);try(ResultSet rs=ps.executeQuery()){while(rs.next()){Map<String,Object> m=new LinkedHashMap<>();m.put("id",rs.getLong("id"));m.put("teamAId",rs.getLong("team_a_id"));m.put("teamBId",rs.getLong("team_b_id"));m.put("teamAName",rs.getString("team_a_name"));m.put("teamBName",rs.getString("team_b_name"));m.put("scheduledAt",rs.getTimestamp("scheduled_at").toInstant().toString());m.put("notes",rs.getString("notes"));m.put("status",rs.getString("status"));rows.add(m);}}}catch(Exception e){throw new RuntimeException(e);}return rows;
    }
    public void transition(long id,String toStatus){
        try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("UPDATE scrims SET status=? WHERE id=?")){ps.setString(1,toStatus);ps.setLong(2,id);ps.executeUpdate();}catch(Exception e){throw new RuntimeException(e);}
    }
    public List<Map<String,Object>> results(long scrimId){
        List<Map<String,Object>> rows=new ArrayList<>();
        try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("SELECT m.*,mp.name map_name,u.username FROM matches m JOIN maps mp ON mp.id=m.map_id JOIN users u ON u.id=m.recorded_by WHERE m.scrim_id=? ORDER BY m.map_number")){
            ps.setLong(1,scrimId);try(ResultSet rs=ps.executeQuery()){while(rs.next()){Map<String,Object> m=new LinkedHashMap<>();m.put("id",rs.getLong("id"));m.put("mapNumber",rs.getInt("map_number"));m.put("mapId",rs.getLong("map_id"));m.put("map",rs.getString("map_name"));m.put("teamAScore",rs.getInt("team_a_score"));m.put("teamBScore",rs.getInt("team_b_score"));m.put("winnerTeamId",rs.getLong("winner_team_id"));m.put("recordedBy",rs.getString("username"));rows.add(m);}}
        }catch(Exception e){throw new RuntimeException(e);}return rows;
    }
    public Map<String,Object> result(long scrimId){
        List<Map<String,Object>> rows=results(scrimId);
        return rows.isEmpty()?null:rows.get(rows.size()-1);
    }
}
