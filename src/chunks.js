// Prozedurale Chunks mit garantierter Schaffbarkeit.
// Idee: Es gibt eine "Pfadspur", die pro Zeile höchstens eine Spur weiterwandert.
// Alle Hindernisse einer Zeile liegen auf den anderen Spuren (oder es ist eine
// Balken-Reihe, unter der man überall durchrutscht). Käfer sitzen auf der Pfadspur
// und werden bekämpft; die Zeilen davor/danach bleiben frei.
import { CHUNK, LUEFTER, BAUTEIL_GEWICHTE, DAILY_REGELN, GAME } from './config.js';
import { mulberry32, chunkSeed, rngInt, rngChoice, shuffle, pickWeighted, clamp } from './rng.js';

export function istLuefterAktiv(phase, zeit) {
  const t = ((zeit + phase) % LUEFTER.periode + LUEFTER.periode) % LUEFTER.periode;
  return t < LUEFTER.an;
}

export function schwierigkeitFuer(startDist) {
  return clamp((startDist - 50) / 1500, 0, 1);
}

// Alle Spuren, die ein Hindernis belegt (Balken können 1–3 Spuren breit sein).
export function belegteSpuren(hindernis) {
  if (hindernis.typ === 'balken' && hindernis.span > 1) {
    return Array.from({ length: hindernis.span }, (_, i) => hindernis.lane + i);
  }
  return [hindernis.lane];
}

function waehleTyp(rng, index, diff) {
  if (index === 0) return rngChoice(rng, ['kabel', 'sockel', 'wolke']);
  if (index === 1) return rngChoice(rng, ['kabel', 'sockel', 'wolke', 'balken']);
  const r = rng();
  if (r < 0.22) return 'balken';
  if (r < 0.48) return rng() < 0.5 ? 'kabel' : 'sockel';
  if (r < 0.72) return 'wolke';
  if (r < 0.87) return diff > 0.1 ? 'datenstrom' : 'wolke';
  return diff > 0.04 ? 'fan' : 'kabel';
}

