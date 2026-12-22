import { describe, expect, it } from 'vitest';
import { addMove, commentAt, currentLine, fromFen, fromMoves, inVariation, lineAt, makeMain, moveBlocks, newAnalysis, nodesAt, play,
  removeCurrent, setComment, statusOf, step } from './lib/analysis';
import { fromFragment, readPgn, toFragment, writePgn } from './lib/pgnTree';
import { targetsOf } from './lib/chess';

/** Árbol de variantes, PGN de ida y vuelta y enlaces: la lógica del tablero de análisis, sin interfaz. */
const at = (a: ReturnType<typeof newAnalysis>, path: number[]) => ({ ...a, path });

describe('árbol de análisis', () => {
  it('jugar distinto crea una variante y conserva lo que seguía; repetir una jugada conocida solo avanza', () => {
    const game = fromMoves(['e4', 'e5', 'Nf3']);
    const alt = play(at(game, [0]), 'c7', 'c5')!;
    expect(alt.path).toEqual([0, 1]);
    expect(currentLine(at(alt, [0]))).toEqual(['e4', 'e5', 'Nf3']);
    expect(inVariation(alt)).toBe(true);
    const same = play(at(alt, [0]), 'e7', 'e5')!;
    expect(same.path).toEqual([0, 0]);
    expect(same.children[0].children).toHaveLength(2);
    expect(play(game, 'e2', 'e5')).toBeNull();
  });

  it('corona a la pieza elegida', () => {
    const a = fromFen('8/P6k/8/8/8/8/8/K7 w - - 0 1')!;
    expect(currentLine(play(a, 'a7', 'a8', 'n')!)).toEqual(['a8=N']);
    expect(currentLine(play(a, 'a7', 'a8')!)).toEqual(['a8=Q']);
  });

  it('subir una variante la deja como línea principal, aunque esté anidada', () => {
    let a = fromMoves(['e4', 'e5', 'Nf3', 'Nc6']);
    a = addMove(a, [0], 'c5');
    a = addMove(a, a.path, 'Nf3');
    a = addMove(a, [0, 1], 'c3');
    const main = makeMain(a);
    expect(main.path).toEqual([0, 0, 0]);
    expect(currentLine(at(main, []))).toEqual(['e4', 'c5', 'c3']);
    expect(main.children[0].children.map((n) => n.san)).toEqual(['c5', 'e5']);
    expect(nodesAt(main, [0, 0]).at(-1)!.children.map((n) => n.san)).toEqual(['c3', 'Nf3']);
  });

  it('borra desde la jugada actual, avanza, retrocede y comenta sin tocar el análisis original', () => {
    const game = fromMoves(['e4', 'e5', 'Nf3']);
    const end = step(game, 'end');
    expect(end.path).toEqual([0, 0, 0]);
    expect(step(end, 'forward').path).toEqual([0, 0, 0]);
    expect(step(end, 'back').path).toEqual([0, 0]);
    expect(step(end, 'start').path).toEqual([]);
    const cut = removeCurrent(step(end, 'back'));
    expect(currentLine(cut)).toEqual(['e4']);
    expect(removeCurrent(game)).toBe(game);
    const noted = setComment(end, 'buena');
    expect(commentAt(noted)).toBe('buena');
    expect(commentAt(end)).toBe('');
    expect(commentAt(setComment(game, 'inicio'))).toBe('inicio');
  });

  it('muestra la línea principal cortada por sus variantes, con números y en español', () => {
    const { analysis } = readPgn('1. e4 (1. d4 d5) 1... e5 (1... c5 2. Nf3 (2. c3)) 2. Nf3 Nc6');
    const text = moveBlocks(analysis).map((b) => `${b.depth}:${b.items.map((i) => i.label).join(' ')}`);
    expect(text).toEqual(['0:1. e4', '1:1. d4 d5', '0:1… e5', '1:1… c5 2. Cf3', '2:2. c3', '0:2. Cf3 Cc6']);
    for (const item of moveBlocks(analysis).flatMap((b) => b.items)) {
      expect(item.label).toContain(item.label.includes('C') ? 'C' : nodesAt(analysis, item.path).at(-1)!.san);
    }
  });

  it('dice cómo está la posición', () => {
    const of = (fen: string) => statusOf(lineAt(newAnalysis(fen)));
    expect(statusOf(lineAt(step(fromMoves(['f3', 'e5', 'g4', 'Qh4#']), 'end')))).toBe('Jaque mate: ganan las negras.');
    expect(of('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toBe('Tablas por rey ahogado.');
    expect(of('7k/8/6K1/8/8/8/8/8 b - - 0 1')).toMatch(/no queda material/);
    expect(of('4k3/8/8/8/8/8/4R3/4K3 b - - 0 1')).toBe('Juegan las negras, en jaque.');
    const vueltas = ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8'];
    expect(statusOf(lineAt(step(fromMoves(vueltas), 'end')))).toMatch(/tres veces/);
  });

  it('indica a dónde puede ir una pieza', () => {
    expect(targetsOf(newAnalysis().fen, 'e2').sort()).toEqual(['e3', 'e4']);
    expect(targetsOf(newAnalysis().fen, 'e7')).toEqual([]);
  });
});

describe('PGN con variantes', () => {
  const PGN = '[White "Ana \\"la torre\\""]\n[Black "Luis"]\n[Result "1-0"]\n\n{Apertura} 1. e4 {centro} e5 (1... c5 2. Nf3 (2. c3 d5) 2... d6) 2. Nf3! $1 Nc6 1-0';

  it('ida y vuelta: conserva variantes, comentarios y datos de la partida', () => {
    const { analysis } = readPgn(PGN);
    expect(analysis.headers).toEqual({ White: 'Ana "la torre"', Black: 'Luis', Result: '1-0' });
    expect(analysis.comment).toBe('Apertura');
    const again = readPgn(writePgn(analysis)).analysis;
    expect(again.children).toEqual(analysis.children);
    expect(again.comment).toBe('Apertura');
    expect(again.headers).toMatchObject(analysis.headers);
  });

  it('ida y vuelta desde una posición armada en que parten las negras', () => {
    const fen = '4k3/4p3/8/8/8/8/4P3/4K3 b - - 0 12';
    const a = play(fromFen(fen)!, 'e7', 'e5')!;
    expect(writePgn(a)).toContain('12... e5');
    expect(readPgn(writePgn(a)).analysis).toMatchObject({ fen, children: a.children });
  });

  it('lee la notación en español y el enroque con ceros', () => {
    const { analysis } = readPgn('1. e4 e5 2. Cf3 Cc6 3. Ab5 a6 4. 0-0');
    expect(currentLine(analysis)).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'O-O']);
  });

  it('si el archivo trae varias partidas abre la primera y lo avisa', () => {
    const { analysis, more } = readPgn(`${PGN}\n\n[White "Otra"]\n\n1. d4 d5 *`);
    expect(more).toBe(true);
    expect(currentLine(analysis)).toEqual(['e4', 'e5', 'Nf3', 'Nc6']);
  });

  it('quita del comentario las anotaciones de otros programas y no deja cerrar la llave', () => {
    const { analysis } = readPgn('1. e4 {[%clk 0:10:00] bien}');
    expect(analysis.children[0].comment).toBe('bien');
    expect(writePgn(setComment(step(analysis, 'end'), 'a } b { c'))).toContain('{a b c}');
  });

  it.each([
    ['1. e4 e4', /jugada 1 de las negras/], ['1. e4 (1. d4', /Falta cerrar/], ['1. e4 )', /Sobra/], ['(1. e4)', /antes de la primera/],
    ['hola', /no es legal/], ['', /No encontramos jugadas/], ['[FEN "x"]\n\n1. e4', /posición/], ['e'.repeat(100_001), /100 KB/],
    [`1. e4 ${'(1. d4 '.repeat(30)}`, /más de 20/],
    [Array.from({ length: 600 }, () => 'Nf3 Nf6 Ng1 Ng8').join(' '), /más de 2000/],
  ])('rechaza con un mensaje claro: %.20s', (text, message) => {
    expect(() => readPgn(text)).toThrow(message);
  });
});

