// Zentrale Spielkonfiguration. Den Titel bitte NUR hier ändern
// (für Manifest und index.html zusätzlich dort, da der Browser sie vor dem Start liest).
export const GAME = Object.freeze({
  titel: 'Bitflitzer',
  titelGross: 'BITFLITZER',
  untertitel: 'Ein Funke rennt durch den Rechner',
  version: '1.0.0',
  speicherSchluessel: 'bitflitzer.save.v1',
  lanes: [-2.3, 0, 2.3],
  spurWechselZeit: 0.15,
  startHerzen: 3,
  maxHerzen: 6,
  etageSekunden: 50,
  bossErsteSekunde: 115,
  bossAbstandSekunden: 120,
  bossDauer: 16,
  basisTempo: 12,
  maxTempo: 29,
  sprungHoehe: 2.05,
  sprungDauer: 0.68,
  rutschDauer: 0.62,
  angriffDauer: 0.24,
  angriffAbklingzeit: 0.32,
  angriffReichweite: 9.5,
  unverwundbarNachTreffer: 1.15,
  magnetBasis: 0.5,
  hitzeProSekunde: 1.25,
  hitzeAbkuehlung: 7,
  swCache: 'bitflitzer-v1.0.0',
  dreiOps: false,
});

export const ETAGEN = Object.freeze(['kaltstart', 'datenhighway', 'glutkern', 'netzteil']);
export const BAUTEILE = Object.freeze(['ram', 'cpu', 'gpu', 'ssd', 'cooler', 'fan']);

// Reihenfolge, Kosten und Kämpfe der ausbaubaren PCs. Namen/Texte stehen in texts.js.
// Jeder PC braucht viele Teile (die man selbst ins Gehäuse zieht) und zusätzlich
// besiegte Pixelkäfer ("Kämpfe"), bevor er fertig wird. So zieht sich der Ausbau
// über viele Runden, statt in wenigen Minuten zu gehen.
export const PC_STUFEN = Object.freeze([
  { id: 'buero', kaempfe: 1, kosten: { ram: 3, cpu: 1, gpu: 0, ssd: 2, cooler: 1, fan: 2 } },
  { id: 'gaming', kaempfe: 1, kosten: { ram: 4, cpu: 1, gpu: 1, ssd: 2, cooler: 1, fan: 3 } },
  { id: 'workstation', kaempfe: 2, kosten: { ram: 5, cpu: 2, gpu: 2, ssd: 3, cooler: 2, fan: 3 } },
  { id: 'monster', kaempfe: 3, kosten: { ram: 6, cpu: 2, gpu: 2, ssd: 4, cooler: 2, fan: 4 } },
  { id: 'quanten', kaempfe: 3, kosten: { ram: 6, cpu: 3, gpu: 3, ssd: 4, cooler: 4, fan: 4 } },
]);

// Chunk-Aufbau (Länge in Metern, Zeilen in Metern ab Chunk-Anfang).
export const CHUNK = Object.freeze({
  laenge: 32,
  zeilen: 6,
  ersteZeile: 4.6,
  zeilenAbstand: 4.8,
});

// Lüfterblätter: periode in Sekunden, an = aktive Phase.
export const LUEFTER = Object.freeze({ periode: 2.6, an: 1.3 });