export function generiereChunk({ index, seed, startDist, thema = 'kaltstart', regel = null, ruhig = false, startSpur = 1 }) {
  const r = regel || {};
  const rng = mulberry32(chunkSeed(seed, index));
  const diff = schwierigkeitFuer(startDist);
  const rows = [];

  // 1) Käfer-Zeilen vorab wählen (nie benachbart, damit vorher/nachher Luft ist).
  const kaeferZeilen = new Map(); // Zeilenindex -> Anzahl Käfer (immer 1)
  if (!ruhig && index >= 2) {
    const chance = clamp((0.2 + 0.34 * diff) * (r.kaefer || 1), 0, 0.94);
    if (rng() < chance) {
      // Nur Zeilen 1–4: so liegen zwei Käfer (auch über Chunk-Grenzen) mindestens
      // drei Zeilen = 14,4 m auseinander. Das reicht für die Angriffs-Abklingzeit.
      const a = rngInt(rng, 1, 4);
      kaeferZeilen.set(a, 1);
      if (a === 1 || a === 4) {
        const zweiteChance = clamp(0.12 + 0.25 * diff, 0, 0.45) * (r.kaefer ? 1.25 : 1);
        if (rng() < zweiteChance) kaeferZeilen.set(a === 1 ? 4 : 1, 1);
      }
    }
  }
  const gesperrteZeilen = new Set();
  for (const z of kaeferZeilen.keys()) {
    gesperrteZeilen.add(z);
    if (z - 1 >= 0) gesperrteZeilen.add(z - 1);
    if (z + 1 < CHUNK.zeilen) gesperrteZeilen.add(z + 1);
  }

  // 2) Zeilen bauen. pfadSpur ist die garantierte sichere Spur.
  // Der Aufrufer reicht die End-Spur des vorherigen Chunks als startSpur weiter,
  // damit der sichere Weg auch über Chunk-Grenzen ohne Zwei-Spur-Sprünge bleibt.
  let pfadSpur = clamp(startSpur, 0, 2);
  let letzteWarBalkenReihe = false;
  let pickupSpur = null;

  for (let i = 0; i < CHUNK.zeilen; i++) {
    const localDist = CHUNK.ersteZeile + i * CHUNK.zeilenAbstand;
    const row = {
      spalte: i,
      localDist,
      typ: 'frei',
      obstacles: [],
      bugs: [],
      pickups: [],
      fullBar: false,
      safeLanes: [0, 1, 2],
      pfadSpur,
    };

    if (kaeferZeilen.has(i)) {
      // Käfer sitzt auf einer Spur, die höchstens eine Spur von der Pfadspur entfernt ist.
      const moeglich = [0, 1, 2].filter((l) => Math.abs(l - pfadSpur) <= 1);
      const lane = rngChoice(rng, moeglich);
      row.bugs.push({ lane });
      row.safeLanes = [0, 1, 2].filter((l) => l !== lane);
      row.pfadSpur = lane;
      row.typ = 'kaefer';
      pfadSpur = lane;
      letzteWarBalkenReihe = false;
    } else if (ruhig || gesperrteZeilen.has(i) || (index === 0 && i < 4)) {
      // Freie Zeile: alle Spuren sicher. Die ersten vier Zeilen des ersten Chunks
      // sind immer frei, damit jeder Lauf entspannt beginnt.
      row.safeLanes = [0, 1, 2];
      row.pfadSpur = pfadSpur;
      row.typ = 'frei';
      letzteWarBalkenReihe = false;
    } else if (
      index >= 3 &&
      !letzteWarBalkenReihe &&
      !gesperrteZeilen.has(i + 1) &&
      rng() < 0.11 + 0.14 * diff
    ) {
      // Balken-Reihe über alle drei Spuren: einmal rutschen.
      row.obstacles.push({ lane: 0, typ: 'balken', span: 3, spalte: i });
      row.fullBar = true;
      row.safeLanes = [];
      row.typ = 'balken-reihe';
      row.pfadSpur = pfadSpur;
      letzteWarBalkenReihe = true;
    } else {
      letzteWarBalkenReihe = false;
      // Pfadspur wandert um höchstens eine Spur.
      const schritt = rngChoice(rng, [-1, 0, 0, 1]);
      const ziel = clamp(pfadSpur + schritt, 0, 2);
      const andere = [0, 1, 2].filter((l) => l !== ziel);

      const pZwei = index === 0 ? 0 : index === 1 ? 0.22 : clamp(0.28 + 0.5 * diff, 0.28, 0.82);
      let k = rng() < pZwei ? 2 : 1;

      // Doppelter Balken über die beiden anderen Spuren (nur wenn sie benachbart sind).
      const doppelBalkenMoeglich = k === 2 && ziel !== 1 && index >= 2;
      if (doppelBalkenMoeglich && rng() < 0.16 + 0.14 * diff) {
        const lane = ziel === 0 ? 1 : 0;
        row.obstacles.push({ lane, typ: 'balken', span: 2, spalte: i });
        row.typ = 'doppelbalken';
      } else {
        if (index === 0) k = 1;
        const lanes = shuffle(rng, andere).slice(0, k);
        for (const lane of lanes) {
          const typ = waehleTyp(rng, index, diff);
          const o = { lane, typ, span: 1, spalte: i };
          if (typ === 'fan') o.phase = rng() * LUEFTER.periode;
          if (typ === 'datenstrom') o.phase = rng() * 3;
          row.obstacles.push(o);
        }
        row.typ = k === 2 ? 'doppelt' : 'einfach';
      }

      const belegt = new Set(row.obstacles.flatMap(belegteSpuren));
      row.safeLanes = [0, 1, 2].filter((l) => !belegt.has(l));
      // Sicherheitsnetz: Die Pfadspur muss frei sein.
      if (!row.safeLanes.includes(ziel)) row.safeLanes.push(ziel);
      row.pfadSpur = ziel;
      pfadSpur = ziel;
    }

    // 3) Bauteile: bevorzugt auf der sicheren Pfadspur.
    if (!row.fullBar && row.bugs.length === 0 && row.safeLanes.length > 0) {
      let chance;
      if (index === 0 && i < 4) chance = 0.95;
      else if (row.typ === 'frei') chance = 0.36;
      else chance = 0.22;
      if (rng() < chance) {
        let lane;
        if (pickupSpur !== null && row.safeLanes.includes(pickupSpur) && rng() < 0.62) lane = pickupSpur;
        else if (row.safeLanes.includes(row.pfadSpur) && rng() < 0.7) lane = row.pfadSpur;
        else lane = rngChoice(rng, row.safeLanes);
        pickupSpur = lane;
        const gewichte = r.ramflut ? DAILY_REGELN.ramflut.gewichte : BAUTEIL_GEWICHTE;
        row.pickups.push({ lane, typ: pickWeighted(rng, gewichte), y: 1.05 });
      }
    }

    rows.push(row);
  }

  return {
    index,
    seed: chunkSeed(seed, index),
    startDist,
    laenge: CHUNK.laenge,
    thema,
    schwierigkeit: diff,
    rows,
    anzahlKaefer: rows.reduce((s, rw) => s + rw.bugs.length, 0),
    anzahlBalkenReihen: rows.filter((rw) => rw.fullBar).length,
    endPfadSpur: pfadSpur,
  };
}

