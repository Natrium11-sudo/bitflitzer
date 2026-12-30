// 3D-Bausteine für den Lauf: Boden-Chunks mit Etagen-Deko, Hindernisse, Bauteile,
// Käfer, Pixelkäfer und ein kleiner Funken-Partikelpool.
import * as THREE from 'three';
import {
  brick,
  platte,
  noppe,
  zylinder,
  ring,
  kugel,
  gruppe,
  material,
  eigenesMaterial,
  leuchtMaterial,
  radialTextur,
  punkteTextur,
} from './bricks.js';
import { THEMEN, GAME, CHUNK, LUEFTER } from '../config.js';
import { mulberry32 } from '../rng.js';

export const FARBEN = {
  kupfer: '#E8752E',
  gold: '#F4B740',
  teal: '#3BB5A4',
  cyan: '#7CE7E0',
  creme: '#F2E3C6',
  dunkel: '#2B211C',
  rot: '#D94F45',
  lila: '#8B63C7',
  gruen: '#4FAE6B',
  blau: '#4A78C2',
  weiss: '#FFF4DC',
};

const M = (c, o) => material(c, o);
const GL = (c, i = 1.5) => material(c, { emissive: c, emissiveIntensity: i, roughness: 0.3 });

function b(parent, w, h, d, x, y, z, c, o = {}) {
  return brick(parent, w, h, d, x, y, z, c, o);
}

// ---------- Himmelstexturen pro Etage ----------
const himmelCache = new Map();
export function himmelTextur(thema) {
  if (himmelCache.has(thema)) return himmelCache.get(thema);
  const t = THEMEN[thema];
  const stops = [
    [0, t.himmel[0]],
    [0.48, t.himmel[1]],
    [0.58, t.himmel[1]],
    [1, t.himmel[2]],
  ];
  if (thema === 'glutkern') stops.splice(2, 0, [0.72, '#5a1e12']);
  if (thema === 'netzteil') stops.splice(2, 0, [0.7, '#2f3317']);
  const tex = new THREE.CanvasTexture(himmlCanvas(stops));
  tex.colorSpace = THREE.SRGBColorSpace;
  himmelCache.set(thema, tex);
  return tex;
}

function himmlCanvas(stops) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  for (const [p, f] of stops) g.addColorStop(Math.min(0.999, Math.max(0, p)), f);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);
  return c;
}

// ---------- Gemeinsame Materialien für den Boden (werden bei Etagenwechsel umgefärbt) ----------
export function bodenMaterialien() {
  return {
    boden: material('#123', { roughness: 0.48 }),
    platte: material('#456', { roughness: 0.4 }),
    noppen: material('#789', { roughness: 0.36 }),
    kante: material('#abc', { roughness: 0.36, metalness: 0.25 }),
  };
}

// ---------- Etagen-Deko ----------
function baueFanKlein(farbe, kante, blattFarbe) {
  const g = gruppe();
  b(g, 1.35, 0.18, 0.7, 0, 0.09, 0, kante, { radius: 0.06 });
  b(g, 0.2, 1.0, 0.24, 0, 0.6, -0.05, kante, { radius: 0.05 });
  b(g, 1.45, 1.45, 0.3, 0, 1.55, 0, farbe, { radius: 0.16 });
  zylinder(g, 0, 1.55, -0.17, 0.58, 0.09, M('#17181d'), { rx: Math.PI / 2, seg: 24 });
  ring(g, 0, 1.55, 0.16, 0.6, 0.06, kante, { seg: 26, rseg: 8 });
  const rot = gruppe(g, 0, 1.55, 0.19);
  zylinder(rot, 0, 0, 0, 0.14, 0.12, kante, { rx: Math.PI / 2, seg: 16 });
  for (let i = 0; i < 5; i++) {
    const bl = gruppe(rot, 0, 0, 0);
    bl.rotation.z = (i / 5) * Math.PI * 2;
    b(bl, 0.5, 0.16, 0.06, 0.3, 0, 0, blattFarbe, { radius: 0.045, cast: false });
  }
  g.userData.spinner = { obj: rot, achse: 'z', tempo: 4.2 };
  return g;
}

function baueKondensator(h, r, koerper, band, kappe) {
  const g = gruppe();
  zylinder(g, 0, h / 2, 0, r, h, koerper, { seg: 20 });
  zylinder(g, 0, h * 0.3, 0, r + 0.025, h * 0.12, band, { seg: 20 });
  zylinder(g, 0, h * 0.72, 0, r + 0.025, h * 0.07, band, { seg: 20 });
  zylinder(g, 0, h + 0.04, 0, r * 0.86, 0.1, kappe, { seg: 20 });
  noppe(g, 0, h + 0.13, 0, kappe, r * 0.34, 0.08);
  return g;
}

function baueChipProp(koerper, platine, gold, glow) {
  const g = gruppe();
  b(g, 2.0, 0.26, 1.8, 0, 0.13, 0, koerper, { radius: 0.08 });
  b(g, 1.25, 0.2, 1.25, 0, 0.37, 0, platine, { radius: 0.07 });
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      b(g, 0.16, 0.07, 0.1, sx * 0.72, 0.33, -0.4 + i * 0.2, gold, { radius: 0.025, cast: false });
    }
  }
  b(g, 0.55, 0.06, 0.55, 0, 0.49, 0, GL(glow, 1.3), { radius: 0.03, cast: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) noppe(g, sx * 0.82, 0.3, sz * 0.68, gold, 0.1, 0.06);
  return g;
}

function baueStapel(farben) {
  const g = gruppe();
  const teile = [
    [1.5, 0.42, 1.2, 0.21, 0],
    [1.15, 0.36, 0.95, 0.6, 0.08],
    [0.8, 0.32, 0.7, 0.94, -0.06],
    [0.5, 0.3, 0.5, 1.25, 0.02],
  ];
  teile.forEach(([w, h, d, y, z], i) => {
    const c = farben[i % farben.length];
    b(g, w, h, d, 0, y, z, c, { radius: 0.08 });
    noppe(g, -w * 0.22, y + h / 2 + 0.035, z, c, 0.11, 0.06);
    noppe(g, w * 0.22, y + h / 2 + 0.035, z, c, 0.11, 0.06);
  });
  return g;
}

