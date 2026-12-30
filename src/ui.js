// Oberfläche: Titel, Werkstatt, Computer, HUD, Missionen, Tages-Challenge,
// Einstellungen, Pause, Ergebnis, Toasts und Dialoge. Alle Texte kommen aus texts.js.
import { GAME, FARBEN, BAUTEILE, PC_STUFEN } from './config.js';
import { TEXTE } from './texts.js';
import {
  TEIL_KATEGORIEN,
  getTeil,
  istTeilFrei,
  verfuegbareVarianten,
  anzahlFreigeschaltet,
} from './parts.js';
import {
  MISSIONEN,
  missionFortschritt,
  missionAbholbar,
  missionAbgeholt,
  offeneMissionen,
  missionAbholen,
  tagesInfo,
  tagesEintrag,
  upgrades,
  naechstePCStufe,
  pcBauenMoeglich,
  pcBauInfo,
  pcTeilEinbauen,
  pcAbschlussPruefen,
  lagerGesamt,
  standardState,
} from './state.js';
import { PC_SLOT_TYPEN } from './three/pc.js';

const TEIL_FARBEN = { ram: '#6FE3CC', cpu: '#FFD166', gpu: '#FF8D70', ssd: '#A6C8FF', cooler: '#FFB26E', fan: '#9FF3E6' };
const KATEGORIE_ICON = { koerper: 'box', kopf: 'face', arme: 'hand', beine: 'boot', antenne: 'antenna', ruecken: 'backpack' };
const MISSION_ANGABE = {
  laeufe: 'runs',
  ramGesamt: 'totalRam',
  besteZeit: 'maxTime',
  kafer: 'totalBugs',
  gesammelt: 'totalParts',
  bosse: 'totalBoss',
  bestStrecke: 'bestDistance',
  pcs: 'pcsBuilt',
  bestPunkte: 'bestScore',
  tagesChallenges: 'totalDaily',
};
const MISSION_ICON = { laeufe: 'flag', ramGesamt: 'chip', besteZeit: 'clock', kafer: 'target', gesammelt: 'box', bosse: 'trophy', bestStrecke: 'target', pcs: 'chip', bestPunkte: 'sparkles', tagesChallenges: 'calendar' };
const UPGRADE_NAMEN = { herzen: ['herz', 'Leben'], tempo: ['clock', 'Start-Boost'], magnet: ['target', 'Magnet'], kuehlung: ['flame', 'Kühlung'], sprung: ['rotate', 'Doppelsprung'], punkte: ['sparkles', 'Punkte-Bonus'] };

const ZAHLEN = new Intl.NumberFormat('de-DE');

function zahl(n) {
  return ZAHLEN.format(Math.round(Number(n) || 0));
}
function komma(n, stellen = 1) {
  return Number(n).toFixed(stellen).replace('.', ',');
}
function zeitKurz(sek) {
  const s = Math.max(0, Math.floor(sek));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function f(text, vars = {}) {
  return String(text).replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
}

const ICONS = {
  play: '<path d="M8 5.2v13.6L19 12z" fill="currentColor" stroke="none"/>',
  wrench: '<path d="M14.8 6.2a4 4 0 0 0-5.3 5.3L4 17l3 3 5.5-5.5a4 4 0 0 0 5.3-5.3l-2.5 2.5-2.8-2.8z"/>',
  chip: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M9.5 3v4M14.5 3v4M9.5 17v4M14.5 17v4M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4"/>',
  flag: '<path d="M6 21V4M6 5h11l-2.2 3.2L17 11.4H6"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/><path d="M8.5 14.5h2M13.5 14.5h2M8.5 17.5h2"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  pause: '<rect x="6.5" y="5" width="3.8" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.7" y="5" width="3.8" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
  bolt: '<path d="M13.4 2.2 4.6 13.6h5.8l-1 8.2 8.9-11.7h-6z" fill="currentColor" stroke="none"/>',
  check: '<path d="M5 12.6l4.6 4.6L19 6.8"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10.5" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2.5"/>',
  shield: '<path d="M12 3l7 3v6c0 4.2-2.8 7.3-7 9-4.2-1.7-7-4.8-7-9V6z"/><path d="M9 12l2.2 2.2L15.2 10"/>',
  trophy: '<path d="M8 4h8v4.5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 12.5V16M8.5 20h7M10 16h4v4h-4z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.2l3.2 2"/>',
  box: '<path d="M4 8l8-4 8 4-8 4z"/><path d="M4 8v8l8 4 8-4V8M12 12v8"/>',
  face: '<circle cx="12" cy="12" r="8.5"/><path d="M9 10h.01M15 10h.01M8.5 14.5c2 2 5 2 7 0"/>',
  hand: '<path d="M7 13V6.5a1.5 1.5 0 0 1 3 0V11M10 11V5a1.5 1.5 0 0 1 3 0v6M13 11V6.5a1.5 1.5 0 0 1 3 0V12M16 12V8.5a1.5 1.5 0 0 1 3 0V15c0 3.3-2.3 5.5-5.5 5.5S8 18.6 7 15.5l-1.3-2.8a1.5 1.5 0 0 1 2.7-1.3L9 13"/>',
  boot: '<path d="M7 4h4.5v8.5H16a3 3 0 0 1 3 3V19H7z"/><path d="M7 16h12"/>',
  antenna: '<path d="M12 21v-9"/><circle cx="12" cy="9.5" r="2.6"/><path d="M8 14l-3-4M16 14l3-4M7 21h10"/>',
  backpack: '<rect x="6" y="8" width="12" height="12" rx="3"/><path d="M9 8V6a3 3 0 0 1 6 0v2M9 14h6v4H9z"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6h.01"/>',
  home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10M10 20v-6h4v6"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5"/>',
  sound: '<path d="M4 9.5v5h3.8L13 18.5v-13L7.8 9.5z"/><path d="M16.5 9.2a4 4 0 0 1 0 5.6M19 6.5a8 8 0 0 1 0 11"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r="0.8" fill="currentColor"/>',
  sparkles: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M18.5 15l.8 2.1 2.2.8-2.2.8-.8 2.1-.8-2.1-2.2-.8 2.2-.8z"/>',
  flame: '<path d="M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2.5-5 .2 1.5 1 2.5 2 3 .1-2.5.2-4.5.5-7z"/>',
  rotate: '<path d="M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  medal: '<circle cx="12" cy="15" r="5"/><path d="M8.5 10.5L6 3h4l2 6M15.5 10.5L18 3h-4l-2 6"/>',
};

export function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.box}</svg>`;
}

function herzSvg(gefuellt) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.1c-1-.6-8.6-5-8.6-11.2A5 5 0 0 1 12 7.1a5 5 0 0 1 8.6 2.8c0 6.2-7.6 10.6-8.6 11.2z" fill="${gefuellt ? '#ff6b5c' : 'rgba(255,244,224,.16)'}" stroke="${gefuellt ? '#ffd2a8' : 'rgba(255,244,224,.35)'}" stroke-width="1.4" stroke-linejoin="round"/><path d="M8.2 8.2c.8-1 1.9-1.2 2.8-.8" stroke="rgba(255,255,255,.55)" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>`;
}

function fuelleIcons(root = document) {
  root.querySelectorAll('[data-ico]').forEach((el) => {
    el.innerHTML = icon(el.dataset.ico);
  });
}

export class UI {
  constructor(app) {
    this.app = app;
    this.state = app.state;
    this.audio = app.audio;
    this.wKategorie = 'koerper';
    this.vollSeite = null;
    this.dialogCb = null;
    this.toastQueue = [];
    this.toastAktiv = false;
    this.toastTimer = null;
    this.bannerTimer = null;
    this.bannerTimer2 = null;
    this.tutorialTimer = null;
    this.hudCache = {};
    this.letzteErgebnisOptionen = null;
    this.$ = (id) => document.getElementById(id);
    this.init();
  }

