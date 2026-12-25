// @path backend/src/main/java/com/fofoqueiro/chms/event/CameraDeletedHandler.java
// @owner backend/chms
// @responsibility Para de monitorar uma câmera excluída, que senão geraria um alerta de queda
// @see docs/ARCHITECTURE.md#adr-014
package com.fofoqueiro.chms.event;

import com.fofoqueiro.chms.repository.CameraHealthStateRepository;
import com.fofoqueiro.shared.event.DomainEvent;
import com.fofoqueiro.shared.event.DomainEventHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class CameraDeletedHandler implements DomainEventHandler {

    private final CameraHealthStateRepository healthStateRepository;

    @Override
    public Set<String> topics() {
        return Set.of("camera.events");
    }

    @Override
    public void handle(DomainEvent event) {
        if (!"CAMERA_DELETED".equals(event.type())) return;
        healthStateRepository.deleteById(UUID.fromString(event.payload().get("cameraId").asText()));
    }
}
