package com.fofoqueiro.recording.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fofoqueiro.camera.service.CameraService;
import com.fofoqueiro.camera.service.CameraService.MediaAccess;
import com.fofoqueiro.shared.event.DomainEventPublisher;
import com.fofoqueiro.shared.event.ViewAudit;
import com.fofoqueiro.recording.domain.entity.Recording;
import com.fofoqueiro.recording.dto.response.DownloadUrlResponse;
import com.fofoqueiro.recording.dto.response.RecordingResponse;
import com.fofoqueiro.recording.dto.response.TimelineResponse;
import com.fofoqueiro.recording.repository.RecordingRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class RecordingService {

    private static final Duration MAX_PERIOD = Duration.ofDays(7);
    private static final Duration MAX_CLIP = Duration.ofMinutes(30);

    private final RecordingRepository recordingRepository;
    private final R2StorageService r2StorageService;
    private final MediaMtxPlaybackClient playbackClient;
    private final CameraService cameraService;
    private final ViewAudit viewAudit;
    private final DomainEventPublisher eventPublisher;

    @Transactional(readOnly = true)
    public Page<RecordingResponse> findByOrg(UUID orgId, Pageable pageable) {
        return recordingRepository.findByOrgId(orgId, pageable).map(RecordingResponse::from);
    }

    public TimelineResponse findTimeline(UUID cameraId, UUID orgId, OffsetDateTime from, OffsetDateTime to) {
        requirePeriod(from, to);
        return timeline(cameraService.mediaAccess(orgId, cameraId), from, to);
    }

    /** A linha do tempo de todas as câmeras da organização de uma vez, para o painel inicial. */
    public List<TimelineResponse> findCoverage(UUID orgId, OffsetDateTime from, OffsetDateTime to) {
        requirePeriod(from, to);
        return cameraService.mediaAccessOfAll(orgId).parallelStream()
                .map(camera -> timeline(camera, from, to))
                .toList();
    }

    @Transactional
    public DownloadUrlResponse findPlayUrl(UUID cameraId, UUID orgId, OffsetDateTime start, Duration duration) {
        MediaAccess camera = cameraService.mediaAccess(orgId, cameraId);
        viewAudit.record("recording.events", "RECORDING_VIEWED", cameraId, auditPayload(camera, orgId, start, duration));
        // fMP4 começa a tocar antes de o arquivo inteiro chegar
        return new DownloadUrlResponse(playbackClient.videoUrl(camera, start, duration, "fmp4"), camera.expiresAt());
    }

    @Transactional
    public DownloadUrlResponse findClipUrl(UUID cameraId, UUID orgId, OffsetDateTime start, Duration duration) {
        if (duration.compareTo(MAX_CLIP) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "O trecho pode ter no máximo " + MAX_CLIP.toMinutes() + " minutos");
        }
        MediaAccess camera = cameraService.mediaAccess(orgId, cameraId);
        eventPublisher.publish("recording.events", "RECORDING_DOWNLOADED", auditPayload(camera, orgId, start, duration));
        // MP4 comum abre em qualquer aparelho
        return new DownloadUrlResponse(playbackClient.videoUrl(camera, start, duration, "mp4"), camera.expiresAt());
    }

    private TimelineResponse timeline(MediaAccess camera, OffsetDateTime from, OffsetDateTime to) {
        return TimelineResponse.of(camera.cameraId(), playbackClient.segments(camera, from, to));
    }

    private static void requirePeriod(OffsetDateTime from, OffsetDateTime to) {
        if (!from.isBefore(to) || Duration.between(from, to).compareTo(MAX_PERIOD) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Escolha um período de até " + MAX_PERIOD.toDays() + " dias");
        }
    }

    private static Map<String, Object> auditPayload(MediaAccess camera, UUID orgId, OffsetDateTime start, Duration duration) {
        return Map.of(
                "cameraId", camera.cameraId().toString(),
                "orgId", orgId.toString(),
                "name", camera.cameraName(),
                "start", start.toString(),
                "seconds", duration.toSeconds());
    }

    @Transactional(readOnly = true)
    public DownloadUrlResponse findDownloadUrl(UUID recordingId, UUID orgId) {
        Recording recording = recordingRepository.findById(recordingId)
                .filter(r -> r.getOrgId().equals(orgId))
                .orElseThrow(() -> new EntityNotFoundException("Gravação não encontrada"));
        String url = r2StorageService.generatePresignedDownloadUrl(recording.getR2Key(), Duration.ofHours(1));
        return new DownloadUrlResponse(url, OffsetDateTime.now().plusHours(1));
    }

    @Transactional
    public void registerRecording(JsonNode node) {
        UUID orgId = UUID.fromString(node.get("orgId").asText());
        recordingRepository.save(Recording.builder()
                .orgId(orgId)
                .cameraId(UUID.fromString(node.get("cameraId").asText()))
                .r2Key(node.get("r2Key").asText())
                .startedAt(OffsetDateTime.parse(node.get("startedAt").asText()))
                .endedAt(node.has("endedAt") ? OffsetDateTime.parse(node.get("endedAt").asText()) : null)
                .durationSeconds(node.has("durationSeconds") ? node.get("durationSeconds").asInt() : null)
                .sizeBytes(node.has("sizeBytes") ? node.get("sizeBytes").asLong() : null)
                .hasMotion(node.has("hasMotion") && node.get("hasMotion").asBoolean())
                .build());
    }

    @Transactional
    @Scheduled(cron = "0 0 2 * * *")
    public void cleanupExpiredRecordings() {
        recordingRepository.findAll().stream()
                .map(r -> r.getOrgId())
                .distinct()
                .forEach(orgId -> {
                    OffsetDateTime cutoff = OffsetDateTime.now().minusDays(30);
                    List<Recording> expired = recordingRepository.findExpiredRecordings(orgId, cutoff);
                    for (Recording r : expired) {
                        r2StorageService.deleteObject(r.getR2Key());
                        recordingRepository.delete(r);
                    }
                    log.info("Cleaned up {} expired recordings for org {}", expired.size(), orgId);
                });
    }

    @Transactional
    public void delete(UUID recordingId, UUID orgId) {
        Recording recording = recordingRepository.findById(recordingId)
                .filter(r -> r.getOrgId().equals(orgId))
                .orElseThrow(() -> new EntityNotFoundException("Gravação não encontrada"));
        r2StorageService.deleteObject(recording.getR2Key());
        recordingRepository.delete(recording);
    }
}
