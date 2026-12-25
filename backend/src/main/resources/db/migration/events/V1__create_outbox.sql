-- @path backend/src/main/resources/db/migration/events/V1__create_outbox.sql
-- @owner backend/shared
-- @responsibility Outbox único, no lugar de uma tabela por microserviço
-- @see docs/ARCHITECTURE.md#adr-014

CREATE TABLE events.outbox_events (
    id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    topic       VARCHAR(100)  NOT NULL,
    event_type  VARCHAR(100)  NOT NULL,
    payload     JSONB         NOT NULL,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    sent_at     TIMESTAMPTZ,
    attempts    INTEGER       NOT NULL DEFAULT 0,
    last_error  TEXT
);

CREATE INDEX idx_outbox_pending ON events.outbox_events (created_at) WHERE sent_at IS NULL;
