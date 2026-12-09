// Po sestavení vloží do service workeru číslo verze a seznam souborů,
// aby se celá aplikace uložila pro offline hned při první návštěvě.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const verze = Date.now().toString(36);
const assets = readdirSync(new URL('assets/', dist)).filter((f) => !f.endsWith('.woff')).map((f) => `./assets/${f}`);
let sw = readFileSync(new URL('sw.js', dist), 'utf8');
sw = sw.replace('__VERZE__', verze).replace("'./ikona-192.png'];", `'./ikona-192.png', ${assets.map((a) => `'${a}'`).join(', ')}];`);
writeFileSync(new URL('sw.js', dist), sw);
console.log(`sw.js: verze ${verze}, ${assets.length} souborů pro offline`);
