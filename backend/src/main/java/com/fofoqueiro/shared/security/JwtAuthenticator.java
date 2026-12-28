// @path backend/src/main/java/com/fofoqueiro/shared/security/JwtAuthenticator.java
// @owner backend/shared
// @responsibility Transforma um access token em usuário autenticado, na API e no WebSocket
// @see docs/SECURITY_LGPD.md#autenticacao
package com.fofoqueiro.shared.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class JwtAuthenticator {

    private static final String BEARER = "Bearer ";

    private final JwtService jwtService;
    private final StringRedisTemplate redisTemplate;

    /** Vazio se o cabeçalho não traz um access token válido. O token temporário do login não tem organização e é recusado. */
    public Optional<Authentication> authenticate(String authorizationHeader) {
        if (authorizationHeader == null || !authorizationHeader.startsWith(BEARER)) return Optional.empty();
        String token = authorizationHeader.substring(BEARER.length());
        try {
            Claims claims = jwtService.validateAndExtractClaims(token);
            String role = claims.get("role", String.class);
            if (claims.get("orgId") == null || role == null) return Optional.empty();
            if (loggedOut(token)) return Optional.empty();

            List<GrantedAuthority> authorities = new ArrayList<>();
            authorities.add(new SimpleGrantedAuthority("ROLE_" + role));
            if (Boolean.TRUE.equals(claims.get("platformAdmin", Boolean.class))) {
                authorities.add(new SimpleGrantedAuthority("ROLE_PLATFORM_ADMIN"));
            }
            var authentication = new UsernamePasswordAuthenticationToken(claims.getSubject(), null, authorities);
            authentication.setDetails(claims);
            return Optional.of(authentication);
        } catch (JwtException | IllegalArgumentException e) {
            log.debug("Token JWT inválido: {}", e.getMessage());
            return Optional.empty();
        }
    }

    /**
     * Sem o Redis não dá para saber se a pessoa saiu. O token é aceito mesmo assim: ele vence em 15 minutos,
     * e recusar todos derrubaria as telas de quem está assistindo às câmeras.
     */
    private boolean loggedOut(String token) {
        try {
            return Boolean.TRUE.equals(redisTemplate.hasKey("blacklist:" + token));
        } catch (DataAccessException e) {
            log.warn("Redis indisponível, logout não conferido: {}", e.getMessage());
            return false;
        }
    }

    public static UUID orgIdOf(Authentication authentication) {
        return UUID.fromString(((Claims) authentication.getDetails()).get("orgId", String.class));
    }
}
