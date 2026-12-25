// @path backend/src/test/java/com/fofoqueiro/IntegrationTestBase.java
// @owner backend
// @responsibility Aplicação real sobre PostgreSQL e Redis em containers, com o banco criado pelos scripts de infra/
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
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "encryption.key=dGVzdC1lbmNyeXB0aW9uLWtleS0zMmJ5dGVzLWhlcmU=",
        "mediamtx.api-url=http://localhost:1",
        "mediamtx.playback-api-url=http://localhost:1",
        "r2.endpoint=http://localhost:9000",
        "r2.access-key=test",
        "r2.secret-key=test",
        "r2.bucket=test",
        // O teste dispara a entrega e o polling na hora certa
        "events.dispatch-interval-ms=3600000",
        "chms.polling-interval-ms=3600000",
        "mediamtx.resync-interval-ms=3600000",
        "recording.confidence-initial-delay-ms=3600000",
        "notification.offline-interval-ms=3600000",
        "notification.offline-grace-minutes=0"
})
@AutoConfigureMockMvc
@Import(IntegrationTestBase.FailingHandlerConfig.class)
abstract class IntegrationTestBase {

    protected static final String DEMO_ORG = "00000000-0000-0000-0000-000000000001";
    protected static final String ACME_ORG = "00000000-0000-0000-0000-000000000002";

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

    @Autowired protected MockMvc mvc;
    @Autowired protected ObjectMapper json;
    @Autowired protected JdbcTemplate jdbc;
    @Autowired protected OutboxDispatcher dispatcher;
    @Autowired protected MediaMtxPollingService polling;
    @MockBean protected EmailService emailService;

    protected String admin;

    @BeforeEach
    void login() throws Exception {
        // As classes dividem o mesmo banco; eventos pendentes de um teste não podem ocupar a fila do outro
        jdbc.update("UPDATE events.outbox_events SET sent_at = NOW() WHERE sent_at IS NULL");
        admin = tokenFor(DEMO_ORG);
    }

    protected String createCamera(String name) throws Exception {
        String body = mvc.perform(as(post("/api/v1/cameras")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + name + "\",\"rtsp_url\":\"rtsp://10.0.0.1/live\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(body).get("id").asText();
    }

    protected MockHttpServletRequestBuilder as(MockHttpServletRequestBuilder request) {
        return request.header("Authorization", "Bearer " + admin);
    }

    protected String tokenFor(String orgId) throws Exception {
        JsonNode login = postJson("/api/v1/auth/login", """
                {"email":"admin@email.com","password":"senha123"}""");
        return postJson("/api/v1/auth/select-org",
                "{\"temp_token\":\"" + login.get("temp_token").asText() + "\",\"org_id\":\"" + orgId + "\"}")
                .get("access_token").asText();
    }

    protected JsonNode postJson(String path, String body) throws Exception {
        return json.readTree(mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
    }

    protected int auditCount(String action, String resourceId) {
        return count("SELECT count(*) FROM audit.audit_logs WHERE action = ? AND resource_id = ?", action, resourceId);
    }

    protected int count(String sql, Object... args) {
        return jdbc.queryForObject(sql, Integer.class, args);
    }
}
