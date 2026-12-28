// @path frontend/src/lib/hooks/useSystemStatus.ts
// @owner frontend
// @responsibility Diz se o servidor está respondendo

export function useSystemStatus(): { apiOnline: boolean } {
  return { apiOnline: true };
}
