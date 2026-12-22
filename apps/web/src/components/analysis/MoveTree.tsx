import { useEffect, useMemo, useRef } from 'react';
import { moveBlocks, type Analysis } from '../../lib/analysis';

/** Las jugadas con sus variantes: la línea principal corrida y cada variante en su renglón, con sangría. */
export const MoveTree = ({ analysis, onGo }: { analysis: Analysis; onGo: (path: number[]) => void }) => {
  const { fen, headers, children } = analysis;
  const blocks = useMemo(() => moveBlocks({ fen, headers, children, path: [] }), [fen, headers, children]);
  const box = useRef<HTMLDivElement>(null);
  const current = analysis.path.join('.');
  useEffect(() => {
    // Solo mueve la lista, nunca la página: el tablero no debe saltar al avanzar
    const el = box.current?.querySelector<HTMLElement>('[aria-current]');
    if (box.current && el) box.current.scrollTop = el.offsetTop - box.current.clientHeight / 2;
  }, [current]);
  if (!blocks.length) return <p className="cq-muted">Toca una pieza y luego la casilla a la que va. Las jugadas aparecen acá.</p>;
  return (
    <div ref={box} className="cq-tree" role="group" aria-label="Jugadas">
      {analysis.comment && <p className="cq-tree-comment">{analysis.comment}</p>}
      {blocks.map((block) => (
        <p key={block.items[0].path.join('.')} className={block.depth ? 'cq-tree-variation' : undefined}
           style={block.depth ? { marginInlineStart: `${Math.min(block.depth, 4) * 14}px` } : undefined}>
          {block.depth > 0 && <span className="cq-sr-only">Variante: </span>}
          {block.items.map((item) => {
            const key = item.path.join('.');
            return (
              <span key={key}>
                <button type="button" className="cq-linkbutton" aria-current={key === current ? 'step' : undefined}
                        onClick={() => onGo(item.path)}>{item.label}</button>
                {item.comment && <span className="cq-tree-comment"> {item.comment} </span>}
              </span>
            );
          })}
        </p>
      ))}
    </div>
  );
};
