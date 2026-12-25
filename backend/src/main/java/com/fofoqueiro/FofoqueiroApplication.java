// @path backend/src/main/java/com/fofoqueiro/FofoqueiroApplication.java
// @owner backend
// @responsibility Ponto de entrada do backend — um processo, um pacote por módulo
// @see docs/ARCHITECTURE.md#adr-014
package com.fofoqueiro;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class FofoqueiroApplication {

    public static void main(String[] args) {
        SpringApplication.run(FofoqueiroApplication.class, args);
    }
}
