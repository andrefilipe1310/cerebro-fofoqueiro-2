// @path backend/src/main/java/com/fofoqueiro/shared/config/RedisConfig.java
// @owner backend/shared
// @responsibility Com o Redis fora do ar, falha na hora em vez de segurar cada requisição até o tempo limite
package com.fofoqueiro.shared.config;

import io.lettuce.core.ClientOptions;
import io.lettuce.core.TimeoutOptions;
import org.springframework.boot.autoconfigure.data.redis.LettuceClientConfigurationBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RedisConfig {

    @Bean
    public LettuceClientConfigurationBuilderCustomizer rejectWhenDisconnected() {
        return client -> client.clientOptions(ClientOptions.builder()
                .timeoutOptions(TimeoutOptions.enabled())
                .disconnectedBehavior(ClientOptions.DisconnectedBehavior.REJECT_COMMANDS)
                .build());
    }
}
