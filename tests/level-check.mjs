// Headless-Prüfung: erzeugt viele Chunk-Ketten (auch mit Tages-Regeln) und lässt den Bot
// beweisen, dass mindestens eine Spur ohne Treffer durchspielbar ist.
import { generiereChunk, pruefeChunkKette, pruefeChunkStruktur, BOT } from '../src/chunks.js';
import { ETAGEN, DAILY_IDS, DAILY_REGELN, CHUNK } from '../src/config.js';
import { mulberry32, hashString, dateKey } from '../src/rng.js';

let geprueft = 0;
let zeilen = 0;
let kaefer = 0;
let balkenReihen = 0;
const fehler = [];

function baueKette(seed, anzahl, regel, ruhigAb = -1) {
  const rng = mulberry32(hashString('thema:' + seed));
  const chunks = [];
  let etage = 0;
  let startSpur = 1;
  for (let i = 0; i < anzahl; i++) {
    if (i > 0 && i % 19 === 0) etage++;
    const chunk = generiereChunk({
      index: i,
      seed,
      startDist: i * CHUNK.laenge,
      thema: ETAGEN[etage % ETAGEN.length],
      regel,
      ruhig: ruhigAb >= 0 && i >= ruhigAb && i <= ruhigAb + 4,
      startSpur,
    });
    startSpur = chunk.endPfadSpur;
    chunks.push(chunk);
  }
  return chunks;
}

function pruefe(name, chunks) {
  geprueft++;
  const kettenFehler = pruefeChunkKette(chunks);
  if (!kettenFehler.ok) fehler.push({ name, details: kettenFehler.fehler.slice(0, 5) });
  for (const c of chunks) {
    for (const f of pruefeChunkStruktur(c)) fehler.push({ name: `${name} Chunk ${c.index}`, details: [f] });
    for (const row of c.rows) {
      zeilen++;
      kaefer += row.bugs.length;
      if (row.fullBar) balkenReihen++;
    }
  }
}

// 1) Normale Läufe: 30 Seeds × 260 Chunks (über 8 km, alle Etagen, steigende Schwierigkeit)
for (let s = 1; s <= 30; s++) {
  pruefe(`seed-${s}`, baueKette((s * 2654435761) >>> 0, 260, null));
}

// 2) Jede Tages-Regel über je 8 Seeds × 120 Chunks, inklusive ruhiger Boss-Fenster
for (const id of DAILY_IDS) {
  for (let s = 1; s <= 8; s++) {
    const seed = hashString(`daily-${id}-${s}`) >>> 0;
    pruefe(`daily-${id}-${s}`, baueKette(seed, 120, DAILY_REGELN[id], 40));
  }
}

// 3) 70 aufeinanderfolgende Tage: Regeln deterministisch aus dem Datum
const tagRegeln = new Set();
const start = new Date(2026, 11, 29);
for (let d = 0; d < 70; d++) {
  const datum = new Date(start.getFullYear(), start.getMonth(), start.getDate() + d);
  const key = dateKey(datum);
  const seed = hashString(`bitflitzer-daily-v1:${key}`) >>> 0;
  const rng = mulberry32(seed);
  const mod = DAILY_IDS[Math.floor(rng() * DAILY_IDS.length)];
  tagRegeln.add(mod);
  pruefe(`tag-${key}-${mod}`, baueKette(seed, 60, DAILY_REGELN[mod]));
  // Deterministisch: gleicher Tag => gleicher erster Chunk
  const a = JSON.stringify(generiereChunk({ index: 3, seed, startDist: 96, thema: 'glutkern' }));
  const b = JSON.stringify(generiereChunk({ index: 3, seed, startDist: 96, thema: 'glutkern' }));
  if (a !== b) fehler.push({ name: `tag-${key}`, details: ['Chunk nicht deterministisch'] });
}

// 4) Bot mit schwächerem Timing (falls jemand das Tempo stark erhöht)
for (let s = 1; s <= 5; s++) {
  const chunks = baueKette(1234 + s, 180, null);
  const streng = pruefeChunkKette(chunks, { maxTempo: BOT.maxTempo + 6 });
  if (!streng.ok) fehler.push({ name: `streng-${s}`, details: streng.fehler.slice(0, 3) });
}

if (!fehler.length) {
  console.log(`OK: ${geprueft} Chunk-Ketten geprüft (${zeilen} Zeilen, ${kaefer} Käfer, ${balkenReihen} Balken-Reihen).`);
  console.log(`Bot: ${BOT.maxTempo} m/s Höchsttempo, 0,105 s pro Spurwechsel – überall sichere Spur gefunden.`);
  console.log(`Tages-Regeln in 70 Tagen: ${[...tagRegeln].join(', ')}`);
  process.exit(0);
} else {
  console.error(`FEHLER: ${fehler.length} Probleme`);
  for (const f of fehler.slice(0, 20)) console.error(f.name, '→', f.details.join(' | '));
  process.exit(1);
}
