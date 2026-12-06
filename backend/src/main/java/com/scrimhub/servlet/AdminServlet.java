package com.scrimhub.servlet;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParseException;
import com.google.gson.JsonParser;
import com.scrimhub.dao.AuditDao;
import com.scrimhub.service.DemoDataService;
import com.scrimhub.service.TournamentService;
import com.scrimhub.util.Db;
import com.scrimhub.util.Json;

import javax.servlet.ServletException;
import javax.servlet.annotation.WebServlet;
import javax.servlet.http.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.sql.*;
import java.util.*;

@WebServlet("/api/admin/*")
public class AdminServlet extends HttpServlet {
    private final TournamentService tournamentService = new TournamentService();
    private final DemoDataService demoDataService = new DemoDataService();

    @Override protected void doGet(HttpServletRequest req,HttpServletResponse res)throws IOException{
        String path=req.getPathInfo();
        if("/users".equals(path)) users(req,res);else if("/audit".equals(path)) audit(req,res);else if("/tournaments".equals(path)) tournaments(res);else Json.error(res,404,"NOT_FOUND","Endpoint not found");
    }
    private void users(HttpServletRequest req,HttpServletResponse res)throws IOException{
        int page=parse(req.getParameter("page"),1),size=50;String q=req.getParameter("q");
        List<Map<String,Object>> rows=new ArrayList<>();
        try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("SELECT id,username,role,riot_id,enabled,created_at FROM users "+(q==null||q.isBlank()?"":"WHERE lower(username) LIKE lower(?) ")+"ORDER BY username LIMIT ? OFFSET ?")){
            int i=1;if(q!=null&&!q.isBlank())ps.setString(i++,"%"+q+"%");ps.setInt(i++,size);ps.setInt(i,(page-1)*size);try(ResultSet rs=ps.executeQuery()){while(rs.next()){Map<String,Object> r=new LinkedHashMap<>();r.put("id",rs.getLong("id"));r.put("username",rs.getString("username"));r.put("role",rs.getString("role"));r.put("riotId",rs.getString("riot_id"));r.put("enabled",rs.getBoolean("enabled"));rows.add(r);}}
        }catch(Exception e){Json.error(res,500,"SERVER_ERROR","Unable to load users");return;}Json.write(res,200,Map.of("items",rows,"page",page,"size",size));
    }
    private void audit(HttpServletRequest req,HttpServletResponse res)throws IOException{
        int page=parse(req.getParameter("page"),1),size=50;List<Map<String,Object>> rows=new ArrayList<>();
        try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("SELECT id,user_id,action,entity,entity_id,ip,detail,created_at FROM audit_log ORDER BY created_at DESC LIMIT ? OFFSET ?")){
            ps.setInt(1,size);ps.setInt(2,(page-1)*size);try(ResultSet rs=ps.executeQuery()){while(rs.next()){Map<String,Object> r=new LinkedHashMap<>();r.put("id",rs.getLong("id"));r.put("userId",rs.getObject("user_id"));r.put("action",rs.getString("action"));r.put("entity",rs.getString("entity"));r.put("entityId",rs.getObject("entity_id"));r.put("ip",rs.getString("ip"));r.put("detail",rs.getString("detail"));r.put("createdAt",rs.getTimestamp("created_at").toInstant().toString());rows.add(r);}}
        }catch(Exception e){Json.error(res,500,"SERVER_ERROR","Unable to load audit log");return;}Json.write(res,200,Map.of("items",rows,"page",page,"size",size));
    }
    private void tournaments(HttpServletResponse res)throws IOException{
        try{Json.write(res,200,Map.of("items",tournamentService.listForAdmin()));}
        catch(RuntimeException e){Json.error(res,500,"SERVER_ERROR","Unable to load tournaments");}
    }
    @Override protected void service(HttpServletRequest req,HttpServletResponse res)throws ServletException,IOException{
        if("PATCH".equalsIgnoreCase(req.getMethod())){doAdminPatch(req,res);return;}
        super.service(req,res);
    }
    @Override protected void doPost(HttpServletRequest req,HttpServletResponse res)throws IOException{
        if("/demo-teams".equals(req.getPathInfo())){seedDemoTeams(req,res);return;}
        try{
            String path=req.getPathInfo();
            String[] parts=path==null?new String[0]:path.substring(1).split("/");
            if(parts.length!=3||!"tournaments".equals(parts[0])||!"teams".equals(parts[2])){Json.error(res,404,"NOT_FOUND","Endpoint not found");return;}
            if(req.getContentLengthLong()>65536)throw new IllegalArgumentException("Request too large");
            String contentType=req.getContentType();
            if(contentType==null||!contentType.toLowerCase(Locale.ROOT).startsWith("application/json"))throw new IllegalArgumentException("Expected a JSON request");
            byte[] requestBody=req.getInputStream().readNBytes(65537);
            if(requestBody.length>65536)throw new IllegalArgumentException("Request too large");
            JsonElement parsed;
            try{parsed=JsonParser.parseString(new String(requestBody,StandardCharsets.UTF_8));}
            catch(JsonParseException e){throw new IllegalArgumentException("Invalid JSON request");}
            if(!parsed.isJsonObject())throw new IllegalArgumentException("Expected a JSON object");
            JsonObject body=parsed.getAsJsonObject();
            if(!body.has("teamIds")||!body.get("teamIds").isJsonArray())throw new IllegalArgumentException("Team IDs are required");
            List<Long> teamIds=new ArrayList<>();
            for(JsonElement value:body.getAsJsonArray("teamIds")){
                if(!value.isJsonPrimitive()||!value.getAsJsonPrimitive().isNumber())throw new IllegalArgumentException("Team IDs must be numbers");
                teamIds.add(value.getAsLong());
            }
            HttpSession session=req.getSession(false);
            long caller=(Long)session.getAttribute("userId");
            long tournamentId=Long.parseLong(parts[1]);
            tournamentService.addTeamsAsAdmin(caller,tournamentId,teamIds,req.getRemoteAddr());
            Json.write(res,200,tournamentService.get(tournamentId));
        }catch(TournamentService.Forbidden e){Json.error(res,403,"FORBIDDEN","Administrator access required");}
        catch(TournamentService.Conflict e){Json.error(res,409,"CONFLICT",e.getMessage());}
        catch(TournamentService.NotFound e){Json.error(res,404,"NOT_FOUND","Tournament or team not found");}
        catch(IllegalArgumentException|NullPointerException e){Json.error(res,400,"VALIDATION_ERROR",e.getMessage()==null?"Invalid team selection":e.getMessage());}
        catch(Exception e){Json.error(res,500,"SERVER_ERROR","Unable to add teams to tournament");}
    }
    private void seedDemoTeams(HttpServletRequest req,HttpServletResponse res)throws IOException{
        try{
            HttpSession session=req.getSession(false);
            long caller=(Long)session.getAttribute("userId");
            Json.write(res,200,demoDataService.syncChampions2026Teams(caller,req.getRemoteAddr()));
        }catch(DemoDataService.Forbidden e){Json.error(res,403,"FORBIDDEN","Administrator access required");}
        catch(DemoDataService.TooManyTeams e){Json.error(res,409,"TEAM_LIMIT","More than 16 teams already exist. Review the team directory before syncing this roster.");}
        catch(Exception e){Json.error(res,500,"SERVER_ERROR","Unable to seed example teams");}
    }
    private void doAdminPatch(HttpServletRequest req,HttpServletResponse res)throws IOException{
        try{
            String path=req.getPathInfo();
            String[] parts=path==null?new String[0]:path.substring(1).split("/");
            if(parts.length!=2||!"users".equals(parts[0])){Json.error(res,404,"NOT_FOUND","Endpoint not found");return;}
            long id=Long.parseLong(parts[1]);HttpSession s=req.getSession(false);long caller=(Long)s.getAttribute("userId");if(id==caller)throw new IllegalArgumentException("Cannot change your own account");JsonObject b=JsonParser.parseString(new String(req.getInputStream().readAllBytes(),StandardCharsets.UTF_8)).getAsJsonObject();
            if(b.has("enabled")){try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("UPDATE users SET enabled=? WHERE id=?")){ps.setBoolean(1,b.get("enabled").getAsBoolean());ps.setLong(2,id);ps.executeUpdate();}}
            if(b.has("role")){String role=b.get("role").getAsString();if(!List.of("PLAYER","CAPTAIN","ADMIN").contains(role))throw new IllegalArgumentException("Invalid role");try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("UPDATE users SET role=? WHERE id=?")){ps.setString(1,role);ps.setLong(2,id);ps.executeUpdate();}}
            new AuditDao().add(caller,"ADMIN_USER_UPDATE","user",id,req.getRemoteAddr(),"User updated");
            Json.write(res,200,Map.of("message","User updated"));
        }catch(IllegalArgumentException e){Json.error(res,400,"VALIDATION_ERROR",e.getMessage());}catch(Exception e){Json.error(res,500,"SERVER_ERROR","Unable to update user");}
    }
    private int parse(String v,int fallback){try{return Integer.parseInt(v);}catch(Exception e){return fallback;}}
}
