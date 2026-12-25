-- @path infra/postgres/init/03_tables.sql
-- @owner infra
-- @responsibility Cria todas as tabelas de domínio — deve rodar antes do 99_dev_seed.sql
-- @see docs/DATA_MODEL.md | docs/SDD.md

-- As tabelas pertencem ao usuário do backend, que as altera nas migrações
SET ROLE fofoqueiro_app;

-- ─── ORGANIZATIONS SCHEMA ────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS organizations.organizations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug            VARCHAR(100) NOT NULL UNIQUE,
    name            VARCHAR(255) NOT NULL,
    domain          VARCHAR(255),
    plan            VARCHAR(50)  NOT NULL DEFAULT 'STARTER',
    logo_url        TEXT,
    css_override    TEXT,
    max_cameras     INTEGER      NOT NULL DEFAULT 5,
    max_users       INTEGER      NOT NULL DEFAULT 5,
    retention_days  INTEGER      NOT NULL DEFAULT 30,
    status          VARCHAR(50)  NOT NULL DEFAULT 'ACTIVE',
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── AUTH SCHEMA ────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS auth.users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(255) NOT NULL UNIQUE,
    password_hash   VARCHAR(255),
    totp_secret     VARCHAR(255),
    totp_enabled    BOOLEAN      NOT NULL DEFAULT false,
    backup_codes    TEXT[],
    last_login      TIMESTAMPTZ,
    failed_attempts INTEGER      NOT NULL DEFAULT 0,
    locked_until    TIMESTAMPTZ,
    active          BOOLEAN      NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth.user_memberships (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID         NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    org_id      UUID         NOT NULL,
    role        VARCHAR(50)  NOT NULL DEFAULT 'OPERATOR',
    active      BOOLEAN      NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, org_id)
);

CREATE INDEX IF NOT EXISTS idx_memberships_user_id ON auth.user_memberships (user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_org_id  ON auth.user_memberships (org_id);

CREATE TABLE IF NOT EXISTS auth.refresh_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID         NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    org_id      UUID,
    token_hash  VARCHAR(255) NOT NULL UNIQUE,
    expires_at  TIMESTAMPTZ  NOT NULL,
    revoked     BOOLEAN      NOT NULL DEFAULT false,
    ip_address  VARCHAR(45),
    user_agent  TEXT,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── CAMERAS SCHEMA ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS cameras.locations (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id      UUID         NOT NULL,
    name        VARCHAR(255) NOT NULL,
    address     TEXT,
    lat         DECIMAL(10, 7),
    lng         DECIMAL(10, 7),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cameras.cameras (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id                  UUID         NOT NULL,
    location_id             UUID         REFERENCES cameras.locations(id),
    name                    VARCHAR(255) NOT NULL,
    rtsp_url_encrypted      TEXT,
    sub_stream_url_encrypted TEXT,
    status                  VARCHAR(50)  NOT NULL DEFAULT 'UNKNOWN',
    lat                     DECIMAL(10, 7),
    lng                     DECIMAL(10, 7),
    ptz_enabled             BOOLEAN      NOT NULL DEFAULT false,
    stream_token            TEXT,
    stream_token_expires_at TIMESTAMPTZ,
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cameras_org
    ON cameras.cameras (org_id) WHERE status != 'DELETED';

CREATE TABLE IF NOT EXISTS cameras.privacy_zones (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    camera_id   UUID         NOT NULL REFERENCES cameras.cameras(id) ON DELETE CASCADE,
    org_id      UUID         NOT NULL,
    name        VARCHAR(255) NOT NULL,
    coordinates JSONB,
    active      BOOLEAN      NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── HEALTH SCHEMA ──────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS health.camera_health_state (
    camera_id                   UUID        PRIMARY KEY,
    org_id                      UUID        NOT NULL,
    status                      VARCHAR(50) NOT NULL DEFAULT 'UNKNOWN',
    last_seen_at                TIMESTAMPTZ,
    recording_confidence_score  DECIMAL(5, 2) NOT NULL DEFAULT 0.0,
    updated_at                  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health.health_events (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    camera_id   UUID         NOT NULL,
    org_id      UUID         NOT NULL,
    type        VARCHAR(50)  NOT NULL,
    severity    VARCHAR(50)  NOT NULL DEFAULT 'INFO',
    detected_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ,
    metadata    JSONB
);

-- ─── ALERTS SCHEMA ──────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS alerts.alerts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    camera_id       UUID         NOT NULL,
    org_id          UUID         NOT NULL,
    type            VARCHAR(100) NOT NULL,
    message         TEXT,
    severity        VARCHAR(50)  NOT NULL DEFAULT 'WARNING',
    status          VARCHAR(50)  NOT NULL DEFAULT 'TRIGGERED',
    triggered_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    acknowledged_by UUID,
    acknowledged_at TIMESTAMPTZ,
    resolved_at     TIMESTAMPTZ,
    kafka_event_id  VARCHAR(255) UNIQUE
);

CREATE INDEX IF NOT EXISTS idx_alerts_org_status
    ON alerts.alerts (org_id, status, triggered_at DESC);

-- ─── RECORDINGS SCHEMA ──────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS recordings.recordings (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id           UUID         NOT NULL,
    camera_id        UUID         NOT NULL,
    r2_key           TEXT         NOT NULL,
    started_at       TIMESTAMPTZ  NOT NULL,
    ended_at         TIMESTAMPTZ,
    duration_seconds INTEGER,
    size_bytes       BIGINT,
    has_motion       BOOLEAN      NOT NULL DEFAULT false,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recordings_camera_time
    ON recordings.recordings (camera_id, started_at);

CREATE INDEX IF NOT EXISTS idx_recordings_org_time
    ON recordings.recordings (org_id, started_at DESC);

-- ─── AUDIT SCHEMA ───────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS audit.audit_logs (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id      VARCHAR(255) NOT NULL UNIQUE,
    org_id        UUID         NOT NULL,
    user_id       UUID,
    action        VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100),
    resource_id   VARCHAR(255),
    ip_address    VARCHAR(45),
    occurred_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    raw_payload   JSONB
);

CREATE INDEX IF NOT EXISTS idx_audit_org_time
    ON audit.audit_logs (org_id, occurred_at DESC);
