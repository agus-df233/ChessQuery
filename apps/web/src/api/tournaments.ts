import { http } from './client';
import type {
  AnnotatedSummary, AnnotatedView, BulkRow, CheckinResult, DraftView, FederationTournament, GameResult, LiveView, MyTournaments,
  OcrConfig, RegistrationView, RoundView, StandingView, TournamentDetail, TournamentRequest, TournamentStatus, TournamentView,
} from './tournamentTypes';

const base = (id: number) => `/api/tournaments/${id}`;
const boardGame = (id: number, round: number, board: number) => `${base(id)}/rounds/${round}/boards/${board}/game`;
/** La lectura de una planilla puede tardar (modelo de visión): hasta 2 minutos. */
const SCORESHEET_TIMEOUT_MS = 120_000;

/** API autenticada de torneos: el organizador los dirige; el jugador se inscribe. */
export const tournamentsApi = {
  mine: () => http.get<MyTournaments>('/api/tournaments/mine').then((r) => r.data),
  create: (body: TournamentRequest) => http.post<TournamentDetail>('/api/tournaments', body).then((r) => r.data),
  update: (id: number, body: TournamentRequest) => http.put<TournamentDetail>(base(id), body).then((r) => r.data),
  register: (id: number, playerId: number) =>
    http.post<TournamentDetail>(`${base(id)}/registrations`, { playerId }).then((r) => r.data),
  unregister: (id: number, playerId: number) =>
    http.delete<TournamentDetail>(`${base(id)}/registrations/${playerId}`).then((r) => r.data),
  join: (id: number) => http.post<TournamentDetail>(`${base(id)}/join`).then((r) => r.data),
  leave: (id: number) => http.delete<TournamentDetail>(`${base(id)}/join`).then((r) => r.data),
  nextRound: (id: number) => http.post<RoundView>(`${base(id)}/rounds`).then((r) => r.data),
  setResult: (id: number, round: number, board: number, result: GameResult) =>
    http.put<RoundView>(`${base(id)}/rounds/${round}/boards/${board}`, { result }).then((r) => r.data),
  finish: (id: number) => http.post<StandingView[]>(`${base(id)}/finish`).then((r) => r.data),
  trf: (id: number) => http.get<string>(`${base(id)}/trf`, { responseType: 'text' }).then((r) => r.data),
  // Inscripciones y acreditación
  registrations: (id: number) => http.get<RegistrationView[]>(`${base(id)}/registrations`).then((r) => r.data),
  registerAll: (id: number, playerIds: number[]) =>
    http.post<BulkRow[]>(`${base(id)}/registrations/bulk`, { playerIds }).then((r) => r.data),
  approve: (id: number, playerId: number) =>
    http.post<TournamentDetail>(`${base(id)}/registrations/${playerId}/approve`).then((r) => r.data),
  withdraw: (id: number, playerId: number) =>
    http.post<TournamentDetail>(`${base(id)}/registrations/${playerId}/withdraw`).then((r) => r.data),
  checkin: (id: number, code: string) => http.post<CheckinResult>(`${base(id)}/checkin`, { code }).then((r) => r.data),
  checkinManually: (id: number, playerId: number) =>
    http.post<CheckinResult>(`${base(id)}/registrations/${playerId}/checkin`).then((r) => r.data),
  undoCheckin: (id: number, playerId: number) =>
    http.delete<RegistrationView>(`${base(id)}/registrations/${playerId}/checkin`).then((r) => r.data),
  myRegistration: (id: number) => http.get<RegistrationView>(`${base(id)}/my-registration`).then((r) => r.data),
  // Partidas anotadas (organizador)
  ocr: () => http.get<OcrConfig>('/api/tournaments/ocr').then((r) => r.data),
  game: (id: number, round: number, board: number) => http.get<DraftView>(boardGame(id, round, board)).then((r) => r.data),
  /** Sube la foto de la planilla: vuelve el borrador con las jugadas leídas y validadas. */
  uploadScoresheet: (id: number, round: number, board: number, photo: Blob) => {
    const form = new FormData();
    form.append('photo', photo, 'planilla.jpg');
    return http.post<DraftView>(`${boardGame(id, round, board)}/scoresheet`, form, { timeout: SCORESHEET_TIMEOUT_MS }).then((r) => r.data);
  },
  fixMove: (id: number, round: number, board: number, index: number, san: string) =>
    http.put<DraftView>(`${boardGame(id, round, board)}/fix`, { index, san }).then((r) => r.data),
  publishGame: (id: number, round: number, board: number, moves: string[]) =>
    http.post<AnnotatedView>(`${boardGame(id, round, board)}/publish`, { moves }).then((r) => r.data),
  deleteGame: (id: number, round: number, board: number) => http.delete(boardGame(id, round, board)).then(() => undefined),
};

/** Vista pública (sin login): se comparte por QR en la sala de juego. */
export const publicTournamentsApi = {
  list: (status?: TournamentStatus) =>
    http.get<TournamentView[]>('/api/public/tournaments', { params: { status } }).then((r) => r.data),
  detail: (id: number) => http.get<TournamentDetail>(`/api/public/tournaments/${id}`).then((r) => r.data),
  rounds: (id: number) => http.get<RoundView[]>(`/api/public/tournaments/${id}/rounds`).then((r) => r.data),
  standings: (id: number) => http.get<StandingView[]>(`/api/public/tournaments/${id}/standings`).then((r) => r.data),
  calendar: () => http.get<FederationTournament[]>('/api/public/tournaments/calendar').then((r) => r.data),
  live: (id: number) => http.get<LiveView>(`/api/public/tournaments/${id}/live`).then((r) => r.data),
  games: (id: number) => http.get<AnnotatedSummary[]>(`/api/public/tournaments/${id}/games`).then((r) => r.data),
  game: (id: number, round: number, board: number) =>
    http.get<AnnotatedView>(`/api/public/tournaments/${id}/games/${round}/${board}`).then((r) => r.data),
  /** Long polling: vuelve apenas el torneo pasa de `version` (o a los 25 s con el estado actual). */
  waitLive: (id: number, version: number, signal?: AbortSignal) =>
    http.get<LiveView>(`/api/public/tournaments/${id}/live`, { params: { afterVersion: version }, timeout: 35_000, signal })
      .then((r) => r.data),
};
