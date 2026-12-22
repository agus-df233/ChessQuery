import { useState, type ChangeEvent } from 'react';
import { Button, FileInput, Modal } from '@chessquery/ui-lib';
import type { Analysis } from '../../lib/analysis';
import { MAX_PGN_CHARS, readPgn } from '../../lib/pgnTree';

/** Abrir una partida de otro programa: pegar el PGN o elegir el archivo. Se lee en el navegador, no se sube. */
export const OpenPgnDialog = ({ open, onClose, onOpen }: { open: boolean; onClose: () => void; onOpen: (a: Analysis, more: boolean) => void }) => {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const read = (pgn: string) => {
    try {
      const { analysis, more } = readPgn(pgn);
      onOpen(analysis, more);
      setText('');
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_PGN_CHARS * 2) { setError('El archivo es muy grande: el máximo es de 100 KB.'); return; }
    read(await file.text());
  };
  return (
    <Modal open={open} onClose={onClose} title="Abrir una partida" footer={<Button onClick={() => read(text)} disabled={!text.trim()}>Abrir</Button>}>
      <label className="cq-field">Pega el PGN o las jugadas
        <textarea className="cq-input" rows={6} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} placeholder="1. e4 e5 2. Cf3 Cc6 3. Ab5" />
      </label>
      <FileInput label="Archivo PGN" buttonText="Elegir archivo PGN" accept=".pgn,text/plain,application/x-chess-pgn" onChange={(e) => void onFile(e)} />
      {error && <p role="alert" className="cq-error-text">{error}</p>}
    </Modal>
  );
};
