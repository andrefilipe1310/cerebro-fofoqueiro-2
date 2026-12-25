// @path backend/src/main/java/com/fofoqueiro/alert/event/HealthEventHandler.java
// @owner backend/alert
// @responsibility Cria alertas quando uma câmera cai ou volta
// @see docs/ARCHITECTURE.md#adr-014
package com.fofoqueiro.alert.event;

import com.fofoqueiro.alert.domain.enums.AlertSeverity;
import com.fofoqueiro.alert.domain.enums.AlertType;
import com.fofoqueiro.alert.service.AlertService;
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
                    "Camera " + cameraId + " went offline", AlertSeverity.CRITICAL, eventId);
            case "CAME_ONLINE" -> alertService.create(cameraId, orgId, AlertType.CAMERA_ONLINE,
                    "Camera " + cameraId + " came back online", AlertSeverity.INFO, eventId);
            default -> log.debug("Evento de saúde ignorado: {}", event.type());
        }
    }
}
