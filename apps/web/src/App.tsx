import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Skeleton } from '@chessquery/ui-lib';
import { Layout } from './components/Layout';
import { RequireAuth } from './auth/guards';
import { Landing } from './pages/Landing';
import { Dashboard } from './pages/Dashboard';
import { ProfileEdit } from './pages/ProfileEdit';
import { PlayerDetail, PlayerSearch } from './pages/Players';
import { Ranking } from './pages/Ranking';
import { PublicRanking } from './pages/PublicRanking';
import { Friends } from './pages/Friends';
import { PublicTournamentDetail, PublicTournaments } from './pages/PublicTournaments';
import { TournamentPage, Tournaments } from './pages/Tournaments';
import { Games } from './pages/Games';
import { GamePage } from './pages/GamePage';
import { RoomPage, Rooms } from './pages/Rooms';
import { OpenChallengePage } from './pages/OpenChallengePage';
import { ClaimInvite } from './pages/ClaimInvite';
import { NotFound, PublicNotFound } from './pages/NotFound';

// Todo lo del organizador (/club/**) y lo que trae chess.js se descarga recién al abrirlo: el jugador no lo paga
const Club = lazy(() => import('./pages/Club').then((m) => ({ default: m.Club })));
const OrganizerTournaments = lazy(() => import('./pages/OrganizerTournaments').then((m) => ({ default: m.OrganizerTournaments })));
const OrganizerTournament = lazy(() => import('./pages/OrganizerTournaments').then((m) => ({ default: m.OrganizerTournament })));
const OrganizerRooms = lazy(() => import('./pages/OrganizerRooms').then((m) => ({ default: m.OrganizerRooms })));
const OrganizerRoom = lazy(() => import('./pages/OrganizerRooms').then((m) => ({ default: m.OrganizerRoom })));
const OrganizerCheckin = lazy(() => import('./pages/OrganizerCheckin').then((m) => ({ default: m.OrganizerCheckin })));
const TournamentScreen = lazy(() => import('./pages/TournamentScreen').then((m) => ({ default: m.TournamentScreen })));
const OrganizerCredentials = lazy(() => import('./pages/OrganizerCredentials').then((m) => ({ default: m.OrganizerCredentials })));
const RoomDemoScreen = lazy(() => import('./pages/RoomDemoScreen').then((m) => ({ default: m.RoomDemoScreen })));
const ScoresheetPage = lazy(() => import('./pages/ScoresheetPage').then((m) => ({ default: m.ScoresheetPage })));
const PublicGamePage = lazy(() => import('./pages/PublicGamePage').then((m) => ({ default: m.PublicGamePage })));
const AnalysisPage = lazy(() => import('./pages/AnalysisPage').then((m) => ({ default: m.AnalysisPage })));
const PublicAnalysisPage = lazy(() => import('./pages/AnalysisPage').then((m) => ({ default: m.PublicAnalysisPage })));
const SharedAnalysisPage = lazy(() => import('./pages/SharedAnalysisPage').then((m) => ({ default: m.SharedAnalysisPage })));
const lazyPage = (page: React.ReactNode) => <Suspense fallback={<Skeleton height={320} />}>{page}</Suspense>;

/** Rutas: `/`, `/ranking`, `/torneos` y `/analisis` públicas; `/app/**` jugador; `/club/**` organizador (o su creación). */
export const App = () => (
  <Routes>
    <Route path="/" element={<Landing />} />
    <Route path="/ranking" element={<PublicRanking />} />
    <Route path="/torneos" element={<PublicTournaments />} />
    <Route path="/torneos/:id" element={<PublicTournamentDetail />} />
    <Route path="/torneos/:id/pantalla" element={lazyPage(<TournamentScreen />)} />
    <Route path="/torneos/:id/partidas/:round/:board" element={lazyPage(<PublicGamePage />)} />
    <Route path="/analisis" element={lazyPage(<PublicAnalysisPage />)} />
    <Route path="/analisis/c/:token" element={lazyPage(<SharedAnalysisPage />)} />
    <Route path="/app/*" element={<RequireAuth><Layout><Routes>
      <Route index element={<Dashboard />} />
      <Route path="perfil" element={<ProfileEdit />} />
      <Route path="jugadores" element={<PlayerSearch />} />
      <Route path="jugadores/:id" element={<PlayerDetail />} />
      <Route path="ranking" element={<Ranking />} />
      <Route path="amigos" element={<Friends />} />
      <Route path="partidas" element={<Games />} />
      <Route path="partidas/:id" element={<GamePage />} />
      <Route path="analisis" element={lazyPage(<AnalysisPage />)} />
      <Route path="desafio/:token" element={<OpenChallengePage />} />
      <Route path="reclamar/:token" element={<ClaimInvite />} />
      <Route path="torneos" element={<Tournaments />} />
      <Route path="torneos/:id" element={<TournamentPage />} />
      <Route path="salas" element={<Rooms />} />
      <Route path="salas/:id" element={<RoomPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes></Layout></RequireAuth>} />
    <Route path="/club" element={<RequireAuth><Layout>{lazyPage(<Club />)}</Layout></RequireAuth>} />
    <Route path="/club/torneos" element={<RequireAuth><Layout>{lazyPage(<OrganizerTournaments />)}</Layout></RequireAuth>} />
    <Route path="/club/torneos/:id" element={<RequireAuth><Layout>{lazyPage(<OrganizerTournament />)}</Layout></RequireAuth>} />
    <Route path="/club/torneos/:id/rondas/:round/mesas/:board" element={<RequireAuth><Layout>{lazyPage(<ScoresheetPage />)}</Layout></RequireAuth>} />
    <Route path="/club/torneos/:id/acreditacion" element={<RequireAuth><Layout>{lazyPage(<OrganizerCheckin />)}</Layout></RequireAuth>} />
    <Route path="/club/torneos/:id/credenciales" element={<RequireAuth><Layout>{lazyPage(<OrganizerCredentials />)}</Layout></RequireAuth>} />
    <Route path="/club/salas" element={<RequireAuth><Layout>{lazyPage(<OrganizerRooms />)}</Layout></RequireAuth>} />
    <Route path="/club/salas/:id" element={<RequireAuth><Layout>{lazyPage(<OrganizerRoom />)}</Layout></RequireAuth>} />
    <Route path="/club/salas/:id/pizarra" element={<RequireAuth><Suspense fallback={<Skeleton height={400} />}><RoomDemoScreen /></Suspense></RequireAuth>} />
    <Route path="*" element={<PublicNotFound />} />
  </Routes>
);
