// Baut den Computer für die Werkbank: Stufe 0 = leerer Tisch, Stufe 5 = Quantenrechner.
// Jede Stufe ist ein eigenes Klötzchen-Diorama mit wachsenden Monitoren, Lüftern und Licht.
import * as THREE from 'three';
import { brick, platte, noppe, zylinder, ring, gruppe, material, eigenesMaterial } from './bricks.js';

const DARK = '#2B211C';
const CHARCOAL = '#34343E';
const BEZEL = '#454755';
const CREAM = '#E7D6B4';
const GOLD = '#F4B740';
const COPPER = '#D9773A';
const WOOD = '#6B3F29';
const WOOD_D = '#492A1B';
const PCB = '#1E5645';
const TRACE = '#E3B04B';
const SCREEN_BG = '#0E2228';
const GLOW = '#FFE9B8';

const STUFEN_FARBE = ['#FFC36B', '#FFC36B', '#7CE7E0', '#FFD166', '#FF9460', '#A9F2FF'];

export function buildPC(stufe = 0, optionen = {}) {
  const s = Math.max(0, Math.min(5, stufe | 0));
  const farbe = STUFEN_FARBE[s];
  const root = new THREE.Group();
  root.name = `PC-Stufe-${s}`;
  const spinner = [];
  const quantum = [];

  const M = (c, o) => material(c, o);
  const b = (x, y, z, w, h, d, c, o = {}) => brick(root, w, h, d, x, y, z, c, o);

  // ---------- Schreibtisch ----------
  b(0, 0.66, 0, 6.2, 0.34, 3.4, WOOD, { radius: 0.13 });
  platte(root, 5.75, 0.07, 2.95, 0, 0.865, 0, M('#2B564B', { roughness: 0.5 }), { receive: true });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b(sx * 2.62, 0.33, sz * 1.28, 0.44, 0.66, 0.44, WOOD_D, { radius: 0.06 });
    }
  }
  // Noppen am Tischrand
  for (let i = 0; i < 6; i++) noppe(root, -2.45 + i * 0.98, 0.95, 1.48, '#8A5638', 0.11, 0.06);
  // Tischdeko: ein paar Noppen auf der Platte
  for (const [x, z] of [[-2.55, 1.15], [2.5, -1.25], [-2.5, -1.2]]) noppe(root, x, 0.94, z, '#3E7767', 0.1, 0.055);
  const TISCH = 0.935;

  // ---------- Mainboard ----------
  const boardY = TISCH + 0.045;
  b(-1.4, boardY, 0.22, 2.35, 0.09, 1.05, PCB, { radius: 0.04 });
  // Leiterbahnen
  for (let i = 0; i < 4; i++) {
    b(-2.2 + i * 0.12, boardY + 0.055, 0.3 + i * 0.08, 0.045, 0.02, 0.58 - i * 0.07, TRACE, { radius: 0.008, cast: false });
  }
  b(-1.8, boardY + 0.055, 0.62, 1.0, 0.02, 0.045, TRACE, { radius: 0.008, cast: false });
  b(-0.52, boardY + 0.055, 0.12, 0.05, 0.022, 0.7, GOLD, { radius: 0.008, cast: false });
  // CPU-Sockel + Kühler
  b(-1.72, boardY + 0.07, 0.12, 0.42, 0.07, 0.42, '#20252B', { radius: 0.03 });
  b(-1.72, boardY + 0.13, 0.12, 0.38, 0.07, 0.38, GOLD, { radius: 0.03 });
  for (let i = 0; i < 3; i++) b(-1.72, boardY + 0.19 + i * 0.05, 0.12 + (i % 2 ? 0.03 : -0.03), 0.4, 0.035, 0.34, COPPER, { radius: 0.02 });
  const cpuFan = gruppe(root, -1.72, boardY + 0.34, 0.12);
  zylinder(cpuFan, 0, 0, 0, 0.185, 0.035, '#23262D', { seg: 20 });
  for (let i = 0; i < 4; i++) {
    brick(cpuFan, 0.2, 0.04, 0.09, 0, 0.035, 0, i % 2 ? GOLD : '#D8D2C4', { ry: (i * Math.PI) / 4, radius: 0.025, cast: false });
  }
  spinner.push({ obj: cpuFan, achse: 'y', tempo: 4.5 });
  // RAM-Steckplätze
  for (let i = 0; i < 4; i++) b(-1.02 + i * 0.17, boardY + 0.075, 0.22, 0.1, 0.04, 0.84, '#1B1D22', { radius: 0.02 });
  const ramAnzahl = [0, 2, 2, 4, 4, 4][s];
  for (let i = 0; i < ramAnzahl; i++) {
    const x = -1.02 + i * 0.17;
    b(x, boardY + 0.2, 0.22, 0.085, 0.22, 0.82, '#2A8C7E', { radius: 0.028 });
    for (let j = -1; j <= 1; j++) b(x, boardY + 0.32, 0.22 + j * 0.22, 0.07, 0.035, 0.14, '#1B1D22', { radius: 0.015, cast: false });
    b(x, boardY + 0.32, 0.22, 0.07, 0.02, 0.84, GOLD, { radius: 0.008, cast: false });
  }
  // Kleiner Chipsatz
  b(-0.45, boardY + 0.11, 0.35, 0.26, 0.07, 0.26, '#252A30', { radius: 0.025 });
  b(-0.45, boardY + 0.155, 0.35, 0.12, 0.02, 0.12, farbe, { emissive: farbe, emissiveIntensity: 1.2, radius: 0.01, cast: false });

  // ---------- Leerer Tisch / Anfangszubehör ----------
  if (s === 0) {
    // Werkzeugkiste, Kabelrolle, lose Klötzchen
    b(1.35, TISCH + 0.24, 0.55, 1.05, 0.48, 0.62, COPPER, { radius: 0.08 });
    b(1.35, TISCH + 0.5, 0.55, 1.08, 0.1, 0.66, GOLD, { radius: 0.05 });
    noppe(root, 1.35, TISCH + 0.59, 0.55, DARK, 0.09, 0.05);
    ring(root, 0.35, TISCH + 0.08, 0.95, 0.32, 0.055, '#D8D2C4', { rx: Math.PI / 2, seg: 26, rseg: 7 });
    ring(root, 0.35, TISCH + 0.08, 0.95, 0.2, 0.05, '#3BB5A4', { rx: Math.PI / 2, seg: 22, rseg: 7 });
    b(2.3, TISCH + 0.12, -0.85, 0.42, 0.24, 0.42, '#3BB5A4', { radius: 0.05 });
    b(2.3, TISCH + 0.3, -0.85, 0.3, 0.12, 0.3, GOLD, { radius: 0.04 });
    b(2.0, TISCH + 0.1, .95, 0.36, 0.2, 0.36, GOLD, { radius: 0.05 });
    noppe(root, 2.0, TISCH + 0.23, 0.95, COPPER, 0.085, 0.05);
  }

  // ---------- Monitor(e) ----------
  function monitor(x, z, w, h, farbeMon, neigung = 0, basis = true) {
    const g = gruppe(root, x, TISCH, z);
    g.rotation.y = neigung;
    if (basis) {
      brick(g, w * 0.42, 0.07, 0.52, 0, 0.035, 0, CHARCOAL, { radius: 0.035 });
      brick(g, 0.2, 0.48, 0.18, 0, 0.29, -0.08, CHARCOAL, { radius: 0.05 });
    }
    // Rahmen
    brick(g, w, h, 0.16, 0, 0.53 + h / 2, 0, CHARCOAL, { radius: 0.1 });
    brick(g, w - 0.08, h - 0.08, 0.06, 0, 0.53 + h / 2, 0.075, BEZEL, { radius: 0.065 });
    // Bildschirm
    const sy = 0.55 + h / 2;
    brick(g, w - 0.2, h - 0.2, 0.035, 0, sy, 0.108, M(SCREEN_BG, { emissive: farbeMon, emissiveIntensity: 0.32, roughness: 0.2 }), { radius: 0.05, cast: false });
    // Code-Zeilen
    const links = -(w - 0.2) / 2 + 0.14;
    const zeilen = [
      [w * 0.3, 0.555, farbeMon],
      [w * 0.46, 0.5, '#F4E6C8'],
      [w * 0.22, 0.445, '#4DC3B2'],
      [w * 0.38, 0.39, '#F4E6C8'],
      [w * 0.27, 0.335, GOLD],
    ];
    for (const [lw, fy, fc] of zeilen) {
      brick(g, lw, 0.045, 0.02, links + lw / 2, 0.53 + h * fy, 0.132, M(fc, { emissive: fc, emissiveIntensity: 1.0, roughness: 0.3 }), { radius: 0.012, cast: false });
    }
    // Zwei kleine Pixel-Augen oben rechts
    for (const sx of [-1, 1]) {
      brick(g, 0.085, 0.11, 0.02, w * 0.26 + sx * 0.07, 0.53 + h * 0.72, 0.132, M(GLOW, { emissive: GLOW, emissiveIntensity: 1.4 }), { radius: 0.02, cast: false });
    }
    // LED
    zylinder(g, w / 2 - 0.12, 0.53 + 0.07, 0.15, 0.03, 0.02, M(farbeMon, { emissive: farbeMon, emissiveIntensity: 1.5 }), { rx: Math.PI / 2, seg: 12, cast: false });
    return g;
  }

  // ---------- Gehäuse ----------
  function tower() {
    const fanCount = [0, 1, 2, 2, 3, 4][s];
    const caseH = [0, 2.2, 2.5, 2.9, 3.3, 3.8][s];
    const caseW = [0, 1.36, 1.46, 1.56, 1.66, 1.76][s];
    const caseD = 1.62;
    const cx = 1.72 - (s - 1) * 0.02;
    const cz = -0.32;
    const caseColor = s === 1 ? CREAM : s === 2 ? CHARCOAL : '#2B2D38';
    const bezelColor = s === 1 ? '#D8C39A' : BEZEL;
    const baseY = TISCH;
    const topY = baseY + caseH - 0.14;

    // Füße
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b(cx + sx * (caseW / 2 - 0.2), baseY + 0.06, cz + sz * (caseD / 2 - 0.22), 0.26, 0.12, 0.26, DARK, { radius: 0.04 });
    // Korpus
    b(cx, baseY + caseH / 2, cz, caseW, caseH, caseD, caseColor, { radius: 0.1 });
    // Frontblende
    const frontZ = cz + caseD / 2;
    b(cx, baseY + caseH / 2, frontZ + 0.025, caseW - 0.12, caseH - 0.12, 0.07, bezelColor, { radius: 0.075 });
    // Laufwerksschächte oben
    const schachtY = baseY + caseH - 0.35;
    const schachtAnzahl = s === 1 ? 2 : 2 + (s >= 4 ? 1 : 0);
    for (let i = 0; i < schachtAnzahl; i++) {
      b(cx - 0.2, schachtY - i * 0.16, frontZ + 0.07, caseW * 0.48, 0.08, 0.045, '#1E2028', { radius: 0.025 });
      b(cx - 0.2, schachtY - i * 0.16, frontZ + 0.095, caseW * 0.3, 0.025, 0.02, i === 0 ? farbe : GOLD, { radius: 0.008, cast: false });
    }
    // Power-Knopf + LEDs
    zylinder(root, cx + caseW * 0.25, baseY + caseH - 0.3, frontZ + 0.075, 0.085, 0.06, s === 1 ? GOLD : farbe, { rx: Math.PI / 2, seg: 18, emissive: undefined });
    zylinder(root, cx + caseW * 0.25, baseY + caseH - 0.52, frontZ + 0.07, 0.032, 0.04, M(farbe, { emissive: farbe, emissiveIntensity: 1.6 }), { rx: Math.PI / 2, seg: 12, cast: false });

    // Lüfter vorne
    const r = 0.24;
    const positionen = [
      [[0, 0.95]],
      [[0, 0.92], [0, 1.62]],
      [[-0.33, 0.85], [0.33, 0.85], [0, 1.55]],
      [[-0.33, 0.88], [0.33, 0.88], [-0.33, 1.58], [0.33, 1.58]],
    ][Math.max(0, fanCount - 1)] || [];
    for (let i = 0; i < positionen.length; i++) {
      const [ox, oy] = positionen[i];
      const fx = cx + ox;
      const fy = baseY + oy;
      const fz = frontZ + 0.085;
      zylinder(root, fx, fy, fz - 0.025, r + 0.02, 0.05, '#1B1D24', { rx: Math.PI / 2, seg: 24 });
      ring(root, fx, fy, fz + 0.01, r, 0.052, s === 1 ? '#9C8763' : i % 2 ? farbe : '#5C6070', { seg: 26, rseg: 8 });
      const rot = gruppe(root, fx, fy, fz + 0.025);
      zylinder(rot, 0, 0, 0, 0.075, 0.07, DARK, { rx: Math.PI / 2, seg: 14 });
      for (let k = 0; k < 5; k++) {
        const blatt = gruppe(rot, 0, 0, 0);
        blatt.rotation.z = (k / 5) * Math.PI * 2;
        brick(blatt, r * 0.8, 0.1, 0.035, r * 0.42, 0, 0, s === 1 ? '#6F7B80' : i % 2 ? farbe : '#8CE0D4', { radius: 0.03, cast: false });
      }
      spinner.push({ obj: rot, achse: 'z', tempo: 5 + i * 0.9 + s * 0.6 });
    }

    // Seitenscheibe rechts mit Innenleben
    if (s >= 2) {
      const wx = cx + caseW / 2 + 0.025;
      const glasH = Math.min(1.25, caseH * 0.42);
      const gy = baseY + caseH * 0.52;
      b(wx, gy, cz + 0.05, 0.035, glasH, 1.0, '#15262C', { radius: 0.03, cast: false });
      const innenMat = eigenesMaterial('#1B323C', { emissive: farbe, emissiveIntensity: 0.25, roughness: 0.3 });
      b(wx + 0.035, gy, cz + 0.05, 0.025, glasH - 0.14, 0.86, innenMat, { radius: 0.025, cast: false });
      // Grafikkarten hinter dem Glas
      const gpuCount = s >= 4 ? 2 : 1;
      for (let g = 0; g < gpuCount; g++) {
        const gyy = gy + 0.18 - g * 0.4;
        b(wx + 0.075, gyy, cz + 0.05, 0.07, 0.24, 0.8, '#2A2C35', { radius: 0.035, cast: false });
        b(wx + 0.115, gyy + 0.03, cz + 0.05, 0.025, 0.055, 0.68, M(g % 2 ? GOLD : farbe, { emissive: g % 2 ? GOLD : farbe, emissiveIntensity: 1.35 }), { radius: 0.012, cast: false });
      }
      // RGB-Streifen an der Glaskante
      b(wx + 0.03, gy - glasH / 2 + 0.05, cz + 0.56, 0.04, glasH - 0.1, 0.045, M(farbe, { emissive: farbe, emissiveIntensity: 1.5 }), { radius: 0.02, cast: false });
      // Rahmen um das Glas
      for (const yy of [gy - glasH / 2, gy + glasH / 2]) b(wx + 0.02, yy, cz + 0.05, 0.065, 0.07, 1.08, '#5B5E6E', { radius: 0.03 });
    }

    // Deckel-Beleuchtung
    if (s >= 2) {
      b(cx, baseY + caseH + 0.03, cz + 0.35, caseW * 0.72, 0.06, 0.1, M(farbe, { emissive: farbe, emissiveIntensity: 1.5 }), { radius: 0.03, cast: false });
      b(cx, baseY + caseH + 0.03, cz - 0.35, caseW * 0.72, 0.06, 0.1, M(GOLD, { emissive: GOLD, emissiveIntensity: 1.1 }), { radius: 0.03, cast: false });
    }
    // Griff / Kühlerkamm oben
    for (let i = 0; i < (s >= 3 ? 5 : 2); i++) {
      b(cx - 0.3 + i * 0.15, baseY + caseH + 0.1, cz - 0.05, 0.07, 0.14, 0.7, s === 1 ? CREAM : '#50535F', { radius: 0.03 });
    }

    // Quantenkern bei Stufe 5
    if (s >= 5) {
      const q = gruppe(root, cx, topY + 0.95, cz);
      const kern = brick(q, 0.36, 0.36, 0.36, 0, 0, 0, M('#FFF3D0', { emissive: '#FFF3D0', emissiveIntensity: 1.7 }), { radius: 0.09 });
      const ringA = ring(q, 0, 0, 0, 0.58, 0.045, GOLD, { seg: 30, rseg: 8 });
      const ringB = ring(q, 0, 0, 0, 0.44, 0.04, M(farbe, { emissive: farbe, emissiveIntensity: 1.4 }), { rx: Math.PI / 2, seg: 28, rseg: 8 });
      const ringC = ring(q, 0, 0, 0, 0.7, 0.03, M('#F6E7CB', { emissive: '#F6E7CB', emissiveIntensity: 0.8 }), { ry: Math.PI / 2, seg: 30, rseg: 8 });
      spinner.push({ obj: ringA, achse: 'y', tempo: 1.7 });
      spinner.push({ obj: ringB, achse: 'x', tempo: 2.3 });
      spinner.push({ obj: ringC, achse: 'z', tempo: 1.1 });
      quantum.push({ obj: q, basisY: topY + 0.95, phase: 0 });
      for (let i = 0; i < 5; i++) {
        const w = gruppe(q, 0, 0, 0);
        w.rotation.y = i * 1.3;
        brick(w, 0.14, 0.14, 0.14, 0.82, 0.12 * Math.sin(i * 2), 0, i % 2 ? GOLD : farbe, { radius: 0.035, cast: false });
        spinner.push({ obj: w, achse: 'y', tempo: 0.9 });
      }
      // Leuchtsäule unter dem Kern
      zylinder(root, cx, topY + 0.22, cz, 0.34, 0.08, M(farbe, { emissive: farbe, emissiveIntensity: 1.0, transparent: true, opacity: 0.55 }), { seg: 24, cast: false });
    }
    return { cx, cz, caseH, caseW, topY };
  }

  // ---------- Aufbau nach Stufe ----------
  if (s === 0) {
    // Nur Tisch und Mainboard
  } else if (s === 1) {
    monitor(-1.42, -0.66, 1.86, 1.06, '#8ADFD6', 0.04);
    tower();
    keyboard(-1.42, 1.26, 1.7);
    maus(-0.24, 1.3);
    becher(2.55, 1.22, '#3BB5A4');
  } else if (s === 2) {
    monitor(-1.42, -0.68, 2.12, 1.2, '#79E6DC', 0.03);
    tower();
    keyboard(-1.42, 1.27, 1.9);
    maus(-0.2, 1.31);
    becher(2.62, 1.24, '#D9773A');
    b(-0.12, TISCH + 0.14, 0.5, 0.46, 0.28, 0.62, '#252A32', { radius: 0.06 });
    b(-0.12, TISCH + 0.29, 0.5, 0.28, 0.035, 0.34, farbe, { radius: 0.02, cast: false, materialOpts: { emissive: farbe, emissiveIntensity: 1.1 } });
  } else if (s === 3) {
    monitor(-2.05, -0.68, 1.42, 1.15, '#FFD166', -0.24);
    monitor(-0.62, -0.68, 1.42, 1.15, '#FFD166', 0.24);
    tower();
    keyboard(-1.35, 1.28, 1.95);
    maus(-0.08, 1.32);
    becher(2.6, 1.24, '#D9773A');
    b(-0.15, TISCH + 0.14, 0.52, 0.46, 0.28, 0.62, '#252A32', { radius: 0.06 });
    // Headset-Halter
    b(0.35, TISCH + 0.3, 1.36, 0.16, 0.6, 0.16, CHARCOAL, { radius: 0.05 });
    ring(root, 0.35, TISCH + 0.68, 1.36, 0.22, 0.05, GOLD, { seg: 24, rseg: 7, bogen: Math.PI });
    for (const sx of [-1, 1]) zylinder(root, 0.35 + sx * 0.22, TISCH + 0.6, 1.36, 0.11, 0.12, farbe, { rz: Math.PI / 2, seg: 16 });
  } else if (s === 4) {
    monitor(-2.12, -0.7, 1.52, 1.28, '#FF9B62', -0.26);
    monitor(-0.58, -0.7, 1.52, 1.28, '#FF9B62', 0.26);
    tower();
    keyboard(-1.35, 1.28, 2.05);
    maus(-0.05, 1.33);
    becher(2.58, 1.24, '#D9773A');
    b(-0.15, TISCH + 0.14, 0.52, 0.46, 0.28, 0.62, '#252A32', { radius: 0.06 });
    b(-0.15, TISCH + 0.3, 0.52, 0.3, 0.04, 0.36, '#FF9B62', { radius: 0.02, cast: false, materialOpts: { emissive: '#FF9B62', emissiveIntensity: 1.1 } });
    b(0.35, TISCH + 0.3, 1.36, 0.16, 0.6, 0.16, CHARCOAL, { radius: 0.05 });
    ring(root, 0.35, TISCH + 0.68, 1.36, 0.22, 0.05, GOLD, { seg: 24, rseg: 7, bogen: Math.PI });
    for (const sx of [-1, 1]) zylinder(root, 0.35 + sx * 0.22, TISCH + 0.6, 1.36, 0.11, 0.12, '#FF9B62', { rz: Math.PI / 2, seg: 16 });
  } else if (s === 5) {
    // Drei Monitore, mittlerer großer Bildschirm
    monitor(-2.34, -0.66, 1.2, 1.18, '#A9F2FF', -0.46);
    monitor(-0.3, -0.66, 1.2, 1.18, '#A9F2FF', 0.46);
    monitor(-1.32, -0.72, 1.9, 1.38, '#8FEAFF', 0);
    tower();
    keyboard(-1.32, 1.28, 2.1);
    maus(0.0, 1.33);
    becher(2.58, 1.24, '#3BB5A4');
    b(-0.15, TISCH + 0.14, 0.52, 0.46, 0.28, 0.62, '#252A32', { radius: 0.06 });
    b(-0.15, TISCH + 0.3, 0.52, 0.3, 0.04, 0.36, '#A9F2FF', { radius: 0.02, cast: false, materialOpts: { emissive: '#A9F2FF', emissiveIntensity: 1.2 } });
  }

  // ---------- Tastatur & Maus ----------
  function keyboard(x, z, w) {
    const g = gruppe(root, x, TISCH, z);
    g.rotation.x = -0.05;
    brick(g, w, 0.09, 0.56, 0, 0.045, 0, CHARCOAL, { radius: 0.04 });
    const cols = 8, rows = 3;
    const feldW = (w - 0.24) / cols;
    for (let c = 0; c < cols; c++) {
      for (let rr = 0; rr < rows; rr++) {
        const farbeTaste = (c === 0 && rr === 0) || (c === cols - 1 && rr === rows - 1) ? farbe : rr === 0 ? '#D9D4C5' : '#F0E6D2';
        brick(g, feldW * 0.78, 0.055, 0.115, -w / 2 + 0.14 + c * feldW + feldW / 2 - 0.02, 0.115, -0.15 + rr * 0.15, farbeTaste, { radius: 0.02, cast: false });
      }
    }
    brick(g, 0.62, 0.055, 0.115, 0.05, 0.115, 0.165, farbe, { radius: 0.02, cast: false });
  }
  function maus(x, z) {
    const g = gruppe(root, x, TISCH, z);
    brick(g, 0.3, 0.1, 0.44, 0, 0.06, 0, s % 2 ? '#E8DCC5' : CHARCOAL, { radius: 0.05 });
    brick(g, 0.06, 0.035, 0.12, 0, 0.125, -0.09, farbe, { radius: 0.015, cast: false, materialOpts: { emissive: farbe, emissiveIntensity: 0.9 } });
  }
  function becher(x, z, farbeB) {
    const g = gruppe(root, x, TISCH, z);
    zylinder(g, 0, 0.16, 0, 0.16, 0.32, farbeB, { seg: 18 });
    zylinder(g, 0, 0.325, 0, 0.135, 0.03, '#3B2418', { seg: 18, cast: false });
    ring(g, 0.18, 0.16, 0, 0.1, 0.035, farbeB, { seg: 16, rseg: 7 });
    noppe(g, 0, 0.34, 0, farbeB, 0.09, 0.03, { materialOpts: { emissive: farbeB, emissiveIntensity: 0.25 } });
  }

  root.traverse((o) => {
    if (o.isMesh) o.castShadow = o.castShadow !== false;
  });
  root.userData = { spinner, quantum, stufe: s, farbe };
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
