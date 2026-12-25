-- @path backend/src/main/resources/db/migration/alert/V3__enforce_org_isolation.sql
-- @owner backend/alert
-- @responsibility Liga o RLS: o banco esconde linhas de outra organização mesmo se a consulta esquecer o filtro
-- @see docs/MULTI_TENANCY.md#rls-exemplo
--
-- FORCE é necessário porque o usuário do backend é dono das tabelas.
-- Sem organização definida (tarefas internas, eventos), não há filtro.

DROP POLICY IF EXISTS org_isolation_alerts ON alerts.alerts;
CREATE POLICY org_isolation_alerts ON alerts.alerts
    USING (NULLIF(current_setting('app.current_org_id', TRUE), '') IS NULL
           OR org_id = NULLIF(current_setting('app.current_org_id', TRUE), '')::UUID);
ALTER TABLE alerts.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts.alerts FORCE ROW LEVEL SECURITY;
