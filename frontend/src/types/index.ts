// @path frontend/src/types/index.ts
// @owner frontend
// @responsibility Tipos da API, com os nomes que o backend envia

export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
}

// ─── ORGANIZAÇÃO E USUÁRIO ────────────────────────────────────────────────────

export type OrgPlan = 'FREE' | 'STARTER' | 'PRO' | 'ENTERPRISE';

export interface Org {
  id: string;
  slug: string;
  name: string;
  domain: string | null;
  plan: OrgPlan;
  logo_url: string | null;
  css_override: string | null;
  max_cameras: number;
  max_users: number;
  retention_days: number;
}

/** O que a tela de login de qualquer visitante pode ver. */
export type Branding = Pick<Org, 'slug' | 'name' | 'logo_url' | 'css_override'>;

/** Organização oferecida no login de quem participa de várias. */
export interface OrgOption {
  id: string;
  slug: string;
  name: string;
  logo_url: string | null;
  role: UserRole;
}

export type UserRole = 'ADMIN' | 'OPERATOR' | 'VIEWER';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  totp_enabled: boolean;
  active: boolean;
}

export interface LoginResponse {
  access_token: string;
  refresh_token?: string;
  requires_2fa?: boolean;
  requires_org_selection?: boolean;
  temp_token?: string;
  orgs?: OrgOption[];
}

// ─── CÂMERA ───────────────────────────────────────────────────────────────────

export type CameraStatus = 'ONLINE' | 'OFFLINE' | 'UNKNOWN';

export interface Camera {
  id: string;
  name: string;
  status: CameraStatus;
  location_id: string | null;
  recording_enabled: boolean;
  lat: number | null;
  lng: number | null;
}

export interface CameraInput {
  name: string;
  /** Ausente mantém o endereço atual. */
  rtsp_url?: string;
  location_id: string | null;
  lat: number | null;
  lng: number | null;
  recording_enabled: boolean;
}

export interface Location {
  id: string;
  name: string;
  address: string | null;
}

export interface CameraHealth {
  camera_id: string;
  status: CameraStatus;
  last_seen_at: string | null;
  /** Porcentagem das últimas 24 horas que foi gravada. Nulo com a gravação desligada. */
  recording_confidence_score: number | null;
}

export interface StreamUrls {
  webrtc_url: string;
  hls_url: string;
}

export interface ConnectionTest {
  reachable: boolean;
  error: string | null;
  warning: string | null;
}

// ─── ALERTA ───────────────────────────────────────────────────────────────────

export type AlertStatus = 'TRIGGERED' | 'ACKNOWLEDGED' | 'RESOLVED';

export interface Alert {
  id: string;
  type: 'CAMERA_OFFLINE' | 'CAMERA_ONLINE' | 'MOTION_DETECTED' | 'LOW_CONFIDENCE';
  message: string;
  camera_id: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  status: AlertStatus;
  triggered_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
}

// ─── GRAVAÇÃO ─────────────────────────────────────────────────────────────────

export interface Segment {
  start: string;
  end: string;
}

export interface Timeline {
  camera_id: string;
  segments: Segment[];
  recorded_seconds: number;
}

// ─── AUDITORIA ────────────────────────────────────────────────────────────────

export interface AuditEntry {
  id: string;
  action: string;
  user_email: string | null;
  resource_name: string | null;
  ip_address: string | null;
  occurred_at: string;
}