// Prüft die Struktur eines einzelnen Chunks (ohne Spurenwechsel-Timing).
export function pruefeChunkStruktur(chunk) {
  const fehler = [];
  if (!chunk || !Array.isArray(chunk.rows)) return ['Chunk hat keine Zeilen'];
  for (const row of chunk.rows) {
    const belegt = new Set(row.obstacles.flatMap(belegteSpuren));
    if (row.fullBar) {
      if (row.obstacles.length !== 1 || row.obstacles[0].typ !== 'balken' || row.obstacles[0].span !== 3) {
        fehler.push(`Zeile ${row.spalte}: Balken-Reihe ist nicht durchgehend`);
      }
      if (row.bugs.length) fehler.push(`Zeile ${row.spalte}: Käfer in Balken-Reihe`);
    } else if (row.bugs.length > 0) {
      if (row.bugs.length !== 1) fehler.push(`Zeile ${row.spalte}: mehr als ein Käfer`);
      if (row.obstacles.length) fehler.push(`Zeile ${row.spalte}: Hindernis und Käfer gemischt`);
      const kaeferSpur = row.bugs[0].lane;
      for (const l of row.safeLanes) if (l === kaeferSpur) fehler.push(`Zeile ${row.spalte}: Käferspur als sicher markiert`);
    } else {
      const erwartet = [0, 1, 2].filter((l) => !belegt.has(l));
      if (erwartet.length === 0) fehler.push(`Zeile ${row.spalte}: keine freie Ausweichspur`);
      if (row.safeLanes.length === 0) fehler.push(`Zeile ${row.spalte}: safeLanes leer`);
      for (const l of row.safeLanes) if (belegt.has(l)) fehler.push(`Zeile ${row.spalte}: sichere Spur ${l} ist belegt`);
    }
  }
  return fehler;
}

// Headless-Bot: prüft eine ganze Chunk-Kette mit Spurenwechsel-Timing bei Höchsttempo.
// Zustand = Menge der Spuren, auf denen man nach der letzten Zeile stehen kann.
// Aktionen: Spur wechseln, unter Balken-Reihen rutschen, Käfer auf ihrer Spur angreifen,
// Hindernissen ausweichen. Springen/Rutschen einzelner Hindernisse ist nicht nötig,
// weil die sicheren Spuren komplett frei sind – der Bot beweist also einen Weg
// ganz ohne Treffer.
export const BOT = Object.freeze({ maxTempo: 35, spurZeit: 0.105, spielraum: 0.005 });

export function pruefeChunkKette(chunks, optionen = {}) {
  const maxTempo = optionen.maxTempo ?? BOT.maxTempo;
  const spurZeit = optionen.spurZeit ?? BOT.spurZeit;
  const spielraum = optionen.spielraum ?? BOT.spielraum;
  const fehler = [];
  let erreichbar = new Set([0, 1, 2]);
  let letzteDist = 0;
  let letzterKaeferAbstand = -Infinity;

  for (const chunk of chunks) {
    for (const f of pruefeChunkStruktur(chunk)) fehler.push(`Chunk ${chunk.index}: ${f}`);
    for (const row of chunk.rows) {
      const dist = chunk.startDist + row.localDist;
      const dt = (dist - letzteDist) / maxTempo;
      const wechselbar = new Set();
      for (const von of erreichbar) {
        for (let nach = 0; nach < 3; nach++) {
          if (dt + 1e-9 >= Math.abs(nach - von) * spurZeit + spielraum) wechselbar.add(nach);
        }
      }

      let danach;
      if (row.fullBar) {
        danach = new Set(wechselbar); // rutschen, Spur darf dabei wechseln
      } else if (row.bugs.length > 0) {
        const kaeferSpur = row.bugs[0].lane;
        // Angriff: Käfer brauchen Abstand > Abklingzeit; durch freie Nachbarzeilen gegeben.
        const angriffMoeglich = dist - letzterKaeferAbstand >= maxTempo * GAME.angriffAbklingzeit + 0.2;
        danach = angriffMoeglich && wechselbar.has(kaeferSpur) ? new Set([kaeferSpur]) : new Set();
        if (danach.size) letzterKaeferAbstand = dist;
      } else {
        danach = new Set([...wechselbar].filter((l) => row.safeLanes.includes(l)));
      }

      if (danach.size === 0) {
        fehler.push(
          `Chunk ${chunk.index}, Zeile ${row.spalte} (${dist.toFixed(1)} m): keine erreichbare sichere Spur ` +
            `(vorher: ${[...erreichbar].join(',') || 'keine'}, sicher: ${row.safeLanes.join(',') || 'Balken'})`,
        );
        danach = new Set(row.safeLanes.length ? row.safeLanes : [0, 1, 2]);
      }
      erreichbar = danach;
      letzteDist = dist;
    }
  }
  return { ok: fehler.length === 0, fehler, endSpuren: [...erreichbar] };
}
