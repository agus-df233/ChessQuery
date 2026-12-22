import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, Modal } from '@chessquery/ui-lib';
import { analysesApi, type AnalysisView } from '../../api/analyses';
import { writePgn } from '../../lib/pgnTree';
import { Field } from '../Field';
import { StatusMessage } from '../StatusMessage';
import { SendToRoom } from './SendToRoom';
import type { AnalysisDesk } from './useAnalysis';

const today = () => new Date().toLocaleDateString('es-CL');

/** Guardar en la cuenta: uno nuevo pide un nombre; uno ya guardado se actualiza con un toque. */
export const SaveBar = ({ desk, title }: { desk: AnalysisDesk; title: string | null }) => {
  const qc = useQueryClient();
  const [name, setName] = useState<string | null>(null);
  const { analysis } = desk.desk;
  const { saved } = analysis;
  const save = useMutation({
    mutationFn: ({ id, title: t }: { id?: number; title: string }) => {
      const body = { title: t, pgn: writePgn(analysis) };
      return id ? analysesApi.update(id, body) : analysesApi.create(body);
    },
    onSuccess: (view: AnalysisView) => {
      desk.markSaved({ id: view.id, title: view.title });
      setName(null);
      void qc.invalidateQueries({ queryKey: ['analyses'] });
    },
  });
  return (
    <>
      <div className="cq-actions">
        {saved && <Button onClick={() => save.mutate(saved)} loading={save.isPending && name === null}>Guardar cambios</Button>}
        <Button variant={saved ? 'secondary' : 'primary'} onClick={() => { save.reset(); setName(title ?? `Análisis del ${today()}`); }}>
          {saved ? 'Guardar como nuevo' : 'Guardar'}
        </Button>
        <SendToRoom desk={desk} />
      </div>
      {name === null && <StatusMessage error={save.error} success={save.isSuccess ? `Guardado: ${save.data.title}` : null} />}
      <Modal open={name !== null} onClose={() => setName(null)} title="Guardar análisis">
        <form className="cq-form" onSubmit={(e) => { e.preventDefault(); save.mutate({ title: (name ?? '').trim() }); }}>
          <Field label="Nombre" hint="Solo tú lo ves en tu lista.">
            <input required maxLength={120} pattern=".*\S.*" value={name ?? ''} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Button type="submit" loading={save.isPending}>Guardar en mi cuenta</Button>
          <StatusMessage error={save.error} />
        </form>
      </Modal>
    </>
  );
};
