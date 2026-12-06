package com.scrimhub.filter;

import com.scrimhub.util.Db;
import com.scrimhub.util.Json;

import javax.servlet.*;
import javax.servlet.annotation.WebFilter;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;
import java.io.IOException;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;

@WebFilter({"/api/admin/*", "/admin/*"})
public class RoleFilter implements Filter {
    @Override public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain) throws IOException, ServletException {
        HttpServletRequest req = (HttpServletRequest) request;
        HttpSession session = req.getSession(false);
        Object id = session == null ? null : session.getAttribute("userId");
        if (!(id instanceof Long)) {
            Json.error((HttpServletResponse) response, 403, "FORBIDDEN", "Administrator access required");
            return;
        }
        try (Connection con = Db.connection();
             PreparedStatement ps = con.prepareStatement("SELECT role FROM users WHERE id=? AND enabled=true")) {
            ps.setLong(1, (Long) id);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next() || !"ADMIN".equals(rs.getString("role"))) {
                    Json.error((HttpServletResponse) response, 403, "FORBIDDEN", "Administrator access required");
                    return;
                }
            }
        } catch (Exception e) {
            Json.error((HttpServletResponse) response, 500, "SERVER_ERROR", "Unable to verify role");
            return;
        }
        chain.doFilter(request, response);
    }
}
