// @path backend/src/main/java/com/fofoqueiro/shared/config/FlywayConfig.java
// @owner backend/shared
// @responsibility Roda as migrações de cada módulo no schema dele, com histórico próprio
// @see docs/ARCHITECTURE.md#adr-014
package com.fofoqueiro.shared.config;

import org.flywaydb.core.Flyway;
import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
public class FlywayConfig {

    private record Module(String folder, String schema) {}

    /** O histórico por schema já existia nos microserviços; mantê-lo evita remigrar bancos existentes. */
    private static final List<Module> MODULES = List.of(
            new Module("events", "events"),
            new Module("tenant", "organizations"),
            new Module("auth", "auth"),
            new Module("camera", "cameras"),
            new Module("chms", "health"),
            new Module("recording", "recordings"),
            new Module("alert", "alerts"),
            new Module("audit", "audit"));

    @Bean
    public FlywayMigrationStrategy migrateEachModule() {
        return base -> MODULES.forEach(module -> Flyway.configure()
                .configuration(base.getConfiguration())
                .locations("classpath:db/migration/" + module.folder())
                .defaultSchema(module.schema())
                .load()
                .migrate());
    }
}
