import { Modal } from '@chessquery/ui-lib';
import type { Analysis } from '../../lib/analysis';
import { toFragment } from '../../lib/pgnTree';
import { LinkShare } from './LinkShare';

export const shareUrl = (a: Analysis) => `${window.location.origin}/analisis#${toFragment(a)}`;

/** Enlace y QR del análisis: las jugadas van en el propio enlace, no se suben a ninguna parte. */
export const ShareDialog = ({ analysis, open, onClose }: { analysis: Analysis; open: boolean; onClose: () => void }) => (
  <Modal open={open} onClose={onClose} title="Compartir análisis">
    <p style={{ marginTop: 0 }}>Quien lo abra ve la posición y las variantes, sin crear una cuenta. No lleva los nombres de los jugadores ni tus comentarios.</p>
    {open && <LinkShare url={shareUrl(analysis)} />}
  </Modal>
);
