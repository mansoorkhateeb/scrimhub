package com.scrimhub.servlet;

import com.scrimhub.util.Db;
import com.scrimhub.util.Json;

import javax.servlet.annotation.WebServlet;
import javax.servlet.http.*;
import java.io.IOException;
import java.sql.*;
import java.util.*;

@WebServlet({"/api/leaderboard/*", "/api/stats/*"})
public class StatsServlet extends HttpServlet {
    @Override protected void doGet(HttpServletRequest req,HttpServletResponse res)throws IOException{
        String path=req.getRequestURI().substring(req.getContextPath().length());
        int page=parse(req.getParameter("page"),1);int size=Math.min(50,parse(req.getParameter("size"),50));
        try{
            if(path.startsWith("/api/leaderboard/teams")){Json.write(res,200,Map.of("items",teamLeaderboard(page,size),"page",page,"size",size));}
            else if(path.startsWith("/api/leaderboard/players")){Json.write(res,200,Map.of("items",playerLeaderboard(page,size),"page",page,"size",size));}
            else if(path.startsWith("/api/stats/team/")){long id=Long.parseLong(path.substring(path.lastIndexOf('/')+1));Json.write(res,200,teamStats(id));}
            else if(path.startsWith("/api/stats/player/")){long id=Long.parseLong(path.substring(path.lastIndexOf('/')+1));Json.write(res,200,playerStats(id));}
            else Json.error(res,404,"NOT_FOUND","Endpoint not found");
        }catch(Exception e){Json.error(res,500,"SERVER_ERROR","Unable to load statistics");}
    }
    private List<Map<String,Object>> teamLeaderboard(int page,int size){
        List<Map<String,Object>> rows=new ArrayList<>();
        try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("SELECT t.id,t.name,t.tag,ts.played,ts.wins,ts.losses,ts.rounds_won,ts.rounds_lost,CASE WHEN ts.played=0 THEN 0 ELSE ts.wins::numeric/ts.played END win_rate FROM teams t JOIN team_stats ts ON ts.team_id=t.id ORDER BY win_rate DESC,t.name LIMIT ? OFFSET ?")){
            ps.setInt(1,size);ps.setInt(2,(page-1)*size);try(ResultSet rs=ps.executeQuery()){while(rs.next()){Map<String,Object> r=new LinkedHashMap<>();r.put("id",rs.getLong("id"));r.put("name",rs.getString("name"));r.put("tag",rs.getString("tag"));r.put("played",rs.getInt("played"));r.put("wins",rs.getInt("wins"));r.put("losses",rs.getInt("losses"));r.put("roundsWon",rs.getInt("rounds_won"));r.put("roundsLost",rs.getInt("rounds_lost"));r.put("winRate",rs.getDouble("win_rate"));rows.add(r);}}
        }catch(Exception e){throw new RuntimeException(e);}return rows;
    }
    private List<Map<String,Object>> playerLeaderboard(int page,int size){
        List<Map<String,Object>> rows=new ArrayList<>();
        try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("SELECT u.id,u.username,ps.matches,ps.kills,ps.deaths,ps.assists,ps.acs_sum,CASE WHEN ps.deaths=0 THEN ps.kills::numeric ELSE ps.kills::numeric/ps.deaths END kd,CASE WHEN ps.matches=0 THEN 0 ELSE ps.acs_sum::numeric/ps.matches END avg_acs FROM users u JOIN player_stats ps ON ps.user_id=u.id WHERE ps.matches>0 ORDER BY kd DESC,avg_acs DESC LIMIT ? OFFSET ?")){
            ps.setInt(1,size);ps.setInt(2,(page-1)*size);try(ResultSet rs=ps.executeQuery()){while(rs.next()){Map<String,Object> r=new LinkedHashMap<>();r.put("id",rs.getLong("id"));r.put("username",rs.getString("username"));r.put("matches",rs.getInt("matches"));r.put("kills",rs.getInt("kills"));r.put("deaths",rs.getInt("deaths"));r.put("assists",rs.getInt("assists"));r.put("kd",rs.getDouble("kd"));r.put("averageAcs",rs.getDouble("avg_acs"));rows.add(r);}}
        }catch(Exception e){throw new RuntimeException(e);}return rows;
    }
    private Map<String,Object> teamStats(long id){
        Map<String,Object> r=new LinkedHashMap<>();
        try(Connection con=Db.connection()){
            try(PreparedStatement ps=con.prepareStatement("SELECT ts.* FROM team_stats ts WHERE team_id=?")){ps.setLong(1,id);try(ResultSet rs=ps.executeQuery()){if(rs.next()){r.put("played",rs.getInt("played"));r.put("wins",rs.getInt("wins"));r.put("losses",rs.getInt("losses"));r.put("roundsWon",rs.getInt("rounds_won"));r.put("roundsLost",rs.getInt("rounds_lost"));}}}
            r.put("recentMatches",recentMatches(con,"m.team_a_id=? OR m.team_b_id=?",id));
        }catch(Exception e){throw new RuntimeException(e);}return r;
    }
    private Map<String,Object> playerStats(long id){
        Map<String,Object> r=new LinkedHashMap<>();
        try(Connection con=Db.connection()){
            try(PreparedStatement ps=con.prepareStatement("SELECT u.username,ps.* FROM users u JOIN player_stats ps ON ps.user_id=u.id WHERE u.id=?")){ps.setLong(1,id);try(ResultSet rs=ps.executeQuery()){if(rs.next()){r.put("id",id);r.put("username",rs.getString("username"));r.put("matches",rs.getInt("matches"));r.put("kills",rs.getInt("kills"));r.put("deaths",rs.getInt("deaths"));r.put("assists",rs.getInt("assists"));r.put("averageAcs",rs.getInt("matches")==0?0:rs.getLong("acs_sum")/(double)rs.getInt("matches"));}}}
            r.put("recentMatches",recentMatches(con,"EXISTS(SELECT 1 FROM match_player_stats ms WHERE ms.match_id=m.id AND ms.user_id=?)",id));
        }catch(Exception e){throw new RuntimeException(e);}return r;
    }
    private List<Map<String,Object>> recentMatches(Connection con,String condition,long id)throws SQLException{
        List<Map<String,Object>> rows=new ArrayList<>();
        String sql="SELECT m.id,m.team_a_score,m.team_b_score,m.recorded_at,map.name map_name FROM matches m JOIN maps map ON map.id=m.map_id WHERE "+condition+" ORDER BY m.recorded_at DESC LIMIT 5";
        try(PreparedStatement ps=con.prepareStatement(sql)){ps.setLong(1,id);if(condition.startsWith("m."))ps.setLong(2,id);try(ResultSet rs=ps.executeQuery()){while(rs.next()){Map<String,Object> r=new LinkedHashMap<>();r.put("id",rs.getLong("id"));r.put("map",rs.getString("map_name"));r.put("teamAScore",rs.getInt("team_a_score"));r.put("teamBScore",rs.getInt("team_b_score"));r.put("recordedAt",rs.getTimestamp("recorded_at").toInstant().toString());rows.add(r);}}}return rows;
    }
    private int parse(String v,int fallback){try{return Integer.parseInt(v);}catch(Exception e){return fallback;}}
}
