// Presupuesto del bundle inicial: suma (gzip) del JS y CSS que el navegador baja al abrir cualquier página (el script
// de entrada, sus modulepreload y la hoja de estilos de dist/index.html). Falla si pasa del umbral: en un celular con
// mala señal, cada KB cuenta. Se corre después de `npm run build` (en el CI y en `make test`).
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const BUDGET_KB = Number(process.env.BUNDLE_BUDGET_KB ?? 161); // base del 10-10-2026 (146 KB) + 10 %
const dist = new URL('../dist/', import.meta.url).pathname;
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const assets = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
const sizes = assets.map((file) => ({ file, kb: gzipSync(readFileSync(join(dist, file))).length / 1024 }));
const total = sizes.reduce((sum, s) => sum + s.kb, 0);

for (const s of sizes.sort((a, b) => b.kb - a.kb)) console.log(`  ${s.kb.toFixed(1).padStart(7)} KB  ${s.file}`);
console.log(`Inicial (gzip): ${total.toFixed(1)} KB · presupuesto ${BUDGET_KB} KB`);
if (total > BUDGET_KB) {
  console.error(`Se pasó del presupuesto por ${(total - BUDGET_KB).toFixed(1)} KB: carga diferida (import()) o algo más liviano.`);
  process.exit(1);
}
