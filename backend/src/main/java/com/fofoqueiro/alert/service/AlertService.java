package com.fofoqueiro.alert.service;

import com.fofoqueiro.alert.domain.entity.Alert;
import com.fofoqueiro.alert.domain.enums.AlertSeverity;
import com.fofoqueiro.alert.domain.enums.AlertStatus;
import com.fofoqueiro.alert.domain.enums.AlertType;
import com.fofoqueiro.alert.dto.response.AlertResponse;
import com.fofoqueiro.alert.repository.AlertRepository;
import jakarta.persistence.EntityNotFoundException;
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
public class AlertService {

    private final AlertRepository alertRepository;
    private final AlertBroadcastService broadcastService;

    @Transactional
    public AlertResponse create(UUID cameraId, UUID orgId, AlertType type,
                                String message, AlertSeverity severity, AlertStatus status, String sourceEventId) {
        if (alertRepository.findBySourceEventId(sourceEventId).isPresent()) {
            return null;
        }
        Alert alert = Alert.builder()
                .cameraId(cameraId)
                .orgId(orgId)
                .type(type)
                .message(message)
                .severity(severity)
                .status(status)
                .resolvedAt(status == AlertStatus.RESOLVED ? OffsetDateTime.now() : null)
                .sourceEventId(sourceEventId)
                .build();
        alert = alertRepository.save(alert);
        broadcastService.broadcast(alert);
        return AlertResponse.from(alert);
    }

    @Transactional
    public AlertResponse acknowledge(UUID alertId, UUID userId, UUID orgId) {
        Alert alert = alertRepository.findById(alertId)
                .filter(a -> a.getOrgId().equals(orgId))
                .orElseThrow(() -> new EntityNotFoundException("Alerta não encontrado"));
        alert.setStatus(AlertStatus.ACKNOWLEDGED);
        alert.setAcknowledgedBy(userId);
        alert.setAcknowledgedAt(OffsetDateTime.now());
        return AlertResponse.from(alertRepository.save(alert));
    }

    /** Reconhece tudo o que está pendente e devolve quantos eram. */
    @Transactional
    public int acknowledgeAll(UUID userId, UUID orgId) {
        return alertRepository.acknowledgeAll(orgId, userId);
    }

    /** A câmera voltou: o alerta de queda deixa de ser pendência sem ninguém precisar clicar. */
    @Transactional
    public void resolveOffline(UUID cameraId) {
        alertRepository.resolveOffline(cameraId);
    }

    @Transactional(readOnly = true)
    public Page<AlertResponse> findByOrg(UUID orgId, AlertStatus status, Pageable pageable) {
        if (status != null) {
            return alertRepository.findByOrgIdAndStatus(orgId, status, pageable)
                    .map(AlertResponse::from);
        }
        return alertRepository.findByOrgId(orgId, pageable).map(AlertResponse::from);
    }
}
