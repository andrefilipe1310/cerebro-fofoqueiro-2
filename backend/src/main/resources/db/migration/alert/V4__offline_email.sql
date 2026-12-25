-- @path backend/src/main/resources/db/migration/alert/V4__offline_email.sql
-- @owner backend/alert
-- @responsibility Marca os alertas já avisados por e-mail

ALTER TABLE alerts.alerts ADD COLUMN IF NOT EXISTS notified_at TIMESTAMPTZ;
-- Alertas antigos não podem virar uma enxurrada de e-mails na primeira execução
UPDATE alerts.alerts SET notified_at = NOW() WHERE notified_at IS NULL;
