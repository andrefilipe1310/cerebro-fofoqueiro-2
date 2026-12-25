package com.fofoqueiro.camera.controller;

import com.fofoqueiro.camera.domain.enums.CameraStatus;
import com.fofoqueiro.camera.repository.CameraRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@RestController
@RequestMapping("/internal/media")
@RequiredArgsConstructor
public class MediaAuthController {

    private static final Set<Object> VIEWER_ACTIONS = Set.of("read", "playback");
    private static final Pattern CAMERA_PATH = Pattern.compile("org_[\\w-]+/camera_([\\w-]+)/main");

    private final CameraRepository cameraRepository;

    @PostMapping("/auth")
    public ResponseEntity<Void> authenticate(@RequestBody Map<String, Object> body) {
        try {
            // O token é de quem assiste, ao vivo ou gravado: publicar com ele permitiria trocar a imagem da câmera
            if (!VIEWER_ACTIONS.contains(body.get("action")) || !(body.get("path") instanceof String path)) {
                return ResponseEntity.status(403).build();
            }
            String token = extractToken(body);
            Matcher camera = CAMERA_PATH.matcher(path);
            if (token == null || !camera.matches()) return ResponseEntity.status(403).build();

            boolean valid = cameraRepository.findById(UUID.fromString(camera.group(1)))
                    .filter(cam -> cam.getStatus() != CameraStatus.DELETED)
                    .filter(cam -> path.equals(cam.mediaPath()))
                    .filter(cam -> token.equals(cam.getStreamToken()))
                    .filter(cam -> cam.getStreamTokenExpiresAt() != null
                            && cam.getStreamTokenExpiresAt().isAfter(OffsetDateTime.now()))
                    .isPresent();

            return valid ? ResponseEntity.ok().build() : ResponseEntity.status(403).build();

        } catch (Exception e) {
            log.warn("MediaMTX auth error: {}", e.getMessage());
            return ResponseEntity.status(403).build();
        }
    }

    private String extractToken(Map<String, Object> body) {
        Object query = body.get("query");
        if (query instanceof String q) {
            for (String param : q.split("&")) {
                if (param.startsWith("token=")) return param.substring(6);
            }
        }
        return null;
    }
}
