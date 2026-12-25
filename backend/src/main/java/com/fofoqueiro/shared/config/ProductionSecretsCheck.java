// @path backend/src/main/java/com/fofoqueiro/shared/config/ProductionSecretsCheck.java
// @owner backend/shared
// @responsibility Impede a produção de iniciar com as chaves de exemplo, que são públicas no repositório
// @see docs/ENV_CONFIG.md#jwt-config
package com.fofoqueiro.shared.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.util.Base64;
import java.util.Locale;

@Component
@Profile("prod")
public class ProductionSecretsCheck {

    public ProductionSecretsCheck(@Value("${jwt.secret}") String jwtSecret,
                                  @Value("${encryption.key}") String encryptionKey) {
        String jwt = jwtSecret.toLowerCase(Locale.ROOT);
        if (jwt.contains("changeme") || jwt.contains("change_me") || jwt.contains("dev-secret")) {
            throw new IllegalStateException("JWT_SECRET está com o valor de exemplo. Gere outro com: openssl rand -base64 32");
        }
        // A chave de desenvolvimento tem 25 bytes; uma chave gerada como a documentação pede tem 32
        if (Base64.getDecoder().decode(encryptionKey).length < 32) {
            throw new IllegalStateException("ENCRYPTION_KEY precisa ter 32 bytes. Gere com: openssl rand -base64 32");
        }
    }
}
