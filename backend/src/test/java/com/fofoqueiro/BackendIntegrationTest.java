// @path backend/src/test/java/com/fofoqueiro/BackendIntegrationTest.java
// @owner backend
// @responsibility Sobe a aplicação sobre o banco criado pelos scripts reais de infra/ e percorre os módulos
// @see docs/ARCHITECTURE.md#adr-014
package com.fofoqueiro;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fofoqueiro.chms.service.MediaMtxPollingService;
import com.fofoqueiro.notification.service.EmailService;
import com.fofoqueiro.shared.event.DomainEvent;
import com.fofoqueiro.shared.event.DomainEventHandler;
import com.fofoqueiro.shared.event.OutboxDispatcher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "encryption.key=dGVzdC1lbmNyeXB0aW9uLWtleS0zMmJ5dGVzLWhlcmU=",
        "mediamtx.api-url=http://localhost:1",
        "r2.endpoint=http://localhost:9000",
        "r2.access-key=test",
        "r2.secret-key=test",
        "r2.bucket=test",
        // O teste dispara a entrega e o polling na hora certa
        "events.dispatch-interval-ms=3600000",
        "chms.polling-interval-ms=3600000"
})
@AutoConfigureMockMvc
class BackendIntegrationTest {

    private static final String DEMO_ORG = "00000000-0000-0000-0000-000000000001";
    private static final String ACME_ORG = "00000000-0000-0000-0000-000000000002";

    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("platform")
            .withUsername("postgres")
            .withPassword("postgres")
            .withCopyFileToContainer(MountableFile.forHostPath("../infra/postgres/init"), "/docker-entrypoint-initdb.d");

    static final GenericContainer<?> REDIS = new GenericContainer<>("redis:7-alpine").withExposedPorts(6379);

    static {
        POSTGRES.start();
        REDIS.start();
    }

    @DynamicPropertySource
    static void containers(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", () -> "fofoqueiro_app");
        registry.add("spring.datasource.password", () -> "changeme_app");
        registry.add("spring.data.redis.host", REDIS::getHost);
        registry.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
    }

    @TestConfiguration
    static class FailingHandlerConfig {
        @Bean
        DomainEventHandler failingHandler() {
            return new DomainEventHandler() {
                @Override public Set<String> topics() { return Set.of("camera.events"); }
                @Override public void handle(DomainEvent event) {
                    if (event.payload().path("name").asText().equals("boom")) throw new IllegalStateException("boom");
                }
            };
        }
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired OutboxDispatcher dispatcher;
    @Autowired MediaMtxPollingService polling;
    @MockBean EmailService emailService;

    private String admin;

    @BeforeEach
    void login() throws Exception {
        admin = tokenFor(DEMO_ORG);
    }

    @Test
    void invalidPasswordReturns401() throws Exception {
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"admin@email.com","password":"errada"}"""))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void protectedRoutesRejectAnonymous() throws Exception {
        for (String path : new String[]{"auth/me", "users", "organizations/me", "cameras", "locations",
                "health/cameras", "recordings", "alerts", "audit-logs"}) {
            mvc.perform(get("/api/v1/" + path)).andExpect(status().is4xxClientError());
        }
    }

    @Test
    void everyModuleAnswersWithTheSameToken() throws Exception {
        for (String path : new String[]{"auth/me", "users", "organizations/me", "cameras", "locations",
                "health/cameras", "recordings", "alerts", "audit-logs"}) {
            mvc.perform(as(get("/api/v1/" + path))).andExpect(status().isOk());
        }
    }

    @Test
    void logoutRevokesTokenInEveryModule() throws Exception {
        mvc.perform(as(post("/api/v1/auth/logout"))).andExpect(status().isNoContent());
        mvc.perform(as(get("/api/v1/cameras"))).andExpect(status().isUnauthorized());
    }

    @Test
    void cameraIsAuditedAndHiddenFromOtherOrganization() throws Exception {
        String id = createCamera("Portaria");
        dispatcher.dispatchPendingEvents();

        assertThat(auditCount("CAMERA_CREATED", id)).isEqualTo(1);
        mvc.perform(get("/api/v1/cameras/" + id).header("Authorization", "Bearer " + tokenFor(ACME_ORG)))
                .andExpect(status().isNotFound());
    }

    @Test
    void offlineCameraRaisesOneAlertAndOneAuditEntry() throws Exception {
        String camera = UUID.randomUUID().toString();
        jdbc.update("INSERT INTO health.camera_health_state (camera_id, org_id, status) VALUES (?::uuid, ?::uuid, 'ONLINE')",
                camera, DEMO_ORG);

        polling.pollMediaMtx();
        dispatcher.dispatchPendingEvents();
        dispatcher.dispatchPendingEvents();

        assertThat(count("SELECT count(*) FROM alerts.alerts WHERE camera_id = ?::uuid AND type = 'CAMERA_OFFLINE'", camera)).isEqualTo(1);
        assertThat(auditCount("WENT_OFFLINE", camera)).isEqualTo(1);
    }

    @Test
    void newUserReceivesWelcomeEmail() throws Exception {
        mvc.perform(as(post("/api/v1/users")).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"nova@email.com","password":"Senha@12345","role":"VIEWER"}"""))
                .andExpect(status().isCreated());
        dispatcher.dispatchPendingEvents();

        verify(emailService).sendWelcome(eq("nova@email.com"), any());
    }

    @Test
    void failedDeliveryLeavesNoPartialEffectAndStopsAfterFiveAttempts() throws Exception {
        String id = createCamera("boom");
        for (int i = 0; i < 7; i++) dispatcher.dispatchPendingEvents();

        assertThat(auditCount("CAMERA_CREATED", id)).isZero();
        assertThat(jdbc.queryForMap("SELECT attempts, last_error, sent_at FROM events.outbox_events WHERE payload->>'cameraId' = ?", id))
                .containsEntry("attempts", 5)
                .containsEntry("last_error", "boom")
                .containsEntry("sent_at", null);
    }

    private String createCamera(String name) throws Exception {
        String body = mvc.perform(as(post("/api/v1/cameras")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + name + "\",\"rtsp_url\":\"rtsp://10.0.0.1/live\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(body).get("id").asText();
    }

    private MockHttpServletRequestBuilder as(MockHttpServletRequestBuilder request) {
        return request.header("Authorization", "Bearer " + admin);
    }

    private String tokenFor(String orgId) throws Exception {
        JsonNode login = postJson("/api/v1/auth/login", """
                {"email":"admin@email.com","password":"senha123"}""");
        return postJson("/api/v1/auth/select-org",
                "{\"temp_token\":\"" + login.get("temp_token").asText() + "\",\"org_id\":\"" + orgId + "\"}")
                .get("access_token").asText();
    }

    private JsonNode postJson(String path, String body) throws Exception {
        return json.readTree(mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
    }

    private int auditCount(String action, String resourceId) {
        return count("SELECT count(*) FROM audit.audit_logs WHERE action = ? AND resource_id = ?", action, resourceId);
    }

    private int count(String sql, Object... args) {
        return jdbc.queryForObject(sql, Integer.class, args);
    }
}
