// @path backend/src/main/java/com/fofoqueiro/camera/event/CameraStatusHandler.java
// @owner backend/camera
// @responsibility Mostra na lista de câmeras o estado medido pelo módulo chms
// @see docs/ARCHITECTURE.md#adr-014
package com.fofoqueiro.camera.event;

import com.fofoqueiro.camera.repository.CameraRepository;
import com.fofoqueiro.shared.event.DomainEvent;
import com.fofoqueiro.shared.event.DomainEventHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class CameraStatusHandler implements DomainEventHandler {

    private final CameraRepository cameraRepository;

    @Override
    public Set<String> topics() {
        return Set.of("health.events");
    }

    @Override
    public void handle(DomainEvent event) {
        cameraRepository.updateStatus(
                UUID.fromString(event.payload().get("cameraId").asText()),
                event.payload().get("status").asText());
    }
}
