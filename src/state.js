// Spielstand, Missionen, Tages-Challenge, Computer-Ausbau und dauerhafte Upgrades.
// Reine Logik ohne DOM – dadurch auch in Node testbar.
import { GAME, BAUTEILE, PC_STUFEN, DAILY_IDS, DAILY_REGELN, DAILY_ZIEL_SEKUNDEN } from './config.js';
import { ALLE_TEILE, START_FREI, standardAusruestung, getTeil, istTeilFrei } from './parts.js';
import { hashString, mulberry32, dateKey, clamp } from './rng.js';

const LAGER_START = { ram: 1, cpu: 1, gpu: 0, ssd: 1, cooler: 1, fan: 1 }; // kleines Startpaket
const VERBAUT_START = { ram: 0, cpu: 0, gpu: 0, ssd: 0, cooler: 0, fan: 0 };

export function standardState() {
  return {
    version: 1,
    ausgeruestet: standardAusruestung(),
    farben: { primaer: '#E8752E', sekundaer: '#3BA79A' },
    freigeschaltet: [...START_FREI],
    lager: { ...LAGER_START },
    pc: { gebaut: 0, verbaut: { ...VERBAUT_START } },
    statistik: {
      laeufe: 0,
      gesamtStrecke: 0,
      bestPunkte: 0,
      bestStrecke: 0,
      besteZeit: 0,
      gesammelt: 0,
      ramGesamt: 0,
      kafer: 0,
      bosse: 0,
    },
    missionen: { abgeholt: [] },
    tages: { erledigt: {}, rekord: {} },
    einstellungen: { ton: true, vibration: true },
  };
}

function zahl(v, fallback = 0) {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback;
}

function objekt(v) {
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}

// Robustes Zusammenführen: fehlende Felder kommen aus dem Standard, Unbekanntes fliegt raus.
export function normalisiereState(roh) {
  const basis = standardState();
  const r = objekt(roh);
  const s = basis;

  const farben = objekt(r.farben);
  if (typeof farben.primaer === 'string') s.farben.primaer = farben.primaer;
  if (typeof farben.sekundaer === 'string') s.farben.sekundaer = farben.sekundaer;

  const frei = Array.isArray(r.freigeschaltet) ? r.freigeschaltet : [];
  s.freigeschaltet = [...new Set([...START_FREI, ...frei.filter((id) => {
    const t = getTeil(id);
    return t && !t.base && !START_FREI.includes(id);
  })])];

  const aus = objekt(r.ausgeruestet);
  s.ausgeruestet = standardAusruestung();
  for (const key of Object.keys(s.ausgeruestet)) {
    const id = aus[key];
    if (typeof id === 'string') {
      const t = getTeil(id);
      if (t && t.slot === key && istTeilFrei(id, s.freigeschaltet)) s.ausgeruestet[key] = id;
    }
  }
  // Standard-Beine sind Federbeine, falls nichts anderes gültig ist.
  if (s.ausgeruestet.beine === 'beine_kurz' && !('beine' in aus)) s.ausgeruestet.beine = 'beine_feder';

  const lager = objekt(r.lager);
  for (const id of BAUTEILE) s.lager[id] = Math.floor(zahl(lager[id], basis.lager[id]));

  const pc = objekt(r.pc);
  s.pc.gebaut = clamp(Math.floor(zahl(pc.gebaut, 0)), 0, PC_STUFEN.length);
  const verbaut = objekt(pc.verbaut);
  for (const id of BAUTEILE) s.pc.verbaut[id] = Math.floor(zahl(verbaut[id], 0));

  const stat = objekt(r.statistik);
  for (const key of Object.keys(s.statistik)) s.statistik[key] = zahl(stat[key], 0);

  const mis = objekt(r.missionen);
  s.missionen.abgeholt = Array.isArray(mis.abgeholt) ? [...new Set(mis.abgeholt.filter((x) => typeof x === 'string'))] : [];

  const tag = objekt(r.tages);
  s.tages.erledigt = {};
  for (const [k, v] of Object.entries(objekt(tag.erledigt))) if (v) s.tages.erledigt[k] = true;
  s.tages.rekord = {};
  for (const [k, v] of Object.entries(objekt(tag.rekord))) {
    const o = objekt(v);
    s.tages.rekord[k] = { punkte: Math.floor(zahl(o.punkte, 0)), zeit: zahl(o.zeit, 0), erledigt: !!o.erledigt };
  }

  const ein = objekt(r.einstellungen);
  s.einstellungen.ton = ein.ton !== false;
  s.einstellungen.vibration = ein.vibration !== false;
  return s;
}

