// @path backend/src/test/java/com/fofoqueiro/RedisOutageIntegrationTest.java
// @owner backend
// @responsibility Com o Redis fora do ar, entrar e ver as câmeras continua funcionando
// @see docs/ARCHITECTURE.md#adr-015
package com.fofoqueiro;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class RedisOutageIntegrationTest extends IntegrationTestBase {

    @DynamicPropertySource
    static void nobodyListens(DynamicPropertyRegistry registry) {
        registry.add("spring.data.redis.port", () -> 1);
    }

    @Test
    void camerasAndTheirVideoAddressAreStillServed() throws Exception {
        String camera = createCamera("Sem Redis");

        mvc.perform(as(get("/api/v1/organizations/me"))).andExpect(status().isOk());
        mvc.perform(as(get("/api/v1/cameras"))).andExpect(status().isOk());
        mvc.perform(as(get("/api/v1/cameras/" + camera + "/stream-url"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.webrtc_url").isNotEmpty());
    }

    @Test
    void logoutStillEndsTheSessionRenewal() throws Exception {
        JsonNode session = postJson("/api/v1/auth/login", "{\"email\":\"operador@email.com\",\"password\":\"senha123\"}");
        mvc.perform(post("/api/v1/auth/logout").header("Authorization", "Bearer " + session.get("access_token").asText()))
                .andExpect(status().is2xxSuccessful());

        mvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                .content("{\"refresh_token\":\"" + session.get("refresh_token").asText() + "\"}")).andExpect(status().isUnauthorized());
    }
}
