import { useState } from 'react';
import { Button, Modal } from '@chessquery/ui-lib';
import type { Analysis } from '../../lib/analysis';
import { toFragment } from '../../lib/pgnTree';
import { useDoneFlash } from '../../lib/useDoneFlash';
import { QrCode } from '../QrCode';

/** Un QR con más texto que esto queda demasiado denso para leerlo desde un celular. */
const MAX_QR_CHARS = 900;

export const shareUrl = (a: Analysis) => `${window.location.origin}/analisis#${toFragment(a)}`;

/** Enlace y QR del análisis: las jugadas van en el propio enlace, no se suben a ninguna parte. */
export const ShareDialog = ({ analysis, open, onClose }: { analysis: Analysis; open: boolean; onClose: () => void }) => {
  const [copiedAt, setCopiedAt] = useState<number | null>(null);
  const copied = useDoneFlash(copiedAt);
  const url = open ? shareUrl(analysis) : '';
  const copy = () => void navigator.clipboard?.writeText(url).then(() => setCopiedAt(Date.now()), () => undefined);
  return (
    <Modal open={open} onClose={onClose} title="Compartir análisis"
           footer={<Button onClick={copy}>{copied ? 'Enlace copiado' : 'Copiar enlace'}</Button>}>
      <p style={{ marginTop: 0 }}>Quien lo abra ve la posición y las variantes, sin crear una cuenta. No lleva los nombres de los jugadores ni tus comentarios.</p>
      <label className="cq-field">Enlace
        <input className="cq-input" readOnly value={url} onFocus={(e) => e.target.select()} />
      </label>
      {url.length <= MAX_QR_CHARS
        ? <div className="cq-share-qr"><QrCode value={url} label="QR para abrir este análisis" size={200} /></div>
        : <p className="cq-muted">Tiene muchas jugadas para un QR. Copia el enlace.</p>}
    </Modal>
  );
};
