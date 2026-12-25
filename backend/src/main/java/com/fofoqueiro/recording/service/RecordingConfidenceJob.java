// @path backend/src/main/java/com/fofoqueiro/recording/service/RecordingConfidenceJob.java
// @owner backend/recording
// @responsibility Mede quanto das últimas 24 horas cada câmera realmente gravou
// @see docs/MEDIA_PIPELINE.md#confidence-score
package com.fofoqueiro.recording.service;

import com.fofoqueiro.camera.domain.entity.Camera;
import com.fofoqueiro.camera.repository.CameraRepository;
import com.fofoqueiro.chms.repository.CameraHealthStateRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.OffsetDateTime;

@Slf4j
@Component
@RequiredArgsConstructor
public class RecordingConfidenceJob {

    private final CameraRepository cameraRepository;
    private final CameraHealthStateRepository healthStateRepository;
    private final RecordingService recordingService;

    @Scheduled(fixedDelayString = "${recording.confidence-interval-ms:600000}", initialDelayString = "${recording.confidence-initial-delay-ms:60000}")
    public void measureAll() {
        for (Camera camera : cameraRepository.findAllActive()) {
            try {
                healthStateRepository.updateRecordingScore(camera.getId(), camera.isRecordingEnabled() ? score(camera) : null);
            } catch (RuntimeException e) {
                log.warn("Não foi possível medir a gravação de {}: {}", camera.getId(), e.getMessage());
            }
        }
    }

    private BigDecimal score(Camera camera) {
        OffsetDateTime now = OffsetDateTime.now();
        OffsetDateTime from = now.minusDays(1);
        // Câmera cadastrada há uma hora não deve 24 horas de gravação
        if (camera.getCreatedAt().isAfter(from)) from = camera.getCreatedAt();
        long expected = Math.max(1, Duration.between(from, now).toSeconds());
        long recorded = recordingService.findTimeline(camera.getId(), camera.getOrgId(), from, now).recordedSeconds();
        return BigDecimal.valueOf(Math.min(100, recorded * 100.0 / expected)).setScale(2, RoundingMode.HALF_UP);
    }
}
