import { http } from './client';

/** Análisis guardados en la cuenta (espejo de AnalysisDtos en game). `shareToken` nulo = solo lo ve su dueño. */
export interface AnalysisSummary { id: number; title: string; shareToken: string | null; updatedAt: string }
export interface AnalysisView extends AnalysisSummary { pgn: string }
export interface AnalysisRequest { title: string; pgn: string }

const BASE = '/api/games/analyses';
const data = <T,>(p: Promise<{ data: T }>) => p.then((r) => r.data);

export const analysesApi = {
  mine: () => data(http.get<AnalysisSummary[]>(BASE)),
  get: (id: number) => data(http.get<AnalysisView>(`${BASE}/${id}`)),
  create: (body: AnalysisRequest) => data(http.post<AnalysisView>(BASE, body)),
  update: (id: number, body: AnalysisRequest) => data(http.put<AnalysisView>(`${BASE}/${id}`, body)),
  remove: (id: number) => http.delete(`${BASE}/${id}`).then(() => undefined),
  share: (id: number) => data(http.post<AnalysisView>(`${BASE}/${id}/share`)),
  unshare: (id: number) => data(http.delete<AnalysisView>(`${BASE}/${id}/share`)),
  /** Todos en un solo PGN. */
  exportAll: () => data(http.get<string>(`${BASE}/export`, { responseType: 'text' })),
  /** Sin sesión: las jugadas de un análisis compartido, sin dueño ni nombres. */
  shared: (token: string) => data(http.get<{ pgn: string }>(`/api/public/games/analyses/${encodeURIComponent(token)}`)),
};

export const sharedAnalysisUrl = (token: string) => `${window.location.origin}/analisis/c/${token}`;
