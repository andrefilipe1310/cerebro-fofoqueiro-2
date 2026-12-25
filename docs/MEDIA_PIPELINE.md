<!-- Meta
Versão: v0.1.0
Última atualização: 2026-06-04
Documentos relacionados:
  - [Arquitetura](./ARCHITECTURE.md)
  - [Data Model](./DATA_MODEL.md)
  - [ENV Config](./ENV_CONFIG.md)
  - [Multi-Tenancy](./MULTI_TENANCY.md)
  - [API Contracts](./API_CONTRACTS.md)
-->

# Pipeline de Mídia {#media-pipeline}

## 1. Diagrama de Fluxo Completo {#diagrama}

```
Câmera IP (RTSP/RTMP)
        │
        │ rtsp://user:pass@192.168.x.x:554/stream
        ▼
┌───────────────────────────────────────────────────────────────┐
│                      MediaMTX                                  │
│  Path: /tenant_{id}/camera_{id}/main   (stream principal)     │
│  Path: /tenant_{id}/camera_{id}/sub    (sub-stream)           │
│                                                                │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │ WebRTC/WHEP  │  │  HLS Segm.   │  │  FFmpeg Worker   │   │
│  │ (live view)  │  │  (playback)  │  │  (gravação+thumb)│   │
│  └──────┬───────┘  └──────┬───────┘  └────────┬─────────┘   │
└─────────┼─────────────────┼───────────────────┼─────────────┘
          │                 │                   │
          │ < 500ms         │ HLS segments       │ upload
          ▼                 ▼                   ▼
      Browser           Browser          Cloudflare R2
    (mosaico /          (timeline /     /tenant/camera/
     fullscreen)         playback)      YYYY/MM/DD/HH/
                                        seg_N.ts
                                        thumb_N.jpg
                                              │
                                              ▼
                                     Backend registra metadados
                                     em recordings + thumbnails
```

---

## 2. Configuração do MediaMTX {#mediamtx-config}

Arquivo de configuração: `mediamtx.yml`

```yaml
# mediamtx.yml
logLevel: info
logDestinations: [stdout]

# API REST de administração (usada pelo CHMS do backend)
api: yes
apiAddress: :9997

# Autenticação via webhook — backend valida acesso por tenant
authMethod: http
authHTTPAddress: http://backend:8080/internal/media/auth
authHTTPExclude:
  - action: publish
    # câmeras publicam sem auth (o path já garante isolamento)

# Configuração de protocols disponíveis
protocols: [tcp, udp, webrtc, hls]

# Configuração WebRTC
webrtc: yes
webrtcAddress: :8889
webrtcICEServers:
  - urls: [stun:stun.l.google.com:19302]
  # Adicionar TURN server para produção:
  # - urls: [turn:turn.domain.com:3478]
  #   username: ${TURN_USERNAME}
  #   credential: ${TURN_CREDENTIAL}

# Configuração HLS
hls: yes
hlsAddress: :8888
hlsSegmentDuration: 1s      # segmentos de 1s
hlsSegmentMaxSize: 50MB
hlsAllowOrigin: "*"

# Paths dinâmicos por câmera
pathDefaults:
  # Record tudo que chegar via RTSP
  record: yes
  recordPath: /tmp/recordings/%path/%Y-%m-%d_%H-%M-%S-%f
  recordFormat: fmp4
  recordSegmentDuration: 10m

  # Source: câmera publica, nós consumimos
  sourceOnDemand: yes
  sourceOnDemandStartTimeout: 10s
  sourceOnDemandCloseAfter: 30s

paths:
  # Padrão para todos os paths de tenant
  "~^tenant_[a-f0-9-]+/camera_[a-f0-9-]+/.*$":
    source: publisher
    readUser: ""        # autenticação feita pelo webhook, não por usuário fixo
    readPass: ""
```

---

## 3. Resolution Ladder {#resolution-ladder}

Para economizar banda no mosaico, cada câmera ideal oferece 2 streams:

| Stream | Resolução alvo | Uso | Bitrate típico |
|---|---|---|---|
| `main` | 1080p (1920×1080) | Fullscreen, gravação | 2–4 Mbps |
| `sub` | 480p (854×480) | Células do mosaico | 400–800 Kbps |

**Configuração no cadastro da câmera:**
- `rtsp_url_encrypted` → main stream (H.264/H.265 nativo da câmera)
- `sub_stream_url_encrypted` → sub stream (configurado na câmera, normalmente stream 2)

**Fallback:** Se a câmera não oferece sub-stream nativo, o MediaMTX pode transcodificar via FFmpeg, porém isso aumenta o uso de CPU. Preferir câmeras com 2 streams nativos.

---

## 4. Latência WebRTC — Garantindo < 500ms {#latencia-webrtc}

### 4.1 Protocolo WHEP (WebRTC-HTTP Egress Protocol)

WHEP é o padrão que MediaMTX usa para servir WebRTC aos browsers. O flow:

```
Browser                          MediaMTX
   │                                │
   │── POST /path/whep ────────────►│
   │   (SDP Offer)                  │
   │                                │
   │◄── 201 Created ────────────────│
   │   (SDP Answer + ICE candidates)│
   │                                │
   │── ICE connectivity checks ────►│
   │◄──────────────────────────────│
   │                                │
   │◄══ RTP video stream ═══════════│ (< 500ms após SDP answer)
```

### 4.2 Configurações Críticas para Baixa Latência

