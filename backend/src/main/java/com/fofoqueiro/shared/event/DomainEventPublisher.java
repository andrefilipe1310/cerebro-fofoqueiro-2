// @path backend/src/main/java/com/fofoqueiro/shared/event/DomainEventPublisher.java
// @owner backend/shared
// @responsibility Grava eventos no outbox dentro da transação de quem publica
// @see docs/ARCHITECTURE.md#adr-014
package com.fofoqueiro.shared.event;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

@Component
@RequiredArgsConstructor
public class DomainEventPublisher {

    private final OutboxEventRepository outboxEventRepository;
    private final ObjectMapper objectMapper;

    @Transactional(propagation = Propagation.MANDATORY)
    public void publish(String topic, String eventType, Map<String, Object> payload) {
        try {
            outboxEventRepository.save(OutboxEvent.builder()
                    .topic(topic)
                    .eventType(eventType)
                    .payload(objectMapper.writeValueAsString(payload))
                    .build());
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("Payload não serializável para " + eventType, e);
        }
    }
}
