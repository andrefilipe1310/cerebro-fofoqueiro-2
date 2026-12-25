// @path backend/src/main/java/com/fofoqueiro/alert/config/AlertChannelInterceptor.java
// @owner backend/alert
// @responsibility Só deixa um cliente autenticado ouvir os alertas da própria organização
// @see docs/SECURITY_LGPD.md#autenticacao
package com.fofoqueiro.alert.config;

import com.fofoqueiro.shared.security.JwtAuthenticator;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class AlertChannelInterceptor implements ChannelInterceptor {

    private final JwtAuthenticator jwtAuthenticator;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) return message;

        switch (accessor.getCommand()) {
            case CONNECT, STOMP -> accessor.setUser(jwtAuthenticator
                    .authenticate(accessor.getFirstNativeHeader(HttpHeaders.AUTHORIZATION))
                    .orElseThrow(() -> new AccessDeniedException("Token inválido")));
            case SUBSCRIBE -> {
                if (!(accessor.getUser() instanceof Authentication user)
                        || !AlertTopic.of(JwtAuthenticator.orgIdOf(user)).equals(accessor.getDestination())) {
                    throw new AccessDeniedException("Sem permissão para este canal");
                }
            }
            // O canal é só de leitura: um cliente que envia estaria forjando alertas
            case SEND -> throw new AccessDeniedException("Envio não permitido");
            default -> { }
        }
        return message;
    }
}
