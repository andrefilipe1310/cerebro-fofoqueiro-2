// @path backend/src/main/java/com/fofoqueiro/shared/event/OutboxDispatcher.java
// @owner backend/shared
// @responsibility Entrega os eventos do outbox aos módulos, no mesmo processo
// @see docs/ARCHITECTURE.md#adr-014
package com.fofoqueiro.shared.event;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Slf4j
@Component
public class OutboxDispatcher {

    static final int MAX_ATTEMPTS = 5;

    private final OutboxEventRepository outboxEventRepository;
    private final List<DomainEventHandler> handlers;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate transaction;

    public OutboxDispatcher(OutboxEventRepository outboxEventRepository,
                            List<DomainEventHandler> handlers,
                            ObjectMapper objectMapper,
                            PlatformTransactionManager transactionManager) {
        this.outboxEventRepository = outboxEventRepository;
        this.handlers = handlers;
        this.objectMapper = objectMapper;
        this.transaction = new TransactionTemplate(transactionManager);
    }

    @Scheduled(fixedDelayString = "${events.dispatch-interval-ms:1000}")
    public void dispatchPendingEvents() {
        for (UUID id : outboxEventRepository.findPendingIds(MAX_ATTEMPTS)) {
            try {
                transaction.executeWithoutResult(status ->
                        outboxEventRepository.lockPending(id).ifPresent(this::deliver));
            } catch (Exception e) {
                log.error("Falha ao entregar evento {}: {}", id, e.getMessage(), e);
                transaction.executeWithoutResult(status ->
                        outboxEventRepository.recordFailure(id, String.valueOf(e.getMessage())));
            }
        }
    }

    private void deliver(OutboxEvent outboxEvent) {
        DomainEvent event = toDomainEvent(outboxEvent);
        for (DomainEventHandler handler : handlers) {
            if (handler.topics().contains(event.topic())) {
                handler.handle(event);
            }
        }
        outboxEvent.setSentAt(OffsetDateTime.now());
    }

    private DomainEvent toDomainEvent(OutboxEvent e) {
        try {
            return new DomainEvent(e.getId(), e.getTopic(), e.getEventType(), objectMapper.readTree(e.getPayload()));
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Payload inválido no evento " + e.getId(), ex);
        }
    }
}
