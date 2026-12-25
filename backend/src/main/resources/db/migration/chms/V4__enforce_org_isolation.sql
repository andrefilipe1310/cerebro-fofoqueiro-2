-- @path backend/src/main/resources/db/migration/chms/V4__enforce_org_isolation.sql
-- @owner backend/chms
-- @responsibility Liga o RLS: o banco esconde linhas de outra organização mesmo se a consulta esquecer o filtro
-- @see docs/MULTI_TENANCY.md#rls-exemplo
--
-- FORCE é necessário porque o usuário do backend é dono das tabelas.
-- Sem organização definida (tarefas internas, eventos), não há filtro.

DROP POLICY IF EXISTS org_isolation_health_state ON health.camera_health_state;
CREATE POLICY org_isolation_health_state ON health.camera_health_state
    USING (NULLIF(current_setting('app.current_org_id', TRUE), '') IS NULL
           OR org_id = NULLIF(current_setting('app.current_org_id', TRUE), '')::UUID);
ALTER TABLE health.camera_health_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE health.camera_health_state FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation_health_events ON health.health_events;
CREATE POLICY org_isolation_health_events ON health.health_events
    USING (NULLIF(current_setting('app.current_org_id', TRUE), '') IS NULL
           OR org_id = NULLIF(current_setting('app.current_org_id', TRUE), '')::UUID);
ALTER TABLE health.health_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE health.health_events FORCE ROW LEVEL SECURITY;
