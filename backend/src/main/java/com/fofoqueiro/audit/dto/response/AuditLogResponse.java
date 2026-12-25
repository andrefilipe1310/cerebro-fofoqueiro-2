package com.fofoqueiro.audit.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.JsonNode;
import com.fofoqueiro.audit.domain.entity.AuditLog;

import java.time.OffsetDateTime;
import java.util.UUID;

public record AuditLogResponse(
        UUID id,
        @JsonProperty("event_id") String eventId,
        @JsonProperty("org_id") UUID orgId,
        @JsonProperty("user_id") UUID userId,
        @JsonProperty("user_email") String userEmail,
        String action,
        @JsonProperty("resource_type") String resourceType,
        @JsonProperty("resource_id") String resourceId,
        @JsonProperty("resource_name") String resourceName,
        @JsonProperty("ip_address") String ipAddress,
        @JsonProperty("occurred_at") OffsetDateTime occurredAt
) {
    /** O nome e o e-mail são os da época do registro: continuam legíveis depois que a câmera ou o usuário some. */
    public static AuditLogResponse from(AuditLog log, JsonNode payload) {
        String subjectEmail = payload.path("email").asText(null);
        return new AuditLogResponse(log.getId(), log.getEventId(), log.getOrgId(),
                log.getUserId(), payload.path("actorEmail").asText(subjectEmail), log.getAction(),
                log.getResourceType(), log.getResourceId(), payload.path("name").asText(subjectEmail),
                log.getIpAddress(), log.getOccurredAt());
    }
}
