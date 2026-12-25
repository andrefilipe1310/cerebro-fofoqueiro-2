// @path backend/src/main/java/com/fofoqueiro/notification/service/OfflineCameraMailer.java
// @owner backend/notification
// @responsibility Avisa os administradores, em um só e-mail por organização, das câmeras que caíram e não voltaram
package com.fofoqueiro.notification.service;

import com.fofoqueiro.alert.domain.entity.Alert;
import com.fofoqueiro.alert.repository.AlertRepository;
import com.fofoqueiro.auth.domain.enums.UserRole;
import com.fofoqueiro.auth.repository.UserMembershipRepository;
import com.fofoqueiro.tenant.service.TenantService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class OfflineCameraMailer {

    private final AlertRepository alertRepository;
    private final UserMembershipRepository membershipRepository;
    private final TenantService tenantService;
    private final EmailService emailService;

    /** Queda rápida ou reinício do servidor de vídeo se resolve sozinho e não merece e-mail. */
    @Value("${notification.offline-grace-minutes:2}")
    private int graceMinutes;

    @Scheduled(fixedDelayString = "${notification.offline-interval-ms:60000}")
    @Transactional
    public void notifyAdmins() {
        alertRepository.findOfflineToNotify(OffsetDateTime.now().minusMinutes(graceMinutes)).stream()
                .collect(Collectors.groupingBy(Alert::getOrgId))
                .forEach(this::notifyOrganization);
    }

    private void notifyOrganization(UUID orgId, List<Alert> alerts) {
        String orgName = tenantService.findById(orgId).name();
        List<String> messages = alerts.stream().map(Alert::getMessage).distinct().toList();
        membershipRepository.findActiveByOrgId(orgId).stream()
                .filter(member -> member.getRole() == UserRole.ADMIN && member.getUser().isActive())
                .forEach(member -> emailService.sendCamerasOffline(member.getUser().getEmail(), messages, orgName));
        alerts.forEach(alert -> alert.setNotifiedAt(OffsetDateTime.now()));
    }
}
