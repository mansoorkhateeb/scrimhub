package com.scrimhub.util;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonObject;

import javax.servlet.http.HttpServletResponse;
import java.io.IOException;

public final class Json {
    private static final Gson GSON = new GsonBuilder().serializeNulls().create();
    private Json() {}
    public static Gson gson() { return GSON; }

    public static <T> T read(String body, Class<T> type) {
        return GSON.fromJson(body, type);
    }

    public static void write(HttpServletResponse response, int status, Object value) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write(GSON.toJson(value));
    }

    public static void error(HttpServletResponse response, int status, String code, String message) throws IOException {
        JsonObject fields = new JsonObject();
        JsonObject error = new JsonObject();
        error.addProperty("code", code);
        error.addProperty("message", message);
        error.add("fields", fields);
        JsonObject root = new JsonObject();
        root.add("error", error);
        write(response, status, root);
    }
}
