package com.scrimhub.servlet;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.scrimhub.dao.UserDao;
import com.scrimhub.service.AuthService;
import com.scrimhub.util.Db;
import com.scrimhub.util.Json;

import javax.servlet.annotation.WebServlet;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;

@WebServlet("/api/auth/*")
public class AuthServlet extends HttpServlet {
    private final AuthService service = new AuthService();

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse res) throws IOException {
        String path = req.getPathInfo();
        if ("/csrf".equals(path)) {
            HttpSession session = req.getSession(true);
            String token = (String) session.getAttribute("csrfToken");
            if (token == null) {
                byte[] bytes = new byte[32];
                new SecureRandom().nextBytes(bytes);
                token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
                session.setAttribute("csrfToken", token);
            }
            Json.write(res, 200, Map.of("csrfToken", token));
        } else if (" /me".trim().equals(path)) {
            me(req, res);
        } else {
            Json.error(res, 404, "NOT_FOUND", "Endpoint not found");
        }
    }

    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse res) throws IOException {
        String path = req.getPathInfo();
        if ("/register".equals(path)) register(req, res);
        else if (" /login".trim().equals(path)) login(req, res);
        else if (" /logout".trim().equals(path)) logout(req, res);
        else if (" /change-password".trim().equals(path)) changePassword(req, res);
        else Json.error(res, 404, "NOT_FOUND", "Endpoint not found");
    }

    private void register(HttpServletRequest req, HttpServletResponse res) throws IOException {
        try {
            JsonObject body = body(req);
            String username = get(body, "username");
            String password = get(body, "password");
            String riotId = get(body, "riotId");
            long id = service.register(username, password, riotId, req.getRemoteAddr());
            HttpSession session = req.getSession(true);
            ensureCsrf(session);
            Json.write(res, 201, Map.of("id", id, "username", username));
        } catch (AuthService.ValidationException e) {
            Json.error(res, 400, "VALIDATION_ERROR", e.getMessage());
        } catch (AuthService.ConflictException e) {
            Json.error(res, 409, "CONFLICT", e.getMessage());
        } catch (Exception e) {
            Json.error(res, 500, "SERVER_ERROR", "Unable to register");
        }
    }

    private void login(HttpServletRequest req, HttpServletResponse res) throws IOException {
        try {
            JsonObject body = body(req);
            UserDao.User user = service.login(get(body, "username"), get(body, "password"), req.getRemoteAddr());
            HttpSession old = req.getSession(false);
            if (old != null) old.invalidate();
            HttpSession session = req.getSession(true);
            session.setAttribute("userId", user.id);
            String csrf = ensureCsrf(session);
            Json.write(res, 200, Map.of("user", meObject(user.id), "csrfToken", csrf));
        } catch (AuthService.InvalidCredentialsException e) {
            Json.error(res, 401, "UNAUTHORIZED", "Invalid username or password");
        } catch (AuthService.LockedException e) {
            Json.error(res, 423, "ACCOUNT_LOCKED", "Account is temporarily locked");
        } catch (Exception e) {
            Json.error(res, 500, "SERVER_ERROR", "Unable to log in");
        }
    }

    private void logout(HttpServletRequest req, HttpServletResponse res) throws IOException {
        HttpSession session = req.getSession(false);
        if (session != null) session.invalidate();
        res.setHeader("Cache-Control", "no-store");
        Json.write(res, 204, "");
    }

    private void me(HttpServletRequest req, HttpServletResponse res) throws IOException {
        HttpSession session = req.getSession(false);
        Object id = session == null ? null : session.getAttribute("userId");
        if (!(id instanceof Long)) { Json.error(res, 401, "UNAUTHORIZED", "Not logged in"); return; }
        Json.write(res, 200, meObject((Long) id));
    }

    private Map<String, Object> meObject(long id) {
        Map<String, Object> result = new LinkedHashMap<>();
        try (Connection con = Db.connection();
             PreparedStatement ps = con.prepareStatement("SELECT u.id,u.username,u.role,u.riot_id,tm.team_id,t.captain_id=t.id as is_captain FROM users u LEFT JOIN team_members tm ON tm.user_id=u.id LEFT JOIN teams t ON t.id=tm.team_id WHERE u.id=?")) {
            ps.setLong(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    result.put("id", rs.getLong("id"));
                    result.put("username", rs.getString("username"));
                    result.put("role", rs.getString("role"));
                    result.put("riotId", rs.getString("riot_id"));
                    long teamId = rs.getLong("team_id");
                    result.put("teamId", rs.wasNull() ? null : teamId);
                    result.put("captainOf", rs.getBoolean("is_captain") ? teamId : null);
                    return result;
                }
            }
        } catch (Exception ignored) {}
        result.put("id", id);
        return result;
    }

    private void changePassword(HttpServletRequest req, HttpServletResponse res) throws IOException {
        try {
            HttpSession session = req.getSession(false);
            Object id = session == null ? null : session.getAttribute("userId");
            JsonObject body = body(req);
            service.changePassword((Long) id, get(body, "currentPassword"), get(body, "newPassword"));
            Json.write(res, 200, Map.of("message", "Password changed"));
        } catch (AuthService.ValidationException e) {
            Json.error(res, 400, "VALIDATION_ERROR", e.getMessage());
        } catch (Exception e) {
            Json.error(res, 500, "SERVER_ERROR", "Unable to change password");
        }
    }

    private JsonObject body(HttpServletRequest req) throws IOException {
        if (req.getContentLengthLong() > 64 * 1024) throw new IOException("Request too large");
        String contentType = req.getContentType();
        if (contentType == null || !contentType.toLowerCase().startsWith("application/json")) throw new IOException("Unsupported media type");
        byte[] bytes = req.getInputStream().readAllBytes();
        if (bytes.length > 64 * 1024) throw new IOException("Request too large");
        return JsonParser.parseString(new String(bytes, StandardCharsets.UTF_8)).getAsJsonObject();
    }

    private String get(JsonObject body, String name) {
        return body.has(name) && !body.get(name).isJsonNull() ? body.get(name).getAsString() : null;
    }

    private String ensureCsrf(HttpSession session) {
        String token = (String) session.getAttribute("csrfToken");
        if (token == null) {
            byte[] bytes = new byte[32];
            new SecureRandom().nextBytes(bytes);
            token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
            session.setAttribute("csrfToken", token);
        }
        return token;
    }
}
