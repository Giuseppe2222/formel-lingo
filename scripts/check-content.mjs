// Prüft, dass jede LaTeX-Zeichenkette in einer Kursdatei von KaTeX gerendert werden kann.
// Aufruf: npm run check:content [datei.json]
import { readFileSync } from 'node:fs';
import katex from 'katex';

const file = process.argv[2] || new URL('../content/bm-mathe.json', import.meta.url);
const c = JSON.parse(readFileSync(file, 'utf8'));
let n = 0, bad = 0;
const t = (label, src) => {
  n++;
  try { katex.renderToString(src, { throwOnError: true, strict: 'error' }); }
  catch (e) { bad++; console.error(`✗ ${label}: ${src}\n    ${e.message}`); }
};
for (const u of c.units) {
  t(`Pfad «${u.title}» Symbol`, u.symbol);
  for (const e of u.exercises) {
    const w = `${u.title} › ${e.name}`;
    t(w + ' lhs', e.lhs); t(w + ' rhs', e.rhs); t(w + ' op', e.op);
    e.distractors.forEach((d, i) => t(`${w} falsch ${i + 1}`, d));
  }
}
console.log(`${n} Ausdrücke geprüft, ${bad} Fehler`);
process.exit(bad ? 1 : 0);