// Jede Etage hat eigene Farben, Lichtwerte und Requisitenfarben.
export const THEMEN = Object.freeze({
  kaltstart: {
    index: 0,
    himmel: ['#0c1d1c', '#2f6d5c', '#122820'],
    nebel: '#16312b',
    boden: '#264b40',
    platte: '#37695a',
    noppen: '#4c8873',
    kante: '#d48648',
    akzent: '#ffc36b',
    hemiHimmel: '#d6eee0',
    hemiBoden: '#3c2a1e',
    schluessel: '#ffe3b8',
    gegen: '#63c7b2',
    partikel: '#f4e4c6',
    partikelMischung: 'normal',
    hemi: 1.2,
    schluesselI: 2.5,
    gegenI: 0.9,
    palette: ['#2f6d5c', '#d48648', '#f1dfc0', '#1c3731', '#ffc36b', '#8fc7b6', '#a85a3a'],
  },
  datenhighway: {
    index: 1,
    himmel: ['#12112a', '#56345f', '#18132d'],
    nebel: '#221b3b',
    boden: '#292752',
    platte: '#39366b',
    noppen: '#57529a',
    kante: '#f0a23f',
    akzent: '#ffd166',
    hemiHimmel: '#d3ccff',
    hemiBoden: '#2c1c33',
    schluessel: '#ffe5c2',
    gegen: '#9a84ff',
    partikel: '#ffd27a',
    partikelMischung: 'additiv',
    hemi: 1.15,
    schluesselI: 2.45,
    gegenI: 1.15,
    palette: ['#39366b', '#f0a23f', '#ffd166', '#6b4ea8', '#43b7c9', '#f1dfc0', '#ff6e9c'],
  },
  glutkern: {
    himmel: ['#210c0a', '#b34320', '#1b0908'],
    nebel: '#401912',
    boden: '#55291f',
    platte: '#6d3325',
    noppen: '#91452e',
    kante: '#ffb24a',
    akzent: '#ff7a2f',
    hemiHimmel: '#ffc6a0',
    hemiBoden: '#3f140c',
    schluessel: '#ffd1a3',
    gegen: '#ff6034',
    partikel: '#ffae5e',
    partikelMischung: 'additiv',
    hemi: 1.05,
    schluesselI: 2.35,
    gegenI: 1.25,
    palette: ['#6d3325', '#ffb24a', '#ff6a2b', '#2b1a18', '#f1dfc0', '#b95a32', '#ffd98a'],
    flackern: true,
  },
  netzteil: {
    himmel: ['#0d120d', '#585a24', '#0d120d'],
    nebel: '#22261a',
    boden: '#363721',
    platte: '#494929',
    noppen: '#6b6836',
    kante: '#ffd84a',
    akzent: '#a2ecff',
    hemiHimmel: '#eef2d4',
    hemiBoden: '#2c2c18',
    schluessel: '#fff1c6',
    gegen: '#e9e36d',
    partikel: '#fff2a8',
    partikelMischung: 'additiv',
    hemi: 1.1,
    schluesselI: 2.35,
    gegenI: 1.0,
    palette: ['#494929', '#ffd84a', '#a2ecff', '#2a2c1d', '#f1dfc0', '#7a7935', '#ff8f3a'],
    blitze: true,
  },
});

// Farbpalette für den Funke (Namen in texts.js unter farben).
export const FARBEN = Object.freeze([
  '#E8752E',
  '#F4B740',
  '#3BA79A',
  '#4A78C2',
  '#D94F45',
  '#8B63C7',
  '#F2E3C6',
  '#3A3632',
]);

export const KOERPER_FARBE = '#2b211c';
export const GLOW_FARBE = '#FFE9B8';

// Tages-Challenge: Regeln; Texte stehen in texts.js.
export const DAILY_IDS = Object.freeze(['turbo', 'ramflut', 'kaeferplage', 'eisenherz', 'glut', 'kopfgeld']);
export const DAILY_REGELN = Object.freeze({
  turbo: { tempo: 1.18 },
  ramflut: {
    ramflut: true,
    gewichte: { ram: 0.84, cpu: 0.04, gpu: 0.02, ssd: 0.03, cooler: 0.03, fan: 0.04 },
  },
  kaeferplage: { kaefer: 2.2 },
  eisenherz: { herzen: 1, teileFaktor: 2, punkte: 1.5 },
  glut: { startEtage: 2, hitze: 1.6 },
  kopfgeld: { ersterBoss: 45, bossLp: 0.8, punkte: 1.25 },
});
export const DAILY_ZIEL_SEKUNDEN = 45;

// Seltenere Bauteile: CPU und GPU liegen kaum noch auf den Spuren, sie kommen
// fast nur noch als Beute aus Pixelkäfer-Kämpfen.
export const BAUTEIL_GEWICHTE = Object.freeze({ ram: 0.50, cpu: 0.07, gpu: 0.04, ssd: 0.13, cooler: 0.12, fan: 0.14 });
