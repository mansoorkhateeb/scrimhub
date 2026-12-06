package com.scrimhub.servlet;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.scrimhub.dao.ScrimDao;
import com.scrimhub.service.ScrimService;
import com.scrimhub.util.Db;
import com.scrimhub.util.Json;

import javax.servlet.annotation.WebServlet;
import javax.servlet.http.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.sql.*;
import java.util.*;

@WebServlet("/api/scrims/*")
public class ScrimServlet extends HttpServlet {
    private final ScrimService service=new ScrimService();
    private final com.scrimhub.service.VetoService veto=new com.scrimhub.service.VetoService();
    @Override protected void doGet(HttpServletRequest req,HttpServletResponse res)throws IOException{
        String path=req.getPathInfo();
        try{
            if(path==null||"/".equals(path)){Long teamId=req.getParameter("teamId")==null?null:Long.parseLong(req.getParameter("teamId"));String status=req.getParameter("status");Json.write(res,200,Map.of("items",service.dao().list(teamId,status)));return;}
            String[] parts=path.substring(1).split("/");
            long id=Long.parseLong(parts[0]);
            if(parts.length==2&&"veto".equals(parts[1]))Json.write(res,200,veto.detail(id,userId(req)));
            else if(parts.length==1)Json.write(res,200,service.detail(id,userId(req)));
            else Json.error(res,404,"NOT_FOUND","Endpoint not found");
        }catch(ScrimService.NotFound e){Json.error(res,404,"NOT_FOUND","Scrim not found");}
        catch(ScrimService.Forbidden e){Json.error(res,403,"FORBIDDEN","Not a participant in this scrim");}
        catch(Exception e){Json.error(res,500,"SERVER_ERROR","Unable to load scrims");}
    }
    @Override protected void doPost(HttpServletRequest req,HttpServletResponse res)throws IOException{
        String path=req.getPathInfo();
        long uid=userId(req);
        try{
            if(path==null||"/".equals(path)){
                JsonObject b=body(req);long opponent=Long.parseLong(get(b,"opponentTeamId"));String scheduled=get(b,"scheduledAt");String notes=get(b,"notes");
                String format=get(b,"seriesFormat");if(format==null)format="BO1";
                long id=service.propose(uid,role(uid),opponent,scheduled,notes,format,req.getRemoteAddr());Json.write(res,201,service.detail(id,uid));
            }else{
                String[] p=path.substring(1).split("/");
                long id=Long.parseLong(p[0]);
                if(p.length==2&&List.of("accept","decline","cancel").contains(p[1])){service.transition(uid,role(uid),id,p[1],req.getRemoteAddr());Json.write(res,200,service.detail(id,uid));}
                else if(p.length==2&&"lobby".equals(p[1])){
                    JsonObject b=body(req);service.updateLobbyCode(uid,id,get(b,"code"),req.getRemoteAddr());Json.write(res,200,service.detail(id,uid));
                }
                else if(p.length==3&&"veto".equals(p[1])&&"toss".equals(p[2]))Json.write(res,200,veto.toss(id,uid,req.getRemoteAddr()));
                else if(p.length==3&&"veto".equals(p[1])&&"advantage".equals(p[2])){
                    JsonObject b=body(req);Json.write(res,200,veto.chooseAdvantage(id,uid,get(b,"advantage"),req.getRemoteAddr()));
                }
                else if(p.length==3&&"veto".equals(p[1])&&"action".equals(p[2])){
                    JsonObject b=body(req);Json.write(res,200,veto.action(id,uid,get(b,"type"),longValue(b,"mapId"),get(b,"side"),req.getRemoteAddr()));
                }
                else if(p.length==2&&"result".equals(p[1])){
                    String json=new String(req.getInputStream().readAllBytes(),StandardCharsets.UTF_8);
                    ScrimService.ResultRequest request=new com.google.gson.Gson().fromJson(json,ScrimService.ResultRequest.class);
                    boolean simulate="true".equals(req.getParameter("simulateFailure"));
                    long matchId=service.recordResult(uid,id,request,simulate,req.getRemoteAddr());
                    Json.write(res,200,Map.of("matchId",matchId,"message","Result recorded"));
                }else Json.error(res,404,"NOT_FOUND","Endpoint not found");
            }
        }catch(ScrimService.Forbidden e){Json.error(res,403,"FORBIDDEN","Not allowed");}
        catch(ScrimService.Conflict e){Json.error(res,409,"CONFLICT",e.getMessage()==null?"Invalid scrim state or duplicate result":e.getMessage());}
        catch(ScrimService.Validation e){Json.error(res,400,"VALIDATION_ERROR","Invalid match result, lobby code, or veto choice");}
        catch(ScrimService.NotFound e){Json.error(res,404,"NOT_FOUND","Scrim not found");}
        catch(ScrimService.DemoFailure e){Json.error(res,500,"SERVER_ERROR","Generic server error");}
        catch(IllegalArgumentException e){Json.error(res,400,"VALIDATION_ERROR",e.getMessage());}
        catch(IOException|RuntimeException e){Json.error(res,500,"SERVER_ERROR","Unable to process scrim request");}
    }
    private long userId(HttpServletRequest req){return (Long)req.getSession(false).getAttribute("userId");}
    private String role(long id){try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement("SELECT role FROM users WHERE id=?")){
        ps.setLong(1,id);try(ResultSet rs=ps.executeQuery()){return rs.next()?rs.getString(1):"PLAYER";}
    }catch(Exception e){return "PLAYER";}}
    private JsonObject body(HttpServletRequest req)throws IOException{if(req.getContentLengthLong()>65536)throw new IOException("Request too large");String ct=req.getContentType();if(ct==null||!ct.toLowerCase().startsWith("application/json"))throw new IOException("Unsupported");return JsonParser.parseString(new String(req.getInputStream().readAllBytes(),StandardCharsets.UTF_8)).getAsJsonObject();}
    private String get(JsonObject b,String k){return b.has(k)&&!b.get(k).isJsonNull()?b.get(k).getAsString():null;}
    private long longValue(JsonObject b,String k){return b.has(k)&&!b.get(k).isJsonNull()?b.get(k).getAsLong():0;}
}
