// @path backend/src/test/java/com/fofoqueiro/SecurityIntegrationTest.java
// @owner backend
// @responsibility Repete os ataques conhecidos: pular 2FA, adivinhar senha, ler dados de outra organização, ouvir alertas alheios
// @see docs/SECURITY_LGPD.md
package com.fofoqueiro;

import com.fasterxml.jackson.databind.JsonNode;
import com.fofoqueiro.shared.security.MediaTokenService;
import dev.samstevens.totp.code.DefaultCodeGenerator;
import dev.samstevens.totp.code.HashingAlgorithm;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Jwks;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.messaging.converter.StringMessageConverter;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

import java.lang.reflect.Type;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.PublicKey;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class SecurityIntegrationTest extends IntegrationTestBase {

    private static final String SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
    private static final String SEED_PASSWORD_HASH = "$2a$12$.oMH/pPapT76dysY50RLIu3JH2Hhb3x5tG5m/8OBiROVHRbizS/qG";

    @LocalServerPort int port;
    @Autowired SimpMessagingTemplate broker;
    @Autowired MediaTokenService mediaTokens;
    @Value("${mediamtx.jwks-file}") Path jwksFile;
    @Value("${jwt.secret}") String jwtSecret;

    // ─── 2FA ─────────────────────────────────────────────────────────────────

    @Test
    void passwordAloneCannotSkipSecondFactor() throws Exception {
        String email = createUser(true, DEMO_ORG);
        String temp = login(email).get("temp_token").asText();

        send("/api/v1/auth/select-org", "{\"temp_token\":\"" + temp + "\",\"org_id\":\"" + DEMO_ORG + "\"}")
                .andExpect(status().isUnauthorized());
    }

    @Test
    void tokenIssuedBeforeSecondFactorIsNotASession() throws Exception {
        String email = createUser(true, DEMO_ORG);
        String temp = login(email).get("temp_token").asText();

        mvc.perform(post("/api/v1/auth/2fa/setup").header("Authorization", "Bearer " + temp))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/organizations/me").header("Authorization", "Bearer " + temp))
                .andExpect(status().isUnauthorized());
        assertThat(secretOf(email)).isEqualTo(SECRET);
    }

    @Test
    void correctCodeCompletesLoginOnlyOnce() throws Exception {
        String email = createUser(true, DEMO_ORG);
        String code = currentCode(SECRET);

        verifyCode(email, code).andExpect(status().isOk()).andExpect(jsonPath("$.access_token").isNotEmpty());
        verifyCode(email, code).andExpect(status().isUnauthorized());
    }

    @Test
    void secondFactorWithSeveralOrganizationsStillAsksForTheOrganization() throws Exception {
        String email = createUser(true, DEMO_ORG, ACME_ORG);
        String body = verifyCode(email, currentCode(SECRET)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String temp = json.readTree(body).get("temp_token").asText();

        send("/api/v1/auth/select-org", "{\"temp_token\":\"" + temp + "\",\"org_id\":\"" + ACME_ORG + "\"}")
                .andExpect(status().isOk());
    }

    @Test
    void secondFactorLocksAfterFiveWrongCodes() throws Exception {
        String email = createUser(true, DEMO_ORG);
        String temp = login(email).get("temp_token").asText();
        for (int i = 0; i < 5; i++) {
            send("/api/v1/auth/2fa/verify", "{\"temp_token\":\"" + temp + "\",\"totp_code\":\"" + wrongCode() + "\"}")
                    .andExpect(status().isUnauthorized());
        }
        send("/api/v1/auth/2fa/verify", "{\"temp_token\":\"" + temp + "\",\"totp_code\":\"" + currentCode(SECRET) + "\"}")
                .andExpect(status().isUnauthorized());
    }

    @Test
    void secondFactorIsOnlyEnabledAfterConfirmationAndCannotBeReplaced() throws Exception {
        String email = createUser(false, DEMO_ORG);
        String token = login(email).get("access_token").asText();

        String setup = mvc.perform(post("/api/v1/auth/2fa/setup").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.qr_code_url").value(org.hamcrest.Matchers.startsWith("data:image/png;base64,")))
                .andReturn().getResponse().getContentAsString();
        assertThat(login(email).hasNonNull("access_token")).as("sem confirmar, o login continua sem 2FA").isTrue();

        String secret = json.readTree(setup).get("secret").asText();
        confirm(token, wrongCode()).andExpect(status().isBadRequest());
        confirm(token, currentCode(secret)).andExpect(status().isNoContent());

        assertThat(login(email).get("requires_2fa").asBoolean()).isTrue();
        mvc.perform(post("/api/v1/auth/2fa/setup").header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict());
    }

    // ─── Senha e sessão ──────────────────────────────────────────────────────

    @Test
    void accountLocksAfterFiveWrongPasswords() throws Exception {
        String email = createUser(false, DEMO_ORG);
        for (int i = 0; i < 5; i++) {
            send("/api/v1/auth/login", "{\"email\":\"" + email + "\",\"password\":\"errada\"}")
                    .andExpect(status().isUnauthorized());
        }
        send("/api/v1/auth/login", "{\"email\":\"" + email + "\",\"password\":\"senha123\"}")
                .andExpect(status().isUnauthorized());
    }

    @Test
    void missingOrInvalidTokenIs401SoTheBrowserRenewsTheSession() throws Exception {
        mvc.perform(get("/api/v1/cameras")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/cameras").header("Authorization", "Bearer lixo")).andExpect(status().isUnauthorized());
    }

    @Test
    void deactivatedUserCannotRenewSession() throws Exception {
        String email = createUser(false, DEMO_ORG);
        String refresh = login(email).get("refresh_token").asText();
        jdbc.update("UPDATE auth.users SET active = false WHERE email = ?", email);

        send("/api/v1/auth/refresh", "{\"refresh_token\":\"" + refresh + "\"}").andExpect(status().isUnauthorized());
    }

    // ─── Isolamento entre organizações ───────────────────────────────────────

    @Test
    void organizationAdminCannotListOrCreateOrganizations() throws Exception {
        mvc.perform(as(get("/api/v1/admin/organizations"))).andExpect(status().isForbidden());
        mvc.perform(as(post("/api/v1/admin/organizations")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"slug\":\"x\",\"name\":\"X\",\"plan\":\"FREE\",\"max_cameras\":1,\"max_users\":1,\"retention_days\":1}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void platformAdminCanListOrganizations() throws Exception {
        String email = createUser(false, DEMO_ORG);
        jdbc.update("UPDATE auth.users SET platform_admin = true WHERE email = ?", email);
        mvc.perform(get("/api/v1/admin/organizations")
                .header("Authorization", "Bearer " + login(email).get("access_token").asText())).andExpect(status().isOk());
    }

    @Test
    void healthOfAnotherOrganizationIsHidden() throws Exception {
        String camera = UUID.randomUUID().toString();
        jdbc.update("INSERT INTO health.camera_health_state (camera_id, org_id, status) VALUES (?::uuid, ?::uuid, 'ONLINE')", camera, ACME_ORG);

        mvc.perform(as(get("/api/v1/health/cameras/" + camera))).andExpect(status().isNotFound());
    }

    @Test
    void cameraCannotPointToLocationOfAnotherOrganization() throws Exception {
        String location = UUID.randomUUID().toString();
        jdbc.update("INSERT INTO cameras.locations (id, org_id, name) VALUES (?::uuid, ?::uuid, 'Sede Acme')", location, ACME_ORG);

        mvc.perform(as(post("/api/v1/cameras")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"c\",\"rtsp_url\":\"rtsp://10.0.0.1/live\",\"location_id\":\"" + location + "\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void domainOfAnotherOrganizationCannotBeTaken() throws Exception {
        jdbc.update("UPDATE organizations.organizations SET domain = 'monitor.acme.com' WHERE id = ?::uuid", ACME_ORG);

        mvc.perform(as(put("/api/v1/organizations/me")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"domain\":\"monitor.acme.com\"}")).andExpect(status().isConflict());
    }

    @Test
    void publicOrganizationConfigShowsOnlyBranding() throws Exception {
        mvc.perform(get("/api/v1/organizations/config").param("slug", "demo"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Cliente Demo"))
                .andExpect(jsonPath("$.id").doesNotExist())
                .andExpect(jsonPath("$.plan").doesNotExist())
                .andExpect(jsonPath("$.max_users").doesNotExist());
    }

    @Test
    void databaseHidesRowsOfOtherOrganizationsEvenWithoutAFilterInTheQuery() {
        String camera = UUID.randomUUID().toString();
        jdbc.update("INSERT INTO cameras.cameras (id, org_id, name) VALUES (?::uuid, ?::uuid, 'Acme')", camera, ACME_ORG);
        String sql = "SELECT count(*) FROM cameras.cameras WHERE id = '" + camera + "'";

        assertThat(countAsOrg(DEMO_ORG, sql)).isZero();
        assertThat(countAsOrg(ACME_ORG, sql)).isEqualTo(1);
    }

    // ─── Vídeo ───────────────────────────────────────────────────────────────

    /** O MediaMTX confere o token sozinho, com a chave deste arquivo: é o que mantém o vídeo com o backend parado. */
    @Test
    void videoTokenIsVerifiableWithThePublishedKeyAndOnlyAllowsItsOwnCamera() throws Exception {
        String camera = createCamera("Vídeo");

        Claims live = videoClaims(streamToken(camera));

        assertThat(live.get("mediamtx_permissions")).asList().containsExactly(
                Map.of("action", "read", "path", "org_" + DEMO_ORG + "/camera_" + camera + "/main"));
        assertThat(live.getExpiration()).isBetween(Instant.now().plus(Duration.ofHours(11)), Instant.now().plus(Duration.ofHours(12)));
    }

    @Test
    void recordingTokenLastsLessAndDoesNotOpenTheLiveVideo() throws Exception {
        String path = "org_" + DEMO_ORG + "/camera_x/main";

        Claims playback = videoClaims(mediaTokens.playback(path).value());

        assertThat(playback.get("mediamtx_permissions")).asList().containsExactly(Map.of("action", "playback", "path", path));
        assertThat(playback.getExpiration()).isBefore(Instant.now().plus(Duration.ofMinutes(61)));
    }

    @Test
    void videoTokenIsNotASessionAndPublishedKeyHasNoPrivatePart() throws Exception {
        String token = streamToken(createCamera("Vídeo"));

        mvc.perform(get("/api/v1/cameras").header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());
        assertThat(json.readTree(Files.readString(jwksFile)).at("/keys/0").has("d")).isFalse();
    }

    @Test
    void tokenIssuedBeforeARestartIsStillValid() throws Exception {
        String before = streamToken(createCamera("Vídeo"));
        Path other = Files.createTempDirectory("jwks").resolve("k.json");
        new MediaTokenService(jwtSecret, other);

        assertThat(Files.readString(other)).isEqualTo(Files.readString(jwksFile));
        videoClaims(before);
    }

    @Test
    void cameraAddressCannotTargetTheServerItself() throws Exception {
        for (String url : new String[]{"http://10.0.0.1/x", "publisher", "rtsp://127.0.0.1:9997/", "rtsp://169.254.169.254/", "file:///etc/passwd"}) {
            mvc.perform(as(post("/api/v1/cameras")).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"name\":\"c\",\"rtsp_url\":\"" + url + "\"}")).andExpect(status().isBadRequest());
        }
    }

    // ─── Alertas em tempo real ───────────────────────────────────────────────

    @Test
    void realtimeAlertsRequireTokenOfTheSameOrganization() throws Exception {
        assertThat(receivesAlert(null, ACME_ORG)).as("sem token").isFalse();
        assertThat(receivesAlert(admin, ACME_ORG)).as("token de outra organização").isFalse();
        assertThat(receivesAlert(admin, "*")).as("curinga").isFalse();
        assertThat(receivesAlert(admin, DEMO_ORG)).as("própria organização").isTrue();
    }

    /** Assina o tópico, publica um alerta na Acme e na Demo e diz se algo chegou. */
    private boolean receivesAlert(String token, String org) throws Exception {
        BlockingQueue<String> received = new LinkedBlockingQueue<>();
        WebSocketStompClient client = new WebSocketStompClient(new StandardWebSocketClient());
        client.setMessageConverter(new StringMessageConverter());
        StompHeaders connect = new StompHeaders();
        if (token != null) connect.add("Authorization", "Bearer " + token);
        try {
            StompSession session = client.connectAsync("ws://localhost:" + port + "/ws/websocket",
                    new WebSocketHttpHeaders(), connect, new StompSessionHandlerAdapter() {}).get(5, TimeUnit.SECONDS);
            session.subscribe("/topic/org/" + org + "/alerts", new StompFrameHandler() {
                @Override public Type getPayloadType(StompHeaders headers) { return String.class; }
                @Override public void handleFrame(StompHeaders headers, Object payload) { received.add((String) payload); }
            });
            Thread.sleep(300);
        } catch (java.util.concurrent.ExecutionException | java.util.concurrent.TimeoutException refused) {
            return false;
        }
        broker.convertAndSend("/topic/org/" + ACME_ORG + "/alerts", "alerta");
        broker.convertAndSend("/topic/org/" + DEMO_ORG + "/alerts", "alerta");
        boolean arrived = received.poll(1, TimeUnit.SECONDS) != null;
        client.stop();
        return arrived;
    }

    // ─── Apoio ───────────────────────────────────────────────────────────────

    private String createUser(boolean totp, String... orgs) {
        String email = UUID.randomUUID() + "@teste.com";
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO auth.users (id, email, password_hash, totp_enabled, totp_secret, active) VALUES (?, ?, ?, ?, ?, true)",
                id, email, SEED_PASSWORD_HASH, totp, totp ? SECRET : null);
        for (String org : orgs) {
            jdbc.update("INSERT INTO auth.user_memberships (user_id, org_id, role, active) VALUES (?, ?::uuid, 'ADMIN', true)", id, org);
        }
        return email;
    }

    private JsonNode login(String email) throws Exception {
        return postJson("/api/v1/auth/login", "{\"email\":\"" + email + "\",\"password\":\"senha123\"}");
    }

    private ResultActions verifyCode(String email, String code) throws Exception {
        String temp = login(email).get("temp_token").asText();
        return send("/api/v1/auth/2fa/verify", "{\"temp_token\":\"" + temp + "\",\"totp_code\":\"" + code + "\"}");
    }

    private ResultActions confirm(String token, String code) throws Exception {
        return mvc.perform(post("/api/v1/auth/2fa/confirm").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"totp_code\":\"" + code + "\"}"));
    }

    private ResultActions send(String path, String body) throws Exception {
        return mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private Claims videoClaims(String token) throws Exception {
        var published = Jwks.setParser().build().parse(Files.readString(jwksFile)).getKeys().iterator().next();
        return Jwts.parser().verifyWith((PublicKey) published.toKey()).build().parseSignedClaims(token).getPayload();
    }

    private String streamToken(String camera) throws Exception {
        String body = mvc.perform(as(get("/api/v1/cameras/" + camera + "/stream-url"))).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String url = json.readTree(body).get("hls_url").asText();
        return url.substring(url.indexOf("token=") + 6);
    }

    private String secretOf(String email) {
        return jdbc.queryForObject("SELECT totp_secret FROM auth.users WHERE email = ?", String.class, email);
    }

    private static String currentCode(String secret) throws Exception {
        return new DefaultCodeGenerator(HashingAlgorithm.SHA1, 6).generate(secret, Instant.now().getEpochSecond() / 30);
    }

    /** Código que não vale nem na janela anterior nem na próxima. */
    private static String wrongCode() throws Exception {
        long now = Instant.now().getEpochSecond() / 30;
        return new DefaultCodeGenerator(HashingAlgorithm.SHA1, 6).generate("KRSXG5CTMVRXEZLUKRSXG5CTMVRXEZLU", now + 1000);
    }

    private int countAsOrg(String org, String sql) {
        return jdbc.execute((java.sql.Connection connection) -> {
            connection.setAutoCommit(false);
            try (var statement = connection.createStatement()) {
                statement.execute("SELECT set_config('app.current_org_id', '" + org + "', true)");
                var rows = statement.executeQuery(sql);
                rows.next();
                return rows.getInt(1);
            } finally {
                connection.rollback();
                connection.setAutoCommit(true);
            }
        });
    }
}
