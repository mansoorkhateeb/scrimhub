package com.scrimhub.dao;

import com.scrimhub.util.Db;

import java.sql.*;
import java.util.*;

public class TeamDao {
    public Long memberTeamId(long userId) {
        try (Connection con = Db.connection();
             PreparedStatement ps = con.prepareStatement("SELECT team_id FROM team_members WHERE user_id=?")) {
            ps.setLong(1,userId);
            try(ResultSet rs=ps.executeQuery()){ return rs.next()?rs.getLong(1):null; }
        } catch(Exception e){ throw new RuntimeException(e); }
    }
    public boolean isCaptain(long teamId,long userId) {
        try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("SELECT 1 FROM teams WHERE id=? AND captain_id=?")){
            ps.setLong(1,teamId);ps.setLong(2,userId);try(ResultSet rs=ps.executeQuery()){return rs.next();}
        }catch(Exception e){throw new RuntimeException(e);}
    }
    public long create(String name,String tag,long captainId,String joinCode) {
        try(Connection con=Db.connection()){
            con.setAutoCommit(false);
            try{
                long teamId;
                try(PreparedStatement ps=con.prepareStatement("INSERT INTO teams(name,tag,captain_id,join_code) VALUES(?,?,?,?) RETURNING id")){
                    ps.setString(1,name);ps.setString(2,tag);ps.setLong(3,captainId);ps.setString(4,joinCode);
                    try(ResultSet rs=ps.executeQuery()){rs.next();teamId=rs.getLong(1);}
                }
                try(PreparedStatement ps=con.prepareStatement("INSERT INTO team_members(team_id,user_id) VALUES(?,?)")){
                    ps.setLong(1,teamId);ps.setLong(2,captainId);ps.executeUpdate();
                }
                try(PreparedStatement ps=con.prepareStatement("INSERT INTO team_stats(team_id) VALUES(?)")){
                    ps.setLong(1,teamId);ps.executeUpdate();
                }
                con.commit();return teamId;
            }catch(Exception e){con.rollback();throw e;}
            finally{con.setAutoCommit(true);}
        }catch(Exception e){throw new RuntimeException(e);}
    }
    public Map<String,Object> detail(long teamId) {
        Map<String,Object> out=new LinkedHashMap<>();
        try(Connection con=Db.connection()){
            try(PreparedStatement ps=con.prepareStatement("SELECT t.*,u.username captain_name,ts.played,ts.wins,ts.losses,ts.rounds_won,ts.rounds_lost FROM teams t JOIN users u ON u.id=t.captain_id LEFT JOIN team_stats ts ON ts.team_id=t.id WHERE t.id=?")){
                ps.setLong(1,teamId);try(ResultSet rs=ps.executeQuery()){
                    if(!rs.next())return null;
                    out.put("id",rs.getLong("id"));out.put("name",rs.getString("name"));out.put("tag",rs.getString("tag"));
                    out.put("captainId",rs.getLong("captain_id"));out.put("captainName",rs.getString("captain_name"));
                    Map<String,Object> stats=new LinkedHashMap<>();
                    stats.put("played",rs.getInt("played"));stats.put("wins",rs.getInt("wins"));stats.put("losses",rs.getInt("losses"));
                    stats.put("roundsWon",rs.getInt("rounds_won"));stats.put("roundsLost",rs.getInt("rounds_lost"));out.put("stats",stats);
                }
            }
            List<Map<String,Object>> roster=new ArrayList<>();
            try(PreparedStatement ps=con.prepareStatement("SELECT u.id,u.username,u.riot_id,tm.joined_at FROM team_members tm JOIN users u ON u.id=tm.user_id WHERE tm.team_id=? ORDER BY tm.joined_at")){
                ps.setLong(1,teamId);try(ResultSet rs=ps.executeQuery()){while(rs.next()){Map<String,Object> p=new LinkedHashMap<>();p.put("id",rs.getLong("id"));p.put("username",rs.getString("username"));p.put("riotId",rs.getString("riot_id"));roster.add(p);}}
            }
            out.put("roster",roster);
        }catch(Exception e){throw new RuntimeException(e);}
        return out;
    }
    public List<Map<String,Object>> list(String q,int page,int size){
        List<Map<String,Object>> rows=new ArrayList<>();
        String sql="SELECT t.id,t.name,t.tag,u.username captain_name,COUNT(tm.user_id) roster_size FROM teams t JOIN users u ON u.id=t.captain_id LEFT JOIN team_members tm ON tm.team_id=t.id "+
                   (q==null||q.isBlank()?"":"WHERE lower(t.name) LIKE lower(?) ")+"GROUP BY t.id,u.username ORDER BY t.name LIMIT ? OFFSET ?";
        try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement(sql)){
            int i=1;if(q!=null&&!q.isBlank())ps.setString(i++, "%"+q+"%");
            ps.setInt(i++,size);ps.setInt(i, (page-1)*size);
            try(ResultSet rs=ps.executeQuery()){while(rs.next()){Map<String,Object> r=new LinkedHashMap<>();r.put("id",rs.getLong("id"));r.put("name",rs.getString("name"));r.put("tag",rs.getString("tag"));r.put("captainName",rs.getString("captain_name"));r.put("rosterSize",rs.getInt("roster_size"));rows.add(r);}}
        }catch(Exception e){throw new RuntimeException(e);}return rows;
    }
    public boolean nameOrTagExists(String name,String tag){try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("SELECT 1 FROM teams WHERE lower(name)=lower(?) OR upper(tag)=upper(?)")){
        ps.setString(1,name);ps.setString(2,tag);try(ResultSet rs=ps.executeQuery()){return rs.next();}
    }catch(Exception e){throw new RuntimeException(e);}}
    public void rename(long id,String name,String tag){try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("UPDATE teams SET name=?,tag=? WHERE id=?")){
        ps.setString(1,name);ps.setString(2,tag);ps.setLong(3,id);ps.executeUpdate();
    }catch(Exception e){throw new RuntimeException(e);}}
    public void delete(long id){try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("DELETE FROM teams WHERE id=?")){
        ps.setLong(1,id);ps.executeUpdate();
    }catch(Exception e){throw new RuntimeException(e);}}
    public long join(long userId,String code){
        try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("SELECT id FROM teams WHERE join_code=?")){
            ps.setString(1,code.toUpperCase(Locale.ROOT));try(ResultSet rs=ps.executeQuery()){if(!rs.next())return -1;long teamId=rs.getLong(1);
                try(PreparedStatement insert=con.prepareStatement("INSERT INTO team_members(team_id,user_id) VALUES(?,?)")){insert.setLong(1,teamId);insert.setLong(2,userId);insert.executeUpdate();return teamId;}
            }
        }catch(SQLException e){throw new RuntimeException(e);}
    }
    public void leave(long teamId,long userId){try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("DELETE FROM team_members WHERE team_id=? AND user_id=?")){
        ps.setLong(1,teamId);ps.setLong(2,userId);ps.executeUpdate();
    }catch(Exception e){throw new RuntimeException(e);}}
    public void removeMember(long teamId,long userId){leave(teamId,userId);}
    public String rotateCode(long teamId,String code){try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("UPDATE teams SET join_code=? WHERE id=?")){
        ps.setString(1,code);ps.setLong(2,teamId);ps.executeUpdate();return code;
    }catch(Exception e){throw new RuntimeException(e);}}
    public String joinCode(long teamId){try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("SELECT join_code FROM teams WHERE id=?")){
        ps.setLong(1,teamId);try(ResultSet rs=ps.executeQuery()){return rs.next()?rs.getString(1):null;}
    }catch(Exception e){throw new RuntimeException(e);}}
}
