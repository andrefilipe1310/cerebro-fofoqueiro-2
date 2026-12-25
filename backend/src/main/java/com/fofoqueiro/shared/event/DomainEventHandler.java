// @path backend/src/main/java/com/fofoqueiro/shared/event/DomainEventHandler.java
// @owner backend/shared
// @responsibility Contrato de quem reage a eventos de outros módulos
package com.fofoqueiro.shared.event;

import java.util.Set;

/**
 * Roda dentro da transação do OutboxDispatcher: lançar exceção desfaz tudo e agenda nova tentativa.
 * Efeitos que não podem ser desfeitos (e-mail) devem usar {@code @Order(Ordered.LOWEST_PRECEDENCE)}
 * para rodar por último.
 */
public interface DomainEventHandler {

    Set<String> topics();

    void handle(DomainEvent event);
}
