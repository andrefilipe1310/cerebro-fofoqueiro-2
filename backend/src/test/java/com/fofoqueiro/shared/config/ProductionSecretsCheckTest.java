// @path backend/src/test/java/com/fofoqueiro/shared/config/ProductionSecretsCheckTest.java
// @owner backend/shared
// @responsibility Garante que nenhuma chave publicada no repositório inicia em produção
// @see docs/ENV_CONFIG.md#jwt-config
package com.fofoqueiro.shared.config;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ProductionSecretsCheckTest {

    private static final String REAL_KEY = "q83vEjRWeJCrze8SNFZ4kKvN7xI0VniQq83vEjRWeJA=";

    @ParameterizedTest
    @ValueSource(strings = {
            "changeme_jwt_secret_min_256bits_here_padded",
            "CHANGE_ME_GENERATE_WITH_openssl_rand_base64_32",
            "fofoqueiro-dev-secret-key-must-be-at-least-256-bits-long-for-hmac"})
    void refusesPublishedJwtSecrets(String secret) {
        assertThatThrownBy(() -> new ProductionSecretsCheck(secret, REAL_KEY)).hasMessageContaining("JWT_SECRET");
    }

    @Test
    void refusesPublishedEncryptionKey() {
        assertThatThrownBy(() -> new ProductionSecretsCheck(REAL_KEY, "Y2hhbmdlbWUta2V5LWZvci1kZXYtb25seQ=="))
                .hasMessageContaining("ENCRYPTION_KEY");
    }

    @Test
    void acceptsGeneratedSecrets() {
        assertThatCode(() -> new ProductionSecretsCheck(REAL_KEY, REAL_KEY)).doesNotThrowAnyException();
    }
}
