// @path backend/src/test/java/com/fofoqueiro/BackendIntegrationTest.java
// @owner backend
// @responsibility Percorre os módulos do backend e os eventos entre eles
// @see docs/ARCHITECTURE.md#adr-014
package com.fofoqueiro;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class BackendIntegrationTest extends IntegrationTestBase {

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
    void cameraListShowsMeasuredStatusAndDeletedCameraIsNoLongerMonitored() throws Exception {
        String camera = createCamera("Garagem");
        jdbc.update("INSERT INTO health.camera_health_state (camera_id, org_id, status) VALUES (?::uuid, ?::uuid, 'ONLINE')",
                camera, DEMO_ORG);
        polling.pollMediaMtx();
        dispatcher.dispatchPendingEvents();
        mvc.perform(as(get("/api/v1/cameras/" + camera))).andExpect(jsonPath("$.status").value("OFFLINE"));

        mvc.perform(as(delete("/api/v1/cameras/" + camera))).andExpect(status().isNoContent());
        dispatcher.dispatchPendingEvents();
        assertThat(count("SELECT count(*) FROM health.camera_health_state WHERE camera_id = ?::uuid", camera)).isZero();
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
}
