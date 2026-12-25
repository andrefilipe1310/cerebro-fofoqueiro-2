-- @path backend/src/main/resources/db/migration/auth/V6__memberships_updated_at.sql
-- @owner backend/auth
-- @responsibility Cria a coluna que o trigger da tabela já usava: sem ela, remover um usuário ou trocar o perfil dele falhava

ALTER TABLE auth.user_memberships ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
