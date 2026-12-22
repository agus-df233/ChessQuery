import { Navigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { analysesApi } from '../api/analyses';
import { BrandLink } from '../components/BackLink';
import { QueryPending } from '../components/QueryState';
import { sharedState } from '../lib/analysisDraft';

/** /analisis/c/:token: abre un análisis compartido como una copia propia para seguir probando; el original no cambia. */
export const SharedAnalysisPage = () => {
  const token = useParams().token ?? '';
  const shared = useQuery({ queryKey: ['shared-analysis', token], queryFn: () => analysesApi.shared(token) });
  if (shared.data) return <Navigate to="/analisis" replace state={sharedState(shared.data.pgn)} />;
  return (
    <main className="cq-page cq-public-page">
      <BrandLink />
      <QueryPending query={shared} what="el análisis" notFound="Ese análisis ya no se comparte" height={320} />
    </main>
  );
};
