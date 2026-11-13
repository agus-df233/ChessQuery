import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@chessquery/ui-lib';
import { type ScreenMode, parseMode, parseRotation } from '../tournament/screen';

/**
 * Piezas comunes de las pantallas para la sala (TV o proyector): la del torneo y la de la pizarra del docente.
 * Modo TV/proyector recordado, que la pantalla no se apague, controles que se esconden y pantalla completa.
 */

const MODE_KEY = 'cq-screen-mode';
const IDLE_MS = 5_000;
/** localStorage puede no estar (modo privado, datos bloqueados): la pantalla funciona igual sin recordar el modo. */
const readStored = () => { try { return localStorage.getItem(MODE_KEY); } catch { return null; } };
const store = (mode: ScreenMode) => { try { localStorage.setItem(MODE_KEY, mode); } catch { /* sin almacenamiento */ } };

/** Modo TV (fondo oscuro) o proyector (fondo claro, que no se lava con la luz de la sala), por URL o recordado. */
export const useScreenMode = () => {
  const [params, setParams] = useSearchParams();
  const mode = parseMode(params.get('modo'), readStored());
  const setMode = (next: ScreenMode) => {
    store(next);
    const updated = new URLSearchParams(params);
    updated.set('modo', next);
    setParams(updated, { replace: true });
  };
  return { mode, setMode, rotationMs: parseRotation(params.get('rotacion')) * 1000 };
};

/** Pide al navegador no apagar la pantalla mientras esté visible (si el navegador no lo soporta, no pasa nada). */
export const useWakeLock = () => {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | undefined;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => undefined);
    return () => { void lock?.release(); };
  }, []);
};

export const useViewportHeight = () => {
  const [height, setHeight] = useState(() => window.innerHeight);
  useEffect(() => {
    const onResize = () => setHeight(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return height;
};

/** Sin mover el mouse ni tocar el teclado por 5 s, los controles y el cursor se esconden; vuelven con cualquier gesto. */
export const useIdle = () => {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let timer = setTimeout(() => setIdle(true), IDLE_MS);
    const wake = () => { setIdle(false); clearTimeout(timer); timer = setTimeout(() => setIdle(true), IDLE_MS); };
    const events = ['mousemove', 'keydown', 'pointerdown', 'focusin'] as const;
    events.forEach((e) => window.addEventListener(e, wake));
    return () => { clearTimeout(timer); events.forEach((e) => window.removeEventListener(e, wake)); };
  }, []);
  return idle;
};

export const useFullscreen = () => {
  const [active, setActive] = useState(() => !!document.fullscreenElement);
  useEffect(() => {
    const onChange = () => setActive(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  const toggle = () => {
    const action = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    action.catch(() => undefined);
  };
  return { supported: !!document.fullscreenEnabled, active, toggle };
};

/** Pausa de la rotación (si la pantalla rota), pantalla completa y el cambio de modo, abajo a la derecha. */
type ControlsProps = { mode: ScreenMode; setMode: (m: ScreenMode) => void; rotation?: { paused: boolean; toggle: () => void } };

export const ScreenControls = ({ mode, setMode, rotation }: ControlsProps) => {
  const fullscreen = useFullscreen();
  const other: ScreenMode = mode === 'tv' ? 'proyector' : 'tv';
  return (
    <div className="cq-screen-controls">
      {rotation && (
        <Button size="sm" variant="secondary" onClick={rotation.toggle}>{rotation.paused ? 'Reanudar rotación' : 'Pausar rotación'}</Button>
      )}
      {fullscreen.supported && (
        <Button size="sm" variant="secondary" onClick={fullscreen.toggle}>{fullscreen.active ? 'Salir de pantalla completa' : 'Pantalla completa'}</Button>
      )}
      <Button size="sm" variant="secondary" onClick={() => setMode(other)}>{other === 'proyector' ? 'Modo proyector' : 'Modo TV'}</Button>
    </div>
  );
};
