// Baut den offenen PC für die Computer-Bühne: ein Gehäuse mit sichtbaren Plätzen
// (RAM, CPU, GPU, SSD, Kühler, Lüfter) und den Teilen, die schon eingebaut sind.
// Stufe 0 = Baustelle für den ersten PC, Stufe 5 = fertiger Quantenrechner.
import * as THREE from 'three';
import { brick, platte, noppe, zylinder, ring, gruppe, material } from './bricks.js';
import { BAUTEILE } from '../config.js';

const DARK = '#2B211C';
const GOLD = '#F4B740';
const COPPER = '#D9773A';
const WOOD = '#6B3F29';
const WOOD_D = '#492A1B';
const PCB = '#1E5645';
const TRACE = '#E3B04B';

export const PC_SLOT_TYPEN = Object.freeze(['ram', 'cpu', 'gpu', 'ssd', 'cooler', 'fan']);
// So viele Teile einer Art finden sichtbar Platz im Gehäuse.
export const PC_SLOT_MAX = Object.freeze({ ram: 6, cpu: 3, gpu: 3, ssd: 4, cooler: 4, fan: 4 });

const STUFEN_FARBE = ['#FFC36B', '#7CE7E0', '#FFD166', '#FF9460', '#A9F2FF'];
const GEHAEUSE = [
  { koerper: '#E6D5B2', kante: '#CBB58A' }, // Büro: Creme
  { koerper: '#3B3C47', kante: '#55586A' }, // Gaming
  { koerper: '#2F3D4F', kante: '#4A6078' }, // Workstation
  { koerper: '#2D2A33', kante: '#4B4452' }, // Monster
  { koerper: '#25343D', kante: '#3E5A67' }, // Quanten
];

const TISCH = 0.935;
const B = TISCH + 0.06; // Unterkante des Gehäuses

