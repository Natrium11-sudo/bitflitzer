// Baut den Funken aus Klötzchen: Körper, Kopf, Arme, Beine, Antenne, Rücken.
// Jede Variante ist ein sichtbares Teil; Spezialteile bringen sichtbare Extras
// (Federn, Magnetgreifer, Schutzschild, Propeller, Akku …).
import * as THREE from 'three';
import { brick, noppe, zylinder, ring, kugel, gruppe, material } from './bricks.js';
import { damp } from '../rng.js';

const DARK = '#2B211C';
const GOLD = '#F4B740';
const TEAL = '#3BB5A4';
const CREAM = '#F2E3C6';
const GLOW = '#FFE9B8';
const CYAN = '#74EDE0';

export function buildFunke(cfg = {}, optionen = {}) {
  const eq = cfg.ausgeruestet || {};
  const P = cfg.farben?.primaer || '#E8752E';
  const S = cfg.farben?.sekundaer || '#3BA79A';

  const MP = material(P);
  const MS = material(S);
  const MD = material(DARK, { roughness: 0.5, metalness: 0.15 });
  const MG = material(CREAM, { roughness: 0.34 });
  const MA = material(GOLD, { roughness: 0.28, metalness: 0.45 });
  const MT = material(TEAL, { roughness: 0.34 });
  const MMetall = material('#C8D2D8', { roughness: 0.24, metalness: 0.82 });
  const MScreen = material('#14242A', { roughness: 0.22, metalness: 0.25 });
  const MGlow = material(GLOW, { emissive: GLOW, emissiveIntensity: 1.5, roughness: 0.35 });
  const MCyan = material(CYAN, { emissive: CYAN, emissiveIntensity: 1.25, roughness: 0.35 });

  const root = new THREE.Group();
  root.name = 'Funke';
  const rig = new THREE.Group();
  root.add(rig);
  root.scale.setScalar(optionen.massstab ?? 1.1);

  const refs = {
    root,
    rig,
    legs: [],
    arms: [],
    kopf: null,
    antenne: null,
    rotor: null,
    schildBlase: null,
    teile: { ...eq },
  };

  // ---------- Beine ----------
  function baueBein(seite) {
    const g = gruppe(rig, seite * 0.27, 0.62, 0);
    const variante = eq.beine || 'beine_feder';
    if (variante === 'beine_feder') {
      brick(g, 0.25, 0.1, 0.27, 0, -0.035, 0, MS, { radius: 0.035 });
      zylinder(g, 0, -0.25, 0, 0.035, 0.32, MD, { seg: 8, cast: false });
      for (const y of [-0.15, -0.25, -0.35]) {
        ring(g, 0, y, 0, 0.105, 0.034, MA, { rx: Math.PI / 2, rseg: 6, seg: 16 });
      }
      brick(g, 0.3, 0.16, 0.44, 0, -0.54, 0.06, S, { radius: 0.055 });
      brick(g, 0.31, 0.07, 0.15, 0, -0.475, 0.2, MP, { radius: 0.03 });
      noppe(g, 0, -0.44, 0.06, GOLD, 0.085, 0.05);
    } else if (variante === 'beine_schienen') {
      brick(g, 0.24, 0.12, 0.27, 0, -0.05, 0, MS, { radius: 0.04 });
      brick(g, 0.14, 0.25, 0.15, 0, -0.23, 0, MD, { radius: 0.035 });
      brick(g, 0.17, 0.13, 0.68, 0, -0.48, 0.1, MMetall, { radius: 0.04 });
      brick(g, 0.2, 0.07, 0.2, 0, -0.43, 0.28, MP, { radius: 0.03 });
      for (const z of [-0.12, 0.32]) {
        zylinder(g, 0.09, -0.545, z, 0.085, 0.05, MA, { rz: Math.PI / 2, seg: 14 });
        zylinder(g, -0.09, -0.545, z, 0.085, 0.05, MA, { rz: Math.PI / 2, seg: 14 });
      }
      noppe(g, 0, -0.39, 0, GOLD, 0.08, 0.05);
    } else {
      brick(g, 0.25, 0.34, 0.3, 0, -0.19, 0, MS, { radius: 0.055 });
      brick(g, 0.16, 0.1, 0.18, 0, -0.39, 0, MD, { radius: 0.035 });
      brick(g, 0.32, 0.2, 0.45, 0, -0.52, 0.06, P, { radius: 0.06 });
      noppe(g, 0, -0.415, 0.14, GOLD, 0.085, 0.05);
    }
    refs.legs.push(g);
  }
  baueBein(-1);
  baueBein(1);

  // ---------- Körper ----------
  brick(rig, 0.88, 0.74, 0.58, 0, 1.08, 0, MP, { radius: 0.095 });
  brick(rig, 0.72, 0.12, 0.52, 0, 0.705, 0, MD, { radius: 0.04 });
  for (const sx of [-1, 1]) {
    noppe(rig, sx * 0.33, 1.37, 0.27, S, 0.085, 0.05, { rx: Math.PI / 2 });
  }

  const koerper = eq.koerper || 'koerper_klotz';
  if (koerper === 'koerper_akku') {
    brick(rig, 0.48, 0.32, 0.08, 0, 1.1, 0.305, MS, { radius: 0.04 });
    brick(rig, 0.2, 0.1, 0.035, 0, 1.13, 0.355, MCyan, { radius: 0.02 });
    for (const sx of [-1, 1]) {
      zylinder(rig, sx * 0.21, 1.16, -0.37, 0.125, 0.5, MT, { seg: 16 });
      zylinder(rig, sx * 0.21, 1.425, -0.37, 0.1, 0.055, MA, { seg: 16 });
      zylinder(rig, sx * 0.21, 1.2, -0.37, 0.134, 0.055, MA, { seg: 16 });
      noppe(rig, sx * 0.21, 1.475, -0.37, GOLD, 0.07, 0.05);
    }
  } else if (koerper === 'koerper_chip') {
    const platine = material('#1D4B44', { roughness: 0.32, metalness: 0.2 });
    brick(rig, 0.6, 0.44, 0.075, 0, 1.1, 0.305, platine, { radius: 0.035 });
    brick(rig, 0.25, 0.23, 0.065, 0, 1.12, 0.36, MD, { radius: 0.025 });
    brick(rig, 0.15, 0.035, 0.025, 0, 1.16, 0.397, MCyan, { radius: 0.012 });
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        brick(rig, 0.045, 0.06, 0.035, sx * 0.33, 0.95 + i * 0.095, 0.325, MA, { radius: 0.012, cast: false });
        brick(rig, 0.06, 0.035, 0.03, sx * 0.13, 0.955 + i * 0.1, 0.365, MA, { radius: 0.012, cast: false });
      }
    }
    brick(rig, 0.36, 0.035, 0.03, 0.04, 1.0, 0.36, MA, { radius: 0.012, cast: false });
  } else {
    brick(rig, 0.48, 0.31, 0.085, 0, 1.1, 0.305, MS, { radius: 0.045 });
    ring(rig, 0, 1.15, 0.355, 0.16, 0.032, MA, { seg: 22, rseg: 7 });
    zylinder(rig, 0, 1.15, 0.352, 0.105, 0.05, MGlow, { rx: Math.PI / 2, seg: 20, cast: false });
    for (const sx of [-1, 1]) {
      brick(rig, 0.11, 0.06, 0.04, sx * 0.13, 0.965, 0.36, MG, { radius: 0.02, cast: false });
    }
  }

  // ---------- Kopf ----------
  const kopf = gruppe(rig, 0, 1.79, 0);
  refs.kopf = kopf;
  const kopfVariante = eq.kopf || 'kopf_lampe';

  if (kopfVariante === 'kopf_visor') {
    brick(kopf, 0.78, 0.56, 0.62, 0, 0, 0, MP, { radius: 0.1 });
    brick(kopf, 0.66, 0.21, 0.085, 0, 0.02, 0.32, MScreen, { radius: 0.055 });
    for (const sx of [-1, 1]) {
      brick(kopf, 0.11, 0.14, 0.035, sx * 0.15, 0.02, 0.372, MCyan, { radius: 0.025, cast: false });
      zylinder(kopf, sx * 0.43, 0, 0, 0.13, 0.1, MA, { rz: Math.PI / 2, seg: 18 });
      noppe(kopf, sx * 0.2, 0.3, -0.05, S, 0.125, 0.06);
    }
    brick(kopf, 0.36, 0.07, 0.09, 0, 0.295, 0.1, S, { radius: 0.03 });
  } else if (kopfVariante === 'kopf_roehre') {
    brick(kopf, 0.82, 0.62, 0.54, 0, 0, 0, MS, { radius: 0.1 });
    brick(kopf, 0.55, 0.42, 0.24, 0, -0.01, -0.35, MP, { radius: 0.07 });
    brick(kopf, 0.72, 0.5, 0.075, 0, 0, 0.295, MG, { radius: 0.055 });
    brick(kopf, 0.58, 0.38, 0.06, 0, 0.02, 0.335, MScreen, { radius: 0.06 });
    for (const sx of [-1, 1]) {
      zylinder(kopf, sx * 0.14, 0.03, 0.37, 0.08, 0.045, MGlow, { rx: Math.PI / 2, seg: 18, cast: false });
      noppe(kopf, sx * 0.23, 0.33, -0.08, S, 0.115, 0.06);
    }
    zylinder(kopf, 0.27, -0.19, 0.36, 0.036, 0.05, MA, { rx: Math.PI / 2, seg: 12 });
    zylinder(kopf, 0.17, -0.19, 0.36, 0.036, 0.05, MP, { rx: Math.PI / 2, seg: 12 });
    brick(kopf, 0.32, 0.048, 0.035, -0.04, 0.275, 0.34, MD, { radius: 0.012, cast: false });
  } else {
    brick(kopf, 0.76, 0.58, 0.62, 0, 0, 0, MS, { radius: 0.1 });
    brick(kopf, 0.58, 0.36, 0.065, 0, -0.02, 0.31, MScreen, { radius: 0.05 });
    for (const sx of [-1, 1]) {
      ring(kopf, sx * 0.15, 0.0, 0.335, 0.1, 0.026, MA, { seg: 20, rseg: 7, cast: false });
      zylinder(kopf, sx * 0.15, 0.0, 0.35, 0.085, 0.04, MGlow, { rx: Math.PI / 2, seg: 18, cast: false });
      noppe(kopf, sx * 0.21, 0.3, -0.06, MP, 0.125, 0.06);
      zylinder(kopf, sx * 0.41, 0, 0, 0.1, 0.08, MA, { rz: Math.PI / 2, seg: 16 });
      brick(kopf, 0.08, 0.07, 0.035, sx * 0.21, -0.13, 0.345, MP, { radius: 0.02, cast: false });
    }
    // Stirnlämpchen
    brick(kopf, 0.2, 0.1, 0.09, 0, 0.2, 0.31, MA, { radius: 0.035 });
    zylinder(kopf, 0, 0.2, 0.36, 0.045, 0.03, MGlow, { rx: Math.PI / 2, seg: 12, cast: false });
  }

  // ---------- Antenne ----------
  const antenne = gruppe(kopf, 0, 0.31, -0.04);
  refs.antenne = antenne;
  const antennenVariante = eq.antenne || 'antenne_funk';
  if (antennenVariante === 'antenne_ohren') {
    for (const sx of [-1, 1]) {
      zylinder(antenne, sx * 0.125, 0.16, 0, 0.026, 0.34, MA, { rz: sx * -0.3, seg: 8 });
      kugel(antenne, sx * 0.225, 0.34, 0, 0.095, sx < 0 ? MT : MA);
      zylinder(antenne, sx * 0.06, 0.0, 0, 0.07, 0.07, MP, { seg: 12 });
    }
  } else if (antennenVariante === 'antenne_blitz') {
    const MZink = material('#FFD35A', { roughness: 0.25, metalness: 0.55, emissive: '#7a4b05', emissiveIntensity: 0.35 });
    brick(antenne, 0.075, 0.16, 0.075, 0, 0.09, 0, MZink, { rz: 0.45, radius: 0.025 });
    brick(antenne, 0.075, 0.16, 0.075, 0.025, 0.23, 0, MZink, { rz: -0.5, radius: 0.025 });
    brick(antenne, 0.075, 0.16, 0.075, -0.005, 0.37, 0, MZink, { rz: 0.45, radius: 0.025 });
    kugel(antenne, -0.025, 0.48, 0, 0.075, MGlow);
    zylinder(antenne, 0, 0.0, 0, 0.085, 0.07, MP, { seg: 12 });
  } else {
    zylinder(antenne, 0, 0.15, 0, 0.026, 0.3, MD, { seg: 8 });
    zylinder(antenne, 0, 0.02, 0, 0.08, 0.07, MP, { seg: 12 });
    kugel(antenne, 0, 0.36, 0, 0.098, MGlow);
    ring(antenne, 0, 0.36, 0, 0.1, 0.022, MA, { seg: 18, rseg: 6, rx: Math.PI / 2 });
  }

  // ---------- Arme ----------
  function baueArm(seite) {
    const g = gruppe(rig, seite * 0.6, 1.3, 0);
    const variante = eq.arme || 'arme_stummel';
    if (variante === 'arme_greif') {
      zylinder(g, 0, 0, 0, 0.115, 0.17, MA, { rz: Math.PI / 2, seg: 16 });
      brick(g, 0.17, 0.2, 0.17, seite * 0.02, -0.14, 0, MD, { radius: 0.04 });
      brick(g, 0.16, 0.2, 0.16, seite * 0.03, -0.32, 0, MP, { radius: 0.04 });
      ring(g, seite * 0.04, -0.43, 0, 0.1, 0.026, MD, { seg: 18, rseg: 6 });
      for (const sx of [-1, 1]) {
        brick(g, 0.08, 0.25, 0.11, seite * 0.04 + sx * 0.095, -0.53, 0.01, MA, { rz: sx * -0.28, radius: 0.03 });
        brick(g, 0.075, 0.085, 0.12, seite * 0.04 + sx * 0.065, -0.655, 0.035, MP, { rz: sx * 0.35, radius: 0.03 });
      }
      zylinder(g, seite * 0.04, -0.44, 0.035, 0.055, 0.05, MGlow, { rx: Math.PI / 2, seg: 14, cast: false });
    } else if (variante === 'arme_hammer') {
      brick(g, 0.19, 0.24, 0.2, 0, -0.1, 0, MD, { radius: 0.05 });
      brick(g, 0.34, 0.33, 0.35, seite * 0.03, -0.36, 0, MS, { radius: 0.085 });
      brick(g, 0.355, 0.075, 0.365, seite * 0.03, -0.36, 0, MA, { radius: 0.035 });
      for (const sx of [-1, 1]) {
        noppe(g, seite * 0.03 + sx * 0.085, -0.36, 0.185, GOLD, 0.06, 0.04, { rx: Math.PI / 2 });
      }
    } else {
      brick(g, 0.2, 0.24, 0.22, 0, -0.1, 0, MP, { radius: 0.055 });
      brick(g, 0.27, 0.25, 0.29, seite * 0.02, -0.34, 0, MS, { radius: 0.065 });
      noppe(g, seite * 0.02, -0.34, 0.15, GOLD, 0.085, 0.05, { rx: Math.PI / 2 });
    }
    refs.arms.push(g);
  }
  baueArm(-1);
  baueArm(1);

  // ---------- Rücken ----------
  const ruecken = eq.ruecken || 'ruecken_pack';
  if (ruecken === 'ruecken_schild') {
    brick(rig, 0.6, 0.64, 0.11, 0, 1.24, -0.39, MA, { radius: 0.09 });
    brick(rig, 0.46, 0.5, 0.06, 0, 1.24, -0.455, MP, { radius: 0.06 });
    ring(rig, 0, 1.24, -0.49, 0.17, 0.035, MA, { seg: 22, rseg: 7 });
    zylinder(rig, 0, 1.24, -0.5, 0.1, 0.04, MCyan, { rx: Math.PI / 2, seg: 18 });
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) noppe(rig, sx * 0.23, 1.24 + sy * 0.25, -0.445, MA, 0.05, 0.04, { rx: Math.PI / 2 });
  } else if (ruecken === 'ruecken_propeller') {
    brick(rig, 0.22, 0.36, 0.16, 0, 1.48, -0.4, MD, { radius: 0.05 });
    brick(rig, 0.34, 0.12, 0.2, 0, 1.31, -0.4, MS, { radius: 0.045 });
    zylinder(rig, 0, 1.68, -0.4, 0.04, 0.2, MA, { seg: 10 });
    const rotor = gruppe(rig, 0, 1.8, -0.42);
    zylinder(rotor, 0, 0, 0.02, 0.085, 0.12, MA, { rx: Math.PI / 2, seg: 16 });
    for (let i = 0; i < 2; i++) {
      const b = gruppe(rotor, 0, 0, 0);
      b.rotation.z = i * Math.PI;
      brick(b, 0.66, 0.09, 0.045, 0, 0, 0.05, MT, { radius: 0.035 });
      brick(b, 0.1, 0.11, 0.06, 0.3, 0, 0.05, MG, { radius: 0.025 });
    }
    refs.rotor = rotor;
  } else {
    brick(rig, 0.5, 0.5, 0.24, 0, 1.2, -0.39, MS, { radius: 0.085 });
    zylinder(rig, 0, 1.48, -0.4, 0.095, 0.5, MG, { rz: Math.PI / 2, seg: 16 });
    for (const sx of [-1, 1]) {
      zylinder(rig, sx * 0.255, 1.48, -0.4, 0.06, 0.055, MP, { rz: Math.PI / 2, seg: 14 });
      brick(rig, 0.07, 0.3, 0.06, sx * 0.17, 1.17, -0.52, MP, { radius: 0.025 });
    }
    noppe(rig, 0, 1.2, -0.52, GOLD, 0.085, 0.05, { rx: Math.PI / 2 });
  }

  // ---------- Schildblase (nur im Lauf sichtbar) ----------
  const bubbleMat = new THREE.MeshBasicMaterial({
    color: CYAN,
    transparent: true,
    opacity: 0.15,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(1.12, 20, 14), bubbleMat);
  bubble.position.set(0, 1.2, 0);
  bubble.visible = false;
  bubble.renderOrder = 3;
  root.add(bubble);
  refs.schildBlase = bubble;

  // Schattenwurf für alle sichtbaren Klötzchen.
  root.traverse((o) => {
    if (o.isMesh && o !== bubble) o.castShadow = true;
  });

  // ---------- Animation ----------
  let phase = 0;
  let zeit = 0;
  const jetzt = { legL: 0, legR: 0, armL: 0, armR: 0, rutsch: 0, luft: 0, rz: 0, ry: 0, y: 0, rx: 0 };

  function update(dt, z = {}) {
    const tempo = z.tempo ?? 0;
    const lauf = !!z.lauf;
    const rutschen = !!z.rutschen;
    const luft = !!z.luft;
    const neigen = z.neigen ?? 0;
    const angriff = z.angriff ?? 0;
    zeit += dt;
    if (lauf && !rutschen) phase += dt * (5.5 + tempo * 8.5);

    const schritt = Math.sin(phase);
    const amp = 0.72;
    let legL = 0, legR = 0, armL = 0, armR = 0;
    if (luft) {
      legL = -0.62; legR = 0.42; armL = -1.9; armR = -1.75;
    } else if (rutschen) {
      legL = 0.28; legR = 0.42; armL = -0.5; armR = -0.45;
    } else if (lauf) {
      legL = schritt * amp; legR = -schritt * amp;
      armL = -schritt * amp * 0.85; armR = schritt * amp * 0.85;
    }
    if (angriff > 0) {
      const stoss = Math.sin(Math.min(1, angriff) * Math.PI);
      const ziel = -1.85 * stoss;
      const k = 1 - Math.exp(-dt * 34);
      jetzt.armL += (ziel - jetzt.armL) * k;
      jetzt.armR += (ziel - jetzt.armR) * k;
    } else {
      jetzt.armL = damp(jetzt.armL, armL, 16, dt);
      jetzt.armR = damp(jetzt.armR, armR, 16, dt);
    }
    jetzt.legL = damp(jetzt.legL, legL, 18, dt);
    jetzt.legR = damp(jetzt.legR, legR, 18, dt);

    refs.legs[0].rotation.x = jetzt.legL;
    refs.legs[1].rotation.x = jetzt.legR;
    refs.arms[0].rotation.x = jetzt.armL;
    refs.arms[1].rotation.x = jetzt.armR;
    refs.arms[0].rotation.z = damp(refs.arms[0].rotation.z, neigen * 0.2 - 0.06, 10, dt);
    refs.arms[1].rotation.z = damp(refs.arms[1].rotation.z, neigen * 0.2 + 0.06, 10, dt);

    const zielRutsch = rutschen ? 1 : 0;
    jetzt.rutsch = damp(jetzt.rutsch, zielRutsch, 17, dt);
    jetzt.luft = damp(jetzt.luft, luft ? 1 : 0, 14, dt);
    jetzt.rz = damp(jetzt.rz, -neigen * 0.22, 13, dt);
    jetzt.ry = damp(jetzt.ry, angriff > 0 ? Math.sin(Math.min(1, angriff) * Math.PI) * 0.28 : 0, 20, dt);
    jetzt.rx = damp(jetzt.rx, -1.06 * jetzt.rutsch + 0.06 + tempo * 0.06 + jetzt.luft * 0.08, 17, dt);
    const bob = lauf && !luft && !rutschen ? Math.abs(Math.sin(phase)) * 0.055 * (0.6 + tempo * 0.5) : 0;
    jetzt.y = damp(jetzt.y, bob, 20, dt);

    rig.position.y = jetzt.y;
    rig.rotation.x = jetzt.rx;
    rig.rotation.z = jetzt.rz;
    rig.rotation.y = jetzt.ry;

    kopf.rotation.z = damp(kopf.rotation.z, Math.sin(phase * 0.5) * 0.035 + neigen * 0.05, 10, dt);
    kopf.rotation.x = damp(kopf.rotation.x, -0.04 + jetzt.rutsch * 0.25, 10, dt);

    antenne.rotation.z = Math.sin(zeit * 5.6 + phase * 0.4) * 0.08 + neigen * 0.18;
    antenne.rotation.x = Math.sin(zeit * 4.3) * 0.05 - tempo * 0.12 - jetzt.rutsch * 0.3;

    if (refs.rotor) {
      refs.rotor.rotation.z += dt * (8 + tempo * 12 + (z.propellerSchub ? 52 : 0));
    }

    bubble.visible = !!z.schild;
    if (bubble.visible) {
      bubble.rotation.y += dt * 0.55;
      const s = 1 + Math.sin(zeit * 4.2) * 0.025;
      bubble.scale.setScalar(s);
      bubbleMat.opacity = 0.13 + Math.sin(zeit * 4.2) * 0.025;
    }
  }

  root.userData = { refs, update, istFunke: true };
  update(0, { lauf: false });
  return root;
}
