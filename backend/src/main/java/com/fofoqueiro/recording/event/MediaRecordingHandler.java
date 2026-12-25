// @path backend/src/main/java/com/fofoqueiro/recording/event/MediaRecordingHandler.java
// @owner backend/recording
// @responsibility Registra gravações concluídas (nenhum módulo publica recording.events ainda)
// @see docs/ARCHITECTURE.md#fluxo-gravacao
package com.fofoqueiro.recording.event;

import com.fofoqueiro.recording.service.RecordingService;
import com.fofoqueiro.shared.event.DomainEvent;
import com.fofoqueiro.shared.event.DomainEventHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Set;

@Component
@RequiredArgsConstructor
public class MediaRecordingHandler implements DomainEventHandler {

    private final RecordingService recordingService;

    @Override
    public Set<String> topics() {
        return Set.of("recording.events");
    }

    @Override
    public void handle(DomainEvent event) {
        recordingService.registerRecording(event.payload());
    }
}
