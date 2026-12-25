-- @path backend/src/main/resources/db/migration/alert/V5__translate_old_alerts.sql
-- @owner backend/alert
-- @responsibility Traduz os alertas antigos, em inglês e com o código da câmera, e fecha os que já não pedem ação

UPDATE alerts.alerts a
SET message = COALESCE((SELECT c.name FROM cameras.cameras c WHERE c.id = a.camera_id), 'Câmera sem cadastro')
              || CASE a.type WHEN 'CAMERA_ONLINE' THEN ' está no ar' ELSE ' saiu do ar' END
WHERE a.message LIKE 'Camera % came back online' OR a.message LIKE 'Camera % went offline';

-- Voltar ao ar é um registro, não uma pendência
UPDATE alerts.alerts
SET status = 'RESOLVED', severity = 'INFO', resolved_at = COALESCE(resolved_at, triggered_at)
WHERE type = 'CAMERA_ONLINE' AND status <> 'RESOLVED';

-- Quedas seguidas de uma volta
UPDATE alerts.alerts a
SET status = 'RESOLVED', resolved_at = b.back_at
FROM (SELECT o.id, MIN(n.triggered_at) AS back_at
      FROM alerts.alerts o
      JOIN alerts.alerts n ON n.camera_id = o.camera_id AND n.type = 'CAMERA_ONLINE' AND n.triggered_at > o.triggered_at
      WHERE o.type = 'CAMERA_OFFLINE' AND o.status <> 'RESOLVED'
      GROUP BY o.id) b
WHERE a.id = b.id;
