'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, X, QrCode, Shield } from 'lucide-react';
import { authApi } from '@/lib/api/auth';
import { apiClient, apiErrorMessage } from '@/lib/api/client';
import { useAuthStore } from '@/stores/auth.store';

interface OrgSettings { name: string; domain: string; logo_url: string | null; css_override: string | null; }
interface UserRecord { id: string; email: string; role: string; active: boolean; }

type Tab = 'org' | 'users' | 'security';

interface NewUserForm { email: string; password: string; role: string; }

interface TotpSetupData { secret: string; qr_code_url: string; }

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>('org');
  const [showNewUserModal, setShowNewUserModal] = useState(false);
  const [newUserForm, setNewUserForm] = useState<NewUserForm>({ email: '', password: '', role: 'OPERATOR' });
  const [totpSetup, setTotpSetup] = useState<TotpSetupData | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [totpError, setTotpError] = useState('');
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const { data: org } = useQuery<OrgSettings>({
    queryKey: ['org-settings'],
    queryFn: () => apiClient.get('/organizations/me').then(r => r.data),
  });

  const { data: usersData, isLoading: loadingUsers } = useQuery<UserRecord[]>({
    queryKey: ['users'],
    queryFn: () => apiClient.get('/users').then(r => r.data),
    enabled: tab === 'users',
  });

  const { data: me } = useQuery<{ totp_enabled: boolean }>({
    queryKey: ['me'],
    queryFn: () => authApi.me().then(r => r.data),
    enabled: tab === 'security',
  });

  const updateOrg = useMutation({
    mutationFn: (payload: Partial<OrgSettings>) => apiClient.put('/organizations/me', payload).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['org-settings'] }),
  });

  const createUser = useMutation({
    mutationFn: (payload: NewUserForm) => apiClient.post('/users', payload).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      setShowNewUserModal(false);
      setNewUserForm({ email: '', password: '', role: 'OPERATOR' });
    },
  });

  const [orgForm, setOrgForm] = useState({ name: '', logo_url: '', css_override: '' });

  const handleOrgSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateOrg.mutate({ name: orgForm.name || undefined, logo_url: orgForm.logo_url || null, css_override: orgForm.css_override || null });
  };

  const handleSetup2FA = async () => {
    try {
      const { data } = await authApi.setup2fa();
      setTotpSetup(data);
      setTotpCode('');
      setTotpError('');
    } catch (err) {
      alert(apiErrorMessage(err, 'Erro ao configurar 2FA.'));
    }
  };

  const handleConfirm2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await authApi.confirm2fa(totpCode);
      setTotpSetup(null);
      qc.invalidateQueries({ queryKey: ['me'] });
    } catch (err) {
      setTotpError(apiErrorMessage(err, 'Código inválido'));
    }
  };

  const isAdmin = user?.role === 'ADMIN';

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-6">Configurações</h1>

      <div className="flex gap-1 border rounded-md p-1 mb-6 w-fit">
        {(['org', 'users', 'security'] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded text-sm font-medium capitalize transition-colors ${tab === t ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'}`}>
            {t === 'org' ? 'Organização' : t === 'users' ? 'Usuários' : 'Segurança'}
          </button>
        ))}
      </div>

      {tab === 'org' && (
        <div className="max-w-lg">
          <form onSubmit={handleOrgSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Nome da Organização</label>
              <input
                value={orgForm.name || org?.name || ''}
                onChange={e => setOrgForm(f => ({ ...f, name: e.target.value }))}
                placeholder={org?.name ?? ''}
                className="w-full px-3 py-2 rounded-md border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">URL do Logo</label>
              <input
                value={orgForm.logo_url || org?.logo_url || ''}
                onChange={e => setOrgForm(f => ({ ...f, logo_url: e.target.value }))}
                placeholder="https://exemplo.com/logo.png"
                className="w-full px-3 py-2 rounded-md border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">CSS Personalizado</label>
              <textarea
                value={orgForm.css_override || org?.css_override || ''}
                onChange={e => setOrgForm(f => ({ ...f, css_override: e.target.value }))}
                placeholder=":root { --primary: 220 100% 50%; }"
                rows={4}
                className="w-full px-3 py-2 rounded-md border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring font-mono"
              />
            </div>
            {isAdmin && (
              <button type="submit" disabled={updateOrg.isPending}
                className="px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50">
                {updateOrg.isPending ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            )}
          </form>
        </div>
      )}

      {tab === 'users' && (
        <div>
          {isAdmin && (
            <div className="flex justify-end mb-4">
              <button
                onClick={() => setShowNewUserModal(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90"
              >
                <Plus className="h-4 w-4" /> Novo Usuário
              </button>
            </div>
          )}
          <div className="rounded-md border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Email</th>
                  <th className="px-4 py-3 text-left font-medium">Perfil</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {loadingUsers ? (
                  <tr><td colSpan={3} className="px-4 py-6 text-center text-muted-foreground">Carregando...</td></tr>
                ) : (usersData ?? []).length === 0 ? (
                  <tr><td colSpan={3} className="px-4 py-6 text-center text-muted-foreground">Nenhum usuário encontrado.</td></tr>
                ) : (
                  (usersData ?? []).map((u) => (
                    <tr key={u.id} className="hover:bg-muted/25">
                      <td className="px-4 py-3">{u.email}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-muted">{u.role}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${u.active ? 'bg-green-900/40 text-green-400' : 'bg-red-900/40 text-red-400'}`}>
                          {u.active ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'security' && (
        <div className="max-w-lg space-y-6">
          <div className="rounded-lg border p-5">
            <div className="flex items-center gap-2 mb-2">
              <Shield className="h-4 w-4 text-primary" />
              <h3 className="font-medium">Autenticação em Dois Fatores</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Configure o TOTP (Google Authenticator, Authy) para aumentar a segurança da sua conta.
            </p>
            {me?.totp_enabled ? (
              <p className="text-sm font-medium">✓ Ativo nesta conta</p>
            ) : totpSetup ? (
              <form onSubmit={handleConfirm2FA} className="space-y-3">
                <p className="text-sm text-muted-foreground">Escaneie o QR code com seu aplicativo autenticador:</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={totpSetup.qr_code_url} alt="QR Code 2FA" className="w-48 h-48 rounded-md bg-white p-2" />
                <div className="rounded-md bg-muted p-3">
                  <p className="text-xs text-muted-foreground mb-1">Ou insira o código manualmente:</p>
                  <code className="text-sm font-mono tracking-widest">{totpSetup.secret}</code>
                </div>
                <div>
                  <label htmlFor="totp-code" className="block text-sm font-medium mb-1">Digite o código que apareceu no aplicativo</label>
                  <input
                    id="totp-code"
                    value={totpCode}
                    onChange={e => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    className="w-40 px-3 py-2 rounded-md border bg-background text-center tracking-widest font-mono focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  {totpError && <p className="text-destructive text-xs mt-1">{totpError}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <button type="submit" disabled={totpCode.length !== 6}
                    className="px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50">
                    Ativar 2FA
                  </button>
                  <button type="button" onClick={() => setTotpSetup(null)} className="text-xs text-muted-foreground hover:text-foreground">
                    Cancelar
                  </button>
                </div>
              </form>
            ) : (
              <button
                onClick={handleSetup2FA}
                className="flex items-center gap-2 px-4 py-2 rounded-md border text-sm font-medium hover:bg-accent"
              >
                <QrCode className="h-4 w-4" /> Configurar 2FA
              </button>
            )}
          </div>
        </div>
      )}

      {showNewUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-card rounded-xl border shadow-lg w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Novo Usuário</h2>
              <button onClick={() => setShowNewUserModal(false)} className="p-1 rounded hover:bg-accent">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={e => { e.preventDefault(); createUser.mutate(newUserForm); }} className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Email</label>
                <input
                  type="email"
                  value={newUserForm.email}
                  onChange={e => setNewUserForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="usuario@empresa.com"
                  required
                  className="w-full px-3 py-2 rounded-md border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Senha</label>
                <input
                  type="password"
                  value={newUserForm.password}
                  onChange={e => setNewUserForm(f => ({ ...f, password: e.target.value }))}
                  placeholder="••••••••"
                  required
                  minLength={8}
                  className="w-full px-3 py-2 rounded-md border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Perfil</label>
                <select
                  value={newUserForm.role}
                  onChange={e => setNewUserForm(f => ({ ...f, role: e.target.value }))}
                  className="w-full px-3 py-2 rounded-md border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="ADMIN">Admin</option>
                  <option value="OPERATOR">Operador</option>
                  <option value="VIEWER">Visualizador</option>
                </select>
              </div>
              {createUser.isError && (
                <p className="text-destructive text-xs">Erro ao criar usuário. Verifique os dados e tente novamente.</p>
              )}
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowNewUserModal(false)}
                  className="flex-1 py-2 rounded-md border text-sm hover:bg-accent">Cancelar</button>
                <button type="submit" disabled={createUser.isPending}
                  className="flex-1 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50">
                  {createUser.isPending ? 'Criando...' : 'Criar Usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
