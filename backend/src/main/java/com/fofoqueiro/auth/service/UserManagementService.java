package com.fofoqueiro.auth.service;

import com.fofoqueiro.auth.domain.entity.User;
import com.fofoqueiro.auth.domain.entity.UserMembership;
import com.fofoqueiro.auth.dto.request.CreateUserRequest;
import com.fofoqueiro.auth.dto.response.UserResponse;
import com.fofoqueiro.shared.event.DomainEventPublisher;
import com.fofoqueiro.auth.repository.UserMembershipRepository;
import com.fofoqueiro.auth.repository.UserRepository;
import com.fofoqueiro.auth.domain.enums.UserRole;
import com.fofoqueiro.tenant.dto.response.TenantResponse;
import com.fofoqueiro.tenant.service.TenantService;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserManagementService {

    private final UserRepository userRepository;
    private final UserMembershipRepository membershipRepository;
    private final DomainEventPublisher eventPublisher;
    private final PasswordEncoder passwordEncoder;
    private final TenantService tenantService;

    @Transactional(readOnly = true)
    public List<UserResponse> listUsers(UUID orgId) {
        return membershipRepository.findActiveByOrgId(orgId)
                .stream()
                .map(m -> UserResponse.from(m.getUser(), m))
                .toList();
    }

    @Transactional
    public UserResponse createUser(UUID orgId, CreateUserRequest req) {
        requireRoomInPlan(orgId);
        // Verifica se email já tem conta global
        User user = userRepository.findByEmail(req.email()).orElseGet(() -> {
            User novo = User.builder()
                    .email(req.email())
                    .passwordHash(passwordEncoder.encode(req.password()))
                    .active(true)
                    .totpEnabled(false)
                    .failedAttempts(0)
                    .build();
            return userRepository.save(novo);
        });

        UserMembership membership = membershipRepository.findAnyByUserIdAndOrgId(user.getId(), orgId)
                .orElseGet(() -> UserMembership.builder().user(user).orgId(orgId).build());
        if (membership.isActive() && membership.getId() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este e-mail já tem acesso a esta organização");
        }
        membership.setRole(req.role());
        membership.setActive(true);
        membershipRepository.save(membership);

        publishUserEvent("USER_CREATED", user, orgId);
        return UserResponse.from(user, membership);
    }

    @Transactional
    public UserResponse changeRole(UUID orgId, UUID userId, UserRole role) {
        UserMembership membership = requireMembership(orgId, userId);
        if (role != UserRole.ADMIN) requireAnotherAdmin(orgId, membership);
        membership.setRole(role);
        membershipRepository.save(membership);
        publishUserEvent("USER_ROLE_CHANGED", membership.getUser(), orgId);
        return UserResponse.from(membership.getUser(), membership);
    }

    @Transactional
    public void removeMembership(UUID orgId, UUID userId) {
        UserMembership membership = requireMembership(orgId, userId);
        requireAnotherAdmin(orgId, membership);
        membership.setActive(false);
        membershipRepository.save(membership);
        publishUserEvent("USER_REMOVED", membership.getUser(), orgId);
    }

    private UserMembership requireMembership(UUID orgId, UUID userId) {
        return membershipRepository.findActiveByUserIdAndOrgId(userId, orgId)
                .orElseThrow(() -> new EntityNotFoundException("Usuário não encontrado"));
    }

    /** Sem nenhum administrador, ninguém mais consegue gerenciar a organização. */
    private void requireAnotherAdmin(UUID orgId, UserMembership membership) {
        if (membership.getRole() != UserRole.ADMIN) return;
        boolean another = membershipRepository.findActiveByOrgId(orgId).stream()
                .anyMatch(m -> m.getRole() == UserRole.ADMIN && !m.getId().equals(membership.getId()));
        if (!another) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta é a única conta de administrador. Promova outra pessoa antes");
        }
    }

    private void requireRoomInPlan(UUID orgId) {
        TenantResponse org = tenantService.findById(orgId);
        if (membershipRepository.findActiveByOrgId(orgId).size() >= org.maxUsers()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "O plano " + org.plan() + " permite até " + org.maxUsers() + " usuários, e todos já estão em uso");
        }
    }

    private void publishUserEvent(String eventType, User user, UUID orgId) {
        eventPublisher.publish("auth.events", eventType, Map.of(
                "userId", user.getId().toString(),
                "orgId", orgId.toString(),
                "email", user.getEmail()));
    }
}
