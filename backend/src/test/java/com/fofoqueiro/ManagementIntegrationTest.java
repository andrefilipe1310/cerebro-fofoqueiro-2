// @path backend/src/test/java/com/fofoqueiro/ManagementIntegrationTest.java
// @owner backend
// @responsibility Limites do plano, usuários, marca, alertas, e-mail de queda, auditoria e acesso às gravações
package com.fofoqueiro;

import com.fasterxml.jackson.databind.JsonNode;
import com.fofoqueiro.notification.service.OfflineCameraMailer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ManagementIntegrationTest extends IntegrationTestBase {

    @Autowired OfflineCameraMailer mailer;

    // ─── Limites do plano ────────────────────────────────────────────────────

    @Test
    void planLimitsAreEnforcedForCamerasAndUsers() throws Exception {
        String org = createOrganization(1, 2);
        String token = memberOf(org, "ADMIN");

        createCameraAs(token, "Primeira").andExpect(status().isCreated());
        createCameraAs(token, "Segunda").andExpect(status().isConflict());

        createUserAs(token, UUID.randomUUID() + "@teste.com").andExpect(status().isCreated());
        createUserAs(token, UUID.randomUUID() + "@teste.com").andExpect(status().isConflict());
    }

    // ─── Usuários ────────────────────────────────────────────────────────────

    @Test
    void removedUserCanBeInvitedAgainButNotTwice() throws Exception {
        String org = createOrganization(5, 5);
        String token = memberOf(org, "ADMIN");
        String email = UUID.randomUUID() + "@teste.com";
        String id = idOf(createUserAs(token, email).andExpect(status().isCreated()));

        createUserAs(token, email).andExpect(status().isConflict());
        call(token, delete("/api/v1/users/" + id)).andExpect(status().isNoContent());
        createUserAs(token, email).andExpect(status().isCreated());
    }

    @Test
    void lastAdministratorCannotBeRemovedOrDemoted() throws Exception {
        String org = createOrganization(5, 5);
        String token = memberOf(org, "ADMIN");
        String self = json.readTree(call(token, get("/api/v1/auth/me")).andReturn().getResponse().getContentAsString()).get("id").asText();

        call(token, delete("/api/v1/users/" + self)).andExpect(status().isConflict());
        call(token, put("/api/v1/users/" + self + "/role").content("{\"role\":\"VIEWER\"}")).andExpect(status().isConflict());

        String other = idOf(createUserAs(token, UUID.randomUUID() + "@teste.com"));
        call(token, put("/api/v1/users/" + other + "/role").content("{\"role\":\"ADMIN\"}")).andExpect(status().isOk());
        call(token, put("/api/v1/users/" + self + "/role").content("{\"role\":\"VIEWER\"}")).andExpect(status().isOk());
    }

    @Test
    void passwordChangeRequiresTheCurrentOneAndLocksAfterFiveWrongTries() throws Exception {
        String org = createOrganization(5, 5);
        String token = memberOf(org, "VIEWER");

        change(token, "errada", "NovaSenha1").andExpect(status().isBadRequest());
        change(token, "senha123", "curta").andExpect(status().isBadRequest());
        change(token, "senha123", "NovaSenha1").andExpect(status().isNoContent());
        for (int i = 0; i < 5; i++) change(token, "errada", "OutraSenha1");
        change(token, "NovaSenha1", "OutraSenha1").andExpect(status().isUnauthorized());
    }

    // ─── Marca ───────────────────────────────────────────────────────────────

    @Test
    void brandingChangeReachesTheLoginPageAndCanBeCleared() throws Exception {
        String org = createOrganization(5, 5);
        String slug = jdbc.queryForObject("SELECT slug FROM organizations.organizations WHERE id = ?::uuid", String.class, org);
        String token = memberOf(org, "ADMIN");
        mvc.perform(get("/api/v1/organizations/config").param("slug", slug)).andExpect(jsonPath("$.logo_url").isEmpty());

        call(token, put("/api/v1/organizations/me").content("{\"logo_url\":\"data:image/png;base64,AAAA\"}")).andExpect(status().isOk());
        mvc.perform(get("/api/v1/organizations/config").param("slug", slug))
                .andExpect(jsonPath("$.logo_url").value("data:image/png;base64,AAAA"));

        call(token, put("/api/v1/organizations/me").content("{\"logo_url\":\"\"}")).andExpect(jsonPath("$.logo_url").isEmpty());
        call(token, put("/api/v1/organizations/me").content("{\"logo_url\":\"javascript:alert(1)\"}")).andExpect(status().isBadRequest());
    }

    // ─── Locais ──────────────────────────────────────────────────────────────

    @Test
    void createdPlaceIsListedOnlyForItsOrganization() throws Exception {
        String token = memberOf(createOrganization(5, 5), "OPERATOR");
        String stranger = memberOf(createOrganization(5, 5), "ADMIN");

        call(token, post("/api/v1/locations").content("{\"name\":\"Galpão\"}")).andExpect(status().isCreated());
        call(token, get("/api/v1/locations")).andExpect(jsonPath("$[0].name").value("Galpão"));
        call(stranger, get("/api/v1/locations")).andExpect(jsonPath("$").isEmpty());
    }

    // ─── Alertas ─────────────────────────────────────────────────────────────

    @Test
    void offlineAlertNamesTheCameraIsMailedOnceAndCloses() throws Exception {
        String camera = createCamera("Portão <b>dos fundos</b>");
        jdbc.update("INSERT INTO health.camera_health_state (camera_id, org_id, status) VALUES (?::uuid, ?::uuid, 'ONLINE')", camera, DEMO_ORG);
        polling.pollMediaMtx();
        dispatcher.dispatchPendingEvents();

        String expected = "Portão <b>dos fundos</b> saiu do ar";
        assertThat(jdbc.queryForObject("SELECT message FROM alerts.alerts WHERE camera_id = ?::uuid", String.class, camera)).isEqualTo(expected);

        mailer.notifyAdmins();
        verify(emailService).sendCamerasOffline(eq("admin@email.com"), argThat(m -> m.contains(expected)), eq("Cliente Demo"));
        verify(emailService, never()).sendCamerasOffline(eq("operador@email.com"), any(), any());
        clearInvocations(emailService);
        mailer.notifyAdmins();
        verify(emailService, never()).sendCamerasOffline(any(), any(), any());

        jdbc.update("INSERT INTO events.outbox_events (topic, event_type, payload) VALUES ('health.events', 'CAME_ONLINE', ?::jsonb)",
                "{\"cameraId\":\"" + camera + "\",\"orgId\":\"" + DEMO_ORG + "\",\"status\":\"ONLINE\"}");
        dispatcher.dispatchPendingEvents();
        assertThat(count("SELECT count(*) FROM alerts.alerts WHERE camera_id = ?::uuid AND status = 'TRIGGERED'", camera)).isZero();
        assertThat(count("SELECT count(*) FROM alerts.alerts WHERE camera_id = ?::uuid AND status = 'RESOLVED'", camera)).isEqualTo(2);
    }

    @Test
    void acknowledgeAllOnlyTouchesTheOwnOrganization() throws Exception {
        String mine = createOrganization(5, 5);
        String other = createOrganization(5, 5);
        for (String org : List.of(mine, mine, other)) {
            jdbc.update("INSERT INTO alerts.alerts (camera_id, org_id, type, message) VALUES (?, ?::uuid, 'CAMERA_OFFLINE', 'x')", UUID.randomUUID(), org);
        }
        call(memberOf(mine, "VIEWER"), patch("/api/v1/alerts/acknowledge-all")).andExpect(status().isForbidden());
        call(memberOf(mine, "OPERATOR"), patch("/api/v1/alerts/acknowledge-all")).andExpect(jsonPath("$.acknowledged").value(2));
        assertThat(count("SELECT count(*) FROM alerts.alerts WHERE org_id = ?::uuid AND status = 'TRIGGERED'", other)).isEqualTo(1);
    }

    // ─── Auditoria ───────────────────────────────────────────────────────────

    @Test
    void auditSaysWhoDidItFromWhereAndCountsRepeatedViewsOnce() throws Exception {
        String org = createOrganization(5, 5);
        String token = memberOf(org, "ADMIN");
        String camera = idOf(createCameraAs(token, "Sala 1"));
        for (int i = 0; i < 3; i++) call(token, get("/api/v1/cameras/" + camera + "/stream-url").header("X-Real-IP", "203.0.113.9"));
        dispatcher.dispatchPendingEvents();

        JsonNode page = json.readTree(call(token, get("/api/v1/audit-logs").param("action", "CAMERA_VIEWED"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(page.get("totalElements").asInt()).isEqualTo(1);
        JsonNode entry = page.get("content").get(0);
        assertThat(entry.get("user_email").asText()).endsWith("@teste.com");
        assertThat(entry.get("resource_name").asText()).isEqualTo("Sala 1");
        assertThat(entry.get("ip_address").asText()).isEqualTo("203.0.113.9");

        call(token, get("/api/v1/audit-logs").param("from", "2099-01-01T00:00:00Z")).andExpect(jsonPath("$.totalElements").value(0));
        call(token, get("/api/v1/audit-logs").param("userId", entry.get("user_id").asText())).andExpect(jsonPath("$.totalElements").value(3));
    }

    // ─── Câmeras e gravações ─────────────────────────────────────────────────

    @Test
    void updateClearsPlaceAndKeepsAddressAndRecording() throws Exception {
        String org = createOrganization(5, 5);
        String token = memberOf(org, "ADMIN");
        String camera = idOf(createCameraAs(token, "Doca"));
        call(token, put("/api/v1/cameras/" + camera).content("{\"name\":\"Doca\",\"lat\":-23.5,\"lng\":-46.6,\"recording_enabled\":false}"))
                .andExpect(jsonPath("$.lat").value(-23.5));
        call(token, put("/api/v1/cameras/" + camera).content("{\"name\":\"Doca 2\"}"))
                .andExpect(jsonPath("$.lat").isEmpty())
                .andExpect(jsonPath("$.recording_enabled").value(false));
        assertThat(count("SELECT count(*) FROM cameras.cameras WHERE id = ?::uuid AND rtsp_url_encrypted IS NOT NULL", camera)).isEqualTo(1);
    }

    @Test
    void recordingsRespectOrganizationAndRole() throws Exception {
        String org = createOrganization(5, 5);
        String camera = idOf(createCameraAs(memberOf(org, "ADMIN"), "Cofre"));
        String clip = "/api/v1/recordings/clip-url?cameraId=" + camera + "&start=2026-01-01T10:00:00Z&seconds=60";
        String play = clip.replace("clip-url", "play-url");

        call(admin, get(play)).andExpect(status().isNotFound());
        call(memberOf(org, "VIEWER"), get(play)).andExpect(status().isOk());
        call(memberOf(org, "VIEWER"), get(clip)).andExpect(status().isForbidden());
        call(memberOf(org, "OPERATOR"), get(clip.replace("seconds=60", "seconds=999999"))).andExpect(status().isBadRequest());

        String url = json.readTree(call(memberOf(org, "OPERATOR"), get(clip)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString()).get("url").asText();
        String token = url.replaceAll(".*token=([^&]+).*", "$1");
        for (var expected : List.of(List.of("playback", 200), List.of("publish", 403))) {
            mvc.perform(post("/internal/media/auth").contentType(MediaType.APPLICATION_JSON)
                            .content("{\"action\":\"" + expected.get(0) + "\",\"path\":\"org_" + org + "/camera_" + camera + "/main\",\"query\":\"token=" + token + "\"}"))
                    .andExpect(status().is((int) expected.get(1)));
        }
    }

    // ─── Apoio ───────────────────────────────────────────────────────────────

    private String createOrganization(int maxCameras, int maxUsers) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO organizations.organizations (id, slug, name, plan, max_cameras, max_users) VALUES (?, ?, 'Teste', 'FREE', ?, ?)",
                id, "t" + id, maxCameras, maxUsers);
        return id.toString();
    }

    /** Cria uma pessoa com esse papel na organização e devolve o token dela. A senha é senha123. */
    private String memberOf(String org, String role) throws Exception {
        UUID id = UUID.randomUUID();
        String email = id + "@teste.com";
        jdbc.update("INSERT INTO auth.users (id, email, password_hash, active) SELECT ?, ?, password_hash, true FROM auth.users WHERE email = 'admin@email.com'", id, email);
        jdbc.update("INSERT INTO auth.user_memberships (user_id, org_id, role, active) VALUES (?, ?::uuid, ?, true)", id, org, role);
        return postJson("/api/v1/auth/login", "{\"email\":\"" + email + "\",\"password\":\"senha123\"}").get("access_token").asText();
    }

    private ResultActions call(String token, MockHttpServletRequestBuilder request) throws Exception {
        return mvc.perform(request.header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON));
    }

    private ResultActions createCameraAs(String token, String name) throws Exception {
        return call(token, post("/api/v1/cameras").content("{\"name\":\"" + name + "\",\"rtsp_url\":\"rtsp://10.0.0.1/live\"}"));
    }

    private ResultActions createUserAs(String token, String email) throws Exception {
        return call(token, post("/api/v1/users").content("{\"email\":\"" + email + "\",\"password\":\"Senha@12345\",\"role\":\"OPERATOR\"}"));
    }

    private ResultActions change(String token, String current, String next) throws Exception {
        return call(token, post("/api/v1/auth/change-password").content("{\"current_password\":\"" + current + "\",\"new_password\":\"" + next + "\"}"));
    }

    private String idOf(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString()).get("id").asText();
    }
}
