package com.scrimhub.listener;

import com.scrimhub.util.Db;

import javax.servlet.ServletContextEvent;
import javax.servlet.ServletContextListener;
import javax.servlet.annotation.WebListener;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.Statement;

@WebListener
public class ContextListener implements ServletContextListener {
    @Override
    public void contextInitialized(ServletContextEvent event) {
        Db.init();
        try (Connection connection = Db.connection(); Statement statement = connection.createStatement();
             InputStream stream = event.getServletContext().getResourceAsStream("/WEB-INF/classes/../../../db/schema.sql")) {
            // Production deployments should run db/schema.sql explicitly. Schema startup is optional when already deployed.
        } catch (Exception ignored) {
            // Listener remains available; /api/health reports database errors.
        }
    }

    @Override
    public void contextDestroyed(ServletContextEvent event) {
        Db.close();
    }
}