function baueKabelbogen(farben) {
  const g = gruppe();
  for (let i = 0; i < 3; i++) {
    ring(g, 0, 0.1, -0.18 * i, 1.25 - i * 0.12, 0.1, farben[i % farben.length], { bogen: Math.PI, seg: 22, rseg: 8, ry: 0 });
  }
  b(g, 2.9, 0.18, 0.7, 0, 0.09, -0.2, M(farben[3 % farben.length]), { radius: 0.06 });
  return g;
}

function bauePort(farbe, dunkel, gold, glow) {
  const g = gruppe();
  for (const sx of [-1, 1]) {
    b(g, 0.36, 2.1, 0.46, sx * 1.0, 1.05, 0, farbe, { radius: 0.08 });
    b(g, 0.42, 0.2, 0.52, sx * 1.0, 2.15, 0, gold, { radius: 0.05 });
  }
  b(g, 2.65, 0.42, 0.5, 0, 2.25, 0, farbe, { radius: 0.09 });
  b(g, 1.5, 0.72, 0.2, 0, 1.35, 0.12, dunkel, { radius: 0.08 });
  for (let i = 0; i < 6; i++) b(g, 0.1, 0.3, 0.06, -0.55 + i * 0.22, 1.35, 0.25, gold, { radius: 0.02, cast: false });
  b(g, 1.1, 0.07, 0.05, 0, 1.93, 0.26, GL(glow, 1.6), { radius: 0.02, cast: false });
  return g;
}

function baueDatenpaket(farben) {
  const g = gruppe();
  const teile = [
    [0.55, 0.55, 0.55, 0, 1.3, 0, 0],
    [0.36, 0.36, 0.36, 0.72, 2.15, -0.2, 1],
    [0.28, 0.28, 0.28, -0.62, 2.65, 0.1, 2],
    [0.4, 0.4, 0.4, 0.2, 3.25, -0.25, 3],
  ];
  const rot = gruppe(g, 0, 0, 0);
  for (const [w, h, d, x, y, z, i] of teile) {
    const c = farben[i % farben.length];
    const m = b(rot, w, h, d, x, y, z, GL(c, 1.6), { radius: w * 0.16, cast: false });
    noppe(rot, x, y + h / 2 + 0.03, z, GL(c, 1.8), w * 0.24, 0.06);
    b(rot, w * 0.22, h * 0.22, d * 1.2, x - w * 0.7, y, z, M(c), { radius: 0.025, cast: false });
  }
  g.userData.spinner = { obj: rot, achse: 'y', tempo: 0.7 };
  return g;
}

