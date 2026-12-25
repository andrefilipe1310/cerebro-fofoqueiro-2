package com.fofoqueiro.audit.repository;

import com.fofoqueiro.audit.domain.entity.AuditLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AuditLogRepository extends JpaRepository<AuditLog, UUID> {

    Optional<AuditLog> findByEventId(String eventId);

    String FILTERS = """
            WHERE org_id = :orgId
              AND (CAST(:action AS text) IS NULL OR action = CAST(:action AS text))
              AND (CAST(:userId AS uuid) IS NULL OR user_id = CAST(:userId AS uuid))
              AND (CAST(:from AS timestamptz) IS NULL OR occurred_at >= CAST(:from AS timestamptz))
              AND (CAST(:to AS timestamptz) IS NULL OR occurred_at < CAST(:to AS timestamptz))
            """;

    @Query(value = "SELECT * FROM audit.audit_logs " + FILTERS + " ORDER BY occurred_at DESC",
           countQuery = "SELECT count(*) FROM audit.audit_logs " + FILTERS,
           nativeQuery = true)
    Page<AuditLog> search(UUID orgId, String action, UUID userId, OffsetDateTime from, OffsetDateTime to, Pageable pageable);
}
