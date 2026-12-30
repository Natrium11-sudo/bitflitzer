// Die drei 3D-Bühnen für Titel, Werkstatt und Computer.
// Der Game-Screen hat eine eigene Szene in game.js.
import * as THREE from 'three';
import {
  brick,
  platte,
  noppe,
  zylinder,
  ring,
  gruppe,
  material,
  verlaufsTextur,
  radialTextur,
  basicMaterial,
} from './three/bricks.js';
import { buildFunke } from './three/funke.js';
import { buildPC, animierePC } from './three/pc.js';
import { BAUTEILE } from './config.js';

const GOLD = '#F4B740';
const TEAL = '#3BB5A4';
const CREAM = '#F2E3C6';
const COPPER = '#D9773A';

// 5×7-Pixelbuchstaben für den Klötzchen-Titel.
const BUCHSTABEN = {
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
};

const FARBVERLAUF = ['#FFE08A', '#FFD26E', '#FFB94F', '#FFA23F', '#FF8C38', '#F47333', '#E45E2D'];

function lichter(scene, optionen = {}) {
  const hemi = new THREE.HemisphereLight(optionen.hemiHimmel || '#ffe6c8', optionen.hemiBoden || '#33201a', optionen.hemi ?? 1.25);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(optionen.keyFarbe || '#ffd9a8', optionen.key ?? 2.6);
  key.position.set(optionen.keyX ?? 6, optionen.keyY ?? 10, optionen.keyZ ?? 9);
  key.target.position.set(0, 1.4, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -7;
  key.shadow.camera.right = 7;
  key.shadow.camera.top = 9;
  key.shadow.camera.bottom = -3;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 35;
  key.shadow.bias = -0.0012;
  key.shadow.normalBias = 0.03;
  scene.add(key);
  scene.add(key.target);
  const rim = new THREE.DirectionalLight(optionen.rimFarbe || '#5ac9b6', optionen.rim ?? 1.4);
  rim.position.set(-7, 5, -5);
  scene.add(rim);
  const fuell = new THREE.DirectionalLight('#ffb072', optionen.fuell ?? 0.6);
  fuell.position.set(8, 3, 4);
  scene.add(fuell);
  return { hemi, key, rim, fuell };
}

export class Showcase {
  constructor(renderer, env) {
    this.renderer = renderer;
    this.env = env;
    this.mode = 'titel';
    this.zeit = 0;
    this.dragAktiv = false;
    this.autoPause = 0;
    this.pcStufe = -1;
    this.pcKey = '';
    this.pcZoom = 1;
    this.pcGruppe = null;
    this.titelFigur = null;
    this.werkFigur = null;
    this.titelCfgKey = '';
    this.werkCfgKey = '';

    this.titel = this.baueTitel();
    this.werkstatt = this.baueWerkstatt();
    this.computer = this.baueComputer();
    this.szene = this.titel.scene;
    this.kamera = this.titel.camera;

    // Halo-Texturen für die Bühnen
    const haloWarm = new THREE.MeshBasicMaterial({
      map: radialTextur('rgba(255,190,110,0.95)', 'rgba(255,120,50,0)', 256),
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    });
    const haloKalt = new THREE.MeshBasicMaterial({
      map: radialTextur('rgba(110,230,215,0.85)', 'rgba(40,120,120,0)', 256),
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    });
    for (const [szene, farbeMat, pos, groesse, op] of [
      [this.titel.scene, haloWarm, [0, 3.85, -3.45], [10.5, 7.5], 0.55],
      [this.werkstatt.scene, haloKalt, [0, 2.2, -3.2], [8.5, 8.5], 0.5],
      [this.computer.scene, haloWarm, [0, 2.6, -2.8], [12, 10], 0.4],
    ]) {
      const m = haloWarm.clone();
      m.map = haloKalt.map;
      if (farbeMat === haloWarm) m.map = haloWarm.map;
      m.opacity = op;
      const h = new THREE.Mesh(new THREE.PlaneGeometry(groesse[0], groesse[1]), m);
      h.position.set(...pos);
      h.renderOrder = -1;
      szene.add(h);
    }
  }

  // ---------- Titel-Bühne ----------
  baueTitel() {
    const scene = new THREE.Scene();
    scene.background = verlaufsTextur([
      [0, '#190e0b'],
      [0.38, '#402015'],
      [0.62, '#6a2f1a'],
      [0.82, '#2a1b15'],
      [1, '#0f1c19'],
    ]);
    scene.environment = this.env;
    scene.fog = new THREE.Fog('#3a1e15', 26, 58);
    const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 120);
    camera.position.set(0, 5.5, 17);
    camera.lookAt(0, 1.05, 0);
    lichter(scene, { key: 2.7, rim: 1.5, fuell: 0.55 });

    // Boden
    platte(scene, 26, 0.4, 26, 0, -0.2, -3, '#14322c', { receive: true });
    for (let i = 0; i < 5; i++) {
      brick(scene, 0.13, 0.05, 7 + i * 0.8, -5.2 + i * 0.42, 0.025, 1.2 - i * 0.3, i % 2 ? '#d88a46' : '#e9b85c', { radius: 0.02, cast: false, receive: true });
      brick(scene, 0.13, 0.05, 6 + i * 0.9, 5.2 - i * 0.42, 0.025, 1.2 - i * 0.3, i % 2 ? '#d88a46' : '#e9b85c', { radius: 0.02, cast: false, receive: true });
    }

    // Podest
    const podest = gruppe(scene, 0, 0, 2.55);
    brick(podest, 5.8, 0.5, 3.4, 0, 0.25, 0, '#245247', { radius: 0.12, receive: true });
    brick(podest, 5.0, 0.14, 2.65, 0, 0.57, 0, '#b76734', { radius: 0.08, receive: true });
    noppe(podest, 0, 0.67, 0, '#f0b24c', 0.16, 0.07);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) noppe(podest, sx * 2.62, 0.53, sz * 1.42, '#4b8b77', 0.16, 0.075);
    }
    for (let i = -2; i <= 2; i++) {
      noppe(podest, i * 0.95, 0.53, 1.48, '#4b8b77', 0.13, 0.065);
      noppe(podest, i * 0.95, 0.53, -1.48, '#4b8b77', 0.13, 0.065);
    }

    // Logo-Tafel
    const board = gruppe(scene, 0, 4.05, -2.7);
    brick(board, 8.3, 4.35, 0.34, 0, 0, -0.22, '#b96534', { radius: 0.22 });
    brick(board, 7.82, 3.88, 0.46, 0, 0, 0.02, '#153B35', { radius: 0.2 });
    // goldene Ecknoppen und Rahmenlinien
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        noppe(board, sx * 3.62, sy * 1.72, 0.27, '#F0B34A', 0.12, 0.07, { rx: Math.PI / 2 });
      }
      brick(board, 0.1, 3.3, 0.12, sx * 3.7, 0, 0.24, '#2b6153', { radius: 0.04 });
      brick(board, 7.1, 0.1, 0.12, 0, sx * 1.82, 0.24, '#2b6153', { radius: 0.04 });
    }
    // Stützen
    for (const sx of [-1, 1]) {
      brick(scene, 0.42, 1.7, 0.42, sx * 2.9, 0.85, -2.95, '#7a3f27', { radius: 0.07 });
      noppe(scene, sx * 2.9, 1.73, -2.95, '#E6A545', 0.12, 0.06);
    }

    // Titelwörter aus Klötzchen
    const pitch = 0.176;
    const kante = 0.162;
    const studMat = material('#FFF2D6', { roughness: 0.32 });
    const noppenPositionen = [];
    const dummy = new THREE.Object3D();
    let groessteSpalten = 0;

    const setzeWort = (wort, cy) => {
      const spalten = wort.length * 6 - 1;
      groessteSpalten = Math.max(groessteSpalten, spalten);
      const startX = -((spalten - 1) * pitch) / 2;
      for (let li = 0; li < wort.length; li++) {
        const muster = BUCHSTABEN[wort[li]];
        for (let r = 0; r < 7; r++) {
          for (let c = 0; c < 5; c++) {
            if (muster[r][c] !== '1') continue;
            const x = startX + (li * 6 + c) * pitch;
            const y = cy + ((7 - 1) / 2 - r) * pitch;
            brick(board, kante, kante, 0.42, x, y, 0.34, FARBVERLAUF[r], { radius: 0.04, seg: 2 });
            noppenPositionen.push({ x, y, z: 0.57 });
          }
        }
      }
    };
    setzeWort('BIT', 0.66);
    setzeWort('FLITZER', -0.66);

    // Noppen als eine InstancedMesh (schnell, 200 Stück)
    const studGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
    const studs = new THREE.InstancedMesh(studGeo, studMat, noppenPositionen.length);
    noppenPositionen.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.scale.set(0.128, 0.07, 0.128);
      dummy.updateMatrix();
      studs.setMatrixAt(i, dummy.matrix);
    });
    studs.instanceMatrix.needsUpdate = true;
    studs.castShadow = false;
    board.add(studs);

    // Schwebende Klötzchen neben dem Logo
    this.titelSchwebend = [];
    for (const [x, y, z, c, s] of [
      [-4.15, 4.9, -2.0, TEAL, 0.24],
      [4.2, 4.55, -2.05, GOLD, 0.22],
      [-4.25, 2.5, -1.7, COPPER, 0.2],
      [4.15, 2.7, -1.8, CREAM, 0.18],
      [-3.8, 1.75, -1.2, GOLD, 0.16],
      [3.85, 5.55, -2.2, TEAL, 0.17],
    ]) {
      const g = gruppe(scene, x, y, z);
      brick(g, s, s, s, 0, 0, 0, c, { radius: s * 0.2 });
      noppe(g, 0, s / 2 + 0.025, 0, c, s * 0.28, 0.055);
      g.rotation.set(0.3, 0.6, 0.2);
      this.titelSchwebend.push({ obj: g, basisY: y, phase: x * 1.7, amp: 0.14, speed: 0.8 + Math.abs(x) * 0.07 });
    }

    // Riesige Bauteile im Hintergrund (für breite Bildschirme und als Tiefe)
    const bg = gruppe(scene, -5.6, 0, -5.2);
    zylinder(bg, 0, 1.5, 0, 0.55, 2.6, '#245247', { seg: 20 });
    zylinder(bg, 0, 1.15, 0, 0.6, 0.25, GOLD, { seg: 20 });
    zylinder(bg, 0, 2.85, 0, 0.47, 0.1, '#E8D6B4', { seg: 20 });
    noppe(bg, 0, 2.95, 0, '#e8d6b4', 0.2, 0.08);
    const bg2 = gruppe(scene, 5.7, 0, -5.4);
    brick(bg2, 2.2, 0.5, 2.0, 0, 0.3, 0, '#7a3f27', { radius: 0.1 });
    brick(bg2, 1.5, 0.35, 1.4, 0, 0.72, 0, '#245247', { radius: 0.09 });
    brick(bg2, 0.8, 0.25, 0.8, 0, 1.02, 0, GOLD, { radius: 0.07 });
    noppe(bg2, 0, 1.18, 0, GOLD, 0.16, 0.07);

    return { scene, camera, board };
  }

  setzeTitelFunke(cfg) {
    const key = JSON.stringify({ a: cfg.ausgeruestet, f: cfg.farben });
    if (key === this.titelCfgKey) return;
    this.titelCfgKey = key;
    if (this.titelFigur) this.titel.scene.remove(this.titelFigur);
    this.titelFigur = buildFunke(cfg, { massstab: 1.2 });
    this.titelFigur.position.set(0, 0.64, 2.55);
    this.titelFigur.rotation.y = 0.1;
    this.titel.scene.add(this.titelFigur);
  }

  // ---------- Werkstatt-Bühne ----------
  baueWerkstatt() {
    const scene = new THREE.Scene();
    scene.background = verlaufsTextur([
      [0, '#131c19'],
      [0.48, '#253c35'],
      [0.8, '#1b1612'],
      [1, '#100c0a'],
    ]);
    scene.environment = this.env;
    scene.fog = new THREE.Fog('#1c2d28', 16, 36);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
    camera.position.set(0, 2.8, 10.5);
    camera.lookAt(0, -0.35, 0);
    lichter(scene, { key: 2.7, rim: 1.7, hemi: 1.3, hemiBoden: '#2a1a14' });

    // Boden
    platte(scene, 24, 0.4, 18, 0, -0.22, -2, '#122a25', { receive: true });
    // Hintergrund-Klötzchen
    const deko = [
      [-3.7, 0.35, -2.8, 1.2, 0.7, 0.9, '#245247'],
      [-3.5, 1.05, -3.0, 0.8, 0.7, 0.7, '#b76734'],
      [-3.35, 1.55, -3.05, 0.45, 0.32, 0.45, GOLD],
      [3.7, 0.35, -2.9, 1.25, 0.7, 0.9, '#7a3f27'],
      [3.55, 1.05, -3.05, 0.85, 0.7, 0.7, '#2f6b5c'],
      [3.4, 1.58, -3.1, 0.46, 0.36, 0.46, TEAL],
      [0, 0.2, -4.4, 4.6, 0.4, 0.7, '#1b3a33'],
    ];
    for (const [x, y, z, w, h, d, c] of deko) {
      brick(scene, w, h, d, x, y, z, c, { radius: 0.09, receive: true });
      if (w < 1.3) noppe(scene, x, y + h / 2 + 0.035, z, c, 0.15, 0.07);
    }

    const buehne = gruppe(scene, 0, 0, 0);
    zylinder(buehne, 0, 0.17, 0, 1.62, 0.34, '#1e3d36', { seg: 36, receive: true });
    zylinder(buehne, 0, 0.4, 0, 1.47, 0.14, '#b76734', { seg: 36, receive: true });
    zylinder(buehne, 0, 0.49, 0, 1.2, 0.05, '#c97840', { seg: 36, receive: true });
    ring(buehne, 0, 0.47, 0, 1.52, 0.035, GOLD, { rx: Math.PI / 2, seg: 48, rseg: 8, cast: false });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      noppe(buehne, Math.cos(a) * 0.98, 0.545, Math.sin(a) * 0.98, '#e9ad4c', 0.12, 0.055);
    }
    scene.add(buehne);

    // Schwebende Teile
    this.werkSchwebend = [];
    for (const [x, y, z, c, s, form] of [
      [-2.35, 2.95, -0.8, GOLD, 0.2, 'w'],
      [2.45, 2.55, -0.9, TEAL, 0.22, 'w'],
      [-2.65, 1.35, 0.2, COPPER, 0.16, 'z'],
      [2.6, 3.55, -1.4, CREAM, 0.15, 'w'],
      [1.95, 1.1, 1.2, GOLD, 0.14, 'w'],
    ]) {
      const g = gruppe(scene, x, y, z);
      if (form === 'z') ring(g, 0, 0, 0, s * 1.2, s * 0.38, c, { seg: 20, rseg: 7 });
      else {
        brick(g, s, s, s, 0, 0, 0, c, { radius: s * 0.2 });
        noppe(g, 0, s / 2 + 0.025, 0, c, s * 0.28, 0.05);
      }
      g.rotation.set(0.3, 0.5, 0.15);
      this.werkSchwebend.push({ obj: g, basisY: y, phase: x * 1.3, amp: 0.12, speed: 0.9 + Math.abs(x) * 0.08 });
    }

    return { scene, camera, buehne };
  }

  setzeWerkstattFunke(cfg) {
    const key = JSON.stringify({ a: cfg.ausgeruestet, f: cfg.farben });
    if (key === this.werkCfgKey) return;
    this.werkCfgKey = key;
    if (this.werkFigur) this.werkstatt.buehne.remove(this.werkFigur);
    this.werkFigur = buildFunke(cfg, { massstab: 1.12 });
    this.werkFigur.position.set(0, 0.555, 0);
    this.werkFigur.rotation.y = 0.12;
    this.werkstatt.buehne.add(this.werkFigur);
  }

  // ---------- Computer-Bühne ----------
  baueComputer() {
    const scene = new THREE.Scene();
    scene.background = verlaufsTextur([
      [0, '#17100d'],
      [0.5, '#30251c'],
      [0.8, '#1a2622'],
      [1, '#0e1311'],
    ]);
    scene.environment = this.env;
    scene.fog = new THREE.Fog('#221c16', 26, 54);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 120);
    camera.position.set(2.4, 3.9, 16.5);
    camera.lookAt(0, 2.5, 0);
    lichter(scene, { key: 2.8, rim: 1.5, hemi: 1.3, keyX: 5, keyY: 12, keyZ: 11 });
    // Zusätzliches Frontlicht, damit das Innere des Gehäuses gut lesbar ist.
    const front = new THREE.DirectionalLight('#ffe2bd', 1.1);
    front.position.set(-1.5, 4.5, 9);
    front.target.position.set(0, 2.4, 0);
    scene.add(front);
    scene.add(front.target);

    platte(scene, 28, 0.4, 20, 0, -0.2, -2, '#122621', { receive: true });
    // Kabel vom Tisch in den Hintergrund
    for (let i = 0; i < 3; i++) {
      const c = ['#d88a46', '#3bb5a4', '#e9c56e'][i];
      brick(scene, 0.12, 0.08, 2.2, -1.2 + i * 0.22, 0.05, -2.2, c, { radius: 0.03, cast: false, receive: true });
    }

    this.pcHalter = gruppe(scene, 0, 0, 0);
    scene.add(this.pcHalter);

    return { scene, camera };
  }

  // stufe: 0..4 = Gehäuse, das gerade gebaut wird, 5 = alle fünf PCs fertig.
  zeigePC(stufe, teile = null, kosten = null) {
    const s = Math.max(0, Math.min(5, stufe | 0));
    const t = teile || {};
    const key = s >= 5 ? 'fertig' : `${s}|${BAUTEILE.map((id) => Number(t[id]) || 0).join(',')}`;
    if (key === this.pcKey && this.pcGruppe) return;
    this.pcKey = key;
    this.pcStufe = s;
    // Beim fertigen Quantenrechner schwebt der Kern über dem Gehäuse: etwas weiter wegzoomen.
    this.pcZoom = key === 'fertig' ? 1.16 : 1;
    this.aktualisiereKamera();
    if (this.pcGruppe) this.pcHalter.remove(this.pcGruppe);
    this.pcGruppe = buildPC(s, { teile: t, kosten: kosten || {} });
    this.pcGruppe.position.set(0, 0, 0);
    this.pcHalter.add(this.pcGruppe);
  }

  // Bildschirmpositionen der Gehäuse-Plätze (für die Zieh-Flächen der Oberfläche).
  pcSlotPositionen() {
    const daten = this.pcGruppe?.userData?.slots;
    if (!daten || this.mode !== 'computer') return [];
    const cam = this.computer.camera;
    const breite = this.breite || 390;
    const hoehe = this.hoehe || 844;
    const v = new THREE.Vector3();
    return daten.map((s) => {
      s.obj.getWorldPosition(v);
      v.project(cam);
      return { typ: s.typ, x: (v.x * 0.5 + 0.5) * breite, y: (-v.y * 0.5 + 0.5) * hoehe, sichtbar: v.z < 1 };
    });
  }

  // ---------- Steuerung ----------
  setMode(mode) {
    this.mode = mode;
    if (mode === 'titel') {
      this.szene = this.titel.scene;
      this.kamera = this.titel.camera;
    } else if (mode === 'werkstatt') {
      this.szene = this.werkstatt.scene;
      this.kamera = this.werkstatt.camera;
    } else {
      this.szene = this.computer.scene;
      this.kamera = this.computer.camera;
    }
    this.aktualisiereKamera();
  }

  setGroesse(breite, hoehe) {
    this.breite = breite;
    this.hoehe = hoehe;
    for (const k of ['titel', 'werkstatt', 'computer']) {
      const cam = this[k].camera;
      cam.aspect = breite / hoehe;
      cam.updateProjectionMatrix();
    }
    this.aktualisiereKamera();
  }

  aktualisiereKamera() {
    const breite = this.breite || 390;
    const hoehe = this.hoehe || 844;
    const aspect = breite / hoehe;
    for (const k of ['titel', 'werkstatt', 'computer']) {
      const cam = this[k].camera;
      cam.aspect = aspect;
      cam.updateProjectionMatrix();
    }
    // Computer: Das offene Gehäuse füllt im Hochformat fast die ganze Breite und
    // sitzt im oberen Bildbereich, weil unten das Bauteil-Lager liegt.
    const camPc = this.computer.camera;
    const tanHalb = Math.tan(THREE.MathUtils.degToRad(camPc.fov / 2));
    const fallBreite = 5.0;
    const abstand = Math.max(6.5, fallBreite / 2 / (tanHalb * Math.max(0.3, aspect))) * (this.pcZoom || 1);
    const ziel = new THREE.Vector3(0.02, 2.5, 0);
    const dir = new THREE.Vector3(0.42, 0.34, 1).normalize();
    camPc.position.copy(ziel).addScaledVector(dir, abstand);
    camPc.lookAt(ziel);
    camPc.setViewOffset(breite, hoehe, 0, Math.round(hoehe * 0.15), breite, hoehe);
    camPc.updateProjectionMatrix();
  }

  dragStart() {
    this.dragAktiv = true;
  }

  dragMove(dx) {
    if (this.mode === 'werkstatt') {
      this.werkstatt.buehne.rotation.y += dx * 0.0085;
    } else if (this.mode === 'computer') {
      this.pcHalter.rotation.y = THREE.MathUtils.clamp(this.pcHalter.rotation.y + dx * 0.006, -1.0, 1.0);
    }
    this.autoPause = 2.5;
  }

  dragEnd() {
    this.dragAktiv = false;
    this.autoPause = Math.max(this.autoPause, 2.0);
  }

  update(dt) {
    this.zeit += dt;
    const t = this.zeit;
    if (!this.dragAktiv && this.autoPause > 0) this.autoPause -= dt;

    // Titel
    if (this.titelFigur) {
      this.titelFigur.userData.update(dt, { lauf: true, tempo: 0.18, schild: false });
    }
    for (const s of this.titelSchwebend || []) {
      s.obj.position.y = s.basisY + Math.sin(t * s.speed + s.phase) * s.amp;
      s.obj.rotation.y += dt * 0.35;
    }

    // Werkstatt
    if (this.werkFigur && this.mode === 'werkstatt') {
      this.werkFigur.userData.update(dt, { lauf: true, tempo: 0.16, schild: false });
    }
    if (this.mode === 'werkstatt' && !this.dragAktiv && this.autoPause <= 0) {
      this.werkstatt.buehne.rotation.y += dt * 0.42;
    }
    for (const s of this.werkSchwebend || []) {
      s.obj.position.y = s.basisY + Math.sin(t * s.speed + s.phase) * s.amp;
      s.obj.rotation.y += dt * 0.4;
    }

    // Computer: Gehäuse bleibt ruhig stehen, damit das Ziehen der Teile sicher klappt.
    if (this.mode === 'computer') {
      if (!this.dragAktiv) {
        this.pcHalter.rotation.y = THREE.MathUtils.damp(this.pcHalter.rotation.y, 0, 2.2, dt);
      }
      if (this.pcGruppe) animierePC(this.pcGruppe, dt, t);
    }
  }

  render(renderer) {
    renderer.render(this.szene, this.kamera);
  }
}
