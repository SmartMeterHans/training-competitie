/* Controleert of de kitkopie in deze app ongewijzigd is (gemaakt met hans-kit tools/naar-app.js).
   Gebruik in de app:  node kit/controleer.js     (exitcode 1 bij een afwijking)
   Wijzigen? Niet hier: pas de kit aan en kopieer opnieuw. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const map = __dirname, info = JSON.parse(fs.readFileSync(path.join(map, 'KIT-VERSIE.json'), 'utf8'));
const fout = [];
for (const [f, h] of Object.entries(info.bestanden)) {
  const p = path.join(map, f);
  if (!fs.existsSync(p)) { fout.push(f + ' ontbreekt'); continue; }
  if (crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex') !== h) fout.push(f + ' is gewijzigd');
}
if (fout.length) { console.error('Kitkopie wijkt af van hans-kit v' + info.versie + ': ' + fout.join(', ') + '. Wijzig de kit en kopieer opnieuw.'); process.exit(1); }
console.log('Kitkopie ongewijzigd: hans-kit v' + info.versie + ' (' + info.commit + '), ' + Object.keys(info.bestanden).length + ' bestanden.');
