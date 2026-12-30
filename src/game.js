// Der endlose Lauf: Spielerphysik, Chunks, Hindernisse, Bauteile, Käfer, Pixelkäfer,
// Etagenwechsel, Kamera und Licht. Die Darstellung kommt aus three/world.js.
import * as THREE from 'three';
import { GAME, ETAGEN, THEMEN, CHUNK, LUEFTER } from './config.js';
import { generiereChunk, istLuefterAktiv, schwierigkeitFuer } from './chunks.js';
import { upgrades, laufAbschliessen } from './state.js';
import { mulberry32, hashString, clamp, damp } from './rng.js';
import { punkteTextur, gruppeEntsorgen, material } from './three/bricks.js';
import { buildFunke } from './three/funke.js';
import {
  bodenMaterialien,
  baueBodenChunk,
  erstelleHindernis,
  erstellePickup,
  erstelleKaefer,
  Funken,
  erstelleHimmel,
  himmelTextur,
  pickupFarbe,
} from './three/world.js';
import { BAUTEILE } from './config.js';

const SPAWN_AHEAD = 150;
const KAMERA_ABSTAND = 13.52;

const HALB_Z = { kabel: 0.52, sockel: 1.22, wolke: 0.62, datenstrom: 0.64, fan: 0.38, balken: 0.46 };
// Pixelkäfer sind die wichtigste Quelle für seltene Teile (CPU, GPU).
const TEIL_GEWICHTE_BOSS = { ram: 0.22, cpu: 0.14, gpu: 0.16, ssd: 0.16, cooler: 0.16, fan: 0.16 };

function glatt(t) {
  return t * t * (3 - 2 * t);
}

export class Spiel {
  constructor({ renderer, env, audio, state, cb }) {
    this.renderer = renderer;
    this.audio = audio;
    this.state = state;
    this.cb = cb || {};
    this.phase = 'aus';
    this.breite = 390;
    this.hoehe = 844;
    this.aspect = 390 / 844;
    this.grundFov = 68;
    this.zeit = 0;

    // ---------- Szene ----------
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#12201d');
    this.scene.environment = env;
    this.scene.fog = new THREE.Fog('#16312b', 26, 98);

    this.kamera = new THREE.PerspectiveCamera(68, this.aspect, 0.1, 160);
    this.kamera.position.set(0, 6.4, 12.5);
    this.scene.add(this.kamera);
    this.kameraZiel = new THREE.Vector3(0, 1.25, -7.0);
    this.himmel = erstelleHimmel(this.kamera);

    this.hemi = new THREE.HemisphereLight('#ffffff', '#333333', 1.1);
    this.scene.add(this.hemi);

    this.key = new THREE.DirectionalLight('#ffe3b8', 2.5);
    this.key.position.set(6, 13, 8);
    this.key.target.position.set(0, 0, -5);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.camera.left = -7.5;
    this.key.shadow.camera.right = 7.5;
    this.key.shadow.camera.top = 12;
    this.key.shadow.camera.bottom = -5;
    this.key.shadow.camera.near = 2;
    this.key.shadow.camera.far = 48;
    this.key.shadow.bias = -0.0012;
    this.key.shadow.normalBias = 0.035;
    this.scene.add(this.key);
    this.scene.add(this.key.target);

    this.rim = new THREE.DirectionalLight('#63c7b2', 0.9);
    this.rim.position.set(-7, 6, -6);
    this.scene.add(this.rim);

    this.flammenLicht = new THREE.PointLight('#ff8a3d', 1.8, 30, 1.7);
    this.flammenLicht.position.set(0, 4.6, -5.5);
    this.scene.add(this.flammenLicht);

    this.blitzLicht = new THREE.DirectionalLight('#c4edff', 0);
    this.blitzLicht.position.set(-6, 12, 5);
    this.scene.add(this.blitzLicht);

    this.mats = bodenMaterialien();
    this.funken = new Funken(this.scene);

    // Farbwerte je Etage (einmal als THREE.Color vorbereitet)
    this.themenWerte = {};
    for (const id of ETAGEN) {
      const t = THEMEN[id];
      this.themenWerte[id] = {
        boden: new THREE.Color(t.boden),
        platte: new THREE.Color(t.platte),
        noppen: new THREE.Color(t.noppen),
        kante: new THREE.Color(t.kante),
        nebel: new THREE.Color(t.nebel),
        hemiH: new THREE.Color(t.hemiHimmel),
        hemiB: new THREE.Color(t.hemiBoden),
        key: new THREE.Color(t.schluessel),
        rim: new THREE.Color(t.gegen),
        akzent: new THREE.Color(t.akzent),
        partikel: new THREE.Color(t.partikel),
        hemi: t.hemi,
        keyI: t.schluesselI,
        rimI: t.gegenI,
        glut: id === 'glutkern' ? 5.5 : id === 'netzteil' ? 1.0 : 1.8,
      };
    }

    this._baueMotes();
    this._baueEffekte();

    this.floorChunks = [];
    this.boss = null;
    this.player = null;
    this.playerGroup = null;
    this.figur = null;
    this.run = null;
    this.blitz = { timer: 1.5, flash: 0, bolt: null, boltTimer: 0 };
    this.aktuellesThema = 'kaltstart';
    this.vonThema = 'kaltstart';
    this.themenT = 1;
    this.licht = { hemi: 1.1, key: 2.5, rim: 0.9, glut: 1.8 };
  }

  _baueMotes() {
    const n = 70;
    this.motesGeo = new THREE.BufferGeometry();
    this.motesPos = new Float32Array(n * 3);
    this.motesDaten = [];
    for (let i = 0; i < n; i++) {
      this.motesDaten.push({
        x: (Math.random() * 2 - 1) * 10,
        y: 0.5 + Math.random() * 8.5,
        z: -62 + Math.random() * 70,
        phase: Math.random() * 6.28,
      });
    }
    this.motesGeo.setAttribute('position', new THREE.BufferAttribute(this.motesPos, 3));
    this.motesMat = new THREE.PointsMaterial({
      size: 0.16,
      map: punkteTextur(32),
      color: '#f4e4c6',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      fog: false,
    });
    this.motes = new THREE.Points(this.motesGeo, this.motesMat);
    this.motes.frustumCulled = false;
    this.motes.renderOrder = 4;
    this.scene.add(this.motes);
  }