  init() {
    const $ = this.$;
    this.el = {
      titel: $('ebene-titel'),
      werkstatt: $('ebene-werkstatt'),
      computer: $('ebene-computer'),
      spiel: $('ebene-spiel'),
      voll: $('ebene-voll'),
      vollKopf: $('voll-kopf'),
      vollKoerper: $('voll-koerper'),
      wInhalt: $('w-inhalt'),
      cInhalt: $('c-inhalt'),
      hud: $('hud'),
      herzen: $('hud-herzen'),
      schild: $('hud-schild'),
      punkte: $('hud-punkte'),
      meta: $('hud-meta'),
      hitze: $('hud-hitze'),
      hitzeWert: $('hud-hitze-wert'),
      hitzeFuell: $('hud-hitze-fuell'),
      boss: $('hud-boss'),
      bossLp: $('hud-boss-lp'),
      bossFuell: $('hud-boss-fuell'),
      daily: $('hud-daily'),
      etage: $('hud-etage'),
      tutorial: $('hud-tutorial'),
      toast: $('toast'),
      dialog: $('dialog'),
      dialogText: $('dialog-text'),
      dialogJa: $('dialog-ja'),
      dialogNein: $('dialog-nein'),
    };

    // Statische Texte einsetzen
    $('titel-rekord-label').textContent = TEXTE.menue.rekord;
    $('titel-lager-label').textContent = TEXTE.menue.teile;
    $('titel-claim').textContent = TEXTE.spiel.untertitel;
    $('titel-h1').textContent = GAME.titel;
    $('lbl-spielen').textContent = TEXTE.menue.spielen;
    $('lbl-werkstatt').textContent = TEXTE.menue.werkstatt;
    $('lbl-computer').textContent = TEXTE.menue.computer;
    $('lbl-missionen').textContent = TEXTE.menue.missionen;
    $('lbl-tages').textContent = TEXTE.menue.tages;
    $('lbl-einstellungen').textContent = TEXTE.menue.einstellungen;
    $('titel-fuss').textContent = TEXTE.spiel.keinKonto;
    $('w-titel').textContent = TEXTE.werkstatt.titel;
    $('w-untertitel').textContent = TEXTE.werkstatt.untertitel;
    $('w-dreh').textContent = TEXTE.werkstatt.drehen;
    $('c-titel').textContent = TEXTE.computer.titel;
    $('c-untertitel').textContent = TEXTE.computer.untertitel;
    $('c-dreh').textContent = TEXTE.computer.drehen;
    $('hud-hitze-label').textContent = TEXTE.hud.hitze;
    $('hud-boss-name').textContent = TEXTE.hud.boss;
    $('hud-hitze-wert').textContent = '0 %';
    $('hud-boss-lp').textContent = '';
    $('pad-links').querySelector('[data-aktion="links"]').setAttribute('aria-label', TEXTE.hud.links);
    $('pad-links').querySelector('[data-aktion="rechts"]').setAttribute('aria-label', TEXTE.hud.rechts);
    $('pad-links').querySelector('[data-aktion="rutschen"]').setAttribute('aria-label', TEXTE.hud.rutschen);
    $('pad-rechts').querySelector('[data-aktion="sprung"]').setAttribute('aria-label', TEXTE.hud.sprung);
    $('pad-rechts').querySelector('[data-aktion="angriff"]').setAttribute('aria-label', TEXTE.hud.angriff);
    $('pad-rechts').querySelector('.taste-text').textContent = TEXTE.hud.angriff.toUpperCase();
    $('rotation-titel').textContent = TEXTE.menue.rotationTitel;
    $('rotation-text').textContent = TEXTE.menue.rotationText;
    $('lade-titel').textContent = GAME.titel;
    $('lade-text').textContent = TEXTE.spiel.laden;
    $('btn-vollbild').setAttribute('aria-label', TEXTE.menue.vollbild);
    $('btn-vollbild').title = TEXTE.menue.vollbild;
    fuelleIcons(document);

    // Titelbuttons
    const start = () => {
      this.audio.start();
    };
    $('btn-spielen').addEventListener('click', () => {
      start();
      this.audio.sfx('klick');
      this.app.startRun({ modus: 'normal' });
    });
    $('btn-werkstatt').addEventListener('click', () => {
      start();
      this.audio.sfx('klick');
      this.app.show('werkstatt');
    });
    $('btn-computer').addEventListener('click', () => {
      start();
      this.audio.sfx('klick');
      this.app.show('computer');
    });
    $('btn-missionen').addEventListener('click', () => {
      start();
      this.audio.sfx('klick');
      this.zeigeSeite('missionen');
    });
    $('btn-tages').addEventListener('click', () => {
      start();
      this.audio.sfx('klick');
      this.zeigeSeite('tages');
    });
    $('btn-einstellungen').addEventListener('click', () => {
      start();
      this.audio.sfx('klick');
      this.zeigeSeite('einstellungen');
    });
    $('btn-vollbild').addEventListener('click', () => {
      start();
      this.audio.sfx('klick');
      this.app.vollbildUmschalten();
    });
    $('w-zurueck').addEventListener('click', () => {
      start();
      this.audio.sfx('zurueck');
      this.app.show('titel');
    });
    $('c-zurueck').addEventListener('click', () => {
      start();
      this.audio.sfx('zurueck');
      this.app.show('titel');
    });

    // Werkstatt: Ereignisse delegieren
    this.el.wInhalt.addEventListener('click', (ev) => this._werkstattKlick(ev));
    // Computer: Bauteile ziehen (Maus und Finger) und antippen
    this.el.cInhalt.addEventListener('pointerdown', (ev) => this._pcPointerDown(ev));
    this.$('c-slots').addEventListener('click', (ev) => this._slotKlick(ev));
    window.addEventListener('pointermove', (ev) => this._pcPointerMove(ev));
    window.addEventListener('pointerup', (ev) => this._pcPointerUp(ev));
    window.addEventListener('pointercancel', (ev) => this._pcPointerUp(ev, true));

    // HUD-Tasten
    $('btn-pause').addEventListener('click', () => {
      this.audio.start();
      this.audio.sfx('klick');
      this.app.togglePause();
    });
    document.querySelectorAll('.taste[data-aktion]').forEach((btn) => {
      const aktion = btn.dataset.aktion;
      const mache = () => {
        this.audio.start();
        const spiel = this.app.game;
        if (aktion === 'links') spiel.setzeSpur(-1);
        else if (aktion === 'rechts') spiel.setzeSpur(1);
        else if (aktion === 'sprung') spiel.springen();
        else if (aktion === 'rutschen') spiel.rutschen();
        else if (aktion === 'angriff') spiel.angreifen();
      };
      btn.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        btn.classList.add('an');
        mache();
      });
      const los = () => btn.classList.remove('an');
      btn.addEventListener('pointerup', los);
      btn.addEventListener('pointercancel', los);
      btn.addEventListener('pointerleave', los);
      btn.addEventListener('click', (ev) => {
        if (ev.detail === 0) mache();
      });
      btn.addEventListener('contextmenu', (ev) => ev.preventDefault());
    });

    // Vollflächige Seiten / Modale
    this.el.voll.addEventListener('click', (ev) => this._vollKlick(ev));
    document.addEventListener('fullscreenchange', () => {
      $('btn-vollbild').setAttribute('aria-label', document.fullscreenElement ? TEXTE.menue.vollbildAus : TEXTE.menue.vollbild);
    });

    // Bestätigungsdialog
    this.el.dialogNein.addEventListener('click', () => {
      this.audio.sfx('zurueck');
      this._schliesseDialog();
    });
    this.el.dialogJa.addEventListener('click', () => {
      const cb = this.dialogCb;
      this._schliesseDialog();
      if (cb) cb();
    });
    this.el.dialog.addEventListener('click', (ev) => {
      if (ev.target === this.el.dialog) this._schliesseDialog();
    });
  }

  // ---------- Kleine Helfer ----------
  toast(text, dauer = 2200) {
    this.toastQueue.push({ text, dauer });
    if (!this.toastAktiv) this._naechsterToast();
  }

  toastFrom(key, vars) {
    const t = TEXTE.meldungen[key];
    if (t) this.toast(f(t, vars));
  }

  _naechsterToast() {
    const item = this.toastQueue.shift();
    const el = this.el.toast;
    clearTimeout(this.toastTimer);
    if (!item) {
      el.classList.remove('zeigen');
      this.toastAktiv = false;
      setTimeout(() => {
        if (!this.toastQueue.length) el.hidden = true;
      }, 220);
      return;
    }
    this.toastAktiv = true;
    el.textContent = item.text;
    el.hidden = false;
    // Force reflow, damit die Einblendung jedes Mal läuft
    void el.offsetWidth;
    el.classList.add('zeigen');
    this.toastTimer = setTimeout(() => {
      el.classList.remove('zeigen');
      this.toastTimer = setTimeout(() => this._naechsterToast(), 230);
    }, item.dauer);
  }

  frage(text, jaText, neinText, onJa) {
    this.el.dialogText.textContent = text;
    this.el.dialogJa.textContent = jaText;
    this.el.dialogNein.textContent = neinText;
    this.dialogCb = onJa;
    this.el.dialog.hidden = false;
  }

  _schliesseDialog() {
    this.el.dialog.hidden = true;
    this.dialogCb = null;
  }

  dialogOffen() {
    return !this.el.dialog.hidden;
  }

  dialogSchliessen() {
    this._schliesseDialog();
  }

  versteckeVoll() {
    clearTimeout(this.tutorialTimer);
    this.el.tutorial.hidden = true;
    this.el.voll.hidden = true;
    this.el.voll.classList.remove('modal');
    this.vollKopfBauen = null;
    this.vollSeite = null;
  }

  // ---------- Titel ----------
  zeigeTitel() {
    this._pcAufraeumen();
    const st = this.state;
    this.app.showcase.setzeTitelFunke({ ausgeruestet: st.ausgeruestet, farben: st.farben });
    this.$('titel-rekord').textContent = zahl(st.statistik.bestPunkte);
    this.$('titel-lager').textContent = zahl(lagerGesamt(st));
    const offen = offeneMissionen(st);
    const bm = this.$('badge-missionen');
    bm.hidden = offen === 0;
    bm.textContent = String(offen);
    const bc = this.$('badge-computer');
    const baubereit = pcBauenMoeglich(st);
    bc.hidden = !baubereit;
    bc.textContent = '!';
    const heute = tagesInfo();
    const eintrag = tagesEintrag(st, heute);
    this.$('haken-tages').hidden = !eintrag.erledigt;
  }

  // ---------- Werkstatt ----------
  zeigeWerkstatt() {
    this._pcAufraeumen();
    this.renderWerkstatt();
    this._aktualisiereWerkFigur();
  }

  _aktualisiereWerkFigur() {
    const st = this.state;
    this.app.showcase.setzeWerkstattFunke({ ausgeruestet: st.ausgeruestet, farben: st.farben });
  }

  _missionsNameFuerTeil(teilId) {
    const m = MISSIONEN.find((x) => x.belohnung.teil === teilId);
    return m ? TEXTE.missionen.items[m.id].name : '';
  }

  renderWerkstatt() {
    const st = this.state;
    const eq = st.ausgeruestet;
    const kat = TEIL_KATEGORIEN.find((k) => k.id === this.wKategorie) || TEIL_KATEGORIEN[0];
    this.wKategorie = kat.id;

    // Aktive Fähigkeiten als Chips
    const faehig = [];
    for (const k of TEIL_KATEGORIEN) {
      const t = getTeil(eq[k.slot]);
      if (t?.faehigkeit) faehig.push({ text: TEXTE.faehigkeiten[t.faehigkeit], name: TEXTE.teile.varianten[t.id].name });
    }
    const leiste = faehig.length
      ? faehig.map((x) => `<span class="faehig-chip">${icon('sparkles')}<span><b>${x.name}:</b> ${x.text}</span></span>`).join('')
      : `<span class="faehig-chip leer">${icon('info')}<span>${TEXTE.werkstatt.keineFaehigkeit}</span></span>`;

    const tabs = TEIL_KATEGORIEN.map(
      (k) =>
        `<button class="w-tab" role="tab" data-kat="${k.id}" aria-selected="${k.id === kat.id}">${TEXTE.teile.kategorien[k.id]}</button>`,
    ).join('');

    const optionen = kat.varianten
      .map((v) => {
        const frei = istTeilFrei(v.id, st.freigeschaltet);
        const gewaehlt = eq[kat.slot] === v.id;
        const tv = TEXTE.teile.varianten[v.id];
        const status = gewaehlt ? icon('check') : frei ? '' : icon('lock');
        const hinweis = frei ? '' : `<span class="t-lock-hinweis">${TEXTE.werkstatt.gesperrt} · ${TEXTE.missionen.titel}: ${this._missionsNameFuerTeil(v.id)}</span>`;
        return `<button class="teil-option${frei ? '' : ' gesperrt'}" data-teil="${v.id}" aria-pressed="${gewaehlt}">
          <span class="t-icon">${icon(KATEGORIE_ICON[kat.id])}</span>
          <span class="t-text"><span class="t-name">${tv.name}${v.base ? ` <small style="font-weight:700;color:#c9b191;font-size:10.5px">· ${TEXTE.werkstatt.basis}</small>` : ''}</span><span class="t-desc">${tv.beschreibung}</span>${hinweis}</span>
          <span class="t-status">${status}</span>
        </button>`;
      })
      .join('');

    const farbZeile = (rolle, label) => {
      const aktuell = st.farben[rolle];
      const sw = FARBEN.map(
        (c) =>
          `<button class="farbe" data-farbe="${rolle}" data-wert="${c}" style="--c:${c}" aria-pressed="${c === aktuell}" aria-label="${TEXTE.farben[c] || c}" title="${TEXTE.farben[c] || c}"></button>`,
      ).join('');
      return `<div class="farbe-zeile"><span class="farbe-label">${label}</span><div class="farbe-swatches">${sw}</div></div>`;
    };

    this.el.wInhalt.innerHTML = `
      <div class="faehig-leiste">${leiste}</div>
      <div class="w-tabs" role="tablist" aria-label="${TEXTE.werkstatt.titel}">${tabs}</div>
      <div class="teil-liste" role="group" aria-label="${TEXTE.teile.kategorien[kat.id]}">${optionen}</div>
      <div class="farben-block">
        ${farbZeile('primaer', TEXTE.werkstatt.farbe1)}
        ${farbZeile('sekundaer', TEXTE.werkstatt.farbe2)}
      </div>
      <div class="w-knoepfe">
        <button class="knopf knopf-sand" data-action="w-zufall">${TEXTE.werkstatt.zufall}</button>
        <button class="knopf knopf-kupfer" data-action="w-fertig">${TEXTE.werkstatt.fertig}</button>
      </div>`;
    this.$('w-frei').textContent = f(TEXTE.werkstatt.freigeschaltet, { n: anzahlFreigeschaltet(st.freigeschaltet) });
    fuelleIcons(this.el.wInhalt);
    this.el.wInhalt.parentElement.scrollTop = 0;
  }

  _werkstattKlick(ev) {
    const btn = ev.target.closest('button');
    if (!btn) return;
    const st = this.state;
    this.audio.start();
    if (btn.classList.contains('w-tab')) {
      this.wKategorie = btn.dataset.kat;
      this.audio.sfx('klick');
      this.renderWerkstatt();
      return;
    }
    if (btn.classList.contains('teil-option')) {
      const id = btn.dataset.teil;
      const t = getTeil(id);
      if (!t) return;
      if (!istTeilFrei(id, st.freigeschaltet)) {
        this.audio.sfx('fehler');
        this.toast(TEXTE.werkstatt.gesperrtToast);
        return;
      }
      st.ausgeruestet[t.slot] = id;
      this.app.speichere();
      this.audio.sfx('klick');
      this.renderWerkstatt();
      this._aktualisiereWerkFigur();
      return;
    }
    if (btn.classList.contains('farbe')) {
      const rolle = btn.dataset.farbe;
      const wert = btn.dataset.wert;
      if (!st.farben[rolle]) return;
      st.farben[rolle] = wert;
      this.app.speichere();
      this.audio.sfx('klick');
      this.renderWerkstatt();
      this._aktualisiereWerkFigur();
      return;
    }
    const aktion = btn.dataset.action;
    if (aktion === 'w-zufall') {
      for (const k of TEIL_KATEGORIEN) {
        const liste = verfuegbareVarianten(k.id, st.freigeschaltet);
        st.ausgeruestet[k.slot] = liste[Math.floor(Math.random() * liste.length)].id;
      }
      const a = Math.floor(Math.random() * FARBEN.length);
      let b = Math.floor(Math.random() * FARBEN.length);
      if (b === a) b = (b + 1 + Math.floor(Math.random() * (FARBEN.length - 1))) % FARBEN.length;
      st.farben.primaer = FARBEN[a];
      st.farben.sekundaer = FARBEN[b];
      this.app.speichere();
      this.audio.sfx('sammeln');
      this.renderWerkstatt();
      this._aktualisiereWerkFigur();
    } else if (aktion === 'w-fertig') {
      this.audio.sfx('klick');
      this.app.show('titel');
    }
  }

  // ---------- Computer ----------
  zeigeComputer() {
    const st = this.state;
    // Falls ein Lauf die letzten Kämpfe gebracht hat: PC jetzt abschließen.
    const fertig = pcAbschlussPruefen(st);
    if (fertig.fertig) this.app.speichere();
    this._pcGewaehlt = null;
    this._zeigePCModell();
    this.renderComputer();
    this._pcSchleifeStarten();
  }

  _zeigePCModell() {
    const st = this.state;
    if (st.pc.gebaut >= PC_STUFEN.length) {
      this.app.showcase.zeigePC(5, null, PC_STUFEN[PC_STUFEN.length - 1].kosten);
    } else {
      this.app.showcase.zeigePC(st.pc.gebaut, st.pc.bau, PC_STUFEN[st.pc.gebaut].kosten);
    }
  }

  _pcSchleifeStarten() {
    this._pcSchleifeStoppen();
    const tick = () => {
      if (this.app.screen !== 'computer') {
        this._pcRaf = null;
        return;
      }
      this._pcSlotsPositionieren();
      this._pcRaf = requestAnimationFrame(tick);
    };
    this._pcRaf = requestAnimationFrame(tick);
  }

  _pcSchleifeStoppen() {
    if (this._pcRaf) cancelAnimationFrame(this._pcRaf);
    this._pcRaf = null;
  }

  _pcAufraeumen() {
    this._pcSchleifeStoppen();
    this._pcGeistWeg();
    this._pcHoverWeg();
    this.pcZug = null;
    this._pcGewaehlt = null;
    this._pcSlotEls = new Map();
  }

  _pcSlotsPositionieren() {
    const pos = this.app.showcase.pcSlotPositionen();
    if (!pos.length || !this._pcSlotEls) return;
    for (const p of pos) {
      const el = this._pcSlotEls.get(p.typ);
      if (!el) continue;
      el.style.left = `${p.x}px`;
      el.style.top = `${p.y}px`;
      el.classList.toggle('s-weg', !p.sichtbar);
    }
  }

  renderComputer() {
    const st = this.state;
    const info = pcBauInfo(st);
    const max = PC_STUFEN.length;
    const up = upgrades(st);
    this.$('c-fortschritt').textContent = f(TEXTE.computer.fortschritt, { n: st.pc.gebaut, max });

    const punkte = PC_STUFEN.map((_, i) => `<span class="stufe-punkt${i < st.pc.gebaut ? ' fertig' : ''}${info && i === st.pc.gebaut ? ' jetzt' : ''}"></span>`).join('');
    const lager = BAUTEILE.map((id) => `<span class="lager-chip"><span class="kosten-punkt" style="--c:${TEIL_FARBEN[id]}"></span>${TEXTE.bauteile[id].kurz} <b>${st.lager[id]}</b></span>`).join('');

    const boost = up.startBoostZeit > 0 ? `${komma(up.startBoostTempo)} m/s · ${komma(up.startBoostZeit)} s` : TEXTE.einstellungen.aus;
    const magnet = up.magnetSpuren > 0 ? `${up.magnetSpuren} ${up.magnetSpuren > 1 ? 'Spuren' : 'Spur'} · ${komma(up.magnet)} m` : 'nur eigene Spur';
    const kuehlung = `−${Math.round((1 - up.hitzeFaktor) * 100)} % Hitze`;
    const sprung = up.doppelsprung ? TEXTE.computer.upgrades.sprungAn : TEXTE.computer.upgrades.sprungAus;
    const upgradesHtml = [
      ['herzen', f(TEXTE.computer.upgrades.herzen, { n: up.herzenBasis, max: GAME.maxHerzen }), TEXTE.computer.upgrades.herzenText, up.herzenBasis > GAME.startHerzen],
      ['tempo', f(TEXTE.computer.upgrades.tempo, { n: boost }), TEXTE.computer.upgrades.tempoText, up.startBoostZeit > 0],
      ['magnet', f(TEXTE.computer.upgrades.magnet, { n: magnet }), TEXTE.computer.upgrades.magnetText, up.magnetSpuren > 0],
      ['kuehlung', f(TEXTE.computer.upgrades.kuehlung, { n: kuehlung }), TEXTE.computer.upgrades.kuehlungText, st.pc.verbaut.cooler > 0],
      ['sprung', f(TEXTE.computer.upgrades.sprung, { wert: sprung }), TEXTE.computer.upgrades.sprungText, up.doppelsprung],
      ['punkte', f(TEXTE.computer.upgrades.punkte, { n: `+${Math.round(up.punkteBonus * 100)} %` }), '', false],
    ].map(([key, wert, text, an]) => `<div class="upgrade${an ? ' an' : ''}"><span class="u-name">${icon(UPGRADE_NAMEN[key][0])}${UPGRADE_NAMEN[key][1]}</span><b class="u-wert">${wert}</b>${text ? `<span class="u-text">${text}</span>` : ''}</div>`).join('');
    const upgradesBlock = `<div class="pc-abschnitt"><h4>${TEXTE.computer.upgradesTitel}</h4><div class="upgrades">${upgradesHtml}</div></div>`;

    const slotsEl = this.$('c-slots');
    if (!info) {
      slotsEl.innerHTML = '';
      this._pcSlotEls = new Map();
      const kopfHtml = `<div class="pc-kopf"><div><h3>${TEXTE.computer.maxTitel}</h3><p>${TEXTE.computer.maxText}</p></div><div class="stufen-punkte" aria-hidden="true">${punkte}</div></div>`;
      this.el.cInhalt.innerHTML = `
        ${kopfHtml}
        <div class="pc-max"><strong>${TEXTE.computer.maxTitel}</strong><span>${TEXTE.computer.maxText}</span></div>
        <div class="pc-abschnitt"><h4>${TEXTE.computer.lager}</h4><div class="lager">${lager}</div></div>
        ${upgradesBlock}`;
      fuelleIcons(this.el.cInhalt);
      this.el.cInhalt.parentElement.scrollTop = 0;
      return;
    }

    const meta = TEXTE.computer.stufen[info.stufe.id];
    const kopfHtml = `<div class="pc-kopf"><div><h3>${meta.name}</h3><p>${f(TEXTE.computer.naechster, { name: f(TEXTE.computer.stufe, { n: info.nummer }) })} · ${meta.text}</p></div><div class="stufen-punkte" aria-hidden="true">${punkte}</div></div>`;

    // Plätze im Gehäuse (über der 3D-Szene)
    slotsEl.innerHTML = PC_SLOT_TYPEN.map((typ) => {
      const braucht = info.teile[typ] || 0;
      if (braucht <= 0) return '';
      const hat = info.hat[typ] || 0;
      const voll = hat >= braucht;
      return `<button type="button" class="slot${voll ? ' s-voll' : hat > 0 ? ' s-halb' : ' s-leer'}" data-platz="${typ}" style="--c:${TEIL_FARBEN[typ]}" aria-label="${TEXTE.bauteile[typ].name}: ${hat} von ${braucht}"><span class="slot-punkt"></span><span class="slot-name">${TEXTE.bauteile[typ].kurz}</span><span class="slot-zahl">${hat}/${braucht}</span>${voll ? `<span class="slot-haken">${icon('check')}</span>` : ''}</button>`;
    }).join('');
    this._pcSlotEls = new Map();
    slotsEl.querySelectorAll('.slot').forEach((el) => this._pcSlotEls.set(el.dataset.platz, el));
    this._pcSlotsPositionieren();

    // Bauteile im Lager (ziehen)
    const teileHtml = BAUTEILE.map((id) => {
      const braucht = info.teile[id] || 0;
      const hat = info.hat[id] || 0;
      const imLager = st.lager[id] || 0;
      if (braucht <= 0) {
        return `<div class="pc-teil aus" style="--c:${TEIL_FARBEN[id]}"><span class="pt-punkt"></span><span class="pt-text"><b>${TEXTE.bauteile[id].kurz}</b><small>${TEXTE.computer.nichtNoetig}</small></span></div>`;
      }
      const voll = hat >= braucht;
      const leer = imLager <= 0;
      const aus = voll || leer;
      const klein = voll ? TEXTE.computer.platzVoll : `Lager: ${imLager}`;
      return `<button type="button" class="pc-teil${aus ? ' aus' : ''}${voll ? ' fertig' : ''}" data-typ="${id}" style="--c:${TEIL_FARBEN[id]}" ${aus ? 'disabled' : ''} aria-label="${TEXTE.bauteile[id].name}: ${hat} von ${braucht} eingebaut, ${imLager} im Lager"><span class="pt-punkt"></span><span class="pt-text"><b>${TEXTE.bauteile[id].kurz}</b><small>${klein}</small></span><span class="pt-zahl">${hat}/${braucht}</span></button>`;
    }).join('');

    const k = info.kaempfe;
    const kOk = k.hat >= k.braucht;
    const teileFertig = BAUTEILE.every((id) => (info.hat[id] || 0) >= (info.teile[id] || 0));
    const statusHtml = `<div class="pc-status">
      <span class="pc-kampf${kOk ? ' ok' : ''}">${icon('trophy')}${f(TEXTE.computer.kaempfe, { n: k.hat, ziel: k.braucht })}</span>
      ${teileFertig && !kOk ? `<span class="pc-warten">${f(TEXTE.computer.kaempfeFehlt, { n: k.hat, ziel: k.braucht })}</span>` : ''}
    </div>`;

    const upgradesMehr = `<details class="pc-mehr"><summary>${TEXTE.computer.upgradesTitel}</summary><div class="upgrades">${upgradesHtml}</div></details>`;
    this.el.cInhalt.innerHTML = `
      ${kopfHtml}
      ${statusHtml}
      <div class="pc-abschnitt"><h4>${TEXTE.computer.lagerTitel}</h4><p class="pc-hinweis">${TEXTE.computer.bauHinweis}</p><div class="pc-teile">${teileHtml}</div></div>
      ${upgradesMehr}`;
    fuelleIcons(this.el.cInhalt);
    this._pcAuswahlMarkieren();
    this.el.cInhalt.parentElement.scrollTop = 0;
  }

  // ---------- Computer: Ziehen und Einbauen ----------
  _pcAuswahlMarkieren() {
    this.el.cInhalt.querySelectorAll('.pc-teil[data-typ]').forEach((el) => {
      el.classList.toggle('gewaehlt', el.dataset.typ === this._pcGewaehlt);
    });
  }

  _pcSlotsMarkieren(typ) {
    for (const [platz, el] of this._pcSlotEls || []) {
      el.classList.toggle('s-aktiv', !!typ && platz === typ && !el.classList.contains('s-voll'));
    }
  }

  _pcHoverWeg() {
    for (const el of this._pcSlotEls?.values?.() || []) el.classList.remove('s-ueber');
  }

  _slotUnter(clientX, clientY, rect) {
    let treffer = null;
    let beste = Infinity;
    for (const [platz, el] of this._pcSlotEls || []) {
      const r = el.getBoundingClientRect();
      const rand = 18;
      if (clientX >= r.left - rand && clientX <= r.right + rand && clientY >= r.top - rand && clientY <= r.bottom + rand) {
        const d = Math.hypot(clientX - (r.left + r.right) / 2, clientY - (r.top + r.bottom) / 2);
        if (d < beste) {
          beste = d;
          treffer = platz;
        }
      }
    }
    return treffer;
  }

  _pcGeistZeigen(typ) {
    let g = this._pcGeist;
    if (!g) {
      g = document.createElement('div');
      g.className = 'pc-geist';
      g.setAttribute('aria-hidden', 'true');
      this.app.appEl.appendChild(g);
      this._pcGeist = g;
    }
    g.style.setProperty('--c', TEIL_FARBEN[typ]);
    g.innerHTML = `<span class="pt-punkt"></span><b>${TEXTE.bauteile[typ].kurz}</b>`;
    g.hidden = false;
  }

  _pcGeistBewegen(clientX, clientY, rect) {
    const g = this._pcGeist;
    if (!g) return;
    g.style.left = `${clientX - rect.left}px`;
    g.style.top = `${clientY - rect.top}px`;
  }

  _pcGeistWeg() {
    if (this._pcGeist) this._pcGeist.hidden = true;
  }

  _pcPointerDown(ev) {
    if (this.app.screen !== 'computer') return;
    const el = ev.target.closest?.('.pc-teil[data-typ]');
    if (!el || el.disabled) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    this.audio.start();
    this.pcZug = {
      typ: el.dataset.typ,
      id: ev.pointerId,
      startX: ev.clientX,
      startY: ev.clientY,
      aktiv: false,
      rect: this.app.appEl.getBoundingClientRect(),
    };
    try {
      el.setPointerCapture(ev.pointerId);
    } catch { /* egal */ }
    ev.preventDefault();
  }

  _pcPointerMove(ev) {
    const z = this.pcZug;
    if (!z || ev.pointerId !== z.id) return;
    const dx = ev.clientX - z.startX;
    const dy = ev.clientY - z.startY;
    if (!z.aktiv) {
      if (Math.hypot(dx, dy) < 8) return;
      z.aktiv = true;
      this._pcGewaehlt = z.typ;
      this._pcGeistZeigen(z.typ);
      this._pcSlotsMarkieren(z.typ);
      this._pcAuswahlMarkieren();
    }
    ev.preventDefault?.();
    this._pcGeistBewegen(ev.clientX, ev.clientY, z.rect);
    const treffer = this._slotUnter(ev.clientX, ev.clientY, z.rect);
    for (const [platz, el] of this._pcSlotEls || []) el.classList.toggle('s-ueber', platz === treffer);
  }

  _pcPointerUp(ev, abgebrochen = false) {
    const z = this.pcZug;
    if (!z || ev.pointerId !== z.id) return;
    this.pcZug = null;
    const treffer = z.aktiv && !abgebrochen ? this._slotUnter(ev.clientX, ev.clientY, z.rect) : null;
    this._pcGeistWeg();
    this._pcHoverWeg();
    if (z.aktiv) {
      this._pcSlotsMarkieren(null);
      if (treffer) this._versucheEinbau(z.typ, treffer);
      else this.audio.sfx('zurueck');
      return;
    }
    // Kurzer Tipp: Bauteil auswählen oder abwählen.
    this.audio.sfx('klick');
    this._pcGewaehlt = this._pcGewaehlt === z.typ ? null : z.typ;
    this._pcSlotsMarkieren(this._pcGewaehlt);
    this._pcAuswahlMarkieren();
  }

  _slotKlick(ev) {
    const el = ev.target.closest('.slot');
    if (!el || this.app.screen !== 'computer') return;
    if (!this._pcGewaehlt) {
      this.audio.sfx('klick');
      this.toast(TEXTE.computer.platzFrei, 1600);
      return;
    }
    this._versucheEinbau(this._pcGewaehlt, el.dataset.platz);
  }

  _slotFalsch(platz) {
    const el = this._pcSlotEls?.get?.(platz);
    if (!el) return;
    el.classList.remove('s-falsch');
    void el.offsetWidth;
    el.classList.add('s-falsch');
    clearTimeout(this._slotFalschTimer);
    this._slotFalschTimer = setTimeout(() => el.classList.remove('s-falsch'), 520);
  }

  _versucheEinbau(typ, platz) {
    const st = this.state;
    const res = pcTeilEinbauen(st, typ, platz);
    if (!res.ok) {
      const text = res.grund === 'platz' ? TEXTE.computer.falscherPlatz : res.grund === 'voll' ? TEXTE.computer.platzVoll : res.grund === 'teile' ? TEXTE.meldungen.nichtGenug : TEXTE.meldungen.pcMax;
      this.audio.sfx('fehler');
      this._slotFalsch(platz);
      try {
        if (st.einstellungen.vibration && navigator.vibrate) navigator.vibrate(30);
      } catch { /* egal */ }
      this.toast(text);
      return;
    }
    this.app.speichere();
    this._pcGewaehlt = null;
    this._pcSlotsMarkieren(null);
    if (res.fertig) {
      this.audio.sfx('bauen');
      const name = TEXTE.computer.stufen[res.stufe].name;
      this.toast(f(TEXTE.meldungen.pcGebaut, { name }));
      if (offeneMissionen(st) > 0) setTimeout(() => this.toast(TEXTE.meldungen.missionBereit), 1800);
      try {
        if (st.einstellungen.vibration && navigator.vibrate) navigator.vibrate([20, 30, 40]);
      } catch { /* egal */ }
      this._zeigePCModell();
      this.renderComputer();
      return;
    }
    this.audio.sfx('sammeln');
    if (res.teileOk && !res.kaempfeOk) {
      const stufe = naechstePCStufe(st);
      this.toast(f(TEXTE.computer.kaempfeFehlt, { n: st.pc.kaempfe || 0, ziel: stufe ? stufe.kaempfe || 0 : 0 }));
    }
    this._zeigePCModell();
    this.renderComputer();
  }

  // ---------- Vollflächige Seiten ----------
  zeigeSeite(typ) {
    this.vollSeite = typ;
    this.el.voll.hidden = false;
    this.el.voll.classList.remove('modal');
    if (typ === 'missionen') this._renderMissionen();
    else if (typ === 'tages') this._renderTages();
    else this._renderEinstellungen();
    fuelleIcons(this.el.voll);
    this.el.voll.scrollTop = 0;
  }

  _kopf(titel, unter, chip = '') {
    return `<button class="zurueck" data-action="seite-zurueck" aria-label="${TEXTE.werkstatt.titel} / ${TEXTE.einstellungen.schliessen}">${icon('arrowLeft')}</button>
      <div class="voll-titel"><h2>${titel}</h2>${unter ? `<p>${unter}</p>` : ''}</div>${chip ? `<span class="chip">${chip}</span>` : ''}`;
  }

  _renderMissionen() {
    const st = this.state;
    const offen = offeneMissionen(st);
    this.el.vollKopf.innerHTML = this._kopf(TEXTE.missionen.titel, TEXTE.missionen.untertitel, offen > 0 ? f(TEXTE.menue.offen, { n: offen }) : '');
    const karten = MISSIONEN.map((m) => {
      const fortschritt = missionFortschritt(st, m);
      const fertig = missionAbholbar(st, m);
      const abgeholt = missionAbgeholt(st, m);
      const texte = TEXTE.missionen.items[m.id];
      const zielText = f(TEXTE.missionen.angaben[MISSION_ANGABE[m.ziel.typ]] || '', { n: m.ziel.n });
      const b = m.belohnung;
      const chips = [];
      if (b.teil) {
        const tv = TEXTE.teile.varianten[b.teil];
        chips.push(`<span class="m-chip teil">${icon('sparkles')}<span>${f(TEXTE.missionen.belohnungTeil, { name: tv.name })}</span></span>`);
      }
      if (b.bauteile) {
        for (const [k, n] of Object.entries(b.bauteile)) {
          chips.push(`<span class="m-chip"><span class="kosten-punkt" style="--c:${TEIL_FARBEN[k]}"></span>${f(TEXTE.missionen.belohnungTeile, { n, name: TEXTE.bauteile[k].name })}</span>`);
        }
      }
      let aktion = '';
      if (abgeholt) aktion = `<span class="m-status done">${icon('check')}${TEXTE.missionen.belohnt}</span>`;
      else if (fertig) aktion = `<button class="knopf knopf-kupfer m-btn" data-action="mission-abholen" data-mission="${m.id}">${TEXTE.missionen.abholen}</button>`;
      else aktion = `<span class="m-status">${icon('lock')}${TEXTE.missionen.fortschrittText}</span>`;
      return `<article class="mission${fertig ? ' fertig' : ''}${abgeholt ? ' abgeholt' : ''}">
        <div class="m-icon">${icon(abgeholt ? 'check' : fertig ? 'sparkles' : MISSION_ICON[m.ziel.typ] || 'flag')}</div>
        <div class="m-body">
          <div class="m-name">${texte.name}</div>
          <p class="m-text">${texte.text}</p>
          <div class="m-balken-zeile"><div class="m-balken"><i style="width:${Math.round(fortschritt.anteil * 100)}%"></i></div><b>${f(TEXTE.missionen.fortschritt, { wert: zahl(fortschritt.wert), ziel: zahl(fortschritt.ziel) })}</b></div>
          <div class="m-balken-zeile" style="margin-top:3px;font-weight:600;color:var(--gedimmt)"><span>${zielText}</span></div>
          <div class="m-unten"><div class="m-belohnung"><span class="m-chip" style="background:transparent;border-color:transparent;padding-left:0;color:var(--gedimmt)">${TEXTE.missionen.belohnung}:</span>${chips.join('')}</div>${aktion}</div>
        </div>
      </article>`;
    }).join('');
    this.el.vollKoerper.innerHTML = karten;
  }

  _renderTages() {
    const jetzt = new Date();
    const info = tagesInfo(jetzt);
    const eintrag = tagesEintrag(this.state, info);
    const mod = TEXTE.tages.modifier[info.modifier];
    const datum = `${jetzt.getDate()}. ${TEXTE.dailyDatum.monate[jetzt.getMonth()]} ${jetzt.getFullYear()}`;
    this.el.vollKopf.innerHTML = this._kopf(TEXTE.tages.titel, TEXTE.tages.untertitel, '');
    this.el.vollKoerper.innerHTML = `
      <div class="tages-held">
        <span class="tages-datum">${icon('calendar')}${f(TEXTE.tages.datum, { datum })}</span>
        <h3>${mod.name}</h3>
        <p class="tages-text">${mod.beschreibung}</p>
        <div class="tages-ziel-box">${icon('target')}<span>${f(TEXTE.tages.ziel, { n: info.ziel })}</span></div>
        <div class="tages-status${eintrag.erledigt ? ' erledigt' : ''}">${icon(eintrag.erledigt ? 'check' : 'clock')}${eintrag.erledigt ? TEXTE.tages.erledigt : TEXTE.tages.offen}</div>
        <button class="knopf knopf-kupfer knopf-gross" data-action="tages-start">${icon('play')}<span>${TEXTE.tages.start}</span></button>
      </div>
      <div class="tages-notiz">${icon('info')}<span>${TEXTE.tages.deterministisch}</span></div>
      <div class="set-block"><h3>${icon('trophy')}${TEXTE.menue.rekord}</h3><p>${eintrag.punkte > 0 ? f(TEXTE.tages.best, { punkte: zahl(eintrag.punkte) }) : TEXTE.tages.keinBest}</p></div>`;
  }

  _renderEinstellungen() {
    const e = this.state.einstellungen;
    const imVollbild = !!document.fullscreenElement;
    const zeilen = [
      ['spuren', 'spurenWert'],
      ['sprung', 'sprungWert'],
      ['doppelsprung', 'doppelsprungWert'],
      ['rutschen', 'rutschenWert'],
      ['angriff', 'angriffWert'],
      ['pause', 'pauseWert'],
    ].map(([a, b]) => `<dt>${TEXTE.einstellungen.steuerungZeilen[a]}</dt><dd>${TEXTE.einstellungen.steuerungZeilen[b]}</dd>`).join('');

    this.el.vollKopf.innerHTML = this._kopf(TEXTE.einstellungen.titel, '', '');
    this.el.vollKoerper.innerHTML = `
      <div class="set-zeile">
        <div class="set-text"><div class="set-name">${icon('sound')}${TEXTE.einstellungen.ton}</div><p class="set-desc">${TEXTE.einstellungen.tonText}</p></div>
        <button class="schalter" role="switch" aria-checked="${e.ton}" aria-label="${TEXTE.einstellungen.ton}" data-action="einst-ton"></button>
      </div>
      <div class="set-zeile">
        <div class="set-text"><div class="set-name">${icon('rotate')}${TEXTE.einstellungen.vibration}</div><p class="set-desc">${TEXTE.einstellungen.vibrationText}</p></div>
        <button class="schalter" role="switch" aria-checked="${e.vibration}" aria-label="${TEXTE.einstellungen.vibration}" data-action="einst-vib"></button>
      </div>
      <div class="set-zeile">
        <div class="set-text"><div class="set-name">${icon('expand')}${TEXTE.einstellungen.vollbild}</div><p class="set-desc">${TEXTE.einstellungen.vollbildText}</p></div>
        <button class="knopf knopf-sand knopf-klein" data-action="einst-vollbild">${imVollbild ? TEXTE.einstellungen.vollbildAus : TEXTE.einstellungen.vollbildAn}</button>
      </div>
      <div class="set-block">
        <h3>${icon('info')}${TEXTE.einstellungen.steuerung}</h3>
        <dl class="steuer-tabelle">${zeilen}</dl>
      </div>
      <div class="set-block">
        <h3>${icon('shield')}${TEXTE.einstellungen.datenschutz}</h3>
        <p>${TEXTE.einstellungen.datenschutzText}</p>
      </div>
      <div class="set-knoepfe">
        <button class="knopf knopf-dunkel" data-action="einst-reset">${icon('refresh')}<span>${TEXTE.einstellungen.reset}</span></button>
      </div>
      <p class="set-version">${GAME.titel} · ${f(TEXTE.einstellungen.version, { v: GAME.version })}</p>`;
  }

  _vollKlick(ev) {
    const btn = ev.target.closest('[data-action]');
    if (!btn) return;
    const a = btn.dataset.action;
    const st = this.state;
    this.audio.start();
    if (a === 'seite-zurueck') {
      this.audio.sfx('zurueck');
      this.versteckeVoll();
      if (this.app.screen === 'titel') this.zeigeTitel();
      else if (this.app.screen === 'spiel' && this.app.game.phase === 'ende' && this.letztesErgebnis) this.zeigeErgebnis(this.letztesErgebnis);
      else if (this.app.screen === 'spiel') this.app.verlasseSpiel();
      return;
    }
    if (a === 'mission-abholen') {
      const res = missionAbholen(st, btn.dataset.mission);
      if (!res.ok) return;
      this.app.speichere();
      this.audio.sfx('mission');
      this.toast(f(TEXTE.meldungen.missionAbgeholt, { name: TEXTE.missionen.items[res.mission.id].name }));
      if (res.neu.teil) {
        setTimeout(() => this.audio.sfx('freischalten'), 160);
        setTimeout(() => this.toast(f(TEXTE.meldungen.neuesTeil, { name: TEXTE.teile.varianten[res.neu.teil].name })), 500);
      }
      for (const [k, n] of Object.entries(res.neu.bauteile)) {
        setTimeout(() => this.toast(f(TEXTE.meldungen.belohnungErhalten, { n, name: TEXTE.bauteile[k].name })), res.neu.teil ? 1000 : 500);
      }
      this._renderMissionen();
      fuelleIcons(this.el.voll);
      return;
    }
    if (a === 'tages-start') {
      this.audio.sfx('klick');
      const info = tagesInfo();
      this.app.startRun({ modus: 'tages', daily: info });
      return;
    }
    if (a === 'einst-ton') {
      st.einstellungen.ton = !st.einstellungen.ton;
      this.audio.setEnabled(st.einstellungen.ton);
      this.app.speichere();
      this.audio.sfx('klick');
      this._renderEinstellungen();
      fuelleIcons(this.el.voll);
      return;
    }
    if (a === 'einst-vib') {
      st.einstellungen.vibration = !st.einstellungen.vibration;
      this.app.speichere();
      this.audio.sfx('klick');
      if (st.einstellungen.vibration) {
        try {
          if (navigator.vibrate) navigator.vibrate(30);
        } catch { /* egal */ }
      }
      this._renderEinstellungen();
      fuelleIcons(this.el.voll);
      return;
    }
    if (a === 'einst-vollbild') {
      this.audio.sfx('klick');
      this.app.vollbildUmschalten();
      setTimeout(() => {
        if (this.vollSeite === 'einstellungen') {
          this._renderEinstellungen();
          fuelleIcons(this.el.voll);
        }
      }, 450);
      return;
    }
    if (a === 'einst-reset') {
      this.audio.sfx('klick');
      this.frage(TEXTE.einstellungen.resetFrage, TEXTE.einstellungen.resetJa, TEXTE.einstellungen.resetNein, () => {
        const frisch = standardState();
        for (const k of Object.keys(st)) delete st[k];
        Object.assign(st, frisch);
        this.app.speichere();
        this.audio.setEnabled(st.einstellungen.ton);
        this.audio.sfx('start');
        this.versteckeVoll();
        this.app.show('titel');
        this.toast(TEXTE.einstellungen.resetToast);
      });
      return;
    }
    // Pause
    if (a === 'pause-weiter') {
      this.audio.sfx('klick');
      this.app.togglePause();
      return;
    }
    if (a === 'pause-neu') {
      this.audio.sfx('klick');
      this.versteckeVoll();
      this.app.restartRun();
      return;
    }
    if (a === 'pause-ton') {
      st.einstellungen.ton = !st.einstellungen.ton;
      this.audio.setEnabled(st.einstellungen.ton);
      this.app.speichere();
      this.audio.sfx('klick');
      this.zeigePause();
      return;
    }
    if (a === 'pause-ende') {
      this.audio.sfx('klick');
      this.versteckeVoll();
      this.app.game.beende('aufgeben');
      return;
    }
    if (a === 'pause-menu') {
      this.audio.sfx('zurueck');
      this.app.verlasseSpiel();
      return;
    }
    // Ergebnis
    if (a === 'ergebnis-nochmal') {
      this.audio.sfx('klick');
      this.versteckeVoll();
      this.app.restartRun();
      return;
    }
    if (a === 'ergebnis-computer') {
      this.audio.sfx('klick');
      this.versteckeVoll();
      this.app.show('computer');
      return;
    }
    if (a === 'ergebnis-missionen') {
      this.audio.sfx('klick');
      this.versteckeVoll();
      this.zeigeSeite('missionen');
      return;
    }
    if (a === 'ergebnis-menu') {
      this.audio.sfx('zurueck');
      this.versteckeVoll();
      this.app.verlasseSpiel();
      return;
    }
  }

  // ---------- Pause & Ergebnis ----------
  zeigePause() {
    const spiel = this.app.game;
    const s = spiel.hudSnapshot() || { punkte: 0, strecke: 0 };
    const tonAn = this.state.einstellungen.ton;
    this.vollSeite = null;
    this.el.voll.hidden = false;
    this.el.voll.classList.add('modal');
    this.el.vollKopf.innerHTML = '';
    this.el.vollKoerper.innerHTML = `<div class="modal-karte klein">
      <h2 class="pause-titel">${TEXTE.pause.titel}</h2>
      <p class="pause-unter">${zahl(s.punkte)} ${TEXTE.hud.punkte} · ${s.strecke} m</p>
      <div class="pause-knoepfe">
        <button class="knopf knopf-kupfer" data-action="pause-weiter">${TEXTE.pause.weiter}</button>
        <div class="pause-zeile">
          <button class="knopf knopf-sand knopf-klein" data-action="pause-neu">${TEXTE.pause.neustart}</button>
          <button class="knopf knopf-dunkel knopf-klein" data-action="pause-ton">${f(TEXTE.pause.ton, { wert: tonAn ? TEXTE.pause.an : TEXTE.pause.aus })}</button>
        </div>
        <button class="knopf knopf-gruen" data-action="pause-ende">${TEXTE.pause.aufgeben}</button>
        <button class="knopf knopf-dunkel" data-action="pause-menu">${icon('home')}<span>${TEXTE.pause.menue}</span></button>
      </div>
    </div>`;
    fuelleIcons(this.el.voll);
    this.el.voll.scrollTop = 0;
  }

  zeigeErgebnis(res) {
    this.letztesErgebnis = res;
    clearTimeout(this.tutorialTimer);
    this.el.tutorial.hidden = true;
    const tages = res.modus === 'tages' && res.dailyInfo;
    const tagesOk = !!res.tages?.geschafft;
    const titelText = tages ? (tagesOk ? TEXTE.ergebnis.dailyErfolg : TEXTE.ergebnis.dailyFehl) : res.neuerRekord ? TEXTE.ergebnis.rekord : TEXTE.ergebnis.titel;
    const kicker = tages ? TEXTE.ergebnis.dailyTitel : GAME.titel;
    let unter = f(TEXTE.ergebnis.best, { n: zahl(res.best.punkte) });
    if (tages) {
      unter = f(TEXTE.ergebnis.dailyZiel, { n: res.dailyInfo.ziel, t: Math.floor(res.zeit) });
      if (tagesOk && res.tages?.neuErledigt) unter += ` ${TEXTE.tages.hinweis}`;
      else if (res.tages?.neuerRekord) unter += ` ${TEXTE.tages.mehrPunkte}`;
    } else if (res.neuerRekord && res.alterRekord > 0) {
      unter = `${f(TEXTE.ergebnis.best, { n: zahl(res.best.punkte) })} · vorher ${zahl(res.alterRekord)}`;
    }

    const teileChips = [];
    for (const id of BAUTEILE) {
      const n = res.teile?.[id] || 0;
      if (n > 0) {
        teileChips.push(`<span class="erg-teil"><span class="kosten-punkt" style="--c:${TEIL_FARBEN[id]}"></span>${TEXTE.bauteile[id].kurz}<b>+${n}</b></span>`);
      }
    }
    const teileHtml = teileChips.length ? teileChips.join('') : `<span class="erg-teil leer">${TEXTE.ergebnis.keineTeile}</span>`;

    const missionHinweis = res.missionenAbholbar === 1
      ? `<div class="erg-hinweis">${icon('flag')}<span>${TEXTE.meldungen.missionBereit}</span></div>`
      : res.missionenAbholbar > 1
        ? `<div class="erg-hinweis">${icon('flag')}<span>${f(TEXTE.ergebnis.missionenBereit, { n: res.missionenAbholbar })}</span></div>`
        : `<div class="erg-hinweis" style="color:var(--gedimmt);font-weight:600">${TEXTE.ergebnis.keineMissionen}</div>`;

    const pcHinweis = res.pcFertig?.fertig
      ? `<div class="erg-hinweis">${icon('chip')}<span>${f(TEXTE.ergebnis.pcFertig, { name: TEXTE.computer.stufen[res.pcFertig.stufe].name })}</span></div>`
      : '';

    const neben = res.missionenAbholbar > 0
      ? `<div class="erg-neben">
           <button class="knopf knopf-gruen knopf-klein" data-action="ergebnis-missionen">${TEXTE.ergebnis.missionen}</button>
           <button class="knopf knopf-sand knopf-klein" data-action="ergebnis-computer">${TEXTE.ergebnis.werkbank}</button>
           <button class="knopf knopf-dunkel knopf-klein" data-action="ergebnis-menu">${TEXTE.ergebnis.menue}</button>
         </div>`
      : `<div class="erg-neben">
           <button class="knopf knopf-sand knopf-klein" data-action="ergebnis-computer">${icon('chip')}<span>${TEXTE.ergebnis.werkbank}</span></button>
           <button class="knopf knopf-dunkel knopf-klein" data-action="ergebnis-menu">${icon('home')}<span>${TEXTE.ergebnis.menue}</span></button>
         </div>`;

    this.vollSeite = null;
    this.el.voll.hidden = false;
    this.el.voll.classList.add('modal');
    this.el.vollKopf.innerHTML = '';
    this.el.vollKoerper.innerHTML = `<div class="modal-karte">
      <div class="ergebnis-kicker">${kicker}</div>
      <h2 class="ergebnis-titel${res.neuerRekord && !tages ? ' rekord' : ''}">${titelText}</h2>
      <p class="ergebnis-unter">${unter}</p>
      <div class="ergebnis-punkte"><strong>${zahl(res.punkte)}</strong><span>${TEXTE.ergebnis.punkte}</span></div>
      <div class="ergebnis-raster">
        <div class="erg-feld"><span>${TEXTE.ergebnis.strecke}</span><b>${Math.floor(res.strecke)} m</b></div>
        <div class="erg-feld"><span>${TEXTE.ergebnis.zeit}</span><b>${zeitKurz(res.zeit)}</b></div>
        <div class="erg-feld"><span>${TEXTE.ergebnis.kafer}</span><b>${res.kafer}</b></div>
        <div class="erg-feld"><span>${TEXTE.ergebnis.boss}</span><b>${res.bosse}</b></div>
      </div>
      <div class="erg-teile"><span>${TEXTE.ergebnis.teile} · ${f(TEXTE.ergebnis.teileGesamt, { n: lagerGesamt(this.state) })}</span><div class="erg-teile-liste">${teileHtml}</div></div>
      ${pcHinweis}
      ${missionHinweis}
      <div class="erg-knoepfe">
        <button class="knopf knopf-kupfer knopf-gross" data-action="ergebnis-nochmal">${icon('refresh')}<span>${TEXTE.ergebnis.nochmal}</span></button>
        ${neben}
      </div>
    </div>`;
    fuelleIcons(this.el.voll);
    this.el.voll.scrollTop = 0;
  }

  // ---------- HUD ----------
  spielGestartet() {
    this._pcAufraeumen();
    this._setzeHudCache({});
    this.el.voll.hidden = true;
    this.el.voll.classList.remove('modal');
    this.vollSeite = null;
    this.el.dialog.hidden = true;
    // Kurzes Eingangs-Tutorial
    const grob = window.matchMedia?.('(pointer: coarse)').matches;
    this.el.tutorial.innerHTML = `<strong>${TEXTE.tutorial.willkommen}</strong><p>${TEXTE.tutorial.wischen}</p><p>${TEXTE.tutorial.schlag}</p><p>${TEXTE.tutorial.sammeln}</p>${grob ? '' : `<p class="maus">${TEXTE.tutorial.tippMaus}</p>`}`;
    this.el.tutorial.hidden = false;
    clearTimeout(this.tutorialTimer);
    this.tutorialTimer = setTimeout(() => {
      this.el.tutorial.hidden = true;
    }, 6200);
  }

  _setzeHudCache(cache) {
    this.hudCache = cache;
  }

  _hudSet(key, wert, fn) {
    if (this.hudCache[key] === wert) return;
    this.hudCache[key] = wert;
    fn(wert);
  }

  updateHud(s) {
    if (!s) return;
    const c = this.hudCache;
    this._hudSet('punkte', s.punkte, (v) => (this.el.punkte.textContent = zahl(v)));
    const meta = `${s.strecke} m · ${zeitKurz(s.zeit)}`;
    this._hudSet('meta', meta, (v) => (this.el.meta.textContent = v));

    const herzKey = `${s.herzen}|${s.maxHerzen}|${s.schild}`;
    const alteHerzen = c.herzen === undefined ? null : Number(String(c.herzen).split('|')[0]);
    this._hudSet('herzen', herzKey, () => {
      let html = '';
      for (let i = 0; i < s.maxHerzen; i++) html += `<span class="herz${i < s.herzen ? '' : ' leer'}">${herzSvg(i < s.herzen)}</span>`;
      this.el.herzen.innerHTML = html;
      this.el.herzen.setAttribute('aria-label', `${TEXTE.hud.herz}: ${s.herzen} / ${s.maxHerzen}`);
      this.el.schild.hidden = !s.schild;
      this.el.schild.innerHTML = `${icon('shield')}<span>${TEXTE.hud.schildBereit}</span>`;
      if (alteHerzen !== null && s.herzen < alteHerzen) {
        this.el.herzen.classList.remove('puls', 'herz-treffer');
        void this.el.herzen.offsetWidth;
        this.el.herzen.classList.add('puls', 'herz-treffer');
        clearTimeout(this._herzFlashTimer);
        this._herzFlashTimer = setTimeout(() => this.el.herzen.classList.remove('herz-treffer'), 620);
        const verlorenerIndex = s.herzen;
        const herzEl = this.el.herzen.children[verlorenerIndex];
        if (herzEl) {
          herzEl.classList.remove('verloren');
          void herzEl.offsetWidth;
          herzEl.classList.add('verloren');
          setTimeout(() => herzEl.classList.remove('verloren'), 680);
        }
        const spiel = document.getElementById('ebene-spiel');
        if (spiel) {
          spiel.classList.remove('treffer-flash');
          void spiel.offsetWidth;
          spiel.classList.add('treffer-flash');
          clearTimeout(this._screenFlashTimer);
          this._screenFlashTimer = setTimeout(() => spiel.classList.remove('treffer-flash'), 480);
        }
      }
    });

    this._hudSet('hitzeSicht', s.hitze > 3 || s.thema === 'glutkern', (v) => (this.el.hitze.hidden = !v));
    if (s.hitze > 3 || s.thema === 'glutkern') {
      const hv = Math.round(s.hitze);
      this._hudSet('hitzeWert', hv, (v) => {
        this.el.hitzeWert.textContent = `${v} %`;
        this.el.hitzeFuell.style.width = `${Math.min(100, v)}%`;
        this.el.hitzeFuell.classList.toggle('heiss', v >= 70);
      });
    }

    // Boss hat Vorrang vor dem Tages-Chip
    this.el.hud.classList.toggle('boss-aktiv', !!s.boss);
    this.el.boss.hidden = !s.boss;
    if (s.boss) {
      const bk = `${s.boss.hp}|${s.boss.max}`;
      this._hudSet('boss', bk, () => {
        this.el.bossLp.textContent = f(TEXTE.hud.bossLp, { hp: Math.max(0, s.boss.hp), max: s.boss.max });
        this.el.bossFuell.style.width = `${Math.max(0, (s.boss.hp / s.boss.max) * 100)}%`;
      });
    }
    const dailyZeigen = !!s.daily && !s.boss;
    this.el.daily.hidden = !dailyZeigen;
    if (dailyZeigen) {
      const dk = `${s.daily.ziel}|${s.daily.geschafft}`;
      this._hudSet('daily', dk, () => {
        this.el.daily.classList.toggle('erledigt', !!s.daily.geschafft);
        this.el.daily.innerHTML = `${s.daily.geschafft ? icon('check') : ''}<span>${TEXTE.menue.tagesKurz} · ${f(TEXTE.hud.dailyZiel, { n: s.daily.ziel })}</span>`;
      });
    }
  }

  zeigeEtage(info) {
    const meta = TEXTE.etagen[info.id];
    if (!meta) return;
    const el = this.el.etage;
    el.innerHTML = `<span class="etage-nr">${f(TEXTE.etagen.bannerEtage, { n: info.nummer })}</span><strong>${meta.name}</strong><em>${meta.spruch}</em>`;
    el.hidden = false;
    el.classList.remove('zeigen');
    void el.offsetWidth;
    el.classList.add('zeigen');
    clearTimeout(this.bannerTimer);
    clearTimeout(this.bannerTimer2);
    this.bannerTimer = setTimeout(() => el.classList.remove('zeigen'), 2600);
    this.bannerTimer2 = setTimeout(() => {
      el.hidden = true;
    }, 3050);
  }
}
