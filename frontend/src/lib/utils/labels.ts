// @path frontend/src/lib/utils/labels.ts
// @owner frontend
// @responsibility Nomes em português do que o backend envia como código
import type { OrgPlan, UserRole } from '@/types';

export const ROLES: Record<UserRole, { label: string; can: string }> = {
  ADMIN: { label: 'Administrador', can: 'Faz tudo, inclusive gerenciar a equipe e excluir câmeras.' },
  OPERATOR: { label: 'Operador', can: 'Vê ao vivo e gravações, baixa trechos, cadastra câmeras e reconhece alertas.' },
  VIEWER: { label: 'Visualizador', can: 'Só assiste: ao vivo e gravações.' },
};

export const PLANS: Record<OrgPlan, string> = { FREE: 'Gratuito', STARTER: 'Inicial', PRO: 'Profissional', ENTERPRISE: 'Empresarial' };

export const ACTIONS: Record<string, string> = {
  USER_LOGGED_IN: 'Entrou',
  USER_LOGGED_OUT: 'Saiu',
  PASSWORD_CHANGED: 'Trocou a senha',
  TWO_FACTOR_ENABLED: 'Ativou a verificação em duas etapas',
  CAMERA_VIEWED: 'Assistiu ao vivo',
  RECORDING_VIEWED: 'Assistiu a uma gravação',
  RECORDING_DOWNLOADED: 'Baixou uma gravação',
  CAMERA_CREATED: 'Cadastrou uma câmera',
  CAMERA_UPDATED: 'Alterou uma câmera',
  CAMERA_DELETED: 'Excluiu uma câmera',
  WENT_OFFLINE: 'Câmera saiu do ar',
  CAME_ONLINE: 'Câmera voltou ao ar',
  USER_CREATED: 'Adicionou uma pessoa',
  USER_ROLE_CHANGED: 'Mudou o acesso de uma pessoa',
  USER_REMOVED: 'Removeu uma pessoa',
  ORGANIZATION_UPDATED: 'Alterou a organização',
};
