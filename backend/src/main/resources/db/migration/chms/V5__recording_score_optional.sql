-- @path backend/src/main/resources/db/migration/chms/V5__recording_score_optional.sql
-- @owner backend/chms
-- @responsibility Câmera com a gravação desligada não tem nota de gravação

ALTER TABLE health.camera_health_state ALTER COLUMN recording_confidence_score DROP NOT NULL;
