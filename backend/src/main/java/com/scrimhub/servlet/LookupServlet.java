package com.scrimhub.servlet;

import com.scrimhub.util.Db;
import com.scrimhub.util.Json;

import javax.servlet.annotation.WebServlet;
import javax.servlet.http.*;
import java.io.IOException;
import java.sql.*;
import java.util.*;

@WebServlet({"/api/maps", "/api/agents"})
public class LookupServlet extends HttpServlet {
    @Override protected void doGet(HttpServletRequest req,HttpServletResponse res)throws IOException{
        String path=req.getRequestURI();
        try(Connection con=Db.connection();PreparedStatement ps=con.prepareStatement(path.endsWith("/agents")?"SELECT id,name,role FROM agents":"SELECT id,name FROM maps WHERE active=true");ResultSet rs=ps.executeQuery()){
            List<Map<String,Object>> rows=new ArrayList<>();while(rs.next()){Map<String,Object> r=new LinkedHashMap<>();r.put("id",rs.getLong("id"));r.put("name",rs.getString("name"));if(path.endsWith("/agents"))r.put("role",rs.getString("role"));rows.add(r);}Json.write(res,200,rows);
        }catch(Exception e){Json.error(res,500,"SERVER_ERROR","Unable to load lookups");}
    }
}
