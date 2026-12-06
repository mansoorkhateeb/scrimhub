package com.scrimhub.servlet;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.scrimhub.dao.TeamDao;
import com.scrimhub.dao.UserDao;
import com.scrimhub.service.TeamService;
import com.scrimhub.util.Db;
import com.scrimhub.util.Json;

import javax.servlet.ServletException;
import javax.servlet.annotation.WebServlet;
import javax.servlet.http.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.sql.*;
import java.util.*;

@WebServlet("/api/teams/*")
public class TeamServlet extends HttpServlet {
    private final TeamService service=new TeamService();
    private final TeamDao dao=new TeamDao();

    @Override protected void doGet(HttpServletRequest req,HttpServletResponse res)throws IOException{
        String path=req.getPathInfo();
        if(path==null||"/".equals(path)||"/join".equals(path)){list(req,res);return;}
        try{
            long id=Long.parseLong(path.substring(1).split("/")[0]);
            Map<String,Object> detail=dao.detail(id);if(detail==null){Json.error(res,404,"NOT_FOUND","Team not found");return;}
            HttpSession s=req.getSession(false);long uid=(Long)s.getAttribute("userId");
            String role=role(uid);
            if(dao.isCaptain(id,uid)||"ADMIN".equals(role))detail.put("joinCode",dao.joinCode(id));
            Json.write(res,200,detail);
        }catch(NumberFormatException e){Json.error(res,404,"NOT_FOUND","Team not found");}
    }
    private void list(HttpServletRequest req,HttpServletResponse res)throws IOException{
        int page=bounded(req.getParameter("page"),1,1_000_000);int size=bounded(req.getParameter("size"),50,50);
        String q=req.getParameter("q");List<Map<String,Object>> rows=dao.list(q,page,size);
        Map<String,Object> out=new LinkedHashMap<>();out.put("items",rows);out.put("page",page);out.put("size",size);Json.write(res,200,out);
    }
    @Override protected void doPost(HttpServletRequest req,HttpServletResponse res)throws IOException{
        String path=req.getPathInfo();
        try{
            long uid=userId(req);JsonObject body=body(req);
            if(path==null||"/".equals(path)){
                long id=service.create(uid,get(body,"name"),get(body,"tag"),req.getRemoteAddr());
                Json.write(res,201,dao.detail(id));
            }else if("/join".equals(path)){
                long id=service.join(uid,get(body,"code"),req.getRemoteAddr());Json.write(res,200,dao.detail(id));
            }else{
                String[] parts=path.substring(1).split("/");
                long id=Long.parseLong(parts[0]);
                if(parts.length==2&&"leave".equals(parts[1])){service.leave(id,uid,req.getRemoteAddr());Json.write(res,200,Map.of("message","Team left")); }
                else if(parts.length==2&&"rotate-code".equals(parts[1])){String code=service.rotateCode(id,uid,role(uid),req.getRemoteAddr());Json.write(res,200,Map.of("joinCode",code));}
                else Json.error(res,404,"NOT_FOUND","Endpoint not found");
            }
        }catch(TeamService.Conflict e){Json.error(res,409,"CONFLICT","User already belongs to a team or team name/tag already exists");}
        catch(TeamService.Forbidden e){Json.error(res,403,"FORBIDDEN","Not allowed");}
        catch(TeamService.NotFound e){Json.error(res,404,"NOT_FOUND","Join code not found");}
        catch(IllegalArgumentException e){Json.error(res,400,"VALIDATION_ERROR",e.getMessage());}
        catch(Exception e){Json.error(res,500,"SERVER_ERROR","Unable to process team request");}
    }
    @Override protected void service(HttpServletRequest req,HttpServletResponse res)throws ServletException,IOException{
        if("PATCH".equalsIgnoreCase(req.getMethod())){doTeamPatch(req,res);return;}
        super.service(req,res);
    }
    private void doTeamPatch(HttpServletRequest req,HttpServletResponse res)throws IOException{
        try{long id=Long.parseLong(req.getPathInfo().substring(1));JsonObject body=body(req);long uid=userId(req);
            service.rename(id,uid,role(uid),get(body,"name"),get(body,"tag"),req.getRemoteAddr());Json.write(res,200,dao.detail(id));
        }catch(TeamService.Forbidden e){Json.error(res,403,"FORBIDDEN","Not allowed");}
        catch(IllegalArgumentException e){Json.error(res,400,"VALIDATION_ERROR",e.getMessage());}
        catch(Exception e){Json.error(res,500,"SERVER_ERROR","Unable to rename team");}
    }
    @Override protected void doDelete(HttpServletRequest req,HttpServletResponse res)throws IOException{
        String path=req.getPathInfo();try{String[] p=path.substring(1).split("/");long id=Long.parseLong(p[0]);long uid=userId(req);
            if(p.length==1){service.delete(id,uid,role(uid),req.getRemoteAddr());res.setStatus(204);}
            else if(p.length==3&&"members".equals(p[1])){service.removeMember(id,uid,role(uid),Long.parseLong(p[2]),req.getRemoteAddr());Json.write(res,200,Map.of("message","Member removed")); }
        }catch(TeamService.Forbidden e){Json.error(res,403,"FORBIDDEN","Not allowed");}
        catch(Exception e){Json.error(res,500,"SERVER_ERROR","Unable to delete team");}
    }
    private long userId(HttpServletRequest req){return (Long)req.getSession(false).getAttribute("userId");}
    private String role(long id){try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("SELECT role FROM users WHERE id=?")){
        ps.setLong(1,id);try(ResultSet rs=ps.executeQuery()){return rs.next()?rs.getString(1):"PLAYER";}
    }catch(Exception e){return "PLAYER";}}
    private JsonObject body(HttpServletRequest req)throws IOException{if(req.getContentLengthLong()>65536)throw new IOException("Request too large");String ct=req.getContentType();if(ct==null||!ct.toLowerCase().startsWith("application/json"))throw new IOException("Unsupported media type");return JsonParser.parseString(new String(req.getInputStream().readAllBytes(),StandardCharsets.UTF_8)).getAsJsonObject();}
    private String get(JsonObject b,String k){return b.has(k)&&!b.get(k).isJsonNull()?b.get(k).getAsString():null;}
    private int bounded(String v,int max,int fallback){try{int n=v==null?fallback:Integer.parseInt(v);return Math.min(max,Math.max(1,n));}catch(Exception e){return fallback;}}
}