export function ladeState(speicher = globalThis.localStorage) {
  try {
    const roh = speicher?.getItem(GAME.speicherSchluessel);
    if (!roh) return standardState();
    return normalisiereState(JSON.parse(roh));
  } catch (err) {
    console.warn('Spielstand konnte nicht gelesen werden, starte neu.', err);
    return standardState();
  }
}

export function speichereState(state, speicher = globalThis.localStorage) {
  try {
    speicher?.setItem(GAME.speicherSchluessel, JSON.stringify(state));
    return true;
  } catch (err) {
    console.warn('Spielstand konnte nicht gespeichert werden.', err);
    return false;
  }
}

// ---------- Missionen ----------
export const MISSIONEN = Object.freeze([
  { id: 'erster_lauf', ziel: { typ: 'laeufe', n: 1 }, belohnung: { bauteile: { ram: 2 } } },
  { id: 'sammler', ziel: { typ: 'ramGesamt', n: 20 }, belohnung: { teil: 'kopf_visor' } },
  { id: 'ausdauer', ziel: { typ: 'besteZeit', n: 180 }, belohnung: { teil: 'ruecken_schild' } },
  { id: 'kaeferjagd', ziel: { typ: 'kafer', n: 5 }, belohnung: { teil: 'ruecken_propeller' } },
  { id: 'schrott', ziel: { typ: 'gesammelt', n: 25 }, belohnung: { teil: 'arme_hammer' } },
  { id: 'pixeljaeger', ziel: { typ: 'bosse', n: 2 }, belohnung: { teil: 'kopf_roehre' } },
  { id: 'tempo', ziel: { typ: 'bestStrecke', n: 800 }, belohnung: { teil: 'beine_schienen', bauteile: { ram: 3 } } },
  { id: 'schrauber', ziel: { typ: 'pcs', n: 1 }, belohnung: { teil: 'koerper_akku' } },
  { id: 'profi', ziel: { typ: 'bestPunkte', n: 12000 }, belohnung: { teil: 'koerper_chip' } },
  { id: 'tagesheld', ziel: { typ: 'tagesChallenges', n: 1 }, belohnung: { teil: 'antenne_ohren', bauteile: { ssd: 1 } } },
  { id: 'grosswild', ziel: { typ: 'bosse', n: 5 }, belohnung: { teil: 'antenne_blitz' } },
]);

export function missionWert(state, typ) {
  if (typ === 'pcs') return state.pc.gebaut;
  if (typ === 'tagesChallenges') return Object.keys(state.tages.erledigt).length;
  return state.statistik[typ] || 0;
}

export function missionFortschritt(state, mission) {
  const wert = missionWert(state, mission.ziel.typ);
  return { wert: Math.min(wert, mission.ziel.n), roh: wert, ziel: mission.ziel.n, anteil: clamp(wert / mission.ziel.n, 0, 1) };
}

export function missionFertig(state, mission) {
  return missionWert(state, mission.ziel.typ) >= mission.ziel.n;
}

export function missionAbgeholt(state, id) {
  return state.missionen.abgeholt.includes(id);
}

export function missionAbholbar(state, mission) {
  return missionFertig(state, mission) && !missionAbgeholt(state, mission.id);
}

export function offeneMissionen(state) {
  return MISSIONEN.filter((m) => missionAbholbar(state, m)).length;
}

