package com.fofoqueiro.tenant.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fofoqueiro.tenant.domain.entity.Tenant;
import com.fofoqueiro.tenant.domain.enums.TenantPlan;
import com.fofoqueiro.tenant.domain.enums.TenantStatus;
import com.fofoqueiro.tenant.dto.request.CreateTenantRequest;
import com.fofoqueiro.tenant.dto.request.UpdateTenantRequest;
import com.fofoqueiro.tenant.dto.response.TenantResponse;
import com.fofoqueiro.shared.event.DomainEventPublisher;
import com.fofoqueiro.tenant.repository.TenantRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

@Slf4j
@Service
@RequiredArgsConstructor
public class TenantService {

    private final TenantRepository tenantRepository;
    private final DomainEventPublisher eventPublisher;
    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    /** Limita a retenção do plano ao que cabe no disco. Zero não limita. */
    @Value("${recording.max-retention-days:0}")
    private int maxRetentionDays;

    private static final String CACHE_KEY = "org:";
    private static final long CACHE_TTL_MINUTES = 5;
    private static final int MAX_LOGO_LENGTH = 280_000;
    private static final Pattern LOGO = Pattern.compile("https://|data:image/(png|jpeg|webp|svg\\+xml);base64,");

    @Transactional(readOnly = true)
    public TenantResponse findById(UUID tenantId) {
        String cached = redisTemplate.opsForValue().get(CACHE_KEY + tenantId);
        if (cached != null) {
            try {
                return objectMapper.readValue(cached, TenantResponse.class);
            } catch (Exception e) {
                log.warn("Cache deserialize error for org {}", tenantId);
            }
        }

        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new jakarta.persistence.EntityNotFoundException("Organização não encontrada"));

        TenantResponse response = toResponse(tenant);
        cacheResponse(CACHE_KEY + tenantId, response);
        return response;
    }

    @Transactional(readOnly = true)
    public TenantResponse findByDomain(String domain) {
        String key = "org:domain:" + domain;
        String cached = redisTemplate.opsForValue().get(key);
        if (cached != null) {
            try {
                return objectMapper.readValue(cached, TenantResponse.class);
            } catch (Exception e) {
                log.warn("Cache deserialize error for domain {}", domain);
            }
        }

        Tenant tenant = tenantRepository.findByDomain(domain)
                .orElseThrow(() -> new jakarta.persistence.EntityNotFoundException("Organização não encontrada para domínio: " + domain));

        TenantResponse response = toResponse(tenant);
        cacheResponse(key, response);
        return response;
    }

    @Transactional(readOnly = true)
    public TenantResponse findBySlug(String slug) {
        String key = "org:slug:" + slug;
        String cached = redisTemplate.opsForValue().get(key);
        if (cached != null) {
            try {
                return objectMapper.readValue(cached, TenantResponse.class);
            } catch (Exception e) {
                log.warn("Cache deserialize error for slug {}", slug);
            }
        }

        Tenant tenant = tenantRepository.findBySlug(slug)
                .orElseThrow(() -> new jakarta.persistence.EntityNotFoundException("Organização não encontrada para slug: " + slug));

        TenantResponse response = toResponse(tenant);
        cacheResponse(key, response);
        return response;
    }

    @Transactional
    public TenantResponse update(UUID tenantId, UpdateTenantRequest req) {
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new jakarta.persistence.EntityNotFoundException("Organização não encontrada"));

        String previousDomain = tenant.getDomain();
        if (req.name() != null && !req.name().isBlank()) tenant.setName(req.name().trim());
        if (req.domain() != null) {
            // Domínio de outra organização mostraria a tela de login dela com a marca desta
            tenantRepository.findByDomain(req.domain()).filter(other -> !other.getId().equals(tenantId)).ifPresent(other -> {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Domínio já usado por outra organização");
            });
            tenant.setDomain(blankToNull(req.domain()));
        }
        if (req.logoUrl() != null) {
            requireImage(req.logoUrl());
            tenant.setLogoUrl(blankToNull(req.logoUrl()));
        }
        if (req.cssOverride() != null) tenant.setCssOverride(blankToNull(req.cssOverride()));

        tenantRepository.save(tenant);
        invalidateCache(tenant, previousDomain);
        publishTenantEvent(tenant, "ORGANIZATION_UPDATED");
        return toResponse(tenant);
    }

    @Transactional
    public TenantResponse create(CreateTenantRequest req) {
        Tenant tenant = Tenant.builder()
                .slug(req.slug())
                .name(req.name())
                .domain(req.domain())
                .plan(req.plan())
                .maxCameras(req.maxCameras() > 0 ? req.maxCameras() : defaultMaxCameras(req.plan()))
                .maxUsers(req.maxUsers() > 0 ? req.maxUsers() : 5)
                .retentionDays(req.retentionDays() > 0 ? req.retentionDays() : 30)
                .status(TenantStatus.ACTIVE)
                .build();

        tenantRepository.save(tenant);

        publishTenantEvent(tenant, "TENANT_CREATED");
        return toResponse(tenant);
    }

    @Transactional(readOnly = true)
    public List<TenantResponse> listAll() {
        return tenantRepository.findAll().stream().map(this::toResponse).toList();
    }

    private void invalidateCache(Tenant tenant, String previousDomain) {
        // A tela de login lê a marca pelo domínio ou pelo slug, cada um com sua cópia
        redisTemplate.delete(List.of(
                CACHE_KEY + tenant.getId(),
                CACHE_KEY + "slug:" + tenant.getSlug(),
                CACHE_KEY + "domain:" + previousDomain,
                CACHE_KEY + "domain:" + tenant.getDomain()));
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static void requireImage(String logo) {
        if (logo.isBlank() || logo.length() <= MAX_LOGO_LENGTH && LOGO.matcher(logo).lookingAt()) return;
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "O logo precisa ser uma imagem de até 200 KB ou um endereço https://");
    }

    private void cacheResponse(String key, TenantResponse response) {
        try {
            redisTemplate.opsForValue().set(key, objectMapper.writeValueAsString(response),
                    CACHE_TTL_MINUTES, TimeUnit.MINUTES);
        } catch (Exception e) {
            log.warn("Failed to cache org response: {}", e.getMessage());
        }
    }

    private void publishTenantEvent(Tenant tenant, String eventType) {
        eventPublisher.publish("organization.events", eventType, Map.of(
                "orgId", tenant.getId().toString(),
                "name", tenant.getName()));
    }

    private int defaultMaxCameras(TenantPlan plan) {
        return switch (plan) {
            case FREE -> 2;
            case STARTER -> 10;
            case PRO -> 50;
            case ENTERPRISE -> 500;
        };
    }

    private TenantResponse toResponse(Tenant tenant) {
        int plan = tenant.getRetentionDays();
        return TenantResponse.from(tenant, maxRetentionDays > 0 ? Math.min(plan, maxRetentionDays) : plan);
    }
}
