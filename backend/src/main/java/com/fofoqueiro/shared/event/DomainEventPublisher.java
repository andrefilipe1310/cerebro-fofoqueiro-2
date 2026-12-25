// @path backend/src/main/java/com/fofoqueiro/shared/event/DomainEventPublisher.java
// @owner backend/shared
// @responsibility Grava eventos no outbox dentro da transação de quem publica
// @see docs/ARCHITECTURE.md#adr-014
package com.fofoqueiro.shared.event;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Claims;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.HashMap;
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
                    .payload(objectMapper.writeValueAsString(withActor(payload)))
                    .build());
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("Payload não serializável para " + eventType, e);
        }
    }

    /** Quem fez e de onde: a entrega roda depois, fora da requisição, e não teria como saber. */
    private static Map<String, Object> withActor(Map<String, Object> payload) {
        Map<String, Object> enriched = new HashMap<>(payload);
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getDetails() instanceof Claims claims) {
            enriched.put("actorId", claims.getSubject());
            enriched.put("actorEmail", claims.get("email", String.class));
        }
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes) {
            HttpServletRequest request = attributes.getRequest();
            // O nginx sempre sobrescreve este cabeçalho, então o cliente não consegue forjá-lo
            String proxied = request.getHeader("X-Real-IP");
            enriched.put("ip", proxied != null ? proxied : request.getRemoteAddr());
        }
        return enriched;
    }
}
