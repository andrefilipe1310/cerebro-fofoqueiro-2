package com.fofoqueiro.audit.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.MissingNode;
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

import java.time.OffsetDateTime;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;
    private final ObjectMapper objectMapper;

    @Transactional
    public void record(DomainEvent event) {
        String eventId = event.id().toString();
        if (auditLogRepository.findByEventId(eventId).isPresent()) {
            log.debug("Skipping duplicate audit event: {}", eventId);
            return;
        }

        JsonNode payload = event.payload();
        UUID subjectId = extractUuid(payload, "userId");
        UUID actorId = extractUuid(payload, "actorId");
        // No login ainda não há ninguém autenticado: quem fez é o próprio usuário
        UUID userId = actorId != null ? actorId : subjectId;
        String resourceId = payload.has("cameraId") ? payload.get("cameraId").asText() :
                           subjectId != null ? subjectId.toString() : null;

        auditLogRepository.save(AuditLog.builder()
                .eventId(eventId)
                .orgId(extractUuid(payload, "orgId"))
                .userId(userId)
                .action(event.type())
                .resourceType(event.topic().replace(".events", "").toUpperCase())
                .resourceId(resourceId)
                .ipAddress(payload.hasNonNull("ip") ? payload.get("ip").asText() : null)
                .rawPayload(payload.toString())
                .build());
    }

    @Transactional(readOnly = true)
    public Page<AuditLogResponse> search(UUID orgId, String action, UUID userId,
                                         OffsetDateTime from, OffsetDateTime to, Pageable pageable) {
        return auditLogRepository.search(orgId, action, userId, from, to, pageable).map(this::toResponse);
    }

    private AuditLogResponse toResponse(AuditLog log) {
        JsonNode payload;
        try {
            payload = log.getRawPayload() == null ? MissingNode.getInstance() : objectMapper.readTree(log.getRawPayload());
        } catch (JsonProcessingException e) {
            payload = MissingNode.getInstance();
        }
        return AuditLogResponse.from(log, payload);
    }

    private UUID extractUuid(JsonNode node, String key) {
        return node.hasNonNull(key) ? UUID.fromString(node.get(key).asText()) : null;
    }
}
