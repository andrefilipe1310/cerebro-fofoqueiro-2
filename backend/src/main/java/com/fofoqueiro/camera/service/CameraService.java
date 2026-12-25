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
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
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
        if (req.locationId() != null) camera.setLocationId(req.locationId());
        if (req.lat() != null) camera.setLat(req.lat());
        if (req.lng() != null) camera.setLng(req.lng());
        boolean rtspChanged = false;
        if (req.rtspUrl() != null && !req.rtspUrl().isBlank()) {
            camera.setRtspUrlEncrypted(encryptAddress(req.rtspUrl()));
            camera.setStreamToken(null);
            rtspChanged = true;
        }
        if (req.ptzEnabled() != null) camera.setPtzEnabled(req.ptzEnabled());

        cameraRepository.save(camera);

        if (rtspChanged) mediaMtxSyncService.register(camera);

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

        if (camera.getStreamToken() == null || camera.getStreamTokenExpiresAt() == null
                || camera.getStreamTokenExpiresAt().isBefore(OffsetDateTime.now())) {
            String token = UUID.randomUUID().toString().replace("-", "");
            camera.setStreamToken(token);
            camera.setStreamTokenExpiresAt(OffsetDateTime.now().plusHours(1));
            cameraRepository.save(camera);
        }

        String path = camera.mediaPath();
        String token = camera.getStreamToken();

        return new StreamUrlResponse(
                String.format("%s/%s/whep?token=%s", mediamtxPublicUrl, path, token),
                String.format("%s/%s/index.m3u8?token=%s", mediamtxHlsUrl, path, token),
                null,
                camera.getStreamTokenExpiresAt()
        );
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

    private void publishCameraEvent(Camera camera, String eventType) {
        eventPublisher.publish("camera.events", eventType, Map.of(
                "cameraId", camera.getId().toString(),
                "orgId", camera.getOrgId().toString(),
                "name", camera.getName(),
                "status", camera.getStatus().name()));
    }
}