function baueCPUProp(dunkel, gold, glow, koerper) {
  const g = gruppe();
  b(g, 2.5, 0.32, 2.3, 0, 0.16, 0, koerper, { radius: 0.09 });
  b(g, 2.0, 0.14, 1.85, 0, 0.39, 0, '#191a20', { radius: 0.06 });
  for (let i = 0; i < 5; i++) {
    for (const sx of [-1, 1]) b(g, 0.2, 0.09, 0.1, sx * 0.86, 0.33, -0.6 + i * 0.3, gold, { radius: 0.03, cast: false });
  }
  b(g, 1.1, 0.2, 1.1, 0, 0.56, 0, koerper, { radius: 0.07 });
  b(g, 0.72, 0.07, 0.72, 0, 0.7, 0, GL(glow, 1.9), { radius: 0.04, cast: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) noppe(g, sx * 0.88, 0.48, sz * 0.78, gold, 0.12, 0.07);
  // Kühlrippen
  for (let i = 0; i < 4; i++) b(g, 0.14, 0.62, 1.25, -1.25 - i * 0.2, 0.48, -0.2, i % 2 ? koerper : gold, { radius: 0.04 });
  return g;
}

function baueKuehlkoerper(kupfer, dunkel, gold) {
  const g = gruppe();
  b(g, 1.7, 0.22, 1.3, 0, 0.11, 0, dunkel, { radius: 0.07 });
  for (let i = 0; i < 7; i++) b(g, 1.6, 0.075, 1.2, 0, 0.28 + i * 0.16, 0, i % 2 ? kupfer : gold, { radius: 0.035 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b(g, 0.14, 1.3, 0.14, sx * 0.72, 0.74, sz * 0.5, dunkel, { radius: 0.04 });
  return g;
}

function baueDampfrohr(kupfer, dunkel, gold, glow) {
  const g = gruppe();
  zylinder(g, 0, 1.3, 0, 0.32, 2.6, kupfer, { seg: 18 });
  for (const y of [0.5, 1.3, 2.1]) zylinder(g, 0, y, 0, 0.37, 0.14, gold, { seg: 18 });
  zylinder(g, 0.55, 2.62, 0, 0.28, 1.4, kupfer, { rz: Math.PI / 2, seg: 18 });
  zylinder(g, 1.22, 2.62, 0, 0.34, 0.16, dunkel, { rz: Math.PI / 2, seg: 18 });
  zylinder(g, 0, 2.66, 0, 0.24, 0.2, GL(glow, 1.2), { seg: 18, cast: false });
  b(g, 1.2, 0.3, 1.2, 0, 0.15, 0, dunkel, { radius: 0.07 });
  return g;
}

function baueGlutstab(dunkel, gold, glow) {
  const g = gruppe();
  b(g, 1.3, 0.3, 1.0, 0, 0.15, 0, dunkel, { radius: 0.08 });
  for (let i = 0; i < 3; i++) {
    const h = 1.3 + i * 0.55;
    zylinder(g, -0.35 + i * 0.35, 0.3 + h / 2, i % 2 ? 0.15 : -0.1, 0.11, h, GL(glow, 1.5 - i * 0.15), { seg: 12, cast: false });
    zylinder(g, -0.35 + i * 0.35, 0.36, i % 2 ? 0.15 : -0.1, 0.2, 0.14, gold, { seg: 14 });
    ring(g, -0.35 + i * 0.35, 0.3 + h * 0.72, i % 2 ? 0.15 : -0.1, 0.2, 0.035, gold, { rx: Math.PI / 2, seg: 18, rseg: 6 });
  }
  return g;
}

function baueSpule(kupfer, dunkel, gold, glow) {
  const g = gruppe();
  b(g, 1.5, 0.28, 1.2, 0, 0.14, 0, dunkel, { radius: 0.08 });
  b(g, 0.5, 2.0, 0.5, 0, 1.25, 0, '#3a3324', { radius: 0.08 });
  for (let i = 0; i < 4; i++) ring(g, 0, 0.55 + i * 0.42, 0, 0.55, 0.11, i % 2 ? kupfer : gold, { rx: Math.PI / 2, seg: 26, rseg: 9 });
  zylinder(g, 0, 2.3, 0, 0.24, 0.12, GL(glow, 1.5), { seg: 16, cast: false });
  return g;
}

function baueBatterie(creme, dunkel, gold, glow) {
  const g = gruppe();
  b(g, 2.2, 0.3, 1.2, 0, 0.15, 0, dunkel, { radius: 0.08 });
  for (let i = 0; i < 2; i++) {
    const x = -0.5 + i * 1.0;
    zylinder(g, x, 1.05, 0, 0.4, 1.5, creme, { seg: 20 });
    zylinder(g, x, 0.62, 0, 0.42, 0.18, dunkel, { seg: 20 });
    zylinder(g, x, 1.6, 0, 0.42, 0.16, gold, { seg: 20 });
    zylinder(g, x, 1.88, 0, 0.16, 0.12, gold, { seg: 14 });
    b(g, 0.42, 0.42, 0.05, x, 1.12, 0.4, GL(glow, 1.4), { radius: 0.04, cast: false });
  }
  return g;
}

function baueBlitzmast(dunkel, gold, glow, cyan) {
  const g = gruppe();
  b(g, 1.5, 0.3, 1.4, 0, 0.15, 0, dunkel, { radius: 0.08 });
  for (let i = 0; i < 4; i++) b(g, 0.52 - i * 0.06, 0.56, 0.52 - i * 0.06, 0, 0.58 + i * 0.56, 0, i % 2 ? gold : '#4a4730', { radius: 0.08 });
  kugel(g, 0, 3.08, 0, 0.24, GL(cyan, 1.7));
  ring(g, 0, 2.82, 0, 0.42, 0.06, gold, { rx: Math.PI / 2, seg: 24, rseg: 7 });
  // Blitz-Ableiter (wird beim Gewitter kurz sichtbar)
  const blitz = gruppe(g, 0, 3.2, 0);
  const seg = [
    [0.1, 0.35, 0.55, 0.5],
    [-0.08, 0.95, 0.55, -0.55],
    [0.12, 1.55, 0.5, 0.6],
    [0.0, 2.1, 0.4, -0.35],
  ];
  for (const [x, y, h, r] of seg) b(blitz, 0.14, h, 0.14, x, y, 0, GL(cyan, 2.4), { rz: r, radius: 0.04, cast: false });
  b(blitz, 0.12, 0.9, 0.12, 0.38, 1.15, 0, GL(glow, 2.2), { rz: -0.85, radius: 0.035, cast: false });
  b(blitz, 0.1, 0.7, 0.1, -0.32, 1.72, 0, GL(cyan, 2.0), { rz: 0.95, radius: 0.03, cast: false });
  blitz.visible = false;
  g.userData.bolts = blitz;
  return g;
}

function baueEtagenDeko(thema, rng) {
  const t = THEMEN[thema];
  const pal = t.palette;
  const g = gruppe();
  const spinners = [];
  const bolts = [];

  const platz = (prop, x, z, rotY = 0, sx = 1) => {
    prop.position.set(x, 0, z);
    prop.rotation.y = rotY;
    prop.scale.setScalar(sx);
    g.add(prop);
    if (prop.userData.spinner) spinners.push(prop.userData.spinner);
    if (prop.userData.bolts) bolts.push(prop.userData.bolts);
  };

  for (let i = 0; i < 6; i++) {
    const seite = i % 2 === 0 ? -1 : 1;
    const z = -2.4 - i * 5.25 - rng() * 1.6;
    const x = seite * (5.5 + rng() * 1.8);
    const s = 0.85 + rng() * 0.35;
    const rot = -seite * (0.28 + rng() * 0.2);
    let prop;
    if (thema === 'kaltstart') {
      const w = i % 3;
      if (w === 0) prop = baueFanKlein(pal[0], pal[1], pal[5]);
      else if (w === 1) prop = baueKondensator(1.5 + rng() * 0.7, 0.5, pal[0], pal[1], pal[2]);
      else prop = baueStapel([pal[1], pal[0], pal[4], pal[5]]);
    } else if (thema === 'datenhighway') {
      const w = i % 3;
      if (w === 0) prop = baueDatenpaket([pal[2], pal[4], pal[5], pal[6]]);
      else if (w === 1) prop = bauePort(pal[0], pal[3], pal[1], pal[2]);
      else prop = baueKabelbogen([pal[4], pal[1], pal[5], pal[0]]);
    } else if (thema === 'glutkern') {
      const w = i % 3;
      if (w === 0) prop = baueCPUProp(pal[3], pal[1], pal[2], pal[0]);
      else if (w === 1) prop = baueKuehlkoerper(pal[5], pal[3], pal[1]);
      else prop = i % 2 === 0 ? baueDampfrohr(pal[5], pal[3], pal[1], pal[2]) : baueGlutstab(pal[3], pal[1], pal[2]);
      // flackernde Glut unter dem Prop
      prop.position.y = 0;
    } else {
      const w = i % 4;
      if (w === 0) prop = baueSpule(pal[1], pal[3], pal[1], pal[2]);
      else if (w === 1) prop = baueBatterie(pal[4], pal[3], pal[1], pal[2]);
      else if (w === 2) prop = baueBlitzmast(pal[3], pal[1], pal[4], pal[2]);
      else prop = baueKondensator(1.3 + rng() * 0.8, 0.42, pal[5], pal[1], pal[2]);
    }
    platz(prop, x, z, rot, s);
  }

  // Zwei größere Hintergrund-Props weiter draußen
  for (let i = 0; i < 2; i++) {
    const seite = i === 0 ? -1 : 1;
    const z = -8 - i * 13 - rng() * 3;
    const x = seite * (9.2 + rng() * 1.2);
    let prop;
    if (thema === 'kaltstart') prop = baueChipProp(pal[0], pal[5], pal[1], pal[4]);
    else if (thema === 'datenhighway') prop = baueStapel([pal[0], pal[1], pal[2], pal[5]]);
    else if (thema === 'glutkern') prop = baueGlutstab(pal[3], pal[1], pal[2]);
    else prop = baueBlitzmast(pal[3], pal[1], pal[4], pal[2]);
    platz(prop, x, z, -seite * 0.3, 1.45 + rng() * 0.3);
  }

  // Schwebende Kleinigkeiten über den Spuren (nur Deko, hoch genug)
  if (rng() < 0.75) {
    const x = (rng() < 0.5 ? -1 : 1) * (4.6 + rng() * 1.2);
    const z = -6 - rng() * 18;
    const y = 5.5 + rng() * 2.2;
    const c = thema === 'datenhighway' ? pal[2] : pal[1];
    const float = gruppe(g, x, y, z);
    b(float, 0.46, 0.46, 0.46, 0, 0, 0, GL(c, thema === 'datenhighway' ? 1.5 : 0.25), { radius: 0.09, cast: false });
    noppe(float, 0, 0.26, 0, GL(c, 1.2), 0.13, 0.06);
    float.rotation.set(0.3, 0.5, 0.2);
    spinners.push({ obj: float, achse: 'y', tempo: 0.5 });
  }

  return { group: g, spinners, bolts };
}

// ---------- Boden-Chunk (Bodenplatte, Spuren, Noppen, Rand, Deko) ----------
export function baueBodenChunk(chunk, mats) {
  const g = new THREE.Group();
  const laenge = CHUNK.laenge;

  // Grobe Bodenplatte (dunkler Rahmen)
  platte(g, 8.8, 0.5, laenge + 0.4, 0, -0.37, -laenge / 2, mats.boden, { receive: true });
  // Drei Spurplatten
  for (const lx of GAME.lanes) {
    brick(g, 2.12, 0.14, laenge + 0.3, lx, -0.06, -laenge / 2, mats.platte, { radius: 0.045, cast: false, receive: true });
  }
  // Querfuge am Chunk-Anfang
  brick(g, 7.5, 0.1, 0.2, 0, 0.005, -0.1, mats.kante, { radius: 0.035, cast: false, receive: true });
  // Randleisten mit Noppen
  for (const seite of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      brick(g, 0.34, 0.22, 7.55, seite * 3.9, 0.03, -4.05 - k * 7.8, mats.kante, { radius: 0.07, receive: true });
    }
    // Eckklötze an den Chunk-Enden
    brick(g, 0.54, 0.3, 0.62, seite * 3.92, 0.05, -0.38, mats.kante, { radius: 0.08 });
    noppe(g, seite * 3.92, 0.25, -0.38, mats.noppen, 0.13, 0.07);
  }

  // Noppen auf den Spuren + Rand (eine InstancedMesh)
  const posListe = [];
  for (let k = 0; k < 15; k++) {
    const z = -1.05 - k * 2.05;
    for (const lx of GAME.lanes) {
      posListe.push([lx - 0.5, 0.046, z], [lx + 0.5, 0.046, z]);
    }
  }
  for (let k = 0; k < 9; k++) {
    const z = -1.15 - k * 3.45;
    posListe.push([-3.9, 0.185, z], [3.9, 0.185, z]);
  }
  // Vordere Querreihe
  for (let k = 0; k < 7; k++) posListe.push([-3.0 + k, 0.055, -0.1]);
  const studGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
  const studs = new THREE.InstancedMesh(studGeo, mats.noppen, posListe.length);
  const dummy = new THREE.Object3D();
  posListe.forEach(([x, y, z], i) => {
    dummy.position.set(x, y + 0.035, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0.34, 0.07, 0.34);
    dummy.updateMatrix();
    studs.setMatrixAt(i, dummy.matrix);
  });
  studs.instanceMatrix.needsUpdate = true;
  studs.castShadow = false;
  studs.receiveShadow = false;
  studs.frustumCulled = false;
  g.add(studs);

  // Etagen-Deko
  const rng = mulberry32((chunk.seed ^ 0x51f15e) >>> 0);
  const deko = baueEtagenDeko(chunk.thema, rng);
  g.add(deko.group);

  return { group: g, spinners: deko.spinners, bolts: deko.bolts };
}

// ---------- Hindernisse ----------
export function erstelleHindernis(o, thema = 'kaltstart') {
  const g = new THREE.Group();
  const refs = {};
  const typ = o.typ;
  const t = THEMEN[thema] || THEMEN.kaltstart;
  const farbeA = t.gegen || '#7CE7E0';
  const farbeB = t.akzent || '#F4B740';
  const farbeC = t.schluessel || '#F2E3C6';

  if (typ === 'kabel') {
    b(g, 2.0, 0.05, 0.8, 0, 0.035, 0, M('#1d1a1f'), { radius: 0.02, cast: false, receive: true });
    const kabel = [
      [0.2, 0.0, 0.105, farbeB],
      [0.32, 0.22, 0.1, farbeA],
      [0.28, -0.2, 0.095, farbeB],
    ];
    for (const [y, z, r, c] of kabel) {
      zylinder(g, 0, y, z, r, 1.92, c, { rz: Math.PI / 2, seg: 14 });
    }
    for (const sx of [-1, 1]) {
      b(g, 0.26, 0.32, 0.3, sx * 0.94, 0.18, 0.02, FARBEN.dunkel, { radius: 0.06 });
      b(g, 0.14, 0.14, 0.16, sx * 0.94, 0.41, 0.02, GL(farbeB, 0.9), { radius: 0.04, cast: false });
    }
    refs.hoehe = 0.5;
  } else if (typ === 'sockel') {
    b(g, 1.86, 0.08, 2.25, 0, 0.05, 0, M('#121419', { roughness: 0.55 }), { radius: 0.03, cast: false, receive: true });
    for (const sx of [-1, 1]) {
      b(g, 0.13, 0.13, 2.25, sx * 0.88, 0.11, 0, farbeB, { radius: 0.04 });
      b(g, 1.66, 0.12, 0.13, 0, 0.11, -1.06, farbeB, { radius: 0.04 });
      b(g, 1.66, 0.12, 0.13, 0, 0.11, 1.06, farbeB, { radius: 0.04 });
    }
    for (const x of [-0.46, 0, 0.46]) {
      zylinder(g, x, 0.1, 0, 0.19, 0.05, M('#05070a'), { seg: 18, cast: false });
      b(g, 0.15, 0.03, 0.045, x + (x === 0 ? 0.08 : -0.08), 0.125, 0.05, GL(farbeA, 1.6), { radius: 0.012, cast: false });
    }
    for (const sx of [-1, 1]) {
      b(g, 0.12, 0.16, 0.12, sx * 0.78, 0.18, sx * 0.9, farbeB, { radius: 0.035 });
    }
  } else if (typ === 'wolke') {
    const teile = [
      [0.95, 0.72, 0.8, 0, 1.1, 0, FARBEN.creme],
      [0.8, 0.62, 0.72, -0.4, 1.55, 0.1, '#E4C9A0'],
      [0.82, 0.66, 0.76, 0.38, 1.6, -0.08, '#F0D9B4'],
      [0.66, 0.56, 0.64, 0.08, 2.05, 0.04, FARBEN.creme],
      [0.56, 0.46, 0.52, -0.62, 1.05, 0.25, '#D9B58A'],
      [0.58, 0.5, 0.56, 0.62, 1.02, 0.2, '#E7C49C'],
      [0.48, 0.42, 0.46, -0.2, 2.34, 0.0, '#EAD3AE'],
      [0.32, 0.3, 0.3, 0.45, 2.2, 0.3, farbeB],
      [0.26, 0.24, 0.26, -0.5, 2.0, 0.34, farbeA],
    ];
    for (const [w, h, d, x, y, z, c] of teile) b(g, w, h, d, x, y, z, c, { radius: 0.14 });
    b(g, 0.12, 0.12, 0.12, -0.25, 1.72, 0.42, GL(farbeB, 1.2), { radius: 0.03, cast: false });
    b(g, 0.1, 0.1, 0.1, 0.35, 1.5, 0.42, GL(farbeB, 1.2), { radius: 0.03, cast: false });
    refs.wolke = true;
  } else if (typ === 'datenstrom') {
    b(g, 1.9, 0.12, 0.9, 0, 0.07, 0, M('#141c2a', { roughness: 0.4 }), { radius: 0.04, cast: false, receive: true });
    for (const sx of [-1, 1]) {
      b(g, 0.16, 0.18, 0.95, sx * 0.82, 0.16, 0, farbeA, { radius: 0.05 });
      b(g, 0.08, 0.12, 0.95, sx * 0.82, 0.3, 0, GL(farbeA, 1.4), { radius: 0.03, cast: false });
    }
    for (let i = 0; i < 5; i++) {
      const x = -0.6 + i * 0.3;
      b(g, 0.22, 0.09, 0.09, x, 0.2, 0.18, farbeB, { radius: 0.03 });
      b(g, 0.06, 0.06, 0.06, x, 0.28 + (i % 2) * 0.06, 0.18, GL(farbeC, 1.6), { radius: 0.02, cast: false });
    }
    refs.strom = true;
  } else if (typ === 'fan') {
    const rahmen = '#2E2B38';
    b(g, 2.0, 0.3, 0.34, 0, 0.16, 0, rahmen, { radius: 0.07 });
    b(g, 2.0, 0.3, 0.34, 0, 2.35, 0, rahmen, { radius: 0.07 });
    for (const sx of [-1, 1]) b(g, 0.28, 2.2, 0.34, sx * 0.86, 1.25, 0, rahmen, { radius: 0.07 });
    zylinder(g, 0, 1.25, -0.03, 0.82, 0.12, M('#15161d'), { rx: Math.PI / 2, seg: 26 });
    ring(g, 0, 1.25, 0.13, 0.8, 0.065, M(farbeB, { roughness: 0.35 }), { seg: 30, rseg: 8 });
    const blattMat = eigenesMaterial('#6A3535', { emissive: '#3a0d0d', emissiveIntensity: 0.3 });
    const ledMat = eigenesMaterial('#5A2A2A', { emissive: '#FF5A2E', emissiveIntensity: 0.05 });
    const kranzMat = eigenesMaterial(farbeB, { emissive: '#ff7a2f', emissiveIntensity: 0.1 });
    const led = b(g, 0.5, 0.11, 0.08, 0, 2.35, 0.2, ledMat, { radius: 0.04, cast: false });
    const kranz = ring(g, 0, 1.25, 0.185, 0.86, 0.035, kranzMat, { seg: 30, rseg: 7, cast: false });
    const rot = gruppe(g, 0, 1.25, 0.1);
    zylinder(rot, 0, 0, 0, 0.2, 0.16, M(farbeB, { roughness: 0.3, metalness: 0.4 }), { rx: Math.PI / 2, seg: 18 });
    for (let i = 0; i < 4; i++) {
      const bl = gruppe(rot, 0, 0, 0);
      bl.rotation.z = (i / 4) * Math.PI * 2 + 0.35;
      b(bl, 0.62, 0.3, 0.08, 0.42, 0, 0, blattMat, { radius: 0.06, cast: false });
      b(bl, 0.1, 0.34, 0.1, 0.72, 0, 0, blattMat, { radius: 0.035, cast: false });
    }
    for (const sx of [-1, 1]) noppe(g, sx * 0.86, 2.53, 0, farbeB, 0.09, 0.06);
    refs.blades = rot;
    refs.bladeMat = blattMat;
    refs.ledMat = ledMat;
    refs.kranzMat = kranzMat;
    refs.led = led;
    refs.kranz = kranz;
    refs.fan = true;
    refs.phase = o.phase ?? 0;
  } else if (typ === 'balken') {
    const span = o.span || 1;
    const breite = 2.12 * span + 0.22 * (span - 1);
    const seg = 4 * span;
    const sw = breite / seg;
    const farben = [farbeB, '#2B2630', farbeB, '#2B2630'];
    for (let i = 0; i < seg; i++) {
      b(g, sw - 0.025, 0.56, 0.56, -breite / 2 + sw * (i + 0.5), 1.58, 0, farben[i % 4], { radius: 0.07 });
    }
    for (const sx of [-1, 1]) {
      b(g, 0.26, 0.76, 0.72, sx * (breite / 2 + 0.06), 1.58, 0, FARBEN.dunkel, { radius: 0.09 });
      noppe(g, sx * (breite / 2 + 0.06), 1.58, 0.4, farbeB, 0.1, 0.06, { rx: Math.PI / 2 });
      // Aufhängung nach oben
      zylinder(g, sx * (breite / 2 - 0.28), 3.15, 0, 0.035, 2.6, M('#403b45', { roughness: 0.5 }), { seg: 8, cast: false });
    }
    for (let l = 0; l < 3; l++) {
      const lx = GAME.lanes[l] - GAME.lanes[o.lane] - (span - 1) * 1.15;
      if (Math.abs(lx) <= breite / 2 + 0.01) {
        b(g, 0.42, 0.09, 0.09, lx, 1.24, 0.17, GL(farbeB, 1.4), { radius: 0.035, cast: false });
      }
    }
    refs.balken = true;
  }

  // Telegraph: low obstacles -> jump (arrow up), high/hanging -> duck (arrow down).
  const SPRUNG = new Set(['kabel', 'sockel', 'datenstrom']);
  const DUCKEN = new Set(['balken', 'wolke']);
  if (SPRUNG.has(typ)) {
    const pfeil = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 8), material(farbeB, { emissive: farbeB, emissiveIntensity: 1.8, roughness: 0.25 }));
    pfeil.position.set(0, 1.55, 0);
    g.add(pfeil);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 6, 18), material(farbeB, { emissive: farbeB, emissiveIntensity: 1.2, roughness: 0.3, transparent: true, opacity: 0.85 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.95, 0);
    g.add(ring);
  } else if (DUCKEN.has(typ)) {
    const pfeil = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 8), material(farbeA, { emissive: farbeA, emissiveIntensity: 1.8, roughness: 0.3, transparent: true, opacity: 0.85 }));
    pfeil.position.set(0, 2.05, 0);
    pfeil.rotation.x = Math.PI;
    g.add(pfeil);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 6, 18), material(farbeA, { emissive: farbeA, emissiveIntensity: 1.2, roughness: 0.3, transparent: true, opacity: 0.85 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.35, 0);
    g.add(ring);
  }

  g.userData = { refs, typ };
  return { group: g, refs };
}

