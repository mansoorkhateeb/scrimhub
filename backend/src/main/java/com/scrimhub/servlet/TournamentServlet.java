package com.scrimhub.servlet;

import com.google.gson.*;
import com.scrimhub.service.TournamentService;
import com.scrimhub.util.Json;
import javax.servlet.annotation.WebServlet;
import javax.servlet.http.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.*;

@WebServlet("/api/tournaments/*")
public class TournamentServlet extends HttpServlet {
    private final TournamentService service = new TournamentService();

    @Override protected void doGet(HttpServletRequest req,HttpServletResponse res)throws IOException{
        String path=req.getPathInfo();
        try{
            if(path==null||"/".equals(path)){Json.write(res,200,Map.of("items",service.list()));return;}
            String[] parts=path.substring(1).split("/");
            if(parts.length!=1){Json.error(res,404,"NOT_FOUND","Endpoint not found");return;}
            Json.write(res,200,service.get(Long.parseLong(parts[0])));
        }catch(TournamentService.NotFound e){Json.error(res,404,"NOT_FOUND","Tournament not found");}
        catch(NumberFormatException e){Json.error(res,400,"VALIDATION_ERROR","Invalid tournament id");}
        catch(Exception e){Json.error(res,500,"SERVER_ERROR","Unable to load tournaments");}
    }

    @Override protected void doPost(HttpServletRequest req,HttpServletResponse res)throws IOException{
        try{
            long userId=(Long)req.getSession(false).getAttribute("userId");
            JsonObject body=body(req);
            String path=req.getPathInfo();
            if(path==null||"/".equals(path)){
                String name=get(body,"name");
                int capacity=body.has("teamCapacity")?body.get("teamCapacity").getAsInt():8;
                String format=get(body,"seriesFormat");if(format==null)format="BO3";
                boolean reset=!body.has("grandFinalReset")||body.get("grandFinalReset").getAsBoolean();
                long id=service.create(userId,name,capacity,format,reset,req.getRemoteAddr());
                Json.write(res,201,service.get(id));return;
            }
            String[] parts=path.substring(1).split("/");
            long id=Long.parseLong(parts[0]);
            if(parts.length==2&&"settings".equals(parts[1])){
                if(!body.has("name")||!body.has("teamCapacity")||!body.has("seriesFormat")||!body.has("grandFinalReset"))throw new IllegalArgumentException("Tournament settings are required");
                service.updateSettings(userId,id,get(body,"name"),body.get("teamCapacity").getAsInt(),get(body,"seriesFormat"),body.get("grandFinalReset").getAsBoolean(),req.getRemoteAddr());
                Json.write(res,200,service.get(id));
            }else if(parts.length==2&&"register".equals(parts[1])){
                service.register(userId,id,body.get("teamId").getAsLong(),req.getRemoteAddr());
                Json.write(res,200,service.get(id));
            }else if(parts.length==2&&"seed".equals(parts[1])){
                List<Long> order=null;
                if(body.has("teamIds")&&body.get("teamIds").isJsonArray()){
                    order=new ArrayList<>();for(JsonElement value:body.getAsJsonArray("teamIds"))order.add(value.getAsLong());
                }
                service.seed(userId,id,get(body,"mode"),order,req.getRemoteAddr());
                Json.write(res,200,service.get(id));
            }else if(parts.length==4&&"matches".equals(parts[1])&&"schedule".equals(parts[3])){
                service.schedule(userId,id,Long.parseLong(parts[2]),get(body,"scheduledAt"),req.getRemoteAddr());
                Json.write(res,200,service.get(id));
            }else Json.error(res,404,"NOT_FOUND","Endpoint not found");
        }catch(TournamentService.Forbidden e){Json.error(res,403,"FORBIDDEN","Only the tournament organizer can manage this action");}
        catch(TournamentService.Conflict e){Json.error(res,409,"CONFLICT",e.getMessage());}
        catch(TournamentService.NotFound e){Json.error(res,404,"NOT_FOUND","Tournament or match not found");}
        catch(IllegalArgumentException|NullPointerException e){Json.error(res,400,"VALIDATION_ERROR",e.getMessage()==null?"Missing or invalid tournament fields":e.getMessage());}
        catch(Exception e){Json.error(res,500,"SERVER_ERROR","Unable to process tournament request");}
    }

    private JsonObject body(HttpServletRequest req)throws IOException{
        if(req.getContentLengthLong()>65536)throw new IOException("Request too large");
        String contentType=req.getContentType();
        if(contentType==null||!contentType.toLowerCase(Locale.ROOT).startsWith("application/json"))throw new IllegalArgumentException("Expected a JSON request");
        return JsonParser.parseString(new String(req.getInputStream().readAllBytes(),StandardCharsets.UTF_8)).getAsJsonObject();
    }
    private String get(JsonObject body,String key){return body.has(key)&&!body.get(key).isJsonNull()?body.get(key).getAsString():null;}
}
