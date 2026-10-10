import { useEffect, useState } from 'react';

/**
 * QR de un enlace de la app (sala de juego, desafío abierto), generado en el navegador: no pasa por ningún servicio.
 * La librería se carga recién cuando hay un QR que dibujar, para no sumarla a la carga inicial.
 */
export const QrCode = ({ value, label, size = 160 }: { value: string; label: string; size?: number }) => {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    let alive = true;
    import('qrcode')
      .then(({ default: QRCode }) => QRCode.toDataURL(value, { margin: 1, width: size + 40 }))
      .then((url) => { if (alive) setSrc(url); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [value, size]);
  return src ? <img src={src} width={size} height={size} alt={label} /> : null;
};