```typescript
// Frontend — configuração do RTCPeerConnection
const pc = new RTCPeerConnection({
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    // TURN para NAT restrito:
    { urls: 'turn:turn.domain.com:3478', username: '...', credential: '...' }
  ],
  bundlePolicy: 'max-bundle',
  rtcpMuxPolicy: 'require',
});

// Desabilitar buffer de jitter (aumenta latência):
// O MediaMTX já configura isso no lado do servidor com playoutDelay=0
```

```yaml
# mediamtx.yml — reduzir latência WebRTC
webrtcLocalUDPAddress: :8189    # UDP preferido sobre TCP para menor latência
webrtcIPsFromInterfaces: yes    # coleta IPs de todas as interfaces para ICE
```

### 4.3 Fallback HLS quando WebRTC Falha

```typescript
// Lógica de fallback no player (frontend)
async function loadCameraStream(cameraId: string) {
  try {
    const { url } = await api.get(`/cameras/${cameraId}/stream/live`);
    await initWebRTCPlayer(url); // tenta WebRTC primeiro
  } catch (err) {
    console.warn('WebRTC falhou, usando HLS', err);
    const { url } = await api.get(`/cameras/${cameraId}/stream/hls/main`);
    initHLSPlayer(url); // fallback para HLS via hls.js
  }
}
```

---

## 5. Gravação Contínua {#gravacao-continua}

O MediaMTX grava cada câmera em disco, em arquivos fMP4 de 10 minutos, no volume `mediamtx_recordings`. O backend define por câmera se grava (`recording_enabled`) e por quanto tempo guarda: o menor valor entre `retention_days` do plano e `RECORDING_MAX_RETENTION_DAYS`. O próprio MediaMTX apaga o que venceu.

**Espaço em disco:** uma câmera de 2 Mbps ocupa cerca de 21 GB por dia. O padrão do `docker-compose.yml` guarda 1 dia.

O servidor de gravações do MediaMTX (porta 9996) lista os trechos gravados e entrega o vídeo a partir de qualquer horário. O backend consulta a lista e assina o endereço; o navegador busca o vídeo direto. Rotas em [API_CONTRACTS](./API_CONTRACTS.md#cameras-timeline).

**Ainda não existe:** envio para o R2. Se o disco do servidor se perder, as gravações se perdem com ele.


## 6. Geração de Thumbnails {#thumbnails}

```bash
# FFmpeg extrai um frame a cada 30 segundos
ffmpeg \
  -i rtsp://... \
  -vf fps=1/30 \                    # 1 frame a cada 30 segundos
  -vframes 1 \                      # apenas 1 frame por execução (cron)
  -q:v 2 \                          # qualidade JPEG alta
  -s 320x180 \                      # resolução do thumbnail
  thumb_%04d.jpg
```

Os thumbnails são usados em:
- Mosaico (para câmeras sem stream ativo)
- Timeline (preview ao hover)
- Listagem de câmeras (coluna de preview)
- E-mails de alerta (último frame antes do incidente)

---

## 7. CHMS — Detecção de Câmera Offline {#chms}

O Camera Health Monitoring System usa a API REST do MediaMTX para verificar o status de cada câmera.

### 7.1 Polling a cada 30 segundos

```java
// CameraHealthService.java
@Scheduled(fixedDelay = 30_000)  // 30 segundos
public void checkCameraHealth() {
    // 1. Buscar todos os paths ativos no MediaMTX
    List<String> activePaths = mediaServerClient.getActivePaths();
    // GET {MEDIAMTX_API_URL}/v3/paths/list → retorna paths com readers > 0

    // 2. Para cada câmera ONLINE no banco, verificar se tem path ativo
    List<Camera> onlineCameras = cameraRepository.findByStatus(CameraStatus.ONLINE);

    for (Camera camera : onlineCameras) {
        String expectedPath = "tenant_" + camera.getTenantId()
                            + "/camera_" + camera.getId() + "/main";

        boolean isActive = activePaths.contains(expectedPath);

        if (!isActive) {
            // Câmera saiu do ar
            handleCameraOffline(camera);
        }
    }

    // 3. Para câmeras OFFLINE, verificar se voltaram
    List<Camera> offlineCameras = cameraRepository.findByStatus(CameraStatus.OFFLINE);
    for (Camera camera : offlineCameras) {
        // verificar se o path voltou...
        handleCameraRestored(camera);
    }
}
```

### 7.2 API MediaMTX usada pelo CHMS

```
GET {MEDIAMTX_API_URL}/v3/paths/list

Response:
{
  "items": [
    {
      "name": "tenant_abc123/camera_xyz789/main",
      "source": { "type": "rtspSession", "id": "..." },
      "readers": [{ "type": "webrtcSession" }]
    }
  ]
}
```

Ver variável `MEDIAMTX_API_URL` em [ENV_CONFIG.md](./ENV_CONFIG.md).

---

## 8. Recording Confidence Score {#confidence-score}

Porcentagem das últimas 24 horas que está mesmo gravada em disco, calculada a cada 10 minutos. Câmera cadastrada há menos de 24 horas conta a partir do cadastro. Com a gravação desligada, o valor é nulo.


## 9. Referências Cruzadas

- Diagrama de arquitetura: [ARCHITECTURE.md#mediamtx](./ARCHITECTURE.md#mediamtx)
- Eventos de saúde gerados: [DATA_MODEL.md#health_events](./DATA_MODEL.md#health_events)
- Variáveis de ambiente do MediaMTX: [ENV_CONFIG.md](./ENV_CONFIG.md)
- Autenticação de streams por tenant: [MULTI_TENANCY.md#isolamento-midia](./MULTI_TENANCY.md#isolamento-midia)
- Endpoints de stream: [API_CONTRACTS.md#cameras-stream-live](./API_CONTRACTS.md#cameras-stream-live)
