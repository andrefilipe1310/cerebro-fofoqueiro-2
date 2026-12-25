// @path backend/src/main/java/com/fofoqueiro/shared/event/DomainEvent.java
// @owner backend/shared
// @responsibility Evento entregue aos módulos interessados
package com.fofoqueiro.shared.event;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.UUID;

/** O id é estável entre tentativas, então serve de chave de idempotência. */
public record DomainEvent(UUID id, String topic, String type, JsonNode payload) {}
