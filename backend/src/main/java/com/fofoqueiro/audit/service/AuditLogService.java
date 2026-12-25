package com.fofoqueiro.audit.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fofoqueiro.audit.domain.entity.AuditLog;
import com.fofoqueiro.audit.dto.response.AuditLogResponse;
import com.fofoqueiro.audit.repository.AuditLogRepository;
import com.fofoqueiro.shared.event.DomainEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;

    @Transactional
    public void record(DomainEvent event) {
        String eventId = event.id().toString();
        if (auditLogRepository.findByEventId(eventId).isPresent()) {
            log.debug("Skipping duplicate audit event: {}", eventId);
            return;
        }

        JsonNode payload = event.payload();
        UUID userId = extractUuid(payload, "userId");
        String resourceId = payload.has("cameraId") ? payload.get("cameraId").asText() :
                           userId != null ? userId.toString() : null;

        auditLogRepository.save(AuditLog.builder()
                .eventId(eventId)
                .orgId(extractUuid(payload, "orgId"))
                .userId(userId)
                .action(event.type())
                .resourceType(event.topic().replace(".events", "").toUpperCase())
                .resourceId(resourceId)
                .rawPayload(payload.toString())
                .build());
    }

    @Transactional(readOnly = true)
    public Page<AuditLogResponse> findByOrg(UUID orgId, String action, UUID userId, Pageable pageable) {
        if (action != null) {
            return auditLogRepository.findByOrgIdAndAction(orgId, action, pageable)
                    .map(AuditLogResponse::from);
        }
        if (userId != null) {
            return auditLogRepository.findByOrgIdAndUserId(orgId, userId, pageable)
                    .map(AuditLogResponse::from);
        }
        return auditLogRepository.findByOrgId(orgId, pageable).map(AuditLogResponse::from);
    }

    private UUID extractUuid(JsonNode node, String key) {
        return node.hasNonNull(key) ? UUID.fromString(node.get(key).asText()) : null;
    }
}
