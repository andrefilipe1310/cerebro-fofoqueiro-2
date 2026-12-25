// @path frontend/src/lib/hooks/useAlerts.ts
// @owner frontend
// @responsibility Alertas: lista, pendências, reconhecimento e chegada em tempo real
import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { alertsApi } from '@/lib/api/alerts';
import { apiErrorMessage } from '@/lib/api/client';
import { toast } from '@/stores/toast.store';
import type { Alert, AlertStatus } from '@/types';

export function useAlerts(status: AlertStatus | undefined, page: number, size = 20) {
  return useQuery({
    queryKey: ['alerts', status ?? 'ALL', page, size],
    queryFn: () => alertsApi.list({ status, page, size }),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
}

export const usePendingAlerts = () => useAlerts('TRIGGERED', 0, 5);

export function useAcknowledge() {
  const queryClient = useQueryClient();
  const options = {
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alerts'] }),
    onError: (error: unknown) => toast('error', apiErrorMessage(error, 'Não foi possível reconhecer o alerta.')),
  };
  return {
    one: useMutation({ mutationFn: alertsApi.acknowledge, ...options }),
    all: useMutation({ mutationFn: alertsApi.acknowledgeAll, ...options }),
  };
}

/** Escuta os alertas da organização. Devolve se a conexão está de pé. */
export function useAlertStream(orgId: string | undefined): boolean {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!orgId) return;
    // SockJS só aceita http:// ou https://
    const url = (process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:8000/ws').replace(/^ws/, 'http');
    const client = new Client({
      webSocketFactory: () => new SockJS(url),
      // Lido a cada conexão: o token muda quando a sessão é renovada
      beforeConnect: () => {
        client.connectHeaders = { Authorization: `Bearer ${sessionStorage.getItem('access_token') ?? ''}` };
      },
      reconnectDelay: 5000,
      onConnect: () => {
        setConnected(true);
        client.subscribe(`/topic/org/${orgId}/alerts`, ({ body }) => {
          const alert: Alert = JSON.parse(body);
          if (alert.type === 'CAMERA_ONLINE') toast('success', alert.message);
          else toast('alert', alert.message, '/alerts');
          ['alerts', 'cameras', 'health'].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
        });
      },
      onWebSocketClose: () => setConnected(false),
    });
    client.activate();
    return () => {
      client.deactivate();
    };
  }, [orgId, queryClient]);

  return connected;
}
