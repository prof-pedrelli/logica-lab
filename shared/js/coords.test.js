// Test dei nomi delle celle (coords.js). Uso: node shared/js/coords.test.js
'use strict';
const C = require('./coords.js');

let fails = 0;
function ok(cond, msg) { if (!cond) { fails++; console.log('  ✗', msg); } }

// valori di riferimento
{
  const ch = C.names('scacchi', 8), fo = C.names('foglio', 8), no = C.names('none', 8);
  ok(ch.cellText(7, 0) === 'a1', 'scacchi: in basso a sinistra deve essere a1, è ' + ch.cellText(7, 0));
  ok(ch.cellText(0, 7) === 'h8', 'scacchi: in alto a destra deve essere h8, è ' + ch.cellText(0, 7));
  ok(ch.cellText(4, 2) === 'c4', 'scacchi: riga 4 dal basso, colonna c, è ' + ch.cellText(4, 2));
  ok(fo.cellText(0, 0) === 'A1', 'foglio: in alto a sinistra deve essere A1, è ' + fo.cellText(0, 0));
  ok(fo.cellText(7, 7) === 'H8', 'foglio: in basso a destra deve essere H8, è ' + fo.cellText(7, 7));
  ok(fo.cellText(3, 2) === 'C4', 'foglio: riga 4 dall\'alto, colonna C, è ' + fo.cellText(3, 2));
  // senza coordinate i testi restano quelli di sempre
  ok(no.cellText(2, 7) === 'riga 3, colonna 8', 'none: cellText cambiato: ' + no.cellText(2, 7));
  ok(no.cellLabel(2, 7) === 'Riga 3, colonna 8', 'none: cellLabel cambiato: ' + no.cellLabel(2, 7));
  ok(no.rowText(0) === 'riga 1' && no.colText(0) === 'colonna 1', 'none: rowText/colText cambiati');
  // frasi
  ok(ch.rowText(7) === 'riga 1' && ch.colText(0) === 'colonna a', 'scacchi: rowText/colText: ' + ch.rowText(7) + ' / ' + ch.colText(0));
  ok(fo.rowText(0) === 'riga 1' && fo.colText(2) === 'colonna C', 'foglio: rowText/colText: ' + fo.rowText(0) + ' / ' + fo.colText(2));
  ok(ch.cellLabel(7, 0) === 'Cella a1' && fo.cellLabel(0, 0) === 'Cella A1', 'cellLabel: ' + ch.cellLabel(7, 0) + ' / ' + fo.cellLabel(0, 0));
  // stile sconosciuto = nessuno
  ok(C.names('boh', 6).cellText(0, 0) === 'riga 1, colonna 1', 'stile sconosciuto non torna a «nessuno»');
}

// andata e ritorno: ogni cella, per ogni dimensione, ha un nome unico e il nome riporta alla stessa cella
for (const style of ['scacchi', 'foglio']) {
  for (let n = 4; n <= 10; n++) {
    const nm = C.names(style, n), seen = new Set();
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const t = nm.cellText(r, c);
      ok(!seen.has(t), `${style} n=${n}: nome ripetuto ${t}`);
      seen.add(t);
      const p = C.parse(style, n, t);
      ok(p && p.r === r && p.c === c, `${style} n=${n}: ${t} non torna a (${r},${c})`);
      ok(/^[a-z]\d+$/i.test(t) && (style === 'foglio' ? t[0] === t[0].toUpperCase() : t[0] === t[0].toLowerCase()), `${style}: formato strano ${t}`);
    }
    ok(seen.size === n * n, `${style} n=${n}: ${seen.size} nomi invece di ${n * n}`);
  }
}

// nomi non validi
ok(C.parse('scacchi', 8, 'i1') === null, 'colonna oltre lo schema accettata');
ok(C.parse('scacchi', 8, 'a9') === null, 'riga oltre lo schema accettata');
ok(C.parse('scacchi', 8, 'a0') === null, 'riga 0 accettata');
ok(C.parse('scacchi', 8, 'A1') === null, 'maiuscola accettata nello stile scacchi');
ok(C.parse('foglio', 8, 'a1') === null, 'minuscola accettata nello stile foglio');
ok(C.parse('none', 8, 'a1') === null, 'nome accettato senza coordinate');
ok(C.parse('foglio', 8, '3,4') === null, 'formato sbagliato accettato');

// il campo per le impostazioni
ok(C.field.id === 'coords' && C.field.default === 'none' && C.field.type === 'select', 'campo impostazioni');
ok(C.field.options.map((o) => o[0]).join() === C.STYLES.join(), 'le opzioni del campo non coincidono con gli stili');

// senza il resto della suite styleOf non si rompe
ok(C.styleOf('qualunque') === 'none', 'styleOf senza impostazioni deve dare «none»');

if (fails) { console.log(`\n${fails} controlli falliti`); process.exit(1); }
/* Quando un testo indica un punto, e le etichette brevi per i lettori di schermo. */
{
  const assert = require('assert');
  ['nella cella B3', 'il 4 in H1', 'la riga 3', 'la colonna C', 'vicino a b2'].forEach(t => assert(C.pointsAt(t), t));
  ['in ogni riga e in ogni colonna i numeri', 'riga, colonna e riquadro', 'guarda in alto a sinistra', 'la regione B', 'il pezzo C']
    .forEach(t => assert(!C.pointsAt(t), t));
  assert.strictEqual(C.shortLabel('Riga 3, colonna 2, regione A, vuota'), 'Cella B3, regione A, vuota');
  assert.strictEqual(C.shortLabel('Isola in riga 1, colonna 8, numero 4'), 'Isola in H1, numero 4');
}

console.log('coords: nomi, andata e ritorno e campo impostazioni: tutto ok.');
