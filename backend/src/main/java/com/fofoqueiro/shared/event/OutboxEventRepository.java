// @path backend/src/main/java/com/fofoqueiro/shared/event/OutboxEventRepository.java
// @owner backend/shared
// @responsibility Acesso à fila de eventos pendentes
package com.fofoqueiro.shared.event;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface OutboxEventRepository extends JpaRepository<OutboxEvent, UUID> {

    @Query(value = "SELECT id FROM events.outbox_events WHERE sent_at IS NULL AND attempts < :maxAttempts ORDER BY created_at LIMIT 50",
           nativeQuery = true)
    List<UUID> findPendingIds(int maxAttempts);

    /** Trava o evento; vazio se outra instância já o entregou ou está entregando. */
    @Query(value = "SELECT * FROM events.outbox_events WHERE id = :id AND sent_at IS NULL FOR UPDATE SKIP LOCKED",
           nativeQuery = true)
    Optional<OutboxEvent> lockPending(UUID id);

    @Modifying
    @Query(value = "UPDATE events.outbox_events SET attempts = attempts + 1, last_error = :error WHERE id = :id",
           nativeQuery = true)
    void recordFailure(UUID id, String error);
}