// ---------- Bauteile ----------
const pickupMaterial = {};
function pickupLeuchtMat(typ) {
  if (!pickupMaterial[typ]) {
    const farben = { ram: '#6FE3CC', cpu: '#FFD166', gpu: '#FF8D70', ssd: '#A6C8FF', cooler: '#FFB26E', fan: '#9FF3E6' };
    pickupMaterial[typ] = new THREE.MeshBasicMaterial({
      map: radialTextur('rgba(255,255,255,0.95)', 'rgba(255,255,255,0)', 128),
      color: farben[typ] || '#FFD166',
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    });
  }
  return pickupMaterial[typ];
}

const pickupRingMat = {};
function pickupRingMaterial(typ) {
  if (!pickupRingMat[typ]) pickupRingMat[typ] = leuchtMaterial(pickupFarbe(typ), 0.6);
  return pickupRingMat[typ];
}
export function pickupFarbe(typ) {
  return { ram: '#6FE3CC', cpu: '#FFD166', gpu: '#FF8D70', ssd: '#A6C8FF', cooler: '#FFB26E', fan: '#9FF3E6' }[typ] || '#FFD166';
}

export function erstellePickup(p) {
  const g = new THREE.Group();
  const farbe = pickupFarbe(p.typ);
  // Leuchtring auf dem Boden
  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 6, 26), pickupRingMaterial(p.typ));
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.y = 0.12;
  g.add(ringMesh);
  // Glow-Sprite
  const spriteMat = pickupLeuchtMat(p.typ);
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(1.3, 1.3, 1);
  sprite.position.y = p.y ?? 1.05;
  g.add(sprite);

  const m = gruppe(g, 0, p.y ?? 1.05, 0);
  if (p.typ === 'ram') {
    brick(m, 0.15, 0.62, 0.36, 0, 0, 0, '#2A8C7E', { radius: 0.04 });
    for (const sy of [-1, 1]) brick(m, 0.18, 0.055, 0.38, 0, sy * 0.29, 0, FARBEN.gold, { radius: 0.02, cast: false });
    for (let i = 0; i < 3; i++) brick(m, 0.19, 0.14, 0.13, 0, -0.17 + i * 0.17, 0.0, '#1B1D22', { radius: 0.025, cast: false });
    for (let i = 0; i < 4; i++) brick(m, 0.19, 0.1, 0.03, 0, -0.18 + i * 0.12, 0.17, GL(FARBEN.gold, 0.8), { radius: 0.01, cast: false });
    m.rotation.set(0.18, -0.5, 0.28);
  } else if (p.typ === 'cpu') {
    brick(m, 0.52, 0.14, 0.52, 0, 0, 0, FARBEN.gold, { radius: 0.05 });
    brick(m, 0.36, 0.08, 0.36, 0, 0.09, 0, '#252A30', { radius: 0.04 });
    brick(m, 0.16, 0.035, 0.16, 0, 0.14, 0, GL(FARBEN.teal, 1.3), { radius: 0.02, cast: false });
    for (let i = 0; i < 4; i++) {
      brick(m, 0.08, 0.05, 0.05, -0.24 + i * 0.16, -0.02, 0.29, FARBEN.gold, { radius: 0.015, cast: false });
      brick(m, 0.08, 0.05, 0.05, -0.24 + i * 0.16, -0.02, -0.29, FARBEN.gold, { radius: 0.015, cast: false });
    }
    m.rotation.set(0.3, 0.5, 0.1);
  } else if (p.typ === 'gpu') {
    brick(m, 0.74, 0.36, 0.12, 0, 0, 0, '#2C2A36', { radius: 0.05 });
    b(m, 0.78, 0.07, 0.15, 0, -0.19, 0, FARBEN.gold, { radius: 0.025, cast: false });
    for (const sx of [-1, 1]) {
      zylinder(m, sx * 0.18, 0.0, 0.08, 0.13, 0.06, M('#4E4A60'), { rx: Math.PI / 2, seg: 16 });
      zylinder(m, sx * 0.18, 0.0, 0.115, 0.055, 0.03, GL(FARBEN.gpu || '#FF8D70', 1.1), { rx: Math.PI / 2, seg: 12, cast: false });
    }
    m.rotation.set(0.1, -0.45, 0.1);
  } else if (p.typ === 'ssd') {
    brick(m, 0.52, 0.16, 0.74, 0, 0, 0, '#6F93BB', { radius: 0.06, materialOpts: { metalness: 0.45, roughness: 0.28 } });
    brick(m, 0.4, 0.04, 0.56, 0, 0.095, 0, FARBEN.creme, { radius: 0.025, cast: false });
    brick(m, 0.2, 0.055, 0.24, -0.06, 0.12, 0.08, '#23262E', { radius: 0.025, cast: false });
    brick(m, 0.26, 0.035, 0.06, 0.02, 0.13, -0.17, GL(FARBEN.gold, 0.8), { radius: 0.015, cast: false });
    m.rotation.set(0.25, 0.55, -0.15);
  } else if (p.typ === 'cooler') {
    brick(m, 0.46, 0.3, 0.44, 0, -0.02, 0, FARBEN.kupfer, { radius: 0.06 });
    for (let i = 0; i < 3; i++) brick(m, 0.52, 0.06, 0.5, 0, 0.18 + i * 0.1, 0, i % 2 ? FARBEN.gold : '#8f8a80', { radius: 0.03, cast: false });
    zylinder(m, 0, 0.5, 0, 0.2, 0.07, '#2B2B33', { seg: 18 });
    ring(m, 0, 0.54, 0, 0.19, 0.035, FARBEN.gold, { rx: Math.PI / 2, seg: 20, rseg: 6, cast: false });
    zylinder(m, 0, 0.555, 0, 0.06, 0.04, GL(FARBEN.teal, 1.2), { seg: 12, cast: false });
    m.rotation.set(0.2, -0.4, 0);
  } else {
    brick(m, 0.52, 0.52, 0.16, 0, 0, 0, '#2C2A36', { radius: 0.08 });
    zylinder(m, 0, 0, 0.075, 0.19, 0.08, '#15161d', { rx: Math.PI / 2, seg: 18 });
    ring(m, 0, 0, 0.125, 0.19, 0.035, FARBEN.teal, { seg: 22, rseg: 7, cast: false });
    const rot = gruppe(m, 0, 0, 0.14);
    for (let i = 0; i < 4; i++) brick(rot, 0.3, 0.11, 0.035, 0, 0, 0, i % 2 ? FARBEN.gold : FARBEN.teal, { rz: (i / 4) * Math.PI * 2, radius: 0.035, cast: false });
    zylinder(rot, 0, 0, 0.02, 0.055, 0.06, FARBEN.gold, { rx: Math.PI / 2, seg: 12, cast: false });
    m.rotation.set(0.15, -0.35, 0);
    g.userData.rotor = rot;
  }
  g.userData = { ...(g.userData || {}), model: m, ring: ringMesh, sprite, typ: p.typ, basisY: p.y ?? 1.05 };
  return g;
}

