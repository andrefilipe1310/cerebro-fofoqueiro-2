-- @path infra/postgres/init/01_schemas_and_roles.sql
-- @owner infra
-- @responsibility Cria um schema por módulo e o usuário único do backend
-- @see docs/ARCHITECTURE.md#adr-014

-- Extensões necessárias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── USUÁRIO DO BACKEND ─────────────────────────────────────────────────────
DO $$ BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'fofoqueiro_app') THEN
        CREATE ROLE fofoqueiro_app WITH LOGIN PASSWORD 'changeme_app';
    END IF;
END $$;

-- ─── SCHEMAS ────────────────────────────────────────────────────────────────
-- O dono é o usuário do backend porque é ele quem roda as migrações (Flyway)
CREATE SCHEMA IF NOT EXISTS auth          AUTHORIZATION fofoqueiro_app;
CREATE SCHEMA IF NOT EXISTS organizations AUTHORIZATION fofoqueiro_app;
CREATE SCHEMA IF NOT EXISTS cameras       AUTHORIZATION fofoqueiro_app;
CREATE SCHEMA IF NOT EXISTS health        AUTHORIZATION fofoqueiro_app;
CREATE SCHEMA IF NOT EXISTS recordings    AUTHORIZATION fofoqueiro_app;
CREATE SCHEMA IF NOT EXISTS alerts        AUTHORIZATION fofoqueiro_app;
CREATE SCHEMA IF NOT EXISTS audit         AUTHORIZATION fofoqueiro_app;
CREATE SCHEMA IF NOT EXISTS events        AUTHORIZATION fofoqueiro_app;
