// Einstieg: Renderer, App-Zustand, Eingaben (Swipe, Tastatur, Drag) und die Spielschleife.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { GAME } from './config.js';
import { TEXTE } from './texts.js';
import { ladeState, speichereState, tagesInfo } from './state.js';
import { Klang } from './audio.js';
import { Showcase } from './showcase.js';
import { Spiel } from './game.js';
import { UI } from './ui.js';

const SWIPE_SCHWELLE = 24;

class App {
  constructor() {
    this.appEl = document.getElementById('app');
    this.canvas = document.getElementById('szene');
    this.screen = 'laden';
    this.lastRun = { modus: 'normal' };
    this.ziele = {
      titel: document.getElementById('ebene-titel'),
      werkstatt: document.getElementById('ebene-werkstatt'),
      computer: document.getElementById('ebene-computer'),
      spiel: document.getElementById('ebene-spiel'),
    };
    this.drag = { aktiv: false, id: null, x: 0 };
    this.wisch = { aktiv: false, id: null, x: 0, y: 0, benutzt: false };
    this.audioBereit = false;

    this.state = ladeState();
    this.audio = new Klang({ enabled: this.state.einstellungen.ton, modus: 'menue' });

    // Renderer
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        stencil: false,
      });
    } catch (err) {
      this.zeigeStartFehler(TEXTE.spiel.webglFehler);
      throw err;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = renderer;

    // Umgebungslicht (PMREM aus der kleinen Zimmer-Szene von three)
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const zimmer = new RoomEnvironment();
      this.env = pmrem.fromScene(zimmer, 0.04).texture;
      zimmer.dispose?.();
      pmrem.dispose();
    } catch (err) {
      console.warn('Umgebung konnte nicht gebaut werden', err);
      this.env = null;
    }

    // Bühnen, Oberfläche und Spiel
    this.showcase = new Showcase(renderer, this.env);
    this.ui = new UI(this);
    this.game = new Spiel({
      renderer,
      env: this.env,
      audio: this.audio,
      state: this.state,
      cb: {
        hud: (s) => this.ui.updateHud(s),
        etage: (info) => this.ui.zeigeEtage(info),
        meldung: (key, vars) => this.ui.toastFrom(key, vars),
        finish: (res) => this.onFinish(res),
      },
    });

    this.resize();
    this.zeigeScreen('titel');
    this.aktualisiereRotation();

    this.bindeEingaben();
    this.bindeFenster();
    this.audioBeleben();
    this.loop = this.loop.bind(this);
    this.letzteZeit = performance.now();
    requestAnimationFrame(this.loop);

    // Ladebildschirm ausblenden, sobald das erste Bild steht
    requestAnimationFrame(() => {
      requestAnimationFrame(() => this.versteckeLaden());
    });

    const app = this;
    window.__bitflitzer = {
      app,
      get game() {
        return app.game;
      },
      get state() {
        return app.state;
      },
    };
  }

  // ---------- Laden / Fehler ----------
  versteckeLaden() {
    const lade = document.getElementById('ladebildschirm');
    if (!lade) return;
    lade.classList.add('weg');
    setTimeout(() => {
      lade.hidden = true;
    }, 480);
  }

  zeigeStartFehler(text) {
    const lade = document.getElementById('ladebildschirm');
    if (!lade) return;
    lade.classList.remove('weg');
    lade.hidden = false;
    lade.classList.add('fehler');
    const t = document.getElementById('lade-text');
    if (t) t.textContent = text || TEXTE.spiel.startFehler;
  }

  // ---------- Größe / Rotation ----------
  resize() {
    const rect = this.appEl.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth || 390));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight || 844));
    this.breite = w;
    this.hoehe = h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.showcase.setGroesse(w, h);
    this.game.setGroesse(w, h);
  }

  aktualisiereRotation() {
    const el = document.getElementById('rotation');
    if (!el) return;
    const grob = window.matchMedia?.('(pointer: coarse)').matches;
    const quer = window.innerWidth > window.innerHeight;
    const schmal = window.innerWidth < 1024;
    el.hidden = !(grob && quer && schmal);
  }

  // ---------- Bildschirme ----------
  zeigeScreen(screen) {
    this.screen = screen;
    this.appEl.dataset.screen = screen;
    for (const [name, el] of Object.entries(this.ziele)) el.hidden = name !== screen;
    this.ui.versteckeVoll();
    this.ui.dialogSchliessen();
    if (screen === 'spiel') {
      this.audio.setModus('spiel');
      return;
    }
    this.audio.setModus('menue');
    this.showcase.setMode(screen);
    if (screen === 'titel') this.ui.zeigeTitel();
    else if (screen === 'werkstatt') this.ui.zeigeWerkstatt();
    else if (screen === 'computer') this.ui.zeigeComputer();
  }

  show(screen) {
    if (screen === 'spiel') return;
    if (this.game.phase === 'spiel' || this.game.phase === 'pause') this.game.stop();
    this.zeigeScreen(screen);
  }

  speichere() {
    speichereState(this.state);
  }

  // ---------- Läufe ----------
  startRun(optionen = {}) {
    this.audio.start();
    const modus = optionen.modus === 'tages' ? 'tages' : 'normal';
    const daily = modus === 'tages' ? optionen.daily || tagesInfo() : null;
    this.lastRun = { modus, daily };
    this.screen = 'spiel';
    this.appEl.dataset.screen = 'spiel';
    for (const el of Object.values(this.ziele)) el.hidden = true;
    this.ziele.spiel.hidden = false;
    this.ui.versteckeVoll();
    this.ui.dialogSchliessen();
    this.game.setGroesse(this.breite, this.hoehe);
    this.game.start({ modus, daily, seed: optionen.seed });
    this.ui.spielGestartet();
  }

  restartRun() {
    const modus = this.lastRun?.modus === 'tages' ? 'tages' : 'normal';
    const daily = modus === 'tages' ? tagesInfo() : null;
    this.startRun({ modus, daily });
  }

  verlasseSpiel() {
    this.game.stop();
    this.zeigeScreen('titel');
  }

  onFinish(res) {
    this.speichere();
    this.ui.zeigeErgebnis(res);
  }

  togglePause() {
    if (this.screen !== 'spiel') return;
    if (this.ui.dialogOffen()) {
      this.ui.dialogSchliessen();
      return;
    }
    if (this.game.phase === 'spiel') {
      this.game.pause();
      this.ui.zeigePause();
    } else if (this.game.phase === 'pause') {
      this.game.resume();
      this.ui.versteckeVoll();
      this.audio.setModus('spiel');
    }
  }

  // ---------- Vollbild ----------
  async vollbildUmschalten() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      const el = this.appEl;
      const anfrage = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!anfrage) {
        this.ui.toast(TEXTE.einstellungen.vollbildHinweis);
        return;
      }
      await anfrage.call(el, { navigationUI: 'hide' });
      try {
        await screen.orientation?.lock?.('portrait');
      } catch { /* Ausrichtung darf der Browser ablehnen */ }
    } catch (err) {
      console.warn('Vollbild nicht verfügbar', err);
      this.ui.toast(TEXTE.einstellungen.vollbildHinweis);
    }
  }

  // ---------- Eingaben ----------
  audioBeleben() {
    const an = () => {
      if (this.audioBereit) return;
      this.audioBereit = true;
      if (this.state.einstellungen.ton) this.audio.start();
    };
    window.addEventListener('pointerdown', an, { passive: true });
    window.addEventListener('keydown', an, { passive: true });
  }

  bindeEingaben() {
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());

    c.addEventListener('pointerdown', (e) => {
      if (this.screen === 'spiel') {
        if (this.game.phase !== 'spiel' || this.wisch.aktiv) return;
        this.wisch = { aktiv: true, id: e.pointerId, x: e.clientX, y: e.clientY, benutzt: false };
        try {
          c.setPointerCapture(e.pointerId);
        } catch { /* egal */ }
        return;
      }
      if (this.screen === 'titel' || this.screen === 'werkstatt' || this.screen === 'computer') {
        this.drag = { aktiv: true, id: e.pointerId, x: e.clientX };
        this.showcase.dragStart();
        try {
          c.setPointerCapture(e.pointerId);
        } catch { /* egal */ }
      }
    });

    c.addEventListener('pointermove', (e) => {
      if (this.wisch.aktiv && e.pointerId === this.wisch.id) {
        if (this.wisch.benutzt || this.game.phase !== 'spiel') return;
        const dx = e.clientX - this.wisch.x;
        const dy = e.clientY - this.wisch.y;
        if (Math.abs(dx) < SWIPE_SCHWELLE && Math.abs(dy) < SWIPE_SCHWELLE) return;
        this.wisch.benutzt = true;
        if (Math.abs(dx) >= Math.abs(dy)) this.game.setzeSpur(dx > 0 ? 1 : -1);
        else if (dy < 0) this.game.springen();
        else this.game.rutschen();
        return;
      }
      if (this.drag.aktiv && e.pointerId === this.drag.id) {
        const dx = e.clientX - this.drag.x;
        this.drag.x = e.clientX;
        if (dx) this.showcase.dragMove(dx);
      }
    });

    const los = (e) => {
      if (this.wisch.aktiv && e.pointerId === this.wisch.id) {
        this.wisch.aktiv = false;
        this.wisch.id = null;
        return;
      }
      if (this.drag.aktiv && e.pointerId === this.drag.id) {
        this.drag.aktiv = false;
        this.drag.id = null;
        this.showcase.dragEnd();
      }
    };
    c.addEventListener('pointerup', los);
    c.addEventListener('pointercancel', los);

    // Tastatur
    window.addEventListener('keydown', (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Dialog hat Vorrang
      if (this.ui.dialogOffen()) {
        if (e.code === 'Escape') {
          e.preventDefault();
          this.ui.dialogSchliessen();
        }
        return;
      }

      if (this.screen === 'spiel') {
        const taste = e.code;
        if (taste === 'Escape' || taste === 'KeyP') {
          if (this.game.phase === 'spiel' || this.game.phase === 'pause') {
            e.preventDefault();
            this.togglePause();
          }
          return;
        }
        if (this.game.phase !== 'spiel') return;
        const aufKnopf = e.target?.closest?.('button');
        if (aufKnopf && (taste === 'Space' || taste === 'Enter')) return;
        if (taste === 'ArrowLeft' || taste === 'KeyA') {
          e.preventDefault();
          this.game.setzeSpur(-1);
        } else if (taste === 'ArrowRight' || taste === 'KeyD') {
          e.preventDefault();
          this.game.setzeSpur(1);
        } else if (taste === 'ArrowUp' || taste === 'KeyW' || taste === 'Space') {
          e.preventDefault();
          this.game.springen();
        } else if (taste === 'ArrowDown' || taste === 'KeyS') {
          e.preventDefault();
          this.game.rutschen();
        } else if (taste === 'KeyJ' || taste === 'KeyK' || taste === 'KeyF' || taste === 'Enter') {
          e.preventDefault();
          this.game.angreifen();
        }
        return;
      }

      // Seiten (Missionen, Tages-Challenge, Einstellungen) mit Escape schließen
      if (e.code === 'Escape') {
        const voll = document.getElementById('ebene-voll');
        if (voll && !voll.hidden && !voll.classList.contains('modal')) {
          e.preventDefault();
          voll.querySelector('#voll-kopf [data-action="seite-zurueck"]')?.click();
        }
      }
    });
  }

  bindeFenster() {
    window.addEventListener('resize', () => {
      this.resize();
      this.aktualisiereRotation();
    });
    window.addEventListener('orientationchange', () => {
      setTimeout(() => {
        this.resize();
        this.aktualisiereRotation();
      }, 180);
    });
    if (window.ResizeObserver) {
      this.beobachter = new ResizeObserver(() => this.resize());
      this.beobachter.observe(this.appEl);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.screen === 'spiel' && this.game.phase === 'spiel') {
        this.game.pause();
        this.ui.zeigePause();
      }
    });
    window.addEventListener('error', (e) => {
      if (this.ladebildschirmSichtbar()) this.zeigeStartFehler(TEXTE.spiel.startFehler);
      console.error('Fehler', e.error || e.message);
    });
    window.addEventListener('unhandledrejection', (e) => {
      if (this.ladebildschirmSichtbar()) this.zeigeStartFehler(TEXTE.spiel.startFehler);
      console.error('Unbehandelte Ablehnung', e.reason);
    });
  }

  ladebildschirmSichtbar() {
    const lade = document.getElementById('ladebildschirm');
    return !!lade && !lade.hidden && !lade.classList.contains('weg');
  }

  registriereServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    const http = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!http) return;
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service Worker nicht registriert', err);
    });
  }

  // ---------- Spielschleife ----------
  loop(now) {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0, (now - this.letzteZeit) / 1000));
    this.letzteZeit = now;
    if (this.screen === 'spiel') {
      this.game.update(dt);
      this.game.render(this.renderer);
    } else if (this.screen === 'titel' || this.screen === 'werkstatt' || screen === 'computer') {
      this.showcase.update(dt);
      this.showcase.render(this.renderer);
    }
  }
}

function start() {
  try {
    const app = new App();
    app.registriereServiceWorker();
  } catch (err) {
    console.error('Start fehlgeschlagen', err);
    const lade = document.getElementById('ladebildschirm');
    if (lade) {
      lade.classList.remove('weg');
      lade.hidden = false;
      lade.classList.add('fehler');
      const t = document.getElementById('lade-text');
      if (t) t.textContent = TEXTE.spiel.startFehler;
    }
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