// ---------- Käfer & Pixelkäfer ----------
export function erstelleKaefer(boss = false) {
  const g = new THREE.Group();
  const refs = { legs: [], boss };
  if (!boss) {
    const body = gruppe(g, 0, 0.62, 0);
    brick(body, 0.98, 0.56, 1.12, 0, 0, 0, '#3A2A52', { radius: 0.17 });
    brick(body, 0.86, 0.24, 0.72, 0, 0.34, -0.08, '#7A3E9F', { radius: 0.12 });
    brick(body, 0.56, 0.16, 0.46, 0, 0.53, -0.12, '#A251CC', { radius: 0.08 });
    noppe(body, 0, 0.63, -0.12, FARBEN.gold, 0.12, 0.06);
    for (const sx of [-1, 1]) {
      noppe(body, sx * 0.26, 0.47, 0.22, FARBEN.gold, 0.08, 0.05);
      noppe(body, sx * 0.26, 0.47, -0.4, FARBEN.gold, 0.08, 0.05);
      // Augen
      zylinder(body, sx * 0.23, 0.08, 0.55, 0.115, 0.06, GL('#FF6259', 1.8), { rx: Math.PI / 2, seg: 18, cast: false });
      zylinder(body, sx * 0.23, 0.08, 0.585, 0.052, 0.03, M('#1A0B14'), { rx: Math.PI / 2, seg: 12, cast: false });
      // Beißerchen
      brick(body, 0.1, 0.14, 0.1, sx * 0.17, -0.19, 0.57, FARBEN.creme, { rz: sx * 0.3, radius: 0.03 });
      // Fühler
      zylinder(body, sx * 0.2, 0.35, 0.48, 0.035, 0.36, M(FARBEN.dunkel), { rx: -0.5, rz: sx * -0.25, seg: 8, cast: false });
      kugel(body, sx * 0.31, 0.52, 0.67, 0.075, GL(FARBEN.gold, 1.0), { seg: 10 });
    }
    for (const seite of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const lg = gruppe(g, seite * 0.46, 0.48, -0.34 + i * 0.34);
        brick(lg, 0.13, 0.42, 0.13, seite * 0.12, -0.19, 0, '#2A1F3A', { rz: seite * 0.55, radius: 0.04 });
        brick(lg, 0.24, 0.11, 0.14, seite * 0.25, -0.4, 0.03, '#3A2A52', { radius: 0.035 });
        refs.legs.push({ obj: lg, seite, i });
      }
    }
    refs.body = body;
    g.scale.setScalar(1.06);
  } else {
    // Pixelkäfer: deutlich größer, mit Goldhörnern, drei Augen und schwebenden Pixelwürfeln
    const body = gruppe(g, 0, 1.15, 0);
    brick(body, 1.9, 1.08, 2.15, 0, 0, 0, '#2A1B44', { radius: 0.28 });
    brick(body, 1.74, 0.46, 1.4, 0, 0.64, -0.15, '#6A2C99', { radius: 0.2 });
    brick(body, 1.2, 0.34, 0.95, 0, 1.0, -0.22, '#9A49CD', { radius: 0.14 });
    brick(body, 0.6, 0.22, 0.5, 0, 1.27, -0.25, FARBEN.gold, { radius: 0.09 });
    noppe(body, 0, 1.43, -0.25, FARBEN.creme, 0.16, 0.08);
    for (const sx of [-1, 1]) {
      noppe(body, sx * 0.46, 0.93, 0.36, FARBEN.gold, 0.13, 0.07);
      noppe(body, sx * 0.46, 0.93, -0.7, FARBEN.gold, 0.13, 0.07);
      // Goldhörner
      brick(body, 0.26, 0.56, 0.28, sx * 0.62, 0.62, 0.82, FARBEN.gold, { rz: sx * 0.32, radius: 0.08 });
      brick(body, 0.2, 0.26, 0.22, sx * 0.78, 0.95, 0.86, GL(FARBEN.creme, 0.9), { rz: sx * 0.55, radius: 0.07 });
      // Große Augen + kleines Außenauge
      zylinder(body, sx * 0.42, 0.16, 1.06, 0.2, 0.09, GL('#FF4D6D', 1.9), { rx: Math.PI / 2, seg: 22, cast: false });
      zylinder(body, sx * 0.42, 0.16, 1.115, 0.09, 0.04, M('#160811'), { rx: Math.PI / 2, seg: 14, cast: false });
      zylinder(body, sx * 0.71, 0.02, 0.96, 0.1, 0.06, GL(FARBEN.gold, 1.7), { rx: Math.PI / 2, seg: 16, cast: false });
      // Fühler
      zylinder(body, sx * 0.45, 0.68, 0.95, 0.055, 0.62, M(FARBEN.dunkel), { rx: -0.55, rz: sx * -0.28, seg: 8 });
      kugel(body, sx * 0.67, 1.02, 1.2, 0.12, GL(FARBEN.gold, 1.2), { seg: 12 });
      // Zangen
      brick(body, 0.22, 0.34, 0.24, sx * 0.34, -0.4, 1.08, FARBEN.creme, { rz: sx * 0.35, radius: 0.07 });
    }
    zylinder(body, 0, 0.3, 1.1, 0.15, 0.08, GL('#FF4D6D', 1.9), { rx: Math.PI / 2, seg: 18, cast: false });
    for (const seite of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const lg = gruppe(g, seite * 0.86, 0.9, -0.62 + i * 0.62);
        brick(lg, 0.24, 0.8, 0.23, seite * 0.22, -0.34, 0, '#201631', { rz: seite * 0.55, radius: 0.08 });
        brick(lg, 0.44, 0.2, 0.26, seite * 0.5, -0.72, 0.06, '#3A2A52', { radius: 0.07 });
        brick(lg, 0.2, 0.1, 0.28, seite * 0.62, -0.74, 0.08, FARBEN.gold, { radius: 0.04 });
        refs.legs.push({ obj: lg, seite, i });
      }
    }
    // Schwebende Pixelwürfel
    const orbit = gruppe(g, 0, 1.2, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const s = 0.24 + (i % 2) * 0.08;
      brick(orbit, s, s, s, Math.cos(a) * 1.85, Math.sin(a * 2) * 0.55, Math.sin(a) * 1.5, GL(i % 2 ? '#FF6FA8' : FARBEN.gold, 1.8), { radius: s * 0.16, cast: false });
    }
    refs.orbit = orbit;
    refs.body = body;
    g.scale.setScalar(1.08);
  }
  g.userData = { refs, kaefer: true };
  return { group: g, refs };
}

