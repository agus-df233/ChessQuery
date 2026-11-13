/**
 * Achica una foto en el navegador antes de subirla (planillas): lado mayor de hasta 2000 px en JPEG, que basta para
 * leer la letra y baja de varios MB a unos cientos de KB con mala señal. Si el navegador no puede (formato raro, sin
 * canvas), se sube la original y el servidor dice si no la acepta.
 */
export const shrinkImage = async (file: Blob, max = 2000): Promise<Blob> => {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
};
