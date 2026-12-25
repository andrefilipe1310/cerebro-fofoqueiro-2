-- @path backend/src/main/resources/db/migration/auth/V5__platform_admin.sql
-- @owner backend/auth
-- @responsibility Separa quem administra a plataforma de quem administra uma organização
-- @see docs/SECURITY_LGPD.md
--
-- Para promover alguém: UPDATE auth.users SET platform_admin = true WHERE email = '...';

ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS platform_admin BOOLEAN NOT NULL DEFAULT false;
