// @path backend/src/main/java/com/fofoqueiro/shared/event/ViewAudit.java
// @owner backend/shared
// @responsibility Registra quem assistiu a uma câmera ou gravação, sem repetir a cada reconexão do vídeo
// @see docs/SECURITY_LGPD.md
package com.fofoqueiro.shared.event;

import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class ViewAudit {

    private static final Duration SAME_VIEW = Duration.ofMinutes(10);

    private final StringRedisTemplate redisTemplate;
    private final DomainEventPublisher eventPublisher;

    /** Um mosaico de 16 câmeras reconecta o tempo todo: a mesma pessoa na mesma câmera conta uma vez a cada 10 minutos. */
    public void record(String topic, String eventType, UUID cameraId, Map<String, Object> payload) {
        var viewer = SecurityContextHolder.getContext().getAuthentication();
        String key = "viewed:" + eventType + ":" + (viewer == null ? "" : viewer.getName()) + ":" + cameraId;
        if (firstView(key)) eventPublisher.publish(topic, eventType, payload);
    }

    /** Sem o Redis, prefere registrar repetido a deixar de registrar ou de mostrar a câmera. */
    private boolean firstView(String key) {
        try {
            return Boolean.TRUE.equals(redisTemplate.opsForValue().setIfAbsent(key, "1", SAME_VIEW));
        } catch (DataAccessException e) {
            return true;
        }
    }
}
