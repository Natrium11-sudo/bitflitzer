// Teile-Katalog für den Funke. 6 Kategorien mit je 3 Varianten.
// Basis-Varianten (base: true) sind immer verfügbar. Zwei Spezialteile sind von Anfang an frei,
// alle weiteren werden über Missionen freigeschaltet.
export const TEIL_KATEGORIEN = Object.freeze([
  {
    id: 'koerper',
    slot: 'koerper',
    varianten: [
      { id: 'koerper_klotz', base: true },
      { id: 'koerper_akku', faehigkeit: 'akku' },
      { id: 'koerper_chip', faehigkeit: null },
    ],
  },
  {
    id: 'kopf',
    slot: 'kopf',
    varianten: [
      { id: 'kopf_lampe', base: true },
      { id: 'kopf_visor', faehigkeit: null },
      { id: 'kopf_roehre', faehigkeit: null },
    ],
  },
  {
    id: 'arme',
    slot: 'arme',
    varianten: [
      { id: 'arme_stummel', base: true },
      { id: 'arme_greif', faehigkeit: 'magnet' },
      { id: 'arme_hammer', faehigkeit: 'hammer' },
    ],
  },
  {
    id: 'beine',
    slot: 'beine',
    varianten: [
      { id: 'beine_kurz', base: true },
      { id: 'beine_feder', faehigkeit: 'feder' },
      { id: 'beine_schienen', faehigkeit: 'schienen' },
    ],
  },
  {
    id: 'antenne',
    slot: 'antenne',
    varianten: [
      { id: 'antenne_funk', base: true },
      { id: 'antenne_ohren', faehigkeit: null },
      { id: 'antenne_blitz', faehigkeit: null },
    ],
  },
  {
    id: 'ruecken',
    slot: 'ruecken',
    varianten: [
      { id: 'ruecken_pack', base: true },
      { id: 'ruecken_schild', faehigkeit: 'schild' },
      { id: 'ruecken_propeller', faehigkeit: 'propeller' },
    ],
  },
]);

export const START_FREI = Object.freeze(['arme_greif', 'beine_feder']);

export const ALLE_TEILE = Object.freeze(
  TEIL_KATEGORIEN.flatMap((k) => k.varianten.map((v) => ({ ...v, kategorie: k.id, slot: k.slot }))),
);

const TEIL_MAP = new Map(ALLE_TEILE.map((t) => [t.id, t]));

export function getTeil(id) {
  return TEIL_MAP.get(id) || null;
}

export function istTeilFrei(teilId, freigeschaltet) {
  const t = TEIL_MAP.get(teilId);
  if (!t) return false;
  if (t.base) return true;
  if (START_FREI.includes(teilId)) return true;
  return Array.isArray(freigeschaltet) && freigeschaltet.includes(teilId);
}

// Alle aktuell verfügbaren Varianten einer Kategorie.
export function verfuegbareVarianten(kategorieId, freigeschaltet) {
  const k = TEIL_KATEGORIEN.find((x) => x.id === kategorieId);
  if (!k) return [];
  return k.varianten.filter((v) => istTeilFrei(v.id, freigeschaltet));
}

export function standardAusruestung() {
  return {
    koerper: 'koerper_klotz',
    kopf: 'kopf_lampe',
    arme: 'arme_stummel',
    beine: 'beine_feder',
    antenne: 'antenne_funk',
    ruecken: 'ruecken_pack',
  };
}

export function anzahlFreigeschaltet(freigeschaltet) {
  return ALLE_TEILE.filter((t) => t.faehigkeit && istTeilFrei(t.id, freigeschaltet)).length;
}
