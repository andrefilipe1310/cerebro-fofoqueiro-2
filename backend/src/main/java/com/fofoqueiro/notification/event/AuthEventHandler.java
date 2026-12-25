// @path backend/src/main/java/com/fofoqueiro/notification/event/AuthEventHandler.java
// @owner backend/notification
// @responsibility Envia o e-mail de boas-vindas a novos usuários
// @see docs/ARCHITECTURE.md#adr-014
package com.fofoqueiro.notification.event;

import com.fofoqueiro.notification.service.EmailService;
import com.fofoqueiro.shared.event.DomainEvent;
import com.fofoqueiro.shared.event.DomainEventHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.Set;

@Component
@Order(Ordered.LOWEST_PRECEDENCE)
@RequiredArgsConstructor
public class AuthEventHandler implements DomainEventHandler {

    private final EmailService emailService;

    @Override
    public Set<String> topics() {
        return Set.of("auth.events");
    }

    @Override
    public void handle(DomainEvent event) {
        if (!"USER_CREATED".equals(event.type())) return;

        String email = event.payload().path("email").asText();
        if (email.isBlank()) return;

        emailService.sendWelcome(email, event.payload().path("name").asText(email));
    }
}
