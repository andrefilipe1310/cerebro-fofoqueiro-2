-- @path backend/src/main/resources/db/migration/camera/V5__enforce_org_isolation.sql
-- @owner backend/camera
-- @responsibility Liga o RLS: o banco esconde linhas de outra organização mesmo se a consulta esquecer o filtro
-- @see docs/MULTI_TENANCY.md#rls-exemplo
--
-- FORCE é necessário porque o usuário do backend é dono das tabelas.
-- Sem organização definida (tarefas internas, eventos), não há filtro.

DROP POLICY IF EXISTS org_isolation_cameras ON cameras.cameras;
CREATE POLICY org_isolation_cameras ON cameras.cameras
    USING (NULLIF(current_setting('app.current_org_id', TRUE), '') IS NULL
           OR org_id = NULLIF(current_setting('app.current_org_id', TRUE), '')::UUID);
ALTER TABLE cameras.cameras ENABLE ROW LEVEL SECURITY;
ALTER TABLE cameras.cameras FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation_locations ON cameras.locations;
CREATE POLICY org_isolation_locations ON cameras.locations
    USING (NULLIF(current_setting('app.current_org_id', TRUE), '') IS NULL
           OR org_id = NULLIF(current_setting('app.current_org_id', TRUE), '')::UUID);
ALTER TABLE cameras.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE cameras.locations FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation_privacy_zones ON cameras.privacy_zones;
CREATE POLICY org_isolation_privacy_zones ON cameras.privacy_zones
    USING (NULLIF(current_setting('app.current_org_id', TRUE), '') IS NULL
           OR org_id = NULLIF(current_setting('app.current_org_id', TRUE), '')::UUID);
ALTER TABLE cameras.privacy_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE cameras.privacy_zones FORCE ROW LEVEL SECURITY;
