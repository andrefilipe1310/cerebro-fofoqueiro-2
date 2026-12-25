package com.fofoqueiro.chms.repository;

import com.fofoqueiro.chms.domain.entity.CameraHealthState;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Repository
public interface CameraHealthStateRepository extends JpaRepository<CameraHealthState, UUID> {

    @Query(value = "SELECT * FROM health.camera_health_state WHERE org_id = :orgId",
           nativeQuery = true)
    List<CameraHealthState> findByOrgId(UUID orgId);

    @Modifying
    @Transactional
    @Query(value = "UPDATE health.camera_health_state SET recording_confidence_score = CAST(:score AS numeric) WHERE camera_id = :cameraId",
           nativeQuery = true)
    void updateRecordingScore(UUID cameraId, BigDecimal score);
}
