package com.scrimhub.filter;

import com.scrimhub.util.Json;

import javax.servlet.*;
import javax.servlet.annotation.WebFilter;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@WebFilter("/api/auth/*")
public class RateLimitFilter implements Filter {
    private final Map<String, Deque<Long>> requests = new ConcurrentHashMap<>();
    @Override public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain) throws IOException, ServletException {
        HttpServletRequest req = (HttpServletRequest) request;
        String path = req.getPathInfo();
        if (!"/login".equals(path) && !"/register".equals(path) && !"/change-password".equals(path)) {
            chain.doFilter(request, response);
            return;
        }
        String ip = req.getRemoteAddr();
        long now = System.currentTimeMillis();
        Deque<Long> deque = requests.computeIfAbsent(ip + ":" + path, key -> new ArrayDeque<>());
        synchronized (deque) {
            while (!deque.isEmpty() && now - deque.peekFirst() > 60_000) deque.pollFirst();
            if (deque.size() >= 10) {
                HttpServletResponse res = (HttpServletResponse) response;
                res.setHeader("Retry-After", "60");
                Json.error(res, 429, "RATE_LIMITED", "Too many requests");
                return;
            }
            deque.addLast(now);
        }
        chain.doFilter(request, response);
    }
}
