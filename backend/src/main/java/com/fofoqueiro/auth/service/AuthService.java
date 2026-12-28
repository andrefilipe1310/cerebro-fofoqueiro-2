package com.fofoqueiro.auth.service;

import com.fofoqueiro.auth.domain.entity.RefreshToken;
import com.fofoqueiro.auth.domain.entity.User;
import com.fofoqueiro.auth.domain.entity.UserMembership;
import com.fofoqueiro.auth.dto.request.ChangePasswordRequest;
import com.fofoqueiro.auth.dto.request.LoginRequest;
import com.fofoqueiro.auth.dto.request.RefreshRequest;
import com.fofoqueiro.auth.dto.request.SelectOrgRequest;
import com.fofoqueiro.auth.dto.request.TotpVerifyRequest;
import com.fofoqueiro.auth.dto.response.AuthResponse;
import com.fofoqueiro.auth.dto.response.OrgOption;
import com.fofoqueiro.auth.dto.response.TotpSetupResponse;
import com.fofoqueiro.auth.dto.response.UserResponse;
import com.fofoqueiro.auth.exception.AuthException;
import com.fofoqueiro.shared.event.DomainEventPublisher;
import com.fofoqueiro.auth.repository.RefreshTokenRepository;
import com.fofoqueiro.auth.repository.UserMembershipRepository;
import com.fofoqueiro.auth.repository.UserRepository;
import com.fofoqueiro.shared.security.JwtService;
import com.fofoqueiro.shared.security.JwtService.LoginStep;
import com.fofoqueiro.auth.security.TotpService;
import io.jsonwebtoken.Claims;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.MessageDigest;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.concurrent.TimeUnit;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private static final String TOTP_SETUP_KEY = "totp_setup:";

    private final UserRepository userRepository;
    private final UserMembershipRepository membershipRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final DomainEventPublisher eventPublisher;
    private final JwtService jwtService;
    private final TotpService totpService;
    private final PasswordEncoder passwordEncoder;
    private final StringRedisTemplate redisTemplate;

    @PersistenceContext
    private EntityManager em;

    /** O contador de tentativas precisa ser gravado mesmo quando o login é recusado. */
    @Transactional(noRollbackFor = AuthException.class)
    public AuthResponse login(LoginRequest req) {
        User user = userRepository.findByEmail(req.email())
                .orElseThrow(() -> new AuthException("Credenciais inválidas"));
        requireUnlocked(user);

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            userRepository.recordFailedAttempt(user.getId());
            throw new AuthException("Credenciais inválidas");
        }

        if (user.isTotpEnabled()) {
            // O contador só zera depois do código, senão quem tem a senha testaria códigos sem limite
            return AuthResponse.pending2fa(jwtService.generateTempToken(user.getId(), LoginStep.TOTP), user.getId());
        }

        return completeLogin(user);
    }

    @Transactional(noRollbackFor = AuthException.class)
    public AuthResponse verifyTotp(TotpVerifyRequest req) {
        User user = userFromTempToken(req.tempToken(), LoginStep.TOTP);
        requireUnlocked(user);

        if (!totpService.verify(user.getTotpSecret(), req.totpCode())) {
            userRepository.recordFailedAttempt(user.getId());
            throw new AuthException("Código inválido");
        }
        // Cada código vale uma vez; 2 minutos cobrem a janela em que ele ainda seria aceito
        if (!Boolean.TRUE.equals(redisTemplate.opsForValue()
                .setIfAbsent("totp_used:" + user.getId() + ":" + req.totpCode(), "1", 2, TimeUnit.MINUTES))) {
            throw new AuthException("Código já usado. Aguarde o próximo.");
        }

        return completeLogin(user);
    }

    /** Chamado quando usuário tem múltiplas orgs e seleciona uma no picker */
    @Transactional
    public AuthResponse selectOrg(SelectOrgRequest req) {
        User user = userFromTempToken(req.tempToken(), LoginStep.ORG_SELECTION);
        UserMembership membership = membershipRepository.findActiveByUserIdAndOrgId(user.getId(), req.orgId())
                .orElseThrow(() -> new AuthException("Organização inválida ou sem permissão"));
        return openSession(user, membership);
    }

    /** Gera o segredo, mas só liga o 2FA em {@link #confirmTotp}. */
    @Transactional(readOnly = true)
    public TotpSetupResponse setupTotp(UUID userId) {
        User user = requireActiveUser(userId);
        requireTotpDisabled(user);
        String secret = totpService.generateSecret();
        redisTemplate.opsForValue().set(TOTP_SETUP_KEY + userId, secret, 10, TimeUnit.MINUTES);
        return new TotpSetupResponse(secret, totpService.buildQrCodeImage(secret, user.getEmail()));
    }

    @Transactional
    public void confirmTotp(UUID userId, UUID orgId, String code) {
        User user = requireActiveUser(userId);
        requireTotpDisabled(user);
        String secret = redisTemplate.opsForValue().get(TOTP_SETUP_KEY + userId);
        if (secret == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Configuração expirada. Gere um novo QR code.");
        }
        if (!totpService.verify(secret, code)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Código inválido");
        }
        userRepository.enableTotp(userId, secret);
        redisTemplate.delete(TOTP_SETUP_KEY + userId);
        publishAuthEvent(user, orgId, "TWO_FACTOR_ENABLED");
    }

    @Transactional(noRollbackFor = ResponseStatusException.class)
    public void changePassword(UUID userId, UUID orgId, ChangePasswordRequest req) {
        User user = requireActiveUser(userId);
        requireUnlocked(user);
        if (!passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {
            // Uma sessão aberta por engano não pode servir para testar senhas sem limite
            userRepository.recordFailedAttempt(userId);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A senha atual não confere");
        }
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);
        refreshTokenRepository.revokeAllByUserId(userId);
        publishAuthEvent(user, orgId, "PASSWORD_CHANGED");
    }

    @Transactional
    public AuthResponse refresh(RefreshRequest req) {
        String tokenHash = hashToken(req.refreshToken());
        RefreshToken stored = refreshTokenRepository.findValidByTokenHash(tokenHash)
                .orElseThrow(() -> new AuthException("Refresh token inválido ou expirado"));

        User user = requireActiveUser(stored.getUserId());

        refreshTokenRepository.revokeByTokenHash(tokenHash);

        // orgId persistido no refresh token para saber qual org re-emitir
        if (stored.getOrgId() != null) {
            UserMembership membership = membershipRepository.findActiveByUserIdAndOrgId(user.getId(), stored.getOrgId())
                    .orElseThrow(() -> new AuthException("Acesso à organização revogado"));
            return issueTokens(user, membership);
        }

        // Fallback: única membership ativa
        List<UserMembership> memberships = membershipRepository.findActiveByUserId(user.getId());
        if (memberships.isEmpty()) throw new AuthException("Sem acesso a nenhuma organização");
        if (memberships.size() == 1) return issueTokens(user, memberships.get(0));
        throw new AuthException("Múltiplas organizações — faça login novamente");
    }

    @Transactional
    public void logout(String accessToken, UUID orgId) {
        try {
            Claims claims = jwtService.validateAndExtractClaims(accessToken);
            UUID userId = UUID.fromString(claims.getSubject());
            refreshTokenRepository.revokeAllByUserId(userId);
            userRepository.findById(userId).ifPresent(user -> publishAuthEvent(user, orgId, "USER_LOGGED_OUT"));
            // Por último: sem o Redis, a sessão ainda deixa de ser renovada
            long remainingMs = jwtService.getRemainingMs(claims);
            if (remainingMs > 0) {
                redisTemplate.opsForValue().set("blacklist:" + accessToken, "1",
                        remainingMs, TimeUnit.MILLISECONDS);
            }
        } catch (Exception e) {
            log.warn("Logout incompleto: {}", e.getMessage());
        }
    }

    public UserResponse getMe(UUID userId, UUID orgId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new AuthException("Usuário não encontrado"));
        UserMembership membership = membershipRepository.findActiveByUserIdAndOrgId(userId, orgId)
                .orElse(null);
        return UserResponse.from(user, membership);
    }

    // ─── Privados ──────────────────────────────────────────────────────────────

    private User requireActiveUser(UUID userId) {
        return userRepository.findById(userId)
                .filter(User::isActive)
                .orElseThrow(() -> new AuthException("Usuário não encontrado"));
    }

    private void requireUnlocked(User user) {
        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(OffsetDateTime.now())) {
            throw new AuthException("Conta bloqueada temporariamente. Tente novamente mais tarde.");
        }
    }

    private void requireTotpDisabled(User user) {
        if (user.isTotpEnabled()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "2FA já está ativo nesta conta");
        }
    }

    private User userFromTempToken(String tempToken, LoginStep expectedStep) {
        Claims claims;
        try {
            claims = jwtService.validateAndExtractClaims(tempToken);
        } catch (Exception e) {
            throw new AuthException("Token temporário inválido ou expirado");
        }
        if (!expectedStep.name().equals(claims.get("step", String.class))) {
            throw new AuthException("Token inválido para esta etapa do login");
        }
        return requireActiveUser(UUID.fromString(claims.getSubject()));
    }

    private AuthResponse completeLogin(User user) {
        List<UserMembership> memberships = membershipRepository.findActiveByUserId(user.getId());
        if (memberships.isEmpty()) throw new AuthException("Sem acesso a nenhuma organização");
        userRepository.recordSuccessfulLogin(user.getId(), OffsetDateTime.now());

        if (memberships.size() == 1) {
            return openSession(user, memberships.get(0));
        }
        // Múltiplas orgs: busca dados das orgs para o picker (cross-schema read grant aplicado em V3)
        List<OrgOption> orgs = loadOrgOptions(memberships);
        return AuthResponse.pendingOrgSelection(jwtService.generateTempToken(user.getId(), LoginStep.ORG_SELECTION), user.getId(), orgs);
    }

    @SuppressWarnings("unchecked")
    private List<OrgOption> loadOrgOptions(List<UserMembership> memberships) {
        UUID[] ids = memberships.stream().map(UserMembership::getOrgId).toArray(UUID[]::new);
        List<Object[]> rows = em.createNativeQuery(
                "SELECT id::text, slug, name, logo_url FROM organizations.organizations WHERE id = ANY(:ids)")
                .setParameter("ids", ids)
                .getResultList();

        Map<UUID, Object[]> byId = new HashMap<>();
        for (Object[] row : rows) {
            byId.put(UUID.fromString((String) row[0]), row);
        }

        return memberships.stream().map(m -> {
            Object[] row = byId.get(m.getOrgId());
            String name    = row != null ? (String) row[2] : m.getOrgId().toString();
            String slug    = row != null ? (String) row[1] : "";
            String logoUrl = row != null ? (String) row[3] : null;
            return new OrgOption(m.getOrgId(), slug, name, logoUrl, m.getRole().name());
        }).toList();
    }

    /** Renovar a sessão a cada 15 minutos não é um novo login, por isso o registro fica aqui e não em issueTokens. */
    private AuthResponse openSession(User user, UserMembership membership) {
        publishAuthEvent(user, membership.getOrgId(), "USER_LOGGED_IN");
        return issueTokens(user, membership);
    }

    private AuthResponse issueTokens(User user, UserMembership membership) {
        String accessToken = jwtService.generateAccessToken(user, membership.getOrgId(), membership.getRole().name());
        String rawRefresh  = UUID.randomUUID().toString();
        String tokenHash   = hashToken(rawRefresh);

        RefreshToken rt = RefreshToken.builder()
                .userId(user.getId())
                .orgId(membership.getOrgId())
                .tokenHash(tokenHash)
                .expiresAt(OffsetDateTime.now().plusSeconds(jwtService.getRefreshExpirationMs() / 1000))
                .revoked(false)
                .build();
        refreshTokenRepository.save(rt);


        return AuthResponse.authenticated(
                accessToken, rawRefresh,
                jwtService.getAccessExpirationMs() / 1000,
                user.getId(), membership.getOrgId(), membership.getRole().name()
        );
    }

    private void publishAuthEvent(User user, UUID orgId, String eventType) {
        eventPublisher.publish("auth.events", eventType, Map.of(
                "userId", user.getId().toString(),
                "orgId", orgId.toString(),
                "email", user.getEmail()));
    }

    private String hashToken(String token) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(token.getBytes());
            return Base64.getEncoder().encodeToString(hash);
        } catch (Exception e) {
            throw new RuntimeException("Erro ao fazer hash do token", e);
        }
    }
}