// Belohnung gutschreiben. Gibt zurück, was tatsächlich neu dazukam.
export function missionAbholen(state, id) {
  const mission = MISSIONEN.find((m) => m.id === id);
  if (!mission) return { ok: false, grund: 'unbekannt' };
  if (missionAbgeholt(state, id)) return { ok: false, grund: 'schon' };
  if (!missionFertig(state, mission)) return { ok: false, grund: 'offen' };

  const neu = { teil: null, bauteile: {} };
  const b = mission.belohnung;
  if (b.teil) {
    const t = getTeil(b.teil);
    if (t && !istTeilFrei(b.teil, state.freigeschaltet)) {
      state.freigeschaltet.push(b.teil);
      neu.teil = b.teil;
    }
  }
  if (b.bauteile) {
    for (const [key, n] of Object.entries(b.bauteile)) {
      if (BAUTEILE.includes(key) && n > 0) {
        state.lager[key] += n;
        neu.bauteile[key] = (neu.bauteile[key] || 0) + n;
      }
    }
  }
  state.missionen.abgeholt.push(id);
  return { ok: true, mission, neu };
}

// ---------- Tages-Challenge ----------
// Deterministisch aus dem lokalen Datum: gleiches Datum => gleiche Regel, gleicher Seed.
export function tagesInfo(datum = new Date()) {
  const key = dateKey(datum);
  const seed = hashString(`bitflitzer-daily-v1:${key}`) >>> 0;
  const rng = mulberry32(seed);
  const idx = Math.floor(rng() * DAILY_IDS.length);
  const modifier = DAILY_IDS[idx];
  return { key, seed, modifier, regel: DAILY_REGELN[modifier], ziel: DAILY_ZIEL_SEKUNDEN };
}

export function tagesEintrag(state, info) {
  const e = state.tages.rekord[info.key];
  return {
    erledigt: !!state.tages.erledigt[info.key],
    punkte: e?.punkte || 0,
    zeit: e?.zeit || 0,
    versuche: 0,
  };
}

// ---------- Computer / Upgrades ----------
export function naechstePCStufe(state) {
  if (state.pc.gebaut >= PC_STUFEN.length) return null;
  const stufe = PC_STUFEN[state.pc.gebaut];
  return { ...stufe, nummer: state.pc.gebaut + 1 };
}

export function pcBauenMoeglich(state, stufe = naechstePCStufe(state)) {
  if (!stufe) return false;
  return BAUTEILE.every((id) => state.lager[id] >= (stufe.kosten[id] || 0));
}

export function pcBauen(state) {
  const stufe = naechstePCStufe(state);
  if (!stufe) return { ok: false, grund: 'max' };
  if (!pcBauenMoeglich(state, stufe)) return { ok: false, grund: 'teile' };
  for (const id of BAUTEILE) {
    const k = stufe.kosten[id] || 0;
    state.lager[id] -= k;
    state.pc.verbaut[id] += k;
  }
  state.pc.gebaut += 1;
  return { ok: true, stufe: stufe.id, nummer: stufe.nummer };
}

export function lagerGesamt(state) {
  return BAUTEILE.reduce((sum, id) => sum + state.lager[id], 0);
}

