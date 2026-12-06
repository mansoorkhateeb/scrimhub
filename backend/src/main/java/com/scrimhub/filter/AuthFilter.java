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

@WebFilter("/api/*")
public class AuthFilter implements Filter {
    @Override public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain) throws IOException, ServletException {
        HttpServletRequest req = (HttpServletRequest) request;
        String path = req.getRequestURI().substring(req.getContextPath().length());
        if (path.equals("/api/auth/csrf") || path.equals("/api/auth/register") || path.equals("/api/auth/login") || path.equals("/api/health")) {
            chain.doFilter(request, response);
            return;
        }
        HttpSession session = req.getSession(false);
        Object userId = session == null ? null : session.getAttribute("userId");
        if (!(userId instanceof Long)) {
            Json.error((HttpServletResponse) response, 401, "UNAUTHORIZED", "Not logged in");
            return;
        }
        try (Connection con = Db.connection();
             PreparedStatement ps = con.prepareStatement("SELECT enabled FROM users WHERE id=?")) {
            ps.setLong(1, (Long) userId);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next() || !rs.getBoolean("enabled")) {
                    if (session != null) session.invalidate();
                    Json.error((HttpServletResponse) response, 401, "UNAUTHORIZED", "Account unavailable");
                    return;
                }
            }
        } catch (Exception e) {
            Json.error((HttpServletResponse) response, 500, "SERVER_ERROR", "Unable to validate session");
            return;
        }
        chain.doFilter(request, response);
    }
}
