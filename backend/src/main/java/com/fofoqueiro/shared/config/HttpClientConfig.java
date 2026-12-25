// @path backend/src/main/java/com/fofoqueiro/shared/config/HttpClientConfig.java
// @owner backend/shared
// @responsibility Cliente HTTP usado para falar com o MediaMTX
package com.fofoqueiro.shared.config;

import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestTemplate;

import java.time.Duration;

@Configuration
public class HttpClientConfig {

    /** Sem limite de tempo, um MediaMTX travado prenderia threads e conexões do backend inteiro. */
    @Bean
    public RestTemplate restTemplate(RestTemplateBuilder builder) {
        return builder
                .setConnectTimeout(Duration.ofSeconds(3))
                .setReadTimeout(Duration.ofSeconds(5))
                .build();
    }
}
