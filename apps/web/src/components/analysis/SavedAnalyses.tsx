import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, Modal } from '@chessquery/ui-lib';
import { analysesApi, sharedAnalysisUrl, type AnalysisSummary, type AnalysisView } from '../../api/analyses';
import { downloadPgn } from '../../lib/download';
import { parsePgn } from '../../lib/pgnTree';
import { QueryState } from '../QueryState';
import { StatusMessage } from '../StatusMessage';
import { useConfirm } from '../useConfirm';
import { LinkShare } from './LinkShare';
import type { AnalysisDesk } from './useAnalysis';

/** Enlace de un análisis guardado: corto, con comentarios, y se puede dejar de compartir. */
const SavedShare = ({ item, onClose, onChanged }: { item: AnalysisSummary | null; onClose: () => void; onChanged: () => void }) => {
  const done = { onSuccess: () => { onChanged(); onClose(); } };
  const share = useMutation({ mutationFn: (id: number) => analysesApi.share(id), onSuccess: onChanged });
  const unshare = useMutation({ mutationFn: (id: number) => analysesApi.unshare(id), ...done });
  const token = item && (share.data?.id === item.id ? share.data.shareToken : item.shareToken);
  return (
    <Modal open={!!item} onClose={onClose} title="Compartir análisis guardado">
      <p style={{ marginTop: 0 }}>Cualquiera con el enlace ve las jugadas, las variantes y tus comentarios. No ve tu nombre, el del análisis ni los de los jugadores.</p>
      {item && (token
        ? <><LinkShare url={sharedAnalysisUrl(token)} />
          <Button variant="secondary" onClick={() => unshare.mutate(item.id)} loading={unshare.isPending}>Dejar de compartir</Button></>
        : <Button onClick={() => share.mutate(item.id)} loading={share.isPending}>Crear enlace</Button>)}
      <StatusMessage error={share.error ?? unshare.error} />
    </Modal>
  );
};

/** «Mis análisis»: abrir, compartir, borrar y descargar todo lo guardado. */
export const SavedAnalyses = ({ desk }: { desk: AnalysisDesk }) => {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['analyses'], queryFn: analysesApi.mine });
  const refresh = () => void qc.invalidateQueries({ queryKey: ['analyses'] });
  const [sharing, setSharing] = useState<AnalysisSummary | null>(null);
  const { ask, dialog } = useConfirm();
  const openSaved = useMutation({
    mutationFn: (id: number) => analysesApi.get(id),
    onSuccess: (view: AnalysisView) => {
      desk.edit({ ...parsePgn(view.pgn).analysis, saved: { id: view.id, title: view.title } });
      desk.setNotice({ text: `Abriste «${view.title}». «Deshacer» vuelve a lo que tenías.` });
      window.scrollTo?.({ top: 0 });
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => analysesApi.remove(id),
    onSuccess: (_, id) => { if (desk.desk.analysis.saved?.id === id) desk.markSaved(undefined); refresh(); },
  });
  const download = useMutation({ mutationFn: analysesApi.exportAll, onSuccess: (pgn) => downloadPgn(pgn, 'mis-analisis.pgn') });
  const confirmRemove = async (item: AnalysisSummary) => {
    const ok = await ask({ title: '¿Borrar este análisis?', message: `«${item.title}» se borra de tu cuenta y su enlace deja de servir.`, confirmLabel: 'Borrar', tone: 'danger' });
    if (ok) remove.mutate(item.id);
  };
  return (
    <Card header="Mis análisis">
      <QueryState query={list} what="tus análisis" height={80}>
        {(items) => (items.length === 0 ? <p className="cq-muted">Lo que guardes aparece acá, en cualquier equipo donde entres.</p> : (
          <>
            <ul className="cq-list">
              {items.map((a) => (
                <li key={a.id} className="cq-tournament-item">
                  <div>
                    <button type="button" className="cq-linkbutton cq-saved-title" onClick={() => openSaved.mutate(a.id)}>{a.title}</button>
                    <div className="cq-muted">{new Date(a.updatedAt).toLocaleDateString('es-CL')} {a.shareToken && <Badge>Compartido</Badge>}</div>
                  </div>
                  <div className="cq-actions">
                    <Button size="sm" variant="secondary" aria-label={`Compartir ${a.title}`} onClick={() => setSharing(a)}>Compartir</Button>
                    <Button size="sm" variant="ghost" aria-label={`Borrar ${a.title}`} onClick={() => void confirmRemove(a)}>Borrar</Button>
                  </div>
                </li>
              ))}
            </ul>
            <Button size="sm" variant="secondary" onClick={() => download.mutate()} loading={download.isPending}>Descargar todos en PGN</Button>
          </>
        ))}
      </QueryState>
      <StatusMessage error={openSaved.error ?? remove.error ?? download.error} />
      <SavedShare item={sharing} onClose={() => setSharing(null)} onChanged={refresh} />
      {dialog}
    </Card>
  );
};