// Alle dauerhaften Werte aus Ausrüstung + verbauten PC-Teilen.
export function upgrades(state, regel = {}) {
  const eq = state.ausgeruestet;
  const v = state.pc.verbaut;
  const faehig = (slot, id) => eq[slot] === id;

  const hatGreif = faehig('arme', 'arme_greif');
  const hatHammer = faehig('arme', 'arme_hammer');
  const hatFeder = faehig('beine', 'beine_feder');
  const hatSchienen = faehig('beine', 'beine_schienen');
  const hatAkku = faehig('koerper', 'koerper_akku');
  const hatBlitz = faehig('antenne', 'antenne_blitz');
  const hatSchild = faehig('ruecken', 'ruecken_schild');
  const hatPropeller = faehig('ruecken', 'ruecken_propeller');

  const herzenBasis = GAME.startHerzen + Math.min(GAME.maxHerzen - GAME.startHerzen, Math.floor(v.ram / 6));
  const maxHerzen = regel.herzen ?? herzenBasis;

  let startBoostZeit = v.ssd > 0 ? 4.5 + 1.4 * Math.min(v.ssd, 5) : 0;
  let startBoostTempo = v.ssd > 0 ? 1.2 + 0.5 * Math.min(v.ssd, 5) : 0;
  if (hatAkku) {
    startBoostZeit += 1.5;
    if (startBoostTempo === 0) startBoostTempo = 0.8;
  }
  const magnet = GAME.magnetBasis + 0.6 * v.gpu + (hatGreif ? 2.0 : 0);
  const magnetSpuren = magnet >= 4.5 ? 2 : magnet >= 2.2 ? 1 : 0;

  const kuehlung = Math.max(0.3, 1 - 0.12 * v.cooler) * (regel.hitze || 1);
  const punkteBonus = Math.min(1.2, 0.05 * v.cpu + 0.08 * v.gpu + (hatBlitz ? 0.1 : 0));

  return {
    maxHerzen,
    herzenBasis,
    jumpFaktor: hatFeder ? Math.sqrt(1.25) : 1,
    slideDauer: GAME.rutschDauer + (hatSchienen ? 0.2 : 0),
    schild: hatSchild,
    doppelsprung: hatPropeller || v.fan >= 1,
    doppelsprungQuelle: hatPropeller ? 'propeller' : v.fan >= 1 ? 'luefter' : null,
    magnet,
    magnetSpuren,
    angriffReichweite: GAME.angriffReichweite + (hatHammer ? 2.0 : 0),
    angriffAbklingzeit: GAME.angriffAbklingzeit,
    kaferPunkte: hatHammer ? 1.5 : 1,
    punkteFaktor: 1 + punkteBonus,
    punkteBonus,
    hitzeFaktor: kuehlung,
    startBoostZeit,
    startBoostTempo,
    ramHerzen: Math.min(3, Math.floor(v.ram / 6)),
  };
}

// ---------- Lauf abschließen ----------
export function laufAbschliessen(state, lauf) {
  const regel = lauf.modus === 'tages' ? lauf.daily?.regel || {} : {};
  const faktor = regel.teileFaktor || 1;

  // Gefundene + Bonus-Bauteile zusammenrechnen.
  const teile = {};
  for (const id of BAUTEILE) {
    let n = (lauf.gefunden?.[id] || 0) + (lauf.bonus?.[id] || 0);
    if (faktor > 1 && n > 0) n = Math.max(1, Math.round(n * faktor));
    teile[id] = n;
    state.lager[id] += n;
  }
  const teileSumme = BAUTEILE.reduce((s, id) => s + teile[id], 0);

  const st = state.statistik;
  const neuerRekord = lauf.punkte > st.bestPunkte;
  const alterRekord = st.bestPunkte;
  st.laeufe += 1;
  st.gesamtStrecke += lauf.strecke;
  st.bestPunkte = Math.max(st.bestPunkte, lauf.punkte);
  st.bestStrecke = Math.max(st.bestStrecke, lauf.strecke);
  st.besteZeit = Math.max(st.besteZeit, lauf.zeit);
  st.gesammelt += teileSumme;
  st.ramGesamt += teile.ram;
  st.kafer += lauf.kafer;
  st.bosse += lauf.bosse;

  const ergebnis = { teile, teileSumme, neuerRekord, alterRekord, tages: null };
  if (lauf.modus === 'tages' && lauf.daily) {
    const info = lauf.daily;
    const alt = state.tages.rekord[info.key];
    const geschafft = lauf.zeit >= info.ziel;
    const neuErledigt = geschafft && !state.tages.erledigt[info.key];
    if (geschafft) state.tages.erledigt[info.key] = true;
    const neuerTagesRekord = !alt || lauf.punkte > alt.punkte;
    state.tages.rekord[info.key] = {
      punkte: Math.max(alt?.punkte || 0, lauf.punkte),
      zeit: Math.max(alt?.zeit || 0, lauf.zeit),
      erledigt: !!(alt?.erledigt || geschafft),
    };
    ergebnis.tages = { geschafft, neuErledigt, neuerRekord: neuerTagesRekord, rekord: state.tages.rekord[info.key] };
  }
  ergebnis.missionenAbholbar = offeneMissionen(state);
  return ergebnis;
}

export { ALLE_TEILE };
