// @path backend/src/main/java/com/fofoqueiro/alert/event/HealthEventHandler.java
// @owner backend/alert
// @responsibility Cria alertas quando uma câmera cai ou volta
// @see docs/ARCHITECTURE.md#adr-014
package com.fofoqueiro.alert.event;

import com.fofoqueiro.alert.domain.enums.AlertSeverity;
import com.fofoqueiro.alert.domain.enums.AlertStatus;
import com.fofoqueiro.alert.domain.enums.AlertType;
import com.fofoqueiro.alert.service.AlertService;
import com.fofoqueiro.camera.domain.entity.Camera;
import com.fofoqueiro.camera.repository.CameraRepository;
import com.fofoqueiro.shared.event.DomainEvent;
import com.fofoqueiro.shared.event.DomainEventHandler;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class HealthEventHandler implements DomainEventHandler {

    private final AlertService alertService;
    private final CameraRepository cameraRepository;

    @Override
    public Set<String> topics() {
        return Set.of("health.events");
    }

    @Override
    public void handle(DomainEvent event) {
        UUID cameraId = UUID.fromString(event.payload().get("cameraId").asText());
        UUID orgId = UUID.fromString(event.payload().get("orgId").asText());
        String eventId = event.id().toString();

        switch (event.type()) {
            case "WENT_OFFLINE" -> alertService.create(cameraId, orgId, AlertType.CAMERA_OFFLINE,
                    cameraName(cameraId) + " saiu do ar", AlertSeverity.CRITICAL, AlertStatus.TRIGGERED, eventId);
            case "CAME_ONLINE" -> {
                alertService.resolveOffline(cameraId);
                // Voltar ao ar é um registro, não uma pendência
                alertService.create(cameraId, orgId, AlertType.CAMERA_ONLINE,
                        cameraName(cameraId) + " está no ar", AlertSeverity.INFO, AlertStatus.RESOLVED, eventId);
            }
            default -> log.debug("Evento de saúde ignorado: {}", event.type());
        }
    }

    private String cameraName(UUID cameraId) {
        return cameraRepository.findById(cameraId).map(Camera::getName).orElse("Câmera sem cadastro");
    }
}
