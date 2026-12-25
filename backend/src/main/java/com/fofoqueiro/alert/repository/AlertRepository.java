package com.fofoqueiro.alert.repository;

import com.fofoqueiro.alert.domain.entity.Alert;
import com.fofoqueiro.alert.domain.enums.AlertStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AlertRepository extends JpaRepository<Alert, UUID> {

    @Query(value = "SELECT * FROM alerts.alerts WHERE org_id = :orgId ORDER BY triggered_at DESC",
           countQuery = "SELECT count(*) FROM alerts.alerts WHERE org_id = :orgId",
           nativeQuery = true)
    Page<Alert> findByOrgId(UUID orgId, Pageable pageable);

    @Query(value = "SELECT * FROM alerts.alerts WHERE org_id = :orgId AND status = :#{#status.name()} ORDER BY triggered_at DESC",
           countQuery = "SELECT count(*) FROM alerts.alerts WHERE org_id = :orgId AND status = :#{#status.name()}",
           nativeQuery = true)
    Page<Alert> findByOrgIdAndStatus(UUID orgId, AlertStatus status, Pageable pageable);

    @Modifying
    @Query(value = "UPDATE alerts.alerts SET status = 'ACKNOWLEDGED', acknowledged_by = :userId, acknowledged_at = NOW() WHERE org_id = :orgId AND status = 'TRIGGERED'",
           nativeQuery = true)
    int acknowledgeAll(UUID orgId, UUID userId);

    @Modifying
    @Query(value = "UPDATE alerts.alerts SET status = 'RESOLVED', resolved_at = NOW() WHERE camera_id = :cameraId AND type = 'CAMERA_OFFLINE' AND resolved_at IS NULL",
           nativeQuery = true)
    void resolveOffline(UUID cameraId);

    /** Quedas que continuam sem solução e ninguém reconheceu. */
    @Query(value = "SELECT * FROM alerts.alerts WHERE type = 'CAMERA_OFFLINE' AND status = 'TRIGGERED' AND notified_at IS NULL AND triggered_at < :before ORDER BY org_id, triggered_at",
           nativeQuery = true)
    List<Alert> findOfflineToNotify(OffsetDateTime before);

    Optional<Alert> findBySourceEventId(String sourceEventId);
}
