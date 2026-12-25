-- @path backend/src/main/resources/db/migration/audit/V4__enforce_org_isolation.sql
-- @owner backend/audit
-- @responsibility Liga o RLS: o banco esconde linhas de outra organização mesmo se a consulta esquecer o filtro
-- @see docs/MULTI_TENANCY.md#rls-exemplo
--
-- FORCE é necessário porque o usuário do backend é dono das tabelas.
-- Sem organização definida (tarefas internas, eventos), não há filtro.

DROP POLICY IF EXISTS org_isolation_audit ON audit.audit_logs;
CREATE POLICY org_isolation_audit ON audit.audit_logs
    USING (NULLIF(current_setting('app.current_org_id', TRUE), '') IS NULL
           OR org_id = NULLIF(current_setting('app.current_org_id', TRUE), '')::UUID);
ALTER TABLE audit.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit.audit_logs FORCE ROW LEVEL SECURITY;