describe('enlace para compartir', () => {
  it('lleva la posición, las variantes y dónde estoy, sin nombres ni comentarios', () => {
    const { analysis } = readPgn('[White "Ana Soto"]\n\n1. e4 {secreto} e5 (1... c5) 2. Nf3');
    const link = toFragment({ ...analysis, path: [0, 1] });
    expect(decodeURIComponent(link)).not.toMatch(/Ana|secreto/);
    const back = fromFragment(`#${link}`)!;
    expect(back.path).toEqual([0, 1]);
    expect(moveBlocks(back).map((b) => b.items.map((i) => i.label))).toEqual(moveBlocks(analysis).map((b) => b.items.map((i) => i.label)));
    const armed = fromFen('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1')!;
    expect(fromFragment(toFragment(armed))).toMatchObject({ fen: armed.fen, children: [] });
  });

  it('un enlace vacío, alterado o con un lugar que no existe no rompe nada', () => {
    expect(fromFragment('')).toBeNull();
    expect(fromFragment('#otra-cosa')).toBeNull();
    expect(fromFragment('#j=e4_e4')).toBeNull();
    expect(fromFragment('#fen=<script>')).toBeNull();
    expect(fromFragment('#j=e4&en=0.7.9')!.path).toEqual([]);
    expect(fromFragment('#j=e4&en=__proto__')!.path).toEqual([]);
  });
});
