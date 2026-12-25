// @path backend/src/main/java/com/fofoqueiro/audit/event/AuditEventHandler.java
// @owner backend/audit
// @responsibility Registra na auditoria os eventos dos outros módulos
// @see docs/ARCHITECTURE.md#adr-014
package com.fofoqueiro.audit.event;

import com.fofoqueiro.audit.service.AuditLogService;
import com.fofoqueiro.shared.event.DomainEvent;
import com.fofoqueiro.shared.event.DomainEventHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Set;

@Component
@RequiredArgsConstructor
public class AuditEventHandler implements DomainEventHandler {

    private final AuditLogService auditLogService;

    @Override
    public Set<String> topics() {
        return Set.of("auth.events", "camera.events", "health.events", "recording.events", "organization.events");
    }

    @Override
    public void handle(DomainEvent event) {
        auditLogService.record(event);
    }
}