  _baueEffekte() {
    // Magnetschleife unter dem Funken
    const magnetMat = new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.magnetRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.04, 6, 40), magnetMat);
    this.magnetRing.rotation.x = Math.PI / 2;
    this.magnetRing.position.y = 0.12;
    this.magnetRing.visible = false;
    this.magnetRing.renderOrder = 3;
    this.magnetRing.userData.mat = magnetMat;

    // Schlag-Bogen
    const bogenMat = new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
    this.schlagBogen = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.075, 6, 26, Math.PI * 1.25), bogenMat);
    this.schlagBogen.position.set(0, 1.2, -1.25);
    this.schlagBogen.visible = false;
    this.schlagBogen.renderOrder = 5;
    this.schlagBogen.userData.mat = bogenMat;

    // Ring beim Doppelsprung
    const sprungMat = new THREE.MeshBasicMaterial({ color: '#9ff3e6', transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.sprungRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.055, 6, 32), sprungMat);
    this.sprungRing.rotation.x = Math.PI / 2;
    this.sprungRing.visible = false;
    this.sprungRing.renderOrder = 4;
    this.sprungRing.userData = { mat: sprungMat, leben: 0 };
    this.scene.add(this.sprungRing);
  }

  setGroesse(breite, hoehe) {
    this.breite = breite;
    this.hoehe = hoehe;
    this.aspect = breite / Math.max(1, hoehe);
    this.kamera.aspect = this.aspect;
    // FOV so wählen, dass die drei Spuren (+ Rand) am Spieler vorbei sicher ins Bild passen.
    this.grundFov = clamp((2 * Math.atan(4.35 / (this.aspect * KAMERA_ABSTAND)) * 180) / Math.PI, 46, 92);
    this.kamera.fov = this.grundFov + (this.run ? clamp((this.run.speed - 12) * 0.22, 0, 5) : 0);
    this.kamera.updateProjectionMatrix();
  }

  // ---------- Themen / Licht ----------
  themaBeiZeit(t) {
    const offset = this.regel?.startEtage || 0;
    return ETAGEN[(Math.floor(t / GAME.etageSekunden) + offset + 4000) % ETAGEN.length];
  }

  setzeThema(id, sofort = false) {
    this.vonThema = sofort ? id : this.aktuellesThema;
    this.aktuellesThema = id;
    if (sofort) {
      this.themenT = 1;
      this.himmel.matA.map = himmelTextur(id);
      this.himmel.matA.needsUpdate = true;
      this.himmel.matA.opacity = 1;
      this.himmel.matB.opacity = 0;
    } else {
      // Altes Himmelsbild auf Ebene B legen, neues auf A; B blendet aus.
      this.himmel.matB.map = this.himmel.matA.map;
      this.himmel.matB.needsUpdate = true;
      this.himmel.matA.map = himmelTextur(id);
      this.himmel.matA.needsUpdate = true;
      this.himmel.matB.opacity = 1;
      this.themenT = 0;
      this._versteckeBlitz();
      this.blitz.flash = 0;
    }
    this._farbenAnwenden(sofort ? 1 : 0);
  }

  _farbenAnwenden(k) {
    const von = this.themenWerte[this.vonThema];
    const nach = this.themenWerte[this.aktuellesThema];
    if (!this.run) {
      // Nur Startzustand setzen, ohne laufende Szene
      this.mats.boden.color.copy(nach.boden);
      this.mats.platte.color.copy(nach.platte);
      this.mats.noppen.color.copy(nach.noppen);
      this.mats.kante.color.copy(nach.kante);
      this.scene.fog.color.copy(nach.nebel);
      this.hemi.color.copy(nach.hemiH);
      this.hemi.groundColor.copy(nach.hemiB);
      this.key.color.copy(nach.key);
      this.rim.color.copy(nach.rim);
      this.flammenLicht.color.copy(nach.akzent);
      this.motesMat.color.copy(nach.partikel);
      this.licht = { hemi: nach.hemi, key: nach.keyI, rim: nach.rimI, glut: nach.glut };
      return;
    }
    this.mats.boden.color.copy(von.boden).lerp(nach.boden, k);
    this.mats.platte.color.copy(von.platte).lerp(nach.platte, k);
    this.mats.noppen.color.copy(von.noppen).lerp(nach.noppen, k);
    this.mats.kante.color.copy(von.kante).lerp(nach.kante, k);
    this.scene.fog.color.copy(von.nebel).lerp(nach.nebel, k);
    this.scene.background.copy(von.nebel).lerp(nach.nebel, k).multiplyScalar(0.45);
    this.hemi.color.copy(von.hemiH).lerp(nach.hemiH, k);
    this.hemi.groundColor.copy(von.hemiB).lerp(nach.hemiB, k);
    this.key.color.copy(von.key).lerp(nach.key, k);
    this.rim.color.copy(von.rim).lerp(nach.rim, k);
    this.flammenLicht.color.copy(von.akzent).lerp(nach.akzent, k);
    this.motesMat.color.copy(von.partikel).lerp(nach.partikel, k);
    this.licht.hemi = von.hemi + (nach.hemi - von.hemi) * k;
    this.licht.key = von.keyI + (nach.keyI - von.keyI) * k;
    this.licht.rim = von.rimI + (nach.rimI - von.rimI) * k;
    this.licht.glut = von.glut + (nach.glut - von.glut) * k;
  }

  _versteckeBlitz() {
    if (this.blitz.bolt) this.blitz.bolt.visible = false;
    this.blitz.bolt = null;
    this.blitz.boltTimer = 0;
  }

  _aktualisiereUmgebung(dt) {
    const r = this.run;
    if (this.themenT < 1) {
      this.themenT = Math.min(1, this.themenT + dt / 2.4);
      const k = glatt(this.themenT);
      this._farbenAnwenden(k);
      this.himmel.matB.opacity = 1 - k;
    }
    const t = r.time;
    let hemiI = this.licht.hemi;
    let keyI = this.licht.key;
    let rimI = this.licht.rim;
    let glutI = this.licht.glut;

    if (this.aktuellesThema === 'glutkern' && this.themenT > 0.6) {
      const fl = 1 + 0.06 * Math.sin(t * 17) + 0.045 * Math.sin(t * 29.3 + 1.3);
      keyI *= fl;
      glutI *= 1 + 0.22 * Math.sin(t * 11.3);
      rimI *= 1 + 0.1 * Math.sin(t * 8.1);
    }

    // Gewitter in der Netzteil-Zone
    if (this.aktuellesThema === 'netzteil' && this.themenT > 0.5) {
      this.blitz.timer -= dt;
      if (this.blitz.timer <= 0) {
        this.blitz.timer = 1.6 + Math.random() * 3.0;
        this.blitz.flash = 1;
        const kandidaten = [];
        for (const fc of this.floorChunks) for (const bolt of fc.bolts) kandidaten.push(bolt);
        if (kandidaten.length) {
          const bolt = kandidaten[Math.floor(Math.random() * kandidaten.length)];
          this._versteckeBlitz();
          bolt.visible = true;
          this.blitz.bolt = bolt;
          this.blitz.boltTimer = 0.14;
        }
        if (this.audio.enabled) this.audio.rauschen(0.5, { vol: 0.06, freq: 300, q: 0.5, type: 'lowpass' });
      }
      if (this.blitz.boltTimer > 0) {
        this.blitz.boltTimer -= dt;
        if (this.blitz.boltTimer <= 0) this._versteckeBlitz();
      }
    }
    this.blitz.flash = Math.max(0, this.blitz.flash - dt * 5.2);
    const f = this.blitz.flash;

    this.hemi.intensity = hemiI + f * 0.9;
    this.key.intensity = keyI + f * 1.0;
    this.rim.intensity = rimI + f * 0.6;
    this.flammenLicht.intensity = glutI + f * 0.5;
    this.blitzLicht.intensity = f * 4.6;

    // Schwebende Partikel
    const speed = r.speed;
    for (let i = 0; i < this.motesDaten.length; i++) {
      const m = this.motesDaten[i];
      m.z += (speed * 0.6 + 1.2) * dt;
      m.x += Math.sin(t * 0.7 + m.phase) * 0.28 * dt;
      m.y += (Math.cos(t * 0.5 + m.phase * 1.3) * 0.22 + 0.12) * dt;
      if (m.z > 9) {
        m.z -= 70;
        m.x = (Math.random() * 2 - 1) * 10;
        m.y = 0.5 + Math.random() * 8.5;
      }
      this.motesPos[i * 3] = m.x;
      this.motesPos[i * 3 + 1] = m.y;
      this.motesPos[i * 3 + 2] = m.z;
    }
    this.motesGeo.attributes.position.needsUpdate = true;
  }

  // ---------- Start / Ende ----------
  start(optionen = {}) {
    this.modus = optionen.modus || 'normal';
    this.daily = optionen.daily || null;
    this.regel = this.daily?.regel || {};
    this.seed = ((optionen.seed ?? this.daily?.seed ?? Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
    this.up = upgrades(this.state, this.regel);

    this._raeumeWelt();

    const fxSeed = hashString(`fx:${this.seed}:${this.modus}`) >>> 0;
    this.fxRng = mulberry32(fxSeed);
    this.bossRng = mulberry32((fxSeed ^ 0x9e3779b9) >>> 0);

    this.run = {
      time: 0,
      dist: 0,
      score: 0,
      speed: GAME.basisTempo * (this.regel.tempo || 1),
      boostTime: this.up.startBoostZeit,
      boostTempo: this.up.startBoostTempo,
      aktuellesThema: this.themaBeiZeit(0),
      etageNummer: 1,
      herzen: this.up.maxHerzen,
      maxHerzen: this.up.maxHerzen,
      schild: this.up.schild,
      hitCooldown: 0,
      gefunden: Object.fromEntries(BAUTEILE.map((id) => [id, 0])),
      bonus: Object.fromEntries(BAUTEILE.map((id) => [id, 0])),
      kafer: 0,
      bosse: 0,
      schaden: 0,
      gefundenSumme: 0,
      hitze: 0,
      themaWechsel: 0,
    };
    this.phase = 'spiel';

    this.blitz = { timer: 1.4, flash: 0, bolt: null, boltTimer: 0 };
    this.aktuellesThema = this.run.aktuellesThema;
    this.vonThema = this.aktuellesThema;
    this.setzeThema(this.run.aktuellesThema, true);
    this.blitz.flash = 0;

    // Spieler
    const p = {
      lane: 1,
      x: 0,
      y: 0,
      vy: 0,
      grounded: true,
      coyote: 0,
      usedDouble: false,
      sliding: false,
      slideTimer: 0,
      slideQueued: false,
      attackTimer: 0,
      attackCooldown: 0,
      propellerSchub: 0,
      luftZeit: 0,
    };
    this.player = p;
    this.sprungG = (8 * GAME.sprungHoehe) / (GAME.sprungDauer * GAME.sprungDauer);
    this.sprungV = (4 * GAME.sprungHoehe) / GAME.sprungDauer;

    this.playerGroup = new THREE.Group();
    this.playerGroup.position.set(0, 0.03, 0);
    this.figur = buildFunke({ ausgeruestet: this.state.ausgeruestet, farben: this.state.farben }, { massstab: 1.1 });
    // Das Modell schaut von Haus aus nach +z (Menü). Im Lauf geht es nach -z,
    // deshalb drehen wir die Figur um 180 Grad, damit die Vorderseite nach vorn zeigt.
    this.figur.rotation.y = Math.PI;
    this.figur.position.y = 0.04;
    this.figur.userData.update(0, { lauf: false });
    this.playerGroup.add(this.figur);
    this.playerGroup.add(this.magnetRing);
    this.playerGroup.add(this.schlagBogen);
    this.scene.add(this.playerGroup);
    this.sprungRing.visible = false;
    this.sprungRing.userData.leben = 0;
    this.magnetRing.visible = this.up.magnetSpuren > 0;

    // Welt
    this.floorChunks = [];
    this.boss = null;
    this.nextChunkIndex = 0;
    this.nextStartDist = 0;
    this.pfadSpur = 1;
    this.ersterBoss = this.regel.ersterBoss ?? GAME.bossErsteSekunde;
    this.nextBossAt = this.ersterBoss;
    this.bossRunde = 0;
    this.fuelleChunks();

    this.kamera.position.set(0, 6.4, 12.5);
    this.kamera.fov = this.grundFov;
    this.kamera.updateProjectionMatrix();
    this.kameraZiel.set(0, 1.25, -7);
    this.kamera.lookAt(this.kameraZiel);
    this.shake = 0;
    this.hudZeit = 0;

    this.audio.setModus('spiel');
    this.audio.sfx('start');
    this.cb.etage?.({ nummer: 1, id: this.aktuellesThema });
    this.sendeHud();
  }

  _raeumeWelt() {
    for (const fc of this.floorChunks || []) gruppeEntsorgen(fc.group);
    this.floorChunks = [];
    if (this.boss?.group) gruppeEntsorgen(this.boss.group);
    this.boss = null;
    this._versteckeBlitz();
    if (this.playerGroup) {
      // Effekt-Meshes nicht mit löschen, nur kurz herausnehmen
      this.scene.remove(this.playerGroup);
      this.playerGroup = null;
    }
    this.figur = null;
    this.player = null;
    this.run = null;
    this.funken?.clear();
    if (this.sprungRing) {
      this.sprungRing.visible = false;
      this.sprungRing.userData.leben = 0;
    }
  }

  stop() {
    this.phase = 'aus';
    this._raeumeWelt();
    this.audio.setModus('menue');
  }

  pause() {
    if (this.phase !== 'spiel') return;
    this.phase = 'pause';
    this.audio.setModus('menue');
  }

  resume() {
    if (this.phase !== 'pause') return;
    this.phase = 'spiel';
    this.audio.setModus('spiel');
  }

  // ---------- Chunk-Erzeugung ----------
  _ankunftszeit(startDist) {
    const r = this.run;
    let t = r.time + Math.max(0, startDist - r.dist) / Math.max(14, r.speed);
    for (let i = 0; i < 2; i++) {
      const v = this._tempoBei(t) * (this.regel.tempo || 1);
      t = r.time + Math.max(0, startDist - r.dist) / Math.max(12, v);
    }
    return t;
  }

  _tempoBei(t) {
    return GAME.basisTempo + 9 * (1 - Math.exp(-t / 80)) + Math.min(5, t / 120);
  }

  _bossRuhig(t0, t1) {
    const sla = this.ersterBoss;
    const ende = t1 + GAME.bossDauer + 3;
    for (let k = 0; k < 40; k++) {
      const b = sla + k * GAME.bossAbstandSekunden;
      if (b > ende) break;
      if (b >= t0 - 7) return true;
    }
    return false;
  }

  fuelleChunks() {
    const r = this.run;
    while (this.nextStartDist < r.dist + SPAWN_AHEAD) this._spawnChunk();
  }

  _spawnChunk() {
    const r = this.run;
    const index = this.nextChunkIndex;
    const startDist = this.nextStartDist;
    const tAnfang = this._ankunftszeit(startDist);
    const tEnde = this._ankunftszeit(startDist + CHUNK.laenge);
    const thema = this.themaBeiZeit(tAnfang);
    const ruhig = this._bossRuhig(tAnfang, tEnde);
    const chunk = generiereChunk({
      index,
      seed: this.seed,
      startDist,
      thema,
      regel: this.regel,
      ruhig,
      startSpur: this.pfadSpur,
    });
    this.pfadSpur = chunk.endPfadSpur;
    this.nextChunkIndex++;
    this.nextStartDist += CHUNK.laenge;

    const { group, spinners, bolts } = baueBodenChunk(chunk, this.mats);
    group.position.set(0, 0, r.dist - startDist);
    this.scene.add(group);

    const fc = { chunk, startDist, group, spinners, bolts, entities: [] };

    for (const row of chunk.rows) {
      const localDist = row.localDist;
      for (const o of row.obstacles) {
        const { group: og, refs } = erstelleHindernis(o, chunk.thema);
        const span = o.span || 1;
        const x = GAME.lanes[o.lane] + (span > 1 ? (span - 1) * (GAME.lanes[1] - GAME.lanes[0]) * 0.5 : 0);
        og.position.set(x, 0.03, -localDist);
        group.add(og);
        fc.entities.push({
          art: 'hindernis',
          typ: o.typ,
          lane: o.lane,
          span,
          x,
          localDist,
          group: og,
          refs,
          resolved: false,
          phase: o.phase || 0,
          halbZ: HALB_Z[o.typ] || 0.5,
          breite: 2.12 * span + 0.22 * (span - 1),
          fanAktiv: null,
        });
      }
      for (const bu of row.bugs) {
        const { group: bg, refs } = erstelleKaefer(false);
        const x = GAME.lanes[bu.lane];
        bg.position.set(x, 0.03, -localDist);
        bg.rotation.y = 0;
        group.add(bg);
        fc.entities.push({
          art: 'kaefer',
          lane: bu.lane,
          x,
          localDist,
          group: bg,
          refs,
          alive: true,
          entfernt: false,
          phase: this.fxRng() * 6.28,
        });
      }
      for (const pu of row.pickups) {
        const pg = erstellePickup(pu);
        const x = GAME.lanes[pu.lane];
        pg.position.set(x, 0, -localDist);
        group.add(pg);
        fc.entities.push({
          art: 'bauteil',
          typ: pu.typ,
          lane: pu.lane,
          basisX: x,
          localDist,
          group: pg,
          collected: false,
          phase: this.fxRng() * 6.28,
          basisY: pu.y ?? 1.05,
        });
      }
    }
    this.floorChunks.push(fc);
  }

  // ---------- Eingaben ----------
  setzeSpur(richtung) {
    if (this.phase !== 'spiel') return;
    const p = this.player;
    const ziel = clamp(p.lane + richtung, 0, 2);
    if (ziel === p.lane) {
      this.audio.sfx('fehler');
      return;
    }
    p.lane = ziel;
    this.audio.sfx('spur');
  }

  springen() {
    if (this.phase !== 'spiel') return;
    const p = this.player;
    if (p.sliding) {
      p.sliding = false;
      p.slideTimer = 0;
    }
    if (p.grounded || p.coyote > 0) {
      p.vy = this.sprungV * this.up.jumpFaktor;
      p.grounded = false;
      p.coyote = 0;
      p.usedDouble = false;
      p.slideQueued = false;
      p.luftZeit = 0;
      this.audio.sfx('sprung');
      this.funken.spawn(p.x, 0.15, 0.2, '#f2e3c6', 5, 1.8, 0.35, 0.3);
    } else if (!p.usedDouble && this.up.doppelsprung) {
      p.vy = this.sprungV * this.up.jumpFaktor * 0.9;
      p.usedDouble = true;
      p.propellerSchub = 0.42;
      this.audio.sfx('doppelsprung');
      this._starteSprungRing(p);
      this.funken.spawn(p.x, p.y + 0.9, 0, '#9ff3e6', 10, 3.0, 0.45, 0.35);
      this._vibriere(18);
    }
  }

  rutschen() {
    if (this.phase !== 'spiel') return;
    const p = this.player;
    if (p.grounded) {
      this._starteRutschen(p);
    } else {
      p.vy = Math.min(p.vy, -22);
      p.slideQueued = true;
      this.audio.sfx('rutschen');
    }
  }

  _starteRutschen(p) {
    p.sliding = true;
    p.slideTimer = this.up.slideDauer;
    p.slideQueued = false;
    this.audio.sfx('rutschen');
    this.funken.spawn(p.x, 0.12, 0.25, '#f2e3c6', 6, 2.2, 0.4, 0.35);
  }

  angreifen() {
    if (this.phase !== 'spiel') return;
    const p = this.player;
    if (p.attackCooldown > 0) return;
    p.attackCooldown = this.up.angriffAbklingzeit;
    p.attackTimer = GAME.angriffDauer;
    this.audio.sfx('angriff');
    this._vibriere(10);

    // 1) Pixelkäfer auf gleicher Spur
    if (this.boss && this.boss.lane === p.lane && this.boss.z > -13 && this.boss.z < 2.5) {
      this._bossTreffer();
      return;
    }
    // 2) Nächster Viren-Käfer auf der aktuellen Spur im Angriffsbereich
    let ziel = null;
    let zielZ = -Infinity;
    for (const fc of this.floorChunks) {
      const basisZ = fc.group.position.z;
      for (const e of fc.entities) {
        if (e.art !== 'kaefer' || !e.alive) continue;
        if (e.lane !== p.lane) continue;
        const z = basisZ - e.localDist;
        if (z >= -this.up.angriffReichweite && z <= 0.95 && z > zielZ) {
          ziel = e;
          zielZ = z;
        }
      }
    }
    if (ziel) this._besiegeKaefer(ziel, 'schlag');
  }

  _starteSprungRing(p) {
    const sr = this.sprungRing;
    sr.position.set(p.x, 0.25, 0);
    sr.scale.setScalar(0.7);
    sr.visible = true;
    sr.userData.leben = 0.38;
    sr.userData.max = 0.38;
  }

  _vibriere(muster) {
    if (!this.state.einstellungen.vibration) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(muster);
    } catch {
      /* egal */
    }
  }

  // ---------- Schaden & Käfer ----------
  schaden(quelle) {
    const r = this.run;
    if (!r || this.phase !== 'spiel' || r.hitCooldown > 0) return false;
    const p = this.player;
    if (r.schild) {
      r.schild = false;
      r.hitCooldown = 1.0;
      this.audio.sfx('schild');
      this.funken.spawn(p.x, 1.2, 0, '#7ce7e0', 22, 5.2, 0.7, 0.5);
      this.cb.meldung?.('schildZerbrochen');
      this.sendeHud();
      return true;
    }
    r.herzen -= 1;
    r.schaden += 1;
    r.hitCooldown = GAME.unverwundbarNachTreffer;
    this.audio.sfx('treffer');
    this.funken.spawn(p.x, 1.1, 0, '#ff6b5e', 16, 4.6, 0.6, 0.45);
    this.shake = 0.42;
    this._vibriere([35, 35, 70]);
    if (quelle !== 'hitze') this.cb.meldung?.('herzVerloren');
    this.sendeHud();
    if (r.herzen <= 0) this.beende('gameover');
    return true;
  }

  _besiegeKaefer(e, quelle) {
    if (!e.alive) return;
    e.alive = false;
    e.entfernt = true;
    e.group.visible = false;
    const r = this.run;
    r.kafer += 1;
    const punkte = Math.round(150 * this.up.kaferPunkte * this.up.punkteFaktor * (this.regel.punkte || 1));
    r.score += punkte;
    this.audio.sfx('kaefer');
    this._vibriere(quelle === 'stomp' ? 20 : 14);
    this.funken.spawn(e.x, 0.9, 0, '#ff6fa8', 14, 4.2, 0.55, 0.45);
    this.funken.spawn(e.x, 0.7, 0, '#ffd166', 8, 3.2, 0.5, 0.4);
    this.sendeHud();
  }

  // ---------- Pixelkäfer ----------
  _starteBoss() {
    const r = this.run;
    this.bossRunde += 1;
    const lane = this.bossRng() < 0.5 ? 1 : this.bossRng() < 0.5 ? 0 : 2;
    const lp = Math.max(3, Math.round((5 + (this.bossRunde - 1) * 2) * (this.regel.bossLp || 1)));
    const { group, refs } = erstelleKaefer(true);
    const x = GAME.lanes[lane];
    group.position.set(x, 0.04, -15);
    this.scene.add(group);
    this.boss = {
      group,
      refs,
      hp: lp,
      maxHp: lp,
      lane,
      x,
      z: -15,
      zeit: 0,
      wechsel: 2.5,
      hitFlash: 0,
      basisMassstab: 1.08,
    };
    this.nextBossAt = r.time + GAME.bossAbstandSekunden;
    this.audio.sfx('bossAlarm');
    this._vibriere([30, 40, 30, 40, 60]);
    this.cb.meldung?.('bossKommt');
    this.cb.bannerBoss?.();
    this.sendeHud();
  }

  _bossTreffer() {
    const b = this.boss;
    if (!b) return;
    b.hp -= 1;
    b.hitFlash = 0.28;
    this.run.score += Math.round(50 * this.up.punkteFaktor);
    this.audio.sfx('bossTreffer');
    this._vibriere([16, 20, 16]);
    this.funken.spawn(b.x, 1.7, b.z, '#ff6fa8', 12, 5.2, 0.55, 0.9);
    this.funken.spawn(b.x, 1.5, b.z, '#ffd166', 8, 4.0, 0.5, 0.8);
    if (b.hp <= 0) this._besiegeBoss();
    else this.sendeHud();
  }

  _besiegeBoss() {
    const b = this.boss;
    if (!b) return;
    const r = this.run;
    r.bosse += 1;
    const punkte = Math.round(1500 * this.bossRunde * this.up.punkteFaktor * (this.regel.punkte || 1));
    r.score += punkte;
    // Bonus-Bauteile
    const anzahl = clamp(2 + this.bossRunde + (this.fxRng() < 0.5 ? 1 : 0), 2, 6);
    for (let i = 0; i < anzahl; i++) {
      let summe = 0;
      for (const k of BAUTEILE) summe += TEIL_GEWICHTE_BOSS[k];
      let x = this.fxRng() * summe;
      let wahl = 'ram';
      for (const k of BAUTEILE) {
        x -= TEIL_GEWICHTE_BOSS[k];
        if (x <= 0) {
          wahl = k;
          break;
        }
      }
      r.bonus[wahl] += 1;
    }
    for (let i = 0; i < 3; i++) {
      this.funken.spawn(b.x + (i - 1) * 0.6, 1.4 + i * 0.3, b.z, i === 1 ? '#ffd166' : '#ff6fa8', 24, 7, 0.9, 0.9);
    }
    this.funken.spawn(b.x, 2.0, b.z, '#fff3d0', 20, 5, 0.8, 0.6);
    this.shake = 0.55;
    this.audio.sfx('bossBesiegt');
    this._vibriere([25, 30, 25, 30, 90]);
    this.cb.meldung?.('bossBesiegt', { n: punkte });
    gruppeEntsorgen(b.group);
    this.boss = null;
    this.sendeHud();
  }

  _bossEntkommt() {
    const b = this.boss;
    if (!b) return;
    this.audio.sfx('bossWeg');
    this.cb.meldung?.('bossEntwischt');
    gruppeEntsorgen(b.group);
    this.boss = null;
    this.sendeHud();
  }

  _aktualisiereBoss(dt) {
    const r = this.run;
    if (!this.boss && r.time >= this.nextBossAt) this._starteBoss();
    const b = this.boss;
    if (!b) return;
    b.zeit += dt;
    b.wechsel -= dt;
    if (b.wechsel <= 0) {
      b.wechsel = 2.25 + this.bossRng() * 0.5;
      const moeglich = [0, 1, 2].filter((l) => l !== b.lane);
      b.lane = moeglich[Math.floor(this.bossRng() * moeglich.length)];
      this.audio.sfx('spur');
    }
    const zielX = GAME.lanes[b.lane];
    const altX = b.x;
    b.x = damp(b.x, zielX, 6.5, dt);
    b.z = damp(b.z, -8.3 + Math.sin(b.zeit * 1.7) * 0.65, 2.4, dt);
    b.group.position.set(b.x, 0.04 + Math.sin(b.zeit * 2.8) * 0.12, b.z);
    b.group.rotation.z = clamp((b.x - altX) * -0.35, -0.22, 0.22);
    b.group.rotation.y = Math.sin(b.zeit * 0.9) * 0.16;
    const refs = b.refs;
    refs.body.position.y = 1.15 + Math.sin(b.zeit * 3.1) * 0.06;
    for (const l of refs.legs) l.obj.rotation.x = Math.sin(b.zeit * 9 + l.i * 2.1 + l.seite) * 0.35;
    if (refs.orbit) {
      refs.orbit.rotation.y += dt * 1.8;
      refs.orbit.rotation.x = Math.sin(b.zeit * 1.2) * 0.25;
    }
    if (b.hitFlash > 0) {
      b.hitFlash -= dt;
      const k = Math.max(0, b.hitFlash / 0.28);
      const s = b.basisMassstab * (1 + 0.09 * Math.sin(k * Math.PI));
      b.group.scale.setScalar(s);
      b.group.position.x += Math.sin(b.zeit * 55) * 0.06 * k;
    } else {
      b.group.scale.setScalar(b.basisMassstab);
    }
    if (b.zeit >= GAME.bossDauer) this._bossEntkommt();
  }

  // ---------- Update ----------
  update(dt) {
    if (this.phase !== 'spiel' || !this.run) return;
    dt = Math.min(dt, 0.05);
    this.zeit += dt;
    const r = this.run;
    const t = r.time + dt;
    r.time = t;

    // Tempo & Punkte
    const basis = (GAME.basisTempo + 9 * (1 - Math.exp(-t / 80)) + Math.min(5, t / 120)) * (this.regel.tempo || 1);
    let boost = 0;
    if (r.boostTime > 0) {
      r.boostTime = Math.max(0, r.boostTime - dt);
      boost = r.boostTempo * clamp(r.boostTime / 1.1, 0, 1);
    }
    r.speed = Math.min(35, basis + boost + (this.boss ? 0 : 0));
    if (this.boss) r.speed *= 0.9;
    r.dist += r.speed * dt;
    r.score += r.speed * dt * this.up.punkteFaktor * (this.regel.punkte || 1) * (this.boss ? 0.65 : 1);
    r.hitCooldown = Math.max(0, r.hitCooldown - dt);

    // Etagenwechsel
    const neuesThema = this.themaBeiZeit(t);
    if (neuesThema !== this.aktuellesThema) {
      const nummer = Math.floor(t / GAME.etageSekunden) + 1;
      r.etageNummer = nummer;
      this.setzeThema(neuesThema, false);
      this.audio.sfx('etage');
      this.cb.etage?.({ nummer, id: neuesThema });
    }

    // Spieler
    this._aktualisiereSpieler(dt);

    // Welt
    this.fuelleChunks();
    this._aktualisiereChunks(dt);
    if (this.phase !== 'spiel') return;
    this._aktualisiereBoss(dt);
    if (this.phase !== 'spiel') return;
    this._aktualisiereHitze(dt);
    if (this.phase !== 'spiel') return;

    // Effekte
    this.funken.update(dt);
    this._aktualisiereEffekte(dt);
    this._aktualisiereUmgebung(dt);
    this._aktualisiereKamera(dt);
    this.sendeHud();
  }

  _aktualisiereSpieler(dt) {
    const p = this.player;
    const r = this.run;
    const zielX = GAME.lanes[p.lane];
    const alterX = p.x;
    p.x = damp(p.x, zielX, 24, dt);
    if (Math.abs(p.x - zielX) < 0.002) p.x = zielX;

    if (!p.grounded) {
      p.luftZeit += dt;
      p.vy -= this.sprungG * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        p.grounded = true;
        p.usedDouble = false;
        p.luftZeit = 0;
        this.funken.spawn(p.x, 0.12, 0.2, '#f2e3c6', 4, 1.6, 0.3, 0.3);
        if (p.slideQueued) this._starteRutschen(p);
      }
    } else {
      p.coyote = 0.08;
    }
    if (p.sliding) {
      p.slideTimer -= dt;
      if (p.slideTimer <= 0) {
        p.sliding = false;
        p.slideTimer = 0;
      }
    }
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    p.attackTimer = Math.max(0, p.attackTimer - dt);
    p.propellerSchub = Math.max(0, p.propellerSchub - dt);

    this.playerGroup.position.set(p.x, 0.03 + p.y, 0);
    const neigen = clamp((zielX - alterX) / Math.max(0.0001, dt) / 16, -1, 1);
    const angriff = p.attackTimer > 0 ? 1 - p.attackTimer / GAME.angriffDauer : 0;
    this.figur.userData.update(dt, {
      lauf: true,
      tempo: clamp((r.speed - 12) / 20, 0, 1),
      rutschen: p.sliding,
      luft: !p.grounded,
      // Figur ist um 180 Grad gedreht: seitliches Neigen daher spiegeln.
      neigen: -neigen,
      angriff,
      schild: r.schild,
      propellerSchub: p.propellerSchub > 0,
    });

    // Angriffsbogen
    const sb = this.schlagBogen;
    if (p.attackTimer > 0) {
      sb.visible = true;
      const a = 1 - p.attackTimer / GAME.angriffDauer;
      sb.rotation.z = -0.9 + a * 2.3;
      sb.scale.setScalar(0.85 + a * 0.45);
      sb.userData.mat.opacity = Math.sin((1 - a) * Math.PI) * 0.95;
    } else {
      sb.visible = false;
    }
    // Magnetring
    if (this.up.magnetSpuren > 0) {
      this.magnetRing.visible = true;
      this.magnetRing.rotation.z += dt * 1.7;
      const s = 1 + 0.07 * Math.sin(r.time * 5) + (this.up.magnetSpuren - 1) * 0.2;
      this.magnetRing.scale.setScalar(s);
    } else {
      this.magnetRing.visible = false;
    }
  }

  _aktualisiereHitze(dt) {
    const r = this.run;
    const p = this.player;
    if (this.aktuellesThema === 'glutkern') {
      const faktor = this.up.hitzeFaktor;
      r.hitze = Math.min(100, r.hitze + GAME.hitzeProSekunde * faktor * dt);
      if (r.hitze >= 100) {
        r.hitze = 45;
        this.audio.sfx('ueberhitzt');
        this.funken.spawn(p.x, 1.2, 0, '#ff7a2f', 24, 5, 0.75, 0.5);
        this.cb.meldung?.('ueberhitzt');
        this.shake = Math.max(this.shake, 0.35);
        this.schaden('hitze');
      }
    } else {
      r.hitze = Math.max(0, r.hitze - GAME.hitzeAbkuehlung * dt);
    }
  }

  _aktualisiereChunks(dt) {
    const r = this.run;
    for (const fc of this.floorChunks) fc.group.position.z = r.dist - fc.startDist;

    for (const fc of this.floorChunks) {
      const basisZ = fc.group.position.z;
      for (const e of fc.entities) {
        const z = basisZ - e.localDist;
        if (e.art === 'bauteil') this._aktualisiereBauteil(e, z, dt);
        else if (e.art === 'hindernis') this._aktualisiereHindernis(e, z, dt);
        else if (e.art === 'kaefer') this._aktualisiereKaefer(e, z, dt);
        if (this.phase !== 'spiel') return;
      }
      for (const sp of fc.spinners) sp.obj.rotation[sp.achse] += sp.tempo * dt;
    }

    while (this.floorChunks.length && this.floorChunks[0].group.position.z > 41) {
      const fc = this.floorChunks.shift();
      if (this.blitz.bolt && fc.bolts.includes(this.blitz.bolt)) this._versteckeBlitz();
      gruppeEntsorgen(fc.group);
    }
  }

  _aktualisiereBauteil(e, z, dt) {
    if (e.collected) return;
    const r = this.run;
    const p = this.player;
    const g = e.group;
    const ud = g.userData;

    // Modell schwebt und dreht sich
    if (ud.model) {
      ud.model.rotation.y += dt * 1.5;
      ud.model.position.y = e.basisY + Math.sin(r.time * 3.1 + e.phase) * 0.09;
    }
    if (ud.sprite) {
      ud.sprite.position.y = (ud.model?.position.y ?? e.basisY);
      const s = 1.25 + Math.sin(r.time * 4 + e.phase) * 0.12;
      ud.sprite.scale.set(s, s, 1);
    }
    if (ud.ring) {
      const s = 1 + Math.sin(r.time * 4.2 + e.phase) * 0.08;
      ud.ring.scale.set(s, s, 1);
    }
    if (ud.rotor) ud.rotor.rotation.z += dt * 5.5;

    if (z > 3.4 || z < -10) return;

    // Greifarm / GPU-Magnet zieht Bauteile aus Nachbarspuren heran
    const spurenWeit = this.up.magnetSpuren;
    const inReichweite = spurenWeit > 0 && Math.abs(e.lane - p.lane) <= spurenWeit && z > -4.6 && z < 1.4;
    if (inReichweite) {
      g.position.x = damp(g.position.x, p.x, 9.5, dt);
    }

    const dx = Math.abs(g.position.x - p.x);
    if (Math.abs(z) < 1.22 && dx < 0.84) {
      e.collected = true;
      g.visible = false;
      r.gefunden[e.typ] += 1;
      r.gefundenSumme += 1;
      r.score += Math.round(25 * this.up.punkteFaktor);
      const farbe = pickupFarbe(e.typ);
      this.funken.spawn(g.position.x, 1.1, z, farbe, 10, 3.6, 0.5, 0.35);
      this.audio.sfx(e.typ === 'ram' || e.typ === 'cpu' ? 'sammeln' : 'sammelnGut');
      this.sendeHud();
    }
  }

  _aktualisiereHindernis(e, z, dt) {
    const r = this.run;
    const refs = e.refs;

    // Animationen
    if (refs.strom && Array.isArray(refs.cubes)) {
      for (let i = 0; i < refs.cubes.length; i++) {
        const c = refs.cubes[i];
        c.mesh.position.y = 0.32 + ((r.time * (1.2 + (i % 3) * 0.12) + c.phase) % 2.5);
        c.mesh.position.x = c.basisX + Math.sin(r.time * 2.2 + i) * 0.08;
        c.mesh.rotation.y = r.time * 2.4 + i * 0.7;
      }
    }
    if (refs.fan) {
      const aktiv = istLuefterAktiv(refs.phase, r.time);
      if (e.fanAktiv !== aktiv) {
        e.fanAktiv = aktiv;
        refs.bladeMat.color.set(aktiv ? '#FF7A3A' : '#6A3535');
        refs.bladeMat.emissive.set(aktiv ? '#FF5A1E' : '#3a0d0d');
        refs.bladeMat.emissiveIntensity = aktiv ? 1.9 : 0.3;
        refs.ledMat.color.set(aktiv ? '#FFD166' : '#5A2A2A');
        refs.ledMat.emissiveIntensity = aktiv ? 2.3 : 0.05;
        refs.kranzMat.emissiveIntensity = aktiv ? 1.25 : 0.1;
      }
      refs.blades.rotation.z += dt * (aktiv ? 11 : 0.45);
    }
    if (refs.wolke) {
      e.group.position.y = 0.03 + Math.sin(r.time * 2.1 + e.localDist) * 0.065;
      e.group.rotation.z = Math.sin(r.time * 1.3 + e.localDist) * 0.025;
    }

    if (e.resolved || z < -3.6 || z > 4.2) return;
    if (Math.abs(z) > e.halbZ) return;
    const p = this.player;
    const halbX = refs.balken ? e.breite / 2 + 0.32 : 1.32;
    if (Math.abs(p.x - e.x) > halbX) return;

    let sicher = false;
    if (e.typ === 'kabel') sicher = p.y > 0.52;
    else if (e.typ === 'sockel') sicher = p.y > 0.36;
    else if (e.typ === 'datenstrom') sicher = p.y > 0.52;
    else if (e.typ === 'balken') sicher = p.sliding;
    else if (e.typ === 'wolke') sicher = p.sliding;
    else if (e.typ === 'fan') sicher = !e.fanAktiv;
    else sicher = false;

    if (!sicher) {
      e.resolved = true;
      this.schaden(e.typ);
    }
  }

  _aktualisiereKaefer(e, z, dt) {
    if (!e.alive) return;
    const r = this.run;
    const p = this.player;
    const refs = e.refs;
    const wackel = Math.sin(r.time * 15 + e.phase);
    refs.body.position.y = 0.62 + Math.abs(wackel) * 0.055;
    refs.body.rotation.z = wackel * 0.05;
    for (const l of refs.legs) {
      l.obj.rotation.x = Math.sin(r.time * 17 + e.phase + l.i * 2.1 + l.seite) * 0.42;
    }
    e.group.position.y = 0.03 + Math.abs(Math.sin(r.time * 9 + e.phase)) * 0.035;

    if (z > 5 || z < -14) return;

    // Von oben draufspringen
    if (!p.grounded && p.vy < 0 && Math.abs(z) < 1.08 && Math.abs(e.x - p.x) < 0.88 && p.y > 0.5 && p.y < 2.1) {
      this._besiegeKaefer(e, 'stomp');
      p.vy = this.sprungV * 0.8;
      p.usedDouble = false;
      p.y = Math.max(p.y, 0.85);
      this.audio.sfx('sprung');
      return;
    }
    // Verpasst: Käfer zieht an dir vorbei, ohne besiegt zu sein
    if (z > 0.95) {
      e.alive = false;
      e.entfernt = true;
      e.group.visible = false;
      this.schaden('kaefer');
    }
  }

  _aktualisiereEffekte(dt) {
    const sr = this.sprungRing;
    if (sr.userData.leben > 0) {
      sr.userData.leben -= dt;
      const k = clamp(sr.userData.leben / sr.userData.max, 0, 1);
      sr.visible = k > 0;
      sr.scale.setScalar(0.7 + (1 - k) * 2.4);
      sr.userData.mat.opacity = k * 0.75;
    } else {
      sr.visible = false;
    }
  }

  _aktualisiereKamera(dt) {
    const p = this.player;
    const r = this.run;
    this.shake = Math.max(0, this.shake - dt * 2.4);
    const sh = this.shake * this.shake;
    const ox = Math.sin(this.zeit * 73) * sh * 0.5;
    const oy = Math.cos(this.zeit * 91) * sh * 0.35;
    const px = p.x * 0.17;
    this.kamera.position.x = damp(this.kamera.position.x, px + ox, 7, dt);
    this.kamera.position.y = damp(this.kamera.position.y, 6.4 + p.y * 0.12 + oy, 7, dt);
    this.kameraZiel.x = damp(this.kameraZiel.x, p.x * 0.06, 6, dt);
    this.kameraZiel.y = 1.25 + p.y * 0.1;
    this.kameraZiel.z = -7.0;
    this.kamera.lookAt(this.kameraZiel);
    const zielFov = this.grundFov + clamp((r.speed - 12) * 0.22, 0, 5.2);
    this.kamera.fov = damp(this.kamera.fov, zielFov, 4, dt);
    this.kamera.updateProjectionMatrix();
  }

  hudSnapshot() {
    const r = this.run;
    if (!r) return null;
    return {
      punkte: Math.round(r.score),
      strecke: Math.max(0, Math.floor(r.dist)),
      zeit: r.time,
      herzen: Math.max(0, r.herzen),
      maxHerzen: r.maxHerzen,
      schild: r.schild,
      hitze: r.hitze,
      boss: this.boss ? { hp: Math.max(0, this.boss.hp), max: this.boss.maxHp } : null,
      thema: this.aktuellesThema,
      tempo: r.speed,
      daily: this.daily ? { key: this.daily.key, ziel: this.daily.ziel, geschafft: r.time >= this.daily.ziel } : null,
    };
  }

  sendeHud() {
    if (!this.run) return;
    this.cb.hud?.(this.hudSnapshot());
  }

  // ---------- Lauf beenden ----------
  beende(grund = 'gameover') {
    if (!this.run || (this.phase !== 'spiel' && this.phase !== 'pause')) return;
    this.phase = 'ende';
    const r = this.run;
    if (this.boss) {
      this._versteckeBlitz();
      gruppeEntsorgen(this.boss.group);
      this.boss = null;
    }
    this.audio.setModus('menue');
    if (grund === 'gameover') this.audio.sfx('gameover');

    const lauf = {
      modus: this.modus,
      daily: this.daily,
      zeit: r.time,
      strecke: r.dist,
      punkte: Math.round(r.score),
      gefunden: r.gefunden,
      bonus: r.bonus,
      kafer: r.kafer,
      bosse: r.bosse,
    };
    const ergebnis = laufAbschliessen(this.state, lauf);
    const best = {
      punkte: this.state.statistik.bestPunkte,
      strecke: this.state.statistik.bestStrecke,
      zeit: this.state.statistik.besteZeit,
    };
    this.cb.finish?.({
      grund,
      modus: this.modus,
      dailyInfo: this.daily,
      zeit: lauf.zeit,
      strecke: lauf.strecke,
      punkte: lauf.punkte,
      gefunden: lauf.gefunden,
      bonus: lauf.bonus,
      kafer: lauf.kafer,
      bosse: lauf.bosse,
      teile: ergebnis.teile,
      teileSumme: ergebnis.teileSumme,
      neuerRekord: ergebnis.neuerRekord,
      alterRekord: ergebnis.alterRekord,
      tages: ergebnis.tages,
      missionenAbholbar: ergebnis.missionenAbholbar,
      pcFertig: ergebnis.pcFertig || null,
      pcKaempfe: ergebnis.pcKaempfe || null,
      best,
      lager: { ...this.state.lager },
    });
  }

  render(renderer) {
    renderer.render(this.scene, this.kamera);
  }
}