// ---------- Partikel-Funken ----------
export class Funken {
  constructor(scene, max = 220) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.teilchen = [];
    for (let i = 0; i < max; i++) {
      this.pos[i * 3 + 1] = -100;
      this.teilchen.push({ leben: 0, max: 0, vx: 0, vy: 0, vz: 0 });
    }
    this.index = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.material = new THREE.PointsMaterial({
      size: 0.28,
      map: punkteTextur(64),
      vertexColors: true,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      fog: false,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    scene.add(this.points);
    this.geo = geo;
    this.farbe = new THREE.Color();
  }

  spawn(x, y, z, farbe, anzahl = 10, kraft = 4.2, leben = 0.65, streuung = 0.25) {
    this.farbe.set(farbe);
    for (let n = 0; n < anzahl; n++) {
      const i = this.index;
      this.index = (this.index + 1) % this.max;
      const t = this.teilchen[i];
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * kraft;
      t.vx = Math.cos(a) * r;
      t.vz = Math.sin(a) * r * 0.8 + 1.0;
      t.vy = (0.4 + Math.random() * 0.9) * kraft;
      t.leben = leben * (0.65 + Math.random() * 0.6);
      t.max = t.leben;
      this.pos[i * 3] = x + (Math.random() - 0.5) * streuung;
      this.pos[i * 3 + 1] = y + (Math.random() - 0.5) * streuung;
      this.pos[i * 3 + 2] = z + (Math.random() - 0.5) * streuung;
      this.col[i * 3] = this.farbe.r;
      this.col[i * 3 + 1] = this.farbe.g;
      this.col[i * 3 + 2] = this.farbe.b;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }

  update(dt) {
    let geaendert = false;
    for (let i = 0; i < this.max; i++) {
      const t = this.teilchen[i];
      if (t.leben <= 0) continue;
      geaendert = true;
      t.leben -= dt;
      if (t.leben <= 0) {
        this.pos[i * 3 + 1] = -100;
        continue;
      }
      const k = t.leben / t.max;
      t.vy -= 8.5 * dt;
      this.pos[i * 3] += t.vx * dt * (0.4 + k * 0.6);
      this.pos[i * 3 + 1] += t.vy * dt;
      this.pos[i * 3 + 2] += t.vz * dt * (0.4 + k * 0.6);
      const fade = Math.min(1, k * 2.2);
      const ci = i * 3;
      // Farbe langsam ausblenden (Grundfarbe bleibt, Intensität sinkt)
      const basis = ci < this.col.length ? 1 : 1;
      this.col[ci] *= 0.985 * basis;
      this.col[ci + 1] *= 0.985 * basis;
      this.col[ci + 2] *= 0.985 * basis;
      void fade;
    }
    if (geaendert) {
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.color.needsUpdate = true;
    }
  }

  clear() {
    for (let i = 0; i < this.max; i++) {
      this.teilchen[i].leben = 0;
      this.pos[i * 3 + 1] = -100;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

// ---------- Himmel / Atmosphäre: zwei Ebenen für weichen Etagenwechsel ----------
export function erstelleHimmel(camera) {
  // depthTest bleibt an: Der Himmel liegt weit hinten und darf die Szene nicht überdecken.
  const matA = new THREE.MeshBasicMaterial({ map: himmelTextur('kaltstart'), depthTest: true, depthWrite: false, fog: false, transparent: true, opacity: 1 });
  const matB = new THREE.MeshBasicMaterial({ map: himmelTextur('kaltstart'), depthTest: true, depthWrite: false, fog: false, transparent: true, opacity: 0 });
  const geo = new THREE.PlaneGeometry(120, 120);
  const a = new THREE.Mesh(geo, matA);
  const b = new THREE.Mesh(geo, matB);
  a.position.z = -70;
  b.position.z = -70.2;
  a.renderOrder = -20;
  b.renderOrder = -19;
  camera.add(a);
  camera.add(b);
  return { a, b, matA, matB };
}
