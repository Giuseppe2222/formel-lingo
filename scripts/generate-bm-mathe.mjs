// Erzeugt content/bm-mathe.json aus den ursprünglichen Formel-Lingo-Daten (HTML-Helfer → LaTeX).
// Aufruf: npm run gen:seed
import { writeFileSync } from 'node:fs';

const fr = (a, b) => `\\dfrac{${a}}{${b}}`;
const rt = (x, n = '') => (n ? `\\sqrt[${n}]{${x}}` : `\\sqrt{${x}}`);
const p = (b, e) => (/^[\w.]+$/.test(b) ? b : `{${b}}`) + `^{${e}}`;
const sq = x => p(x, '2');
const s = (b, i) => `${b}_{${i}}`;
const v = x => (x.length > 1 ? `\\overrightarrow{${x}}` : `\\vec{${x}}`);
const lg = (x, b = '') => `\\log${b ? `_{${b}}` : ''}(${x})`;
const L = (n, l, r, d, t, e = '=') => ({ n, l, r, d, t, e });
const va=v('a'),vb=v('b'),x1=s('x','1'),x2=s('x','2'),y1=s('y','1'),y2=s('y','2'),a1=s('a','1'),an=s('a','n');
const GAGA='Merksatz «GAGA Hühnerhof AG»: sin = G/H, cos = A/H, tan = G/A.';
const U=[
{id:'pot',n:'Potenzen',sym:p('a','n'),laws:[
L('Gleiche Basis multiplizieren',`${p('a','m')} · ${p('a','n')}`,p('a','m+n'),[p('a','m·n'),p('(2a)','m+n'),p('a','m−n')],'Gleiche Basis: Exponenten addieren.'),
L('Gleiche Basis dividieren',fr(p('a','m'),p('a','n')),p('a','m−n'),[p('a','m:n'),p('a','m+n'),p('1','m−n')],'Gleiche Basis: Exponenten subtrahieren.'),
L('Potenz potenzieren',p('(a^{m})','n'),p('a','m·n'),[p('a','m+n'),p('a',p('m','n')),`${p('a','m')} · n`],'Klammer hoch: Exponenten multiplizieren.'),
L('Gleicher Exponent multiplizieren',`${p('a','n')} · ${p('b','n')}`,p('(a · b)','n'),[p('(a + b)','n'),p('(a · b)','2n'),`a · ${p('b','n')}`],'Gleicher Exponent: Basen multiplizieren.'),
L('Gleicher Exponent dividieren',fr(p('a','n'),p('b','n')),p(`(${fr('a','b')})`,'n'),[p('(a − b)','n'),fr('a',p('b','n')),p(`(${fr('a','b')})`,'2n')],'Gleicher Exponent: Basen dividieren.'),
L('Exponent null',p('a','0'),'1',['0','a','nicht definiert'],'Alles (ausser 0) hoch 0 ergibt 1.'),
L('Negativer Exponent',p('a','−n'),fr('1',p('a','n')),[`−${p('a','n')}`,fr('1',p('a','−n')),`−${fr('1',p('a','n'))}`],'Minus im Exponenten heisst Kehrwert – nicht negativ!')]},
{id:'wur',n:'Wurzeln',sym:'√',laws:[
L('Wurzel als Potenz',rt('a','n'),p('a','1/n'),[p('a','n'),p('a','−n'),fr('a','n')],'Die n-te Wurzel ist «hoch 1/n».'),
L('Wurzel aus Potenz',rt(p('a','m'),'n'),p('a','m/n'),[p('a','n/m'),p('a','m−n'),p('a','m·n')],'Exponent nach oben, Wurzelgrad nach unten.'),
L('Wurzeln multiplizieren',`${rt('a')} · ${rt('b')}`,rt('a · b'),[rt('a + b'),'a · b',`2${rt('ab')}`],'Gleicher Wurzelgrad: alles unter eine Wurzel.'),
L('Wurzeln dividieren',fr(rt('a'),rt('b')),rt(fr('a','b')),[rt('a − b'),fr('a','b'),fr(rt('a'),'b')],'Gleicher Wurzelgrad: alles unter eine Wurzel.'),
L('Wurzel einer Summe',rt('a + b'),'nicht vereinfachbar',[`${rt('a')} + ${rt('b')}`,'a + b',`${rt('a')} · ${rt('b')}`],'Falle! Bei + und − darf man die Wurzel nicht aufteilen.'),
L('Wurzel aus Quadrat',rt(sq('a')),'|a|',['a','−a',sq('a')],'Betrag, weil eine Quadratwurzel nie negativ ist.'),
L('Wurzel aus Wurzel',rt(rt('a','n'),'m'),rt('a','m·n'),[rt('a','m+n'),p(rt('a','n'),'m'),p('a','m/n')],'Wurzelgrade multiplizieren.')]},
{id:'bin',n:'Binome',sym:sq('( )'),laws:[
L('1. Binom',sq('(a + b)'),`${sq('a')} + 2ab + ${sq('b')}`,[`${sq('a')} + ${sq('b')}`,`${sq('a')} + ab + ${sq('b')}`,`${sq('a')} + 4ab + ${sq('b')}`],'Das Mittelglied 2ab nie vergessen.'),
L('2. Binom',sq('(a − b)'),`${sq('a')} − 2ab + ${sq('b')}`,[`${sq('a')} − ${sq('b')}`,`${sq('a')} − 2ab − ${sq('b')}`,`${sq('a')} + 2ab − ${sq('b')}`],'Nur das Mittelglied ist negativ, b² bleibt positiv.'),
L('3. Binom','(a + b)(a − b)',`${sq('a')} − ${sq('b')}`,[`${sq('a')} + ${sq('b')}`,sq('(a − b)'),`${sq('a')} − 2ab − ${sq('b')}`],'Plus mal Minus: kein Mittelglied.'),
L('Binom hoch 3',p('(a + b)','3'),`${p('a','3')} + 3${sq('a')}b + 3a${sq('b')} + ${p('b','3')}`,[`${p('a','3')} + ${p('b','3')}`,`${p('a','3')} + 3ab + ${p('b','3')}`,`${p('a','3')} + 2${sq('a')}b + 2a${sq('b')} + ${p('b','3')}`],'Koeffizienten 1 3 3 1 aus dem Pascal-Dreieck.'),
L('Differenz hoch 3',p('(a − b)','3'),`${p('a','3')} − 3${sq('a')}b + 3a${sq('b')} − ${p('b','3')}`,[`${p('a','3')} − ${p('b','3')}`,`${p('a','3')} − 3${sq('a')}b − 3a${sq('b')} − ${p('b','3')}`,`${p('a','3')} + 3${sq('a')}b − 3a${sq('b')} − ${p('b','3')}`],'Vorzeichen wechseln ab: + − + −.')]},
{id:'log',n:'Logarithmen',sym:'log',laws:[
L('Definition',`${lg('x','b')} = y`,`${p('b','y')} = x`,[`${p('y','b')} = x`,`${p('x','y')} = b`,`${p('b','x')} = y`],'Der Logarithmus ist der gesuchte Exponent: b hoch wie viel gibt x?','⇔'),
L('Produkt',lg('x · y'),`${lg('x')} + ${lg('y')}`,[`${lg('x')} · ${lg('y')}`,lg('x + y'),`${lg('x')} − ${lg('y')}`],'Mal wird Plus.'),
L('Quotient',lg(fr('x','y')),`${lg('x')} − ${lg('y')}`,[fr(lg('x'),lg('y')),`${lg('x')} + ${lg('y')}`,lg('x − y')],'Geteilt wird Minus.'),
L('Potenz',lg(p('x','r')),`r · ${lg('x')}`,[p(`(${lg('x')})`,'r'),lg('r · x'),`${lg('r')} · ${lg('x')}`],'Der Exponent kommt als Faktor nach vorne.'),
L('Wurzel',lg(rt('x','n')),`${fr('1','n')} · ${lg('x')}`,[rt(lg('x'),'n'),`n · ${lg('x')}`,`${lg('x')} − n`],'Wurzel = hoch 1/n, also Faktor 1/n.'),
L('Log der Basis',lg('b','b'),'1',['0','b','10'],'b hoch 1 = b.'),
L('Log von 1',lg('1','b'),'0',['1','b','nicht definiert'],'b hoch 0 = 1.'),
L('Basis hoch Log',p('b',lg('x','b')),'x',['b · x',lg('x','b'),'1'],'Potenz und Logarithmus heben sich auf.'),
L('Basiswechsel',lg('x','b'),fr(lg('x'),lg('b')),[fr(lg('b'),lg('x')),`${lg('x')} − ${lg('b')}`,lg(fr('x','b'))],'Für den Taschenrechner: log x durch log b.')]},
{id:'qua',n:'Quadratische Gleichungen',sym:s('x','1,2'),laws:[
L('Lösungsformel',s('x','1,2'),fr(`−b ± ${rt(`${sq('b')} − 4ac`)}`,'2a'),[fr(`b ± ${rt(`${sq('b')} − 4ac`)}`,'2a'),fr(`−b ± ${rt(`${sq('b')} + 4ac`)}`,'2a'),fr(`−b ± ${rt(`${sq('b')} − 4ac`)}`,'a')],'Für ax² + bx + c = 0. Im Nenner steht 2a.'),
L('Diskriminante','D',`${sq('b')} − 4ac`,[`${sq('b')} + 4ac`,rt(`${sq('b')} − 4ac`),`4ac − ${sq('b')}`],'Der Teil unter der Wurzel der Lösungsformel.'),
L('D grösser 0','D > 0','2 Lösungen',['1 Lösung','keine Lösung','unendlich viele'],'Positive Wurzel: ± ergibt zwei Werte.','⇒'),
L('D gleich 0','D = 0','1 Lösung',['2 Lösungen','keine Lösung','x = 0'],'± 0 ergibt nur einen Wert.','⇒'),
L('D kleiner 0','D < 0','keine reelle Lösung',['2 Lösungen','1 Lösung','x = 0'],'Wurzel aus einer negativen Zahl geht in ℝ nicht.','⇒'),
L('Vieta: Summe',`${x1} + ${x2}`,`−${fr('b','a')}`,[fr('b','a'),fr('c','a'),`−${fr('c','a')}`],'Summe mit Minus, Produkt ohne.'),
L('Vieta: Produkt',`${x1} · ${x2}`,fr('c','a'),[`−${fr('c','a')}`,fr('b','a'),'c'],'Summe mit Minus, Produkt ohne.'),
L('Scheitelpunkt x-Wert',s('x','S'),`−${fr('b','2a')}`,[fr('b','2a'),`−${fr('b','a')}`,`−${fr('2a','b')}`],'Liegt genau zwischen den Nullstellen.'),
L('Scheitelform',`y = a${sq('(x − u)')} + v`,'S(u | v)',['S(−u | v)','S(u | −v)','S(v | u)'],'Vorzeichen in der Klammer umdrehen: (x − 3) heisst u = 3.','⇒')]},
{id:'tri',n:'Trigonometrie',sym:'sin',laws:[
L('Trigonometrischer Pythagoras',`${sq('sin')}α + ${sq('cos')}α`,'1',['0','2',`${sq('tan')}α`],'Gilt für jeden Winkel α.'),
L('Tangens aus sin und cos','tan α',fr('sin α','cos α'),[fr('cos α','sin α'),'sin α · cos α','sin α − cos α'],'Tangens = Sinus durch Kosinus.'),
L('Sinus im rechtw. Dreieck','sin α',fr('Gegenkathete','Hypotenuse'),[fr('Ankathete','Hypotenuse'),fr('Gegenkathete','Ankathete'),fr('Hypotenuse','Gegenkathete')],GAGA),
L('Kosinus im rechtw. Dreieck','cos α',fr('Ankathete','Hypotenuse'),[fr('Gegenkathete','Hypotenuse'),fr('Ankathete','Gegenkathete'),fr('Hypotenuse','Ankathete')],GAGA),
L('Tangens im rechtw. Dreieck','tan α',fr('Gegenkathete','Ankathete'),[fr('Ankathete','Gegenkathete'),fr('Gegenkathete','Hypotenuse'),fr('Ankathete','Hypotenuse')],GAGA),
L('Sinussatz',fr('a','sin α'),fr('b','sin β'),[fr('b','cos β'),fr('b','sin α'),'b · sin β'],'Jede Seite gehört zum gegenüberliegenden Winkel.'),
L('Kosinussatz',sq('c'),`${sq('a')} + ${sq('b')} − 2ab · cos γ`,[`${sq('a')} + ${sq('b')} + 2ab · cos γ`,`${sq('a')} + ${sq('b')} − 2ab · sin γ`,`${sq('a')} + ${sq('b')} − ab · cos γ`],'Wie Pythagoras, minus 2ab · cos γ. γ liegt gegenüber von c.'),
L('Dreiecksfläche','A',`${fr('1','2')} · ab · sin γ`,[`${fr('1','2')} · ab · cos γ`,'ab · sin γ',`${fr('1','2')} · ab`],'γ ist der Winkel zwischen a und b.'),
L('Grad in Bogenmass','x',`${fr('π','180°')} · α`,[`${fr('180°','π')} · α`,'π · α',`${fr('π','360°')} · α`],'180° entspricht π.'),
L('Komplementwinkel','sin(90° − α)','cos α',['sin α','−cos α','−sin α'],'Bei 90° − α tauschen Sinus und Kosinus.'),
L('Supplementwinkel Sinus','sin(180° − α)','sin α',['−sin α','cos α','−cos α'],'Sinus bleibt gleich (gleiche Höhe am Einheitskreis).'),
L('Supplementwinkel Kosinus','cos(180° − α)','−cos α',['cos α','sin α','−sin α'],'Kosinus wechselt das Vorzeichen.')]},
{id:'fol',n:'Folgen & Reihen',sym:'Σ',laws:[
L('Arithmetische Folge',an,`${a1} + (n − 1) · d`,[`${a1} + n · d`,`${a1} · ${p('d','n−1')}`,`${a1} + (n + 1) · d`],'Vom 1. bis zum n-ten Glied sind es n − 1 Schritte.'),
L('Arithmetische Reihe',s('s','n'),fr(`n · (${a1} + ${an})`,'2'),[`n · (${a1} + ${an})`,fr(`(n − 1) · (${a1} + ${an})`,'2'),fr(`${a1} + ${an}`,'2')],'Anzahl mal Durchschnitt von erstem und letztem Glied.'),
L('Geometrische Folge',an,`${a1} · ${p('q','n−1')}`,[`${a1} · ${p('q','n')}`,`${a1} + (n − 1) · q`,`${a1} · ${p('q','n+1')}`],'n − 1 Mal mit q multiplizieren.'),
L('Geometrische Reihe',s('s','n'),`${a1} · ${fr(`${p('q','n')} − 1`,'q − 1')}`,[`${a1} · ${fr(`${p('q','n−1')} − 1`,'q − 1')}`,`${a1} · ${fr(`${p('q','n')} − 1`,'q + 1')}`,fr(`${p('q','n')} − 1`,'q − 1')],'Für q ≠ 1. Im Exponenten steht n, nicht n − 1.'),
L('Unendliche geom. Reihe',s('s','∞'),fr(a1,'1 − q'),[fr(a1,'q − 1'),fr('1','1 − q'),`${a1} · (1 − q)`],'Nur für |q| < 1.')]},
{id:'geo',n:'Geraden & Kreis',sym:'m',laws:[
L('Steigung','m',fr(`${y2} − ${y1}`,`${x2} − ${x1}`),[fr(`${x2} − ${x1}`,`${y2} − ${y1}`),`${y2} − ${y1}`,fr(`${y2} + ${y1}`,`${x2} + ${x1}`)],'Δy durch Δx – «hoch durch quer».'),
L('Punkt-Steigungs-Form','y',`m(x − ${x1}) + ${y1}`,[`m(x + ${x1}) + ${y1}`,`mx + ${x1}`,`m(x − ${y1}) + ${x1}`],'Gerade durch P(x₁ | y₁) mit Steigung m.'),
L('Abstand zweier Punkte','d',rt(`${sq(`(${x2} − ${x1})`)} + ${sq(`(${y2} − ${y1})`)}`),[`${sq(`(${x2} − ${x1})`)} + ${sq(`(${y2} − ${y1})`)}`,rt(`(${x2} − ${x1}) + (${y2} − ${y1})`),`(${x2} − ${x1}) + (${y2} − ${y1})`],'Pythagoras im Koordinatensystem.'),
L('Mittelpunkt','M',`(${fr(`${x1} + ${x2}`,'2')} | ${fr(`${y1} + ${y2}`,'2')})`,[`(${fr(`${x2} − ${x1}`,'2')} | ${fr(`${y2} − ${y1}`,'2')})`,`(${x1} + ${x2} | ${y1} + ${y2})`,`(${fr(`${x1} + ${y1}`,'2')} | ${fr(`${x2} + ${y2}`,'2')})`],'Durchschnitt der Koordinaten.'),
L('Senkrechte Geraden','g ⊥ h',`${s('m','1')} · ${s('m','2')} = −1`,[`${s('m','1')} · ${s('m','2')} = 1`,`${s('m','1')} = ${s('m','2')}`,`${s('m','1')} + ${s('m','2')} = 0`],'Negativer Kehrwert: m₂ = −1/m₁.','⇔'),
L('Parallele Geraden','g ∥ h',`${s('m','1')} = ${s('m','2')}`,[`${s('m','1')} · ${s('m','2')} = −1`,`${s('m','1')} = −${s('m','2')}`,`${s('m','1')} · ${s('m','2')} = 1`],'Gleiche Steigung.','⇔'),
L('Kreisgleichung',`${sq('(x − u)')} + ${sq('(y − v)')}`,sq('r'),['r','2r',rt('r')],'Mittelpunkt M(u | v), Radius r.')]},
{id:'vek',n:'Vektoren',sym:v('v'),laws:[
L('Betrag',`|${va}|`,rt(`${sq(a1)} + ${sq(s('a','2'))} + ${sq(s('a','3'))}`),[`${a1} + ${s('a','2')} + ${s('a','3')}`,rt(`${a1} + ${s('a','2')} + ${s('a','3')}`),`${sq(a1)} + ${sq(s('a','2'))} + ${sq(s('a','3'))}`],'Pythagoras in 3D.'),
L('Skalarprodukt',`${va} · ${vb}`,`${a1}${s('b','1')} + ${s('a','2')}${s('b','2')} + ${s('a','3')}${s('b','3')}`,[`${a1}${s('b','1')} · ${s('a','2')}${s('b','2')} · ${s('a','3')}${s('b','3')}`,`${a1}${s('b','2')} + ${s('a','2')}${s('b','3')} + ${s('a','3')}${s('b','1')}`,`(${a1} + ${s('b','1')}) + (${s('a','2')} + ${s('b','2')}) + (${s('a','3')} + ${s('b','3')})`],'Komponentenweise multiplizieren, dann addieren. Ergebnis ist eine Zahl.'),
L('Winkel zwischen Vektoren','cos φ',fr(`${va} · ${vb}`,`|${va}| · |${vb}|`),[fr(`|${va}| · |${vb}|`,`${va} · ${vb}`),`${va} · ${vb}`,fr(`${va} · ${vb}`,`|${va}| + |${vb}|`)],'Skalarprodukt durch Produkt der Beträge.'),
L('Orthogonalität',`${va} ⊥ ${vb}`,`${va} · ${vb} = 0`,[`${va} · ${vb} = 1`,`${va} = −${vb}`,`|${va}| = |${vb}|`],'Skalarprodukt null heisst rechter Winkel.','⇔'),
L('Verbindungsvektor',v('AB'),`${v('B')} − ${v('A')}`,[`${v('A')} − ${v('B')}`,`${v('A')} + ${v('B')}`,fr(`${v('A')} + ${v('B')}`,'2')],'Spitze minus Fuss.')]}
];

