/* Copia il NUCLEO COMUNE di Logica Lab in un'altra suite (per ora: circuiti).
   Uso:
     node tools/sync-core.js [cartella-di-circuiti]           copia i file in <circuiti>/shared/core/
     node tools/sync-core.js [cartella-di-circuiti] --check   non scrive: dice se le copie sono uguali (esce con errore se no)
   Se non indichi la cartella, usa «../circuiti» (i due repo uno accanto all'altro).
   Il nucleo ha una sola origine: i file in v1/js/ del repo nucleo (clonato accanto). Nelle altre suite NON si modificano. */
'use strict';
const fs = require('fs');
const path = require('path');

const NUCLEO = ['levels.js', 'messages.js', 'tiles-core.js', 'session.js'];   // solo logica: niente interfaccia
const args = process.argv.slice(2);
const check = args.includes('--check');
const dest = path.resolve(args.filter(a => a !== '--check')[0] || path.join(__dirname, '..', '..', 'circuiti'));
const src = path.join(__dirname, '..', '..', 'nucleo', 'v1', 'js');
const out = path.join(dest, 'shared', 'core');

const intestazione = nome =>
  '/* FILE COPIATO DA LOGICA LAB (shared/js/' + nome + '): non modificarlo qui.\n' +
  '   Per cambiarlo, modifica l\'originale in Logica Lab e poi esegui «node tools/sync-core.js». */\n';

if (!fs.existsSync(dest)) { console.error('Cartella non trovata: ' + dest); process.exit(2); }
let diversi = 0;
NUCLEO.forEach(function (nome) {
  const voluto = intestazione(nome) + fs.readFileSync(path.join(src, nome), 'utf8');
  const file = path.join(out, nome);
  const attuale = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (attuale === voluto) { console.log('uguale   ' + nome); return; }
  diversi++;
  if (check) { console.log('DIVERSO  ' + nome + (attuale === null ? ' (manca)' : '')); return; }
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(file, voluto);
  console.log('copiato  ' + nome);
});
if (check && diversi) { console.log(diversi + ' file da sincronizzare: esegui «node tools/sync-core.js».'); process.exit(1); }
console.log(check ? 'Nucleo sincronizzato.' : 'Fatto.');
