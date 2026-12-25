-- @path backend/src/main/resources/db/migration/camera/V6__recording_enabled.sql
-- @owner backend/camera
-- @responsibility Permite desligar a gravação de uma câmera

ALTER TABLE cameras.cameras ADD COLUMN IF NOT EXISTS recording_enabled BOOLEAN NOT NULL DEFAULT TRUE;