const OPS = { '=': '=', '⇔': '\\Leftrightarrow', '⇒': '\\Rightarrow' };
const WORD = '[A-Za-zäöüÄÖÜß]{3,}';
const norm = str => {
  let t = String(str)
    .replace(/·/g, '\\cdot ').replace(/−/g, '-').replace(/±/g, '\\pm ').replace(/∞/g, '\\infty ')
    .replace(/⇔/g, '\\Leftrightarrow ').replace(/⇒/g, '\\Rightarrow ').replace(/⊥/g, '\\perp ')
    .replace(/∥/g, '\\parallel ').replace(/°/g, '^\\circ ').replace(/√/g, '\\surd ').replace(/Σ/g, '\\sum ')
    .replace(/(?<![\\\w])(sin|cos|tan|log)(?!\w)/g, '\\$1 ');
  t = t.replace(new RegExp(`(?<![\\\\A-Za-zäöüÄÖÜß])(${WORD}(?: ${WORD})*)(?![A-Za-zäöüÄÖÜß])`, 'g'), '\\text{$1}');
  return t.replace(/ \\text\{/g, '\\;\\text{').trim();
};

const course = {
  format: 'formel-lingo/1',
  title: 'BM Mathe – Formeln',
  description: 'Die wichtigsten Gesetze und Formeln der BM-Mathematik. Was du falsch hast, kommt später wieder – bis es sitzt.',
  units: U.map(u => ({
    title: u.n,
    symbol: norm(u.sym),
    exercises: u.laws.map(l => ({
      name: l.n, lhs: norm(l.l), op: OPS[l.e] || '=', rhs: norm(l.r),
      distractors: l.d.map(norm), tip: l.t || '',
    })),
  })),
};
writeFileSync(new URL('../content/bm-mathe.json', import.meta.url), JSON.stringify(course, null, 2) + '\n');
console.log(course.units.length, 'Pfade,', course.units.reduce((n, u) => n + u.exercises.length, 0), 'Übungen');
