package com.scrimhub.util;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;

public final class Db {
    private static volatile HikariDataSource dataSource;

    private Db() {}

    public static synchronized void init() {
        if (dataSource != null) return;
        String url = env("DB_URL", "jdbc:postgresql://localhost:5432/scrimhub");
        HikariConfig config = new HikariConfig();
        config.setJdbcUrl(url);
        config.setDriverClassName("org.postgresql.Driver");
        config.setUsername(env("DB_USER", "scrimhub"));
        config.setPassword(env("DB_PASSWORD", "scrimhub"));
        config.setMaximumPoolSize(Integer.parseInt(env("DB_POOL_MAX", "8")));
        config.setPoolName("ScrimHubPool");
        dataSource = new HikariDataSource(config);
    }

    public static DataSource dataSource() {
        if (dataSource == null) throw new IllegalStateException("Database has not been initialized");
        return dataSource;
    }

    public static Connection connection() throws SQLException {
        return dataSource().getConnection();
    }

    public static void close() {
        if (dataSource != null) dataSource.close();
        dataSource = null;
    }

    private static String env(String name, String fallback) {
        String value = System.getenv(name);
        return value == null || value.isBlank() ? fallback : value;
    }
}
