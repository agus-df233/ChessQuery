import { http } from './client';

/** Quién deja su interés en la portada. */
export type InterestKind = 'CLUB' | 'SCHOOL' | 'PLAYER';

export interface InterestRequest {
  kind: InterestKind;
  organizationName: string;
  commune?: string;
  email: string;
  consent: boolean;
  /** Trampa para bots: el formulario la oculta y una persona la deja vacía. */
  website?: string;
}

/** Lista de interés del lanzamiento (sin login). El servidor responde 202 sin devolver los datos. */
export const interestApi = {
  register: (body: InterestRequest) => http.post<void>('/api/public/interest', body).then(() => undefined),
};
