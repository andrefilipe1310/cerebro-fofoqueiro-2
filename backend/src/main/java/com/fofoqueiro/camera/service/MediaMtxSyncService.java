// @path backend/src/main/java/com/fofoqueiro/camera/service/MediaMtxSyncService.java
// @owner backend/camera
// @responsibility Mantém no MediaMTX um vídeo registrado por câmera ativa
// @see docs/MEDIA_PIPELINE.md
package com.fofoqueiro.camera.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fofoqueiro.camera.domain.entity.Camera;
import com.fofoqueiro.camera.repository.CameraRepository;
import com.fofoqueiro.tenant.service.TenantService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.net.URI;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class MediaMtxSyncService {

    private final CameraRepository cameraRepository;
    private final EncryptionService encryptionService;
    private final RestTemplate restTemplate;
    private final TenantService tenantService;

    @Value("${mediamtx.api-url:http://mediamtx:9997}")
    private String mediamtxApiUrl;

    @EventListener(ApplicationReadyEvent.class)
    public void registerAll() {
        List<Camera> cameras = cameraRepository.findAllActive();
        log.info("Registrando {} câmeras no MediaMTX", cameras.size());
        cameras.forEach(this::register);
        refreshTokenKey();
    }

    /** O MediaMTX guarda os registros só em memória: se ele reiniciar, todas as câmeras somem. */
    @Scheduled(fixedDelayString = "${mediamtx.resync-interval-ms:30000}", initialDelayString = "${mediamtx.resync-interval-ms:30000}")
    public void registerMissing() {
        Set<String> registered;
        try {
            registered = registeredPaths();
        } catch (RestClientException e) {
            log.warn("MediaMTX indisponível: {}", e.getMessage());
            return;
        }
        cameraRepository.findAllActive().stream()
                .filter(camera -> !registered.contains(camera.mediaPath()))
                .forEach(this::register);
    }

    public void register(Camera camera) {
        if (camera.getRtspUrlEncrypted() == null) return;
        try {
            // "replace" cria ou atualiza. Se nada mudou, o MediaMTX não mexe na câmera e quem está assistindo não percebe
            restTemplate.postForEntity(pathUri("replace", camera),
                    Map.of("source", encryptionService.decrypt(camera.getRtspUrlEncrypted()),
                            "sourceOnDemand", false,
                            "record", camera.isRecordingEnabled(),
                            "recordDeleteAfter", tenantService.findById(camera.getOrgId()).retentionDays() * 24 + "h"),
                    String.class);
            log.info("Câmera registrada no MediaMTX: {}", camera.mediaPath());
        } catch (RestClientException e) {
            log.warn("Falha ao registrar {} no MediaMTX: {}", camera.mediaPath(), e.getMessage());
        }
    }

    public void unregister(Camera camera) {
        try {
            restTemplate.delete(pathUri("delete", camera));
        } catch (HttpClientErrorException.NotFound e) {
            // Já não estava registrada
        } catch (RestClientException e) {
            log.warn("Falha ao remover {} do MediaMTX: {}", camera.mediaPath(), e.getMessage());
        }
    }

    /** O MediaMTX guarda a chave por uma hora; sem isto, trocar o JWT_SECRET deixaria o vídeo recusado até lá. */
    private void refreshTokenKey() {
        try {
            restTemplate.postForEntity(mediamtxApiUrl + "/v3/auth/jwks/refresh", null, String.class);
        } catch (RestClientException e) {
            log.warn("MediaMTX não releu a chave dos tokens de vídeo: {}", e.getMessage());
        }
    }

    private Set<String> registeredPaths() {
        Set<String> names = new HashSet<>();
        int pages = 1;
        for (int page = 0; page < pages; page++) {
            JsonNode body = restTemplate.getForObject(
                    mediamtxApiUrl + "/v3/config/paths/list?itemsPerPage=1000&page=" + page, JsonNode.class);
            if (body == null) break;
            pages = body.path("pageCount").asInt(1);
            body.path("items").forEach(item -> names.add(item.path("name").asText()));
        }
        return names;
    }

    private URI pathUri(String operation, Camera camera) {
        return URI.create(mediamtxApiUrl + "/v3/config/paths/" + operation + "/" + camera.mediaPath().replace("/", "%2F"));
    }
}
