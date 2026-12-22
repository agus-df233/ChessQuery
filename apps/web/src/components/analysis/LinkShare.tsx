import { useState } from 'react';
import { Button } from '@chessquery/ui-lib';
import { useDoneFlash } from '../../lib/useDoneFlash';
import { QrCode } from '../QrCode';

/** Un QR con más texto que esto queda demasiado denso para leerlo desde un celular. */
const MAX_QR_CHARS = 900;

/** Un enlace para copiar y su QR. */
export const LinkShare = ({ url }: { url: string }) => {
  const [copiedAt, setCopiedAt] = useState<number | null>(null);
  const copied = useDoneFlash(copiedAt);
  const copy = () => void navigator.clipboard?.writeText(url).then(() => setCopiedAt(Date.now()), () => undefined);
  return (
    <>
      <label className="cq-field">Enlace
        <input className="cq-input" readOnly value={url} onFocus={(e) => e.target.select()} />
      </label>
      <p><Button onClick={copy}>{copied ? 'Enlace copiado' : 'Copiar enlace'}</Button></p>
      {url.length <= MAX_QR_CHARS
        ? <div className="cq-share-qr"><QrCode value={url} label="QR para abrir este análisis" size={200} /></div>
        : <p className="cq-muted">Tiene muchas jugadas para un QR. Copia el enlace.</p>}
    </>
  );
};
