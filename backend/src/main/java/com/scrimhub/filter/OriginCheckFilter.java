package com.scrimhub.filter;

import com.scrimhub.util.Json;

import javax.servlet.*;
import javax.servlet.annotation.WebFilter;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.IOException;

@WebFilter("/api/*")
public class OriginCheckFilter implements Filter {
    @Override public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain) throws IOException, ServletException {
        HttpServletRequest req = (HttpServletRequest) request;
        String method = req.getMethod();
        if (!"GET".equalsIgnoreCase(method) && !"HEAD".equalsIgnoreCase(method) && !"OPTIONS".equalsIgnoreCase(method)) {
            String allowed = System.getenv("ALLOWED_ORIGIN");
            if (allowed == null || allowed.isBlank()) allowed = "http://localhost:3000";
            String origin = req.getHeader("Origin");
            if (origin == null) origin = req.getHeader("Referer");
            if (origin != null && origin.endsWith("/")) origin = origin.substring(0, origin.length() - 1);
            if (allowed.endsWith("/")) allowed = allowed.substring(0, allowed.length() - 1);
            if (origin == null || (!origin.equals(allowed) && !origin.startsWith(allowed + "/"))) {
                Json.error((HttpServletResponse) response, 403, "FORBIDDEN", "Invalid request origin");
                return;
            }
        }
        chain.doFilter(request, response);
    }
}
