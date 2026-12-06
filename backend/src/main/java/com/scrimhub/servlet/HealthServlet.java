package com.scrimhub.servlet;

import com.scrimhub.util.Db;
import com.scrimhub.util.Json;

import javax.servlet.annotation.WebServlet;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.sql.Connection;

@WebServlet("/api/health")
public class HealthServlet extends HttpServlet {
    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response) {
        try (Connection connection = Db.connection()) {
            Json.write(response, 200, java.util.Map.of("status", "ok", "database", "connected"));
        } catch (Exception e) {
            try {
                Json.error(response, 500, "DATABASE_ERROR", "Database unavailable");
            } catch (Exception ignored) {}
        }
    }
}