export function buildPC(stufe = 0, optionen = {}) {
  const s = Math.max(0, Math.min(5, stufe | 0));
  const komplett = s >= 5 || optionen.komplett === true;
  const idx = Math.min(4, s);
  let teile = optionen.teile || {};
  if (komplett) {
    // Fertiger PC: alle Teile der Stufe sind eingebaut.
    const cfg = optionen.kosten || {};
    teile = {};
    for (const id of BAUTEILE) teile[id] = cfg[id] || 0;
  }
  const farbe = STUFEN_FARBE[idx];
  const farben = GEHAEUSE[idx];
  const count = (id) => Math.max(0, Math.min(PC_SLOT_MAX[id], Math.floor(Number(teile[id]) || 0)));

  const root = new THREE.Group();
  root.name = `PC-Stufe-${s}`;
  const spinner = [];
  const quantum = [];
  const slots = [];

  const M = (c, o) => material(c, o);
  const b = (x, y, z, w, h, d, c, o = {}) => brick(root, w, h, d, x, y, z, c, o);
  const glanz = (c, i = 1.4) => M(c, { emissive: c, emissiveIntensity: i, roughness: 0.3 });
  const slot = (typ, x, y, z) => {
    const g = gruppe(root, x, y, z);
    g.name = `Platz-${typ}`;
    slots.push({ typ, obj: g });
  };

  // ---------- Werkbank ----------
  b(0, 0.66, 0, 6.2, 0.34, 3.4, WOOD, { radius: 0.13 });
  platte(root, 5.75, 0.07, 2.95, 0, 0.865, 0, M('#2B564B', { roughness: 0.5 }), { receive: true });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b(sx * 2.62, 0.33, sz * 1.28, 0.44, 0.66, 0.44, WOOD_D, { radius: 0.06 });
    }
  }
  for (let i = 0; i < 6; i++) noppe(root, -2.45 + i * 0.98, 0.95, 1.48, '#8A5638', 0.11, 0.06);

  // ---------- Gehäuse (offen nach vorn, damit man alles sieht) ----------
  const cw = 3.4;
  const ch = 3.2;
  const cd = 1.15;
  const baseY = B + 0.05;
  const topY = baseY + ch;
  const frontZ = cd / 2;
  const y0 = baseY + 0.14; // Boden innen

  // Füße
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b(sx * (cw / 2 - 0.28), TISCH + 0.06, sz * (cd / 2 - 0.22), 0.28, 0.12, 0.28, DARK, { radius: 0.04 });
  // Boden, Rückwand, Seitenwände, Deckel
  b(0, baseY + 0.05, 0, cw, 0.1, cd, farben.koerper, { radius: 0.05 });
  b(0, baseY + ch / 2, -cd / 2, cw, ch, 0.12, farben.koerper, { radius: 0.06 });
  b(-cw / 2, baseY + ch / 2, 0, 0.1, ch, cd, farben.koerper, { radius: 0.05 });
  b(cw / 2, baseY + ch / 2, 0, 0.1, ch, cd, farben.koerper, { radius: 0.05 });
  b(0, topY, 0, cw + 0.12, 0.12, cd + 0.1, farben.kante, { radius: 0.06 });
  // Griff oben und Power-Knopf vorn rechts
  b(0.35, topY + 0.11, 0, 1.1, 0.1, 0.28, farben.kante, { radius: 0.04 });
  zylinder(root, cw / 2 - 0.42, topY + 0.07, frontZ - 0.28, 0.09, 0.06, idx === 0 ? GOLD : glanz(farbe), { seg: 18 });
  zylinder(root, cw / 2 - 0.68, topY + 0.07, frontZ - 0.28, 0.035, 0.05, glanz(farbe, 1.7), { seg: 12, cast: false });
  // Vorderrahmen (nur Pfosten, die Mitte bleibt offen)
  b(-cw / 2 + 0.04, baseY + ch / 2, frontZ - 0.05, 0.12, ch, 0.12, farben.kante, { radius: 0.04 });
  b(cw / 2 - 0.04, baseY + ch / 2, frontZ - 0.05, 0.12, ch, 0.12, farben.kante, { radius: 0.04 });

  // Leuchtleisten je Stufe
  if (idx >= 1) {
    b(0, topY - 0.18, frontZ - 0.42, cw - 0.9, 0.06, 0.06, glanz(farbe, 1.6), { radius: 0.02, cast: false });
    for (const sx of [-1, 1]) {
      b(sx * (cw / 2 - 0.12), y0 + 1.35, cd / 2 - 0.3, 0.05, 2.0, 0.05, glanz(farbe, 1.2), { radius: 0.02, cast: false });
    }
  }
  if (idx >= 2) {
    // Zwei kleine Lüftungsgitter auf dem Deckel
    for (const sx of [-1, 1]) {
      ring(root, sx * 0.9, topY + 0.075, 0.05, 0.26, 0.03, idx === 2 ? '#9C8763' : farbe, { rx: Math.PI / 2, seg: 22, rseg: 6 });
      zylinder(root, sx * 0.9, topY + 0.07, 0.05, 0.2, 0.025, '#1B1D24', { seg: 20, cast: false });
    }
  }

  // ---------- Mainboard ----------
  const boardY = y0 + 1.45;
  b(0.3, boardY, -0.48, 2.3, 2.6, 0.07, PCB, { radius: 0.04 });
  // Leiterbahnen
  for (let i = 0; i < 5; i++) {
    b(-0.78 + i * 0.12, boardY - 0.55, -0.435, 0.04, 0.9, 0.02, TRACE, { radius: 0.008, cast: false });
  }
  b(0.35, boardY + 0.95, -0.435, 1.5, 0.04, 0.02, TRACE, { radius: 0.008, cast: false });
  b(0.35, boardY - 1.05, -0.435, 1.7, 0.04, 0.02, TRACE, { radius: 0.008, cast: false });
  b(1.28, boardY + 0.3, -0.44, 0.045, 2.0, 0.02, GOLD, { radius: 0.008, cast: false });
  b(-0.8, boardY + 0.3, -0.44, 0.045, 2.0, 0.02, GOLD, { radius: 0.008, cast: false });
  // Chipsatz
  b(1.02, y0 + 0.98, -0.43, 0.26, 0.26, 0.06, '#252A30', { radius: 0.03 });
  b(1.02, y0 + 0.98, -0.39, 0.12, 0.12, 0.02, glanz(farbe, 1.2), { radius: 0.012, cast: false });

  // ---------- Lüfter (linke Spalte) ----------
  const fanR = 0.27;
  for (let i = 0; i < PC_SLOT_MAX.fan; i++) {
    const fx = -1.25;
    const fy = y0 + 0.42 + i * 0.6;
    // Halterung (immer sichtbar)
    zylinder(root, fx, fy, -0.34, fanR + 0.05, 0.06, '#14161c', { rx: Math.PI / 2, seg: 24 });
    ring(root, fx, fy, -0.29, fanR + 0.015, 0.045, idx === 0 ? '#B39B72' : '#5C6070', { seg: 24, rseg: 7 });
    if (i < count('fan')) {
      const rot = gruppe(root, fx, fy, -0.26);
      zylinder(rot, 0, 0, 0, 0.075, 0.07, DARK, { rx: Math.PI / 2, seg: 14 });
      const blattFarbe = i % 2 ? farbe : '#8CE0D4';
      for (let k = 0; k < 5; k++) {
        const blatt = gruppe(rot, 0, 0, 0);
        blatt.rotation.z = (k / 5) * Math.PI * 2;
        brick(blatt, fanR * 0.82, 0.1, 0.035, fanR * 0.42, 0, 0, idx === 0 ? '#6F7B80' : blattFarbe, { radius: 0.03, cast: false });
      }
      spinner.push({ obj: rot, achse: 'z', tempo: 5 + i * 0.8 + idx * 0.6 });
    }
  }
  slot('fan', -1.25, y0 + 1.32, -0.12);

  // ---------- SSD-Käfig (unten) ----------
  b(0.0, y0 + 0.34, -0.36, 1.6, 0.05, 0.34, '#1B1D24', { radius: 0.02, cast: false });
  for (let i = 0; i < PC_SLOT_MAX.ssd; i++) {
    const sx = -0.55 + i * 0.33;
    if (i < count('ssd')) {
      b(sx, y0 + 0.52, -0.1, 0.28, 0.24, 0.44, '#D8D2C4', { radius: 0.045 });
      b(sx, y0 + 0.64, -0.1, 0.2, 0.03, 0.3, i % 2 ? glanz(farbe, 1.0) : '#3BB5A4', { radius: 0.012, cast: false });
      for (const z of [-0.26, 0.06]) zylinder(root, sx - 0.09, y0 + 0.52, z, 0.022, 0.02, '#8B8F98', { rx: Math.PI / 2, seg: 8, cast: false });
    } else {
      b(sx, y0 + 0.5, -0.1, 0.26, 0.16, 0.4, '#1E2028', { radius: 0.03 });
    }
  }
  slot('ssd', 0.0, y0 + 0.56, 0.12);

  // ---------- Grafikkarten ----------
  for (let i = 0; i < PC_SLOT_MAX.gpu; i++) {
    const gy = y0 + 0.96 + i * 0.31;
    // Steckplatz-Leiste
    b(-0.02, gy, -0.42, 1.0, 0.05, 0.07, '#1B1D22', { radius: 0.02, cast: false });
    if (i < count('gpu')) {
      b(-0.02, gy, 0.02, 1.24, 0.14, 0.68, '#2A2C35', { radius: 0.05 });
      b(-0.02, gy + 0.085, 0.1, 1.12, 0.035, 0.12, glanz(i % 2 ? GOLD : farbe, 1.4), { radius: 0.012, cast: false });
      for (const fx of [-0.32, 0.28]) {
        zylinder(root, fx, gy, 0.36, 0.11, 0.045, '#15161d', { rx: Math.PI / 2, seg: 18 });
        zylinder(root, fx, gy, 0.385, 0.05, 0.03, i % 2 ? farbe : '#8CE0D4', { rx: Math.PI / 2, seg: 12, cast: false });
      }
    }
  }
  slot('gpu', -0.02, y0 + 1.27, 0.16);

  // ---------- RAM-Bänke (rechts) ----------
  for (let i = 0; i < PC_SLOT_MAX.ram; i++) {
    const rx = 0.68 + i * 0.135;
    // Steckplatz (immer sichtbar)
    b(rx, y0 + 1.55, -0.45, 0.065, 1.0, 0.07, '#15171c', { radius: 0.02, cast: false });
    if (i < count('ram')) {
      b(rx, y0 + 1.55, -0.31, 0.095, 1.0, 0.26, '#2A8C7E', { radius: 0.03 });
      b(rx, y0 + 2.06, -0.31, 0.1, 0.05, 0.27, GOLD, { radius: 0.02, cast: false });
      for (const yy of [y0 + 1.2, y0 + 1.5, y0 + 1.8]) {
        b(rx, yy, -0.17, 0.075, 0.16, 0.03, '#1B1D22', { radius: 0.012, cast: false });
      }
    }
  }
  slot('ram', 1.02, y0 + 1.55, -0.04);

  // ---------- CPU-Sockel ----------
  b(-0.29, y0 + 2.42, -0.43, 0.98, 0.42, 0.06, '#20252B', { radius: 0.03 });
  b(-0.29, y0 + 2.42, -0.395, 0.86, 0.3, 0.02, TRACE, { radius: 0.01, cast: false });
  for (let i = 0; i < PC_SLOT_MAX.cpu; i++) {
    const cx = -0.55 + i * 0.26;
    if (i < count('cpu')) {
      b(cx, y0 + 2.42, -0.35, 0.22, 0.24, 0.1, '#E3B04B', { radius: 0.035 });
      b(cx, y0 + 2.42, -0.292, 0.13, 0.14, 0.02, glanz(i % 2 ? farbe : '#3BB5A4', 1.1), { radius: 0.012, cast: false });
      for (const py of [-0.16, 0.16]) b(cx, y0 + 2.42 + py, -0.34, 0.16, 0.03, 0.05, '#C8D2D8', { radius: 0.008, cast: false });
    } else {
      b(cx, y0 + 2.42, -0.38, 0.18, 0.2, 0.04, '#171a20', { radius: 0.02, cast: false });
    }
  }
  slot('cpu', -0.29, y0 + 2.42, -0.18);

  // ---------- Kühler (Reihe oben rechts) ----------
  for (let i = 0; i < PC_SLOT_MAX.cooler; i++) {
    const kx = 0.48 + i * 0.24;
    b(kx, y0 + 2.47, -0.45, 0.19, 0.4, 0.05, '#171a20', { radius: 0.02, cast: false });
    if (i < count('cooler')) {
      b(kx, y0 + 2.47, -0.3, 0.2, 0.46, 0.3, COPPER, { radius: 0.045 });
      for (let j = -1; j <= 1; j++) b(kx, y0 + 2.47, -0.15 + j * 0.005, 0.22, 0.4, 0.03, i % 2 ? '#C8D2D8' : '#E8DCC5', { radius: 0.015, cast: false });
      zylinder(root, kx, y0 + 2.47, -0.13, 0.085, 0.05, '#23262D', { rx: Math.PI / 2, seg: 16, cast: false });
      zylinder(root, kx, y0 + 2.47, -0.105, 0.04, 0.03, glanz(farbe, 1.2), { rx: Math.PI / 2, seg: 10, cast: false });
    }
  }
  slot('cooler', 0.84, y0 + 2.47, -0.05);

  // ---------- Quantenkern (nur wenn alle fünf PCs fertig sind) ----------
  if (komplett && idx === 4) {
    const q = gruppe(root, 0.1, topY + 0.95, 0);
    brick(q, 0.4, 0.4, 0.4, 0, 0, 0, M('#FFF3D0', { emissive: '#FFF3D0', emissiveIntensity: 1.7 }), { radius: 0.1 });
    const ringA = ring(q, 0, 0, 0, 0.62, 0.045, GOLD, { seg: 30, rseg: 8 });
    const ringB = ring(q, 0, 0, 0, 0.46, 0.04, glanz(farbe, 1.4), { rx: Math.PI / 2, seg: 28, rseg: 8 });
    const ringC = ring(q, 0, 0, 0, 0.74, 0.03, M('#F6E7CB', { emissive: '#F6E7CB', emissiveIntensity: 0.8 }), { ry: Math.PI / 2, seg: 30, rseg: 8 });
    spinner.push({ obj: ringA, achse: 'y', tempo: 1.7 });
    spinner.push({ obj: ringB, achse: 'x', tempo: 2.3 });
    spinner.push({ obj: ringC, achse: 'z', tempo: 1.1 });
    quantum.push({ obj: q, basisY: topY + 0.95, phase: 0 });
    for (let i = 0; i < 5; i++) {
      const w = gruppe(q, 0, 0, 0);
      w.rotation.y = i * 1.3;
      brick(w, 0.14, 0.14, 0.14, 0.86, 0.12 * Math.sin(i * 2), 0, i % 2 ? GOLD : farbe, { radius: 0.035, cast: false });
      spinner.push({ obj: w, achse: 'y', tempo: 0.9 });
    }
    zylinder(root, 0.1, topY + 0.22, 0, 0.4, 0.08, M(farbe, { emissive: farbe, emissiveIntensity: 1.0, transparent: true, opacity: 0.55 }), { seg: 24, cast: false });
  }

  // Schattenwurf für alle sichtbaren Klötzchen.
  root.traverse((o) => {
    if (o.isMesh) o.castShadow = o.castShadow !== false;
  });

  root.userData = { spinner, quantum, stufe: s, farbe, slots };
  return root;
}

// Animiert Lüfter, Rädchen und den schwebenden Quantenkern.
export function animierePC(pc, dt, zeit) {
  const ud = pc?.userData;
  if (!ud) return;
  for (const sp of ud.spinner || []) {
    sp.obj.rotation[sp.achse] = (sp.obj.rotation[sp.achse] || 0) + sp.tempo * dt;
  }
  for (const q of ud.quantum || []) {
    q.obj.position.y = q.basisY + Math.sin(zeit * 1.6) * 0.08;
  }
}
