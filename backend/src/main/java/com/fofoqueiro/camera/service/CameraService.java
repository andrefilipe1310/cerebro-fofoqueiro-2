package com.fofoqueiro.camera.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fofoqueiro.camera.domain.entity.Camera;
import com.fofoqueiro.camera.domain.enums.CameraStatus;
import com.fofoqueiro.camera.dto.request.CreateCameraRequest;
import com.fofoqueiro.camera.dto.request.UpdateCameraRequest;
import com.fofoqueiro.camera.dto.response.CameraResponse;
import com.fofoqueiro.camera.dto.response.StreamUrlResponse;
import com.fofoqueiro.camera.dto.response.TestConnectionResponse;
import com.fofoqueiro.camera.repository.CameraRepository;
import com.fofoqueiro.camera.repository.LocationRepository;
import com.fofoqueiro.shared.event.DomainEventPublisher;
import com.fofoqueiro.shared.event.ViewAudit;
import com.fofoqueiro.tenant.dto.response.TenantResponse;
import com.fofoqueiro.tenant.service.TenantService;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CameraService {

    private final CameraRepository cameraRepository;
    private final DomainEventPublisher eventPublisher;
    private final EncryptionService encryptionService;
    private final LocationRepository locationRepository;
    private final MediaMtxSyncService mediaMtxSyncService;
    private final RtspProbe rtspProbe;
    private final TenantService tenantService;
    private final ViewAudit viewAudit;

    @Value("${mediamtx.public-url:http://localhost:8889}")
    private String mediamtxPublicUrl;

    @Value("${mediamtx.hls-url:http://localhost:8888}")
    private String mediamtxHlsUrl;

    @Transactional(readOnly = true)
    public Page<CameraResponse> list(UUID orgId, Pageable pageable) {
        return cameraRepository.findActiveByOrgId(orgId, pageable)
                .map(CameraResponse::from);
    }

    @Transactional(readOnly = true)
    public CameraResponse getById(UUID orgId, UUID cameraId) {
        Camera camera = cameraRepository.findByOrgIdAndId(orgId, cameraId)
                .orElseThrow(() -> new EntityNotFoundException("Câmera não encontrada"));
        return CameraResponse.from(camera);
    }

    @Transactional
    public CameraResponse create(UUID orgId, CreateCameraRequest req) {
        requireRoomInPlan(orgId);
        requireOwnLocation(orgId, req.locationId());
        Camera camera = Camera.builder()
                .orgId(orgId)
                .locationId(req.locationId())
                .name(req.name())
                .rtspUrlEncrypted(encryptAddress(req.rtspUrl()))
                .subStreamUrlEncrypted(encryptAddress(req.subStreamUrl()))
                .lat(req.lat())
                .lng(req.lng())
                .ptzEnabled(req.ptzEnabled())
                .recordingEnabled(req.recordingEnabled() == null || req.recordingEnabled())
                .status(CameraStatus.UNKNOWN)
                .build();

        cameraRepository.save(camera);
        publishCameraEvent(camera, "CAMERA_CREATED");

        mediaMtxSyncService.register(camera);

        return CameraResponse.from(camera);
    }

    @Transactional
    public CameraResponse update(UUID orgId, UUID cameraId, UpdateCameraRequest req) {
        Camera camera = cameraRepository.findByOrgIdAndId(orgId, cameraId)
                .orElseThrow(() -> new EntityNotFoundException("Câmera não encontrada"));

        requireOwnLocation(orgId, req.locationId());
        if (req.name() != null) camera.setName(req.name());
        camera.setLocationId(req.locationId());
        camera.setLat(req.lat());
        camera.setLng(req.lng());
        boolean mediaChanged = false;
        if (req.rtspUrl() != null && !req.rtspUrl().isBlank()) {
            camera.setRtspUrlEncrypted(encryptAddress(req.rtspUrl()));
            camera.setStreamToken(null);
            mediaChanged = true;
        }
        if (req.recordingEnabled() != null && req.recordingEnabled() != camera.isRecordingEnabled()) {
            camera.setRecordingEnabled(req.recordingEnabled());
            mediaChanged = true;
        }
        if (req.ptzEnabled() != null) camera.setPtzEnabled(req.ptzEnabled());

        cameraRepository.save(camera);

        publishCameraEvent(camera, "CAMERA_UPDATED");
        if (mediaChanged) mediaMtxSyncService.register(camera);

        return CameraResponse.from(camera);
    }

    @Transactional
    public void delete(UUID orgId, UUID cameraId) {
        Camera camera = cameraRepository.findByOrgIdAndId(orgId, cameraId)
                .orElseThrow(() -> new EntityNotFoundException("Câmera não encontrada"));
        camera.setStatus(CameraStatus.DELETED);
        camera.setStreamToken(null);
        cameraRepository.save(camera);
        mediaMtxSyncService.unregister(camera);
        publishCameraEvent(camera, "CAMERA_DELETED");
    }

    @Transactional
    public StreamUrlResponse getStreamUrl(UUID orgId, UUID cameraId) {
        Camera camera = cameraRepository.findByOrgIdAndId(orgId, cameraId)
                .orElseThrow(() -> new EntityNotFoundException("Câmera não encontrada"));

        String path = camera.mediaPath();
        String token = streamToken(camera);
        viewAudit.record("camera.events", "CAMERA_VIEWED", camera.getId(), eventPayload(camera));

        return new StreamUrlResponse(
                String.format("%s/%s/whep?token=%s", mediamtxPublicUrl, path, token),
                String.format("%s/%s/index.m3u8?token=%s", mediamtxHlsUrl, path, token),
                null,
                camera.getStreamTokenExpiresAt()
        );
    }

    /** O que é preciso para pedir as gravações de uma câmera ao MediaMTX. */
    public record MediaAccess(UUID cameraId, String cameraName, String path, String token, OffsetDateTime expiresAt) {}

    @Transactional
    public MediaAccess mediaAccess(UUID orgId, UUID cameraId) {
        return cameraRepository.findByOrgIdAndId(orgId, cameraId)
                .map(this::mediaAccess)
                .orElseThrow(() -> new EntityNotFoundException("Câmera não encontrada"));
    }

    @Transactional
    public List<MediaAccess> mediaAccessOfAll(UUID orgId) {
        return cameraRepository.findActiveByOrgId(orgId, Pageable.unpaged()).map(this::mediaAccess).toList();
    }

    private MediaAccess mediaAccess(Camera camera) {
        String token = streamToken(camera);
        return new MediaAccess(camera.getId(), camera.getName(), camera.mediaPath(), token, camera.getStreamTokenExpiresAt());
    }

    /** Renova um pouco antes de vencer, para não entregar um endereço que morre em seguida. */
    private String streamToken(Camera camera) {
        if (camera.getStreamToken() == null || camera.getStreamTokenExpiresAt() == null
                || camera.getStreamTokenExpiresAt().isBefore(OffsetDateTime.now().plusMinutes(5))) {
            camera.setStreamToken(UUID.randomUUID().toString().replace("-", ""));
            camera.setStreamTokenExpiresAt(OffsetDateTime.now().plusHours(1));
            cameraRepository.save(camera);
        }
        return camera.getStreamToken();
    }

    public TestConnectionResponse testConnection(String rtspUrl) {
        try {
            return rtspProbe.test(RtspAddress.parse(rtspUrl));
        } catch (ResponseStatusException invalidAddress) {
            return new TestConnectionResponse(false, invalidAddress.getReason(), null);
        }
    }

    public TestConnectionResponse testConnectionById(UUID orgId, UUID cameraId) {
        Camera camera = cameraRepository.findByOrgIdAndId(orgId, cameraId)
                .orElseThrow(() -> new EntityNotFoundException("Câmera não encontrada"));
        if (camera.getRtspUrlEncrypted() == null) {
            return new TestConnectionResponse(false, "URL RTSP não configurada", null);
        }
        String rtspUrl = encryptionService.decrypt(camera.getRtspUrlEncrypted());
        return testConnection(rtspUrl);
    }

    private String encryptAddress(String rtspUrl) {
        if (rtspUrl == null || rtspUrl.isBlank()) return null;
        return encryptionService.encrypt(RtspAddress.parse(rtspUrl).uri().toString());
    }

    private void requireOwnLocation(UUID orgId, UUID locationId) {
        if (locationId != null && locationRepository.findByOrgIdAndId(orgId, locationId).isEmpty()) {
            throw new EntityNotFoundException("Local não encontrado");
        }
    }

    private void requireRoomInPlan(UUID orgId) {
        TenantResponse org = tenantService.findById(orgId);
        if (cameraRepository.countActiveByOrgId(orgId) >= org.maxCameras()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "O plano " + org.plan() + " permite até " + org.maxCameras() + " câmeras, e todas já estão em uso");
        }
    }

    private void publishCameraEvent(Camera camera, String eventType) {
        eventPublisher.publish("camera.events", eventType, eventPayload(camera));
    }

    private static Map<String, Object> eventPayload(Camera camera) {
        return Map.of(
                "cameraId", camera.getId().toString(),
                "orgId", camera.getOrgId().toString(),
                "name", camera.getName(),
                "status", camera.getStatus().name());
    }
}
