// @path backend/src/main/java/com/fofoqueiro/notification/event/AlertEventHandler.java
// @owner backend/notification
// @responsibility Envia e-mail de câmera offline (nenhum módulo publica alert.events ainda)
// @see docs/ARCHITECTURE.md#adr-014
package com.fofoqueiro.notification.event;

import com.fasterxml.jackson.databind.JsonNode;
import com.fofoqueiro.notification.service.EmailService;
import com.fofoqueiro.notification.service.ThrottleService;
import com.fofoqueiro.shared.event.DomainEvent;
import com.fofoqueiro.shared.event.DomainEventHandler;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.Set;

@Slf4j
@Component
@Order(Ordered.LOWEST_PRECEDENCE)
@RequiredArgsConstructor
public class AlertEventHandler implements DomainEventHandler {

    private final EmailService emailService;
    private final ThrottleService throttleService;

    @Override
    public Set<String> topics() {
        return Set.of("alert.events");
    }

    @Override
    public void handle(DomainEvent event) {
        if (!"CAMERA_OFFLINE".equals(event.type())) return;

        JsonNode payload = event.payload();
        String recipientEmail = payload.path("recipientEmail").asText();
        if (recipientEmail.isBlank()) return;

        String cameraId = payload.path("cameraId").asText();
        if (throttleService.isThrottled(payload.path("orgId").asText(), "camera_offline", cameraId)) {
            log.debug("E-mail de câmera offline suprimido para {}", cameraId);
            return;
        }

        emailService.sendCameraOffline(recipientEmail,
                payload.path("cameraName").asText("Camera " + cameraId),
                payload.path("orgName").asText("Your Organization"));
    }
}
