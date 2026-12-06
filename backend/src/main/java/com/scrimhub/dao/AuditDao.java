package com.scrimhub.dao;

import com.scrimhub.util.Db;

import java.sql.Connection;
import java.sql.PreparedStatement;

public class AuditDao {
    public void add(Long userId, String action, String entity, Long entityId, String ip, String detail) {
        String sql = "INSERT INTO audit_log(user_id,action,entity,entity_id,ip,detail) VALUES(?,?,?,?,?,?)";
        try (Connection con = Db.connection(); PreparedStatement ps = con.prepareStatement(sql)) {
            if (userId == null) ps.setNull(1, java.sql.Types.BIGINT); else ps.setLong(1, userId);
            ps.setString(2, action);
            ps.setString(3, entity);
            if (entityId == null) ps.setNull(4, java.sql.Types.BIGINT); else ps.setLong(4, entityId);
            ps.setString(5, ip);
            ps.setString(6, detail);
            ps.executeUpdate();
        } catch (Exception e) {
            throw new RuntimeException("Audit write failed", e);
        }
    }
}
