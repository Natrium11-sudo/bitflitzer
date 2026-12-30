// WebAudio-Klangwerkstatt: alle Geräusche und die leise Musik werden live erzeugt.
// Keine Sounddateien, kein Netz. Ein Schalter (state.einstellungen.ton) steuert alles.
export class Klang {
  constructor(optionen = {}) {
    this.enabled = optionen.enabled !== false;
    this.ctx = null;
    this.master = null;
    this.musikBus = null;
    this.sfxBus = null;
    this.noiseBuffer = null;
    this.modus = optionen.modus || 'menue';
    this.musikTimer = null;
    this.naechsterSchritt = 0;
    this.schritt = 0;
    this.lautstaerke = 0.7;
    this.melodieMuster = [0, 2, 4, 2, 5, 4, 2, 4, 0, 2, 4, 7, 5, 4, 2, 0];
    this.bassMuster = [0, 0, 0, 0, 3, 3, 3, 3, 5, 5, 5, 5, 2, 2, 2, 2];
    this.spielMelodie = [0, 3, 5, 3, 7, 5, 3, 5, 2, 5, 7, 5, 8, 7, 5, 3];
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 20;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;
      comp.connect(this.ctx.destination);

      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? this.lautstaerke : 0;
      this.master.connect(comp);

      this.musikBus = this.ctx.createGain();
      this.musikBus.gain.value = 0.42;
      this.musikBus.connect(this.master);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.95;
      this.sfxBus.connect(this.master);

      // Rauschpuffer (0,6 s) für Klicks, Rutsche, Treffer, Becken
      const len = Math.floor(this.ctx.sampleRate * 0.6);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const daten = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) daten[i] = Math.random() * 2 - 1;

      this.naechsterSchritt = this.ctx.currentTime + 0.12;
      this.schritt = 0;
      if (this.musikTimer) clearInterval(this.musikTimer);
      this.musikTimer = setInterval(() => this.musikTick(), 70);
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch (err) {
      console.warn('Audio nicht verfügbar', err);
      this.ctx = null;
    }
  }

  setEnabled(an) {
    this.enabled = !!an;
    if (an) {
      this.start();
      if (this.master && this.ctx) {
        this.master.gain.cancelScheduledValues(this.ctx.currentTime);
        this.master.gain.setTargetAtTime(this.lautstaerke, this.ctx.currentTime, 0.04);
      }
      this.naechsterSchritt = Math.max(this.naechsterSchritt, (this.ctx?.currentTime || 0) + 0.08);
      if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
    } else if (this.master && this.ctx) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    }
  }

  setModus(modus) {
    this.modus = modus;
    if (this.ctx) this.naechsterSchritt = Math.max(this.naechsterSchritt, this.ctx.currentTime + 0.1);
  }

  // ---------- Bausteine ----------
  ton(freq, dauer, opt = {}) {
    if (!this.ctx) return;
    const { type = 'sine', vol = 0.2, slideTo = null, delay = 0, bus = 'sfx', attack = 0.008 } = opt;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dauer);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.03, dauer));
    osc.connect(g);
    g.connect(bus === 'musik' ? this.musikBus : this.sfxBus);
    osc.start(t0);
    osc.stop(t0 + dauer + 0.03);
  }

  rauschen(dauer, opt = {}) {
    if (!this.ctx || !this.noiseBuffer) return;
    const { vol = 0.2, freq = 1200, q = 0.8, type = 'bandpass', delay = 0, slideTo = null, bus = 'sfx' } = opt;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.value = q;
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t0 + dauer);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.min(0.02, dauer / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.03, dauer));
    src.connect(filter);
    filter.connect(g);
    g.connect(bus === 'musik' ? this.musikBus : this.sfxBus);
    src.start(t0);
    src.stop(t0 + dauer + 0.04);
  }

  // ---------- Musikschleife ----------
  musikTick() {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    if (this.naechsterSchritt < this.ctx.currentTime - 0.5) this.naechsterSchritt = this.ctx.currentTime + 0.05;
    const spiel = this.modus === 'spiel';
    const schrittDauer = spiel ? 0.228 : 0.34;
    while (this.naechsterSchritt < this.ctx.currentTime + 0.22) {
      this.spieleSchritt(this.schritt, this.naechsterSchritt);
      this.schritt++;
      this.naechsterSchritt += schrittDauer;
    }
  }

  spieleSchritt(nr, zeit) {
    const spiel = this.modus === 'spiel';
    const s16 = nr % 16;
    const delay = Math.max(0, zeit - this.ctx.currentTime);
    const basis = 130.81; // C3
    // Skala in Halbtönen: C-Dur-Pentatonik-artig, warm
    const skala = spiel ? [0, 3, 5, 7, 10, 12, 15, 17, 19] : [0, 2, 4, 7, 9, 12, 14, 16, 19];
    const muster = spiel ? this.spielMelodie : this.melodieMuster;
    const note = basis * 2 * Math.pow(2, skala[muster[s16] % skala.length] / 12);
    // Weiche Pluck-Melodie
    if (s16 % 2 === 0 || spiel) {
      this.ton(note, spiel ? 0.2 : 0.36, { type: spiel ? 'triangle' : 'sine', vol: spiel ? 0.075 : 0.085, delay, bus: 'musik', attack: 0.012 });
      if (spiel && s16 % 4 === 0) this.ton(note * 2, 0.12, { type: 'sine', vol: 0.025, delay, bus: 'musik' });
    }
    // Bass
    if (s16 % 4 === 0) {
      const bnote = spiel ? [0, 0, 3, 5, 5, 3, 2, 2][Math.floor(nr / 4) % 8] : [0, 3, 5, 2][Math.floor(nr / 4) % 4];
      const bf = basis * Math.pow(2, bnote / 12);
      this.ton(bf, spiel ? 0.34 : 0.55, { type: spiel ? 'sawtooth' : 'sine', vol: spiel ? 0.045 : 0.06, delay, bus: 'musik', attack: 0.02 });
    }
    // Leichte Perkussion nur im Spiel
    if (spiel) {
      if (s16 % 8 === 0) this.ton(58, 0.13, { type: 'sine', slideTo: 38, vol: 0.16, delay, bus: 'musik' });
      if (s16 % 8 === 4) this.rauschen(0.08, { vol: 0.07, freq: 1900, q: 0.7, delay, bus: 'musik' });
      if (s16 % 2 === 1) this.rauschen(0.025, { vol: 0.022, freq: 6500, q: 0.8, type: 'highpass', delay, bus: 'musik' });
    } else if (s16 % 8 === 6) {
      this.rauschen(0.12, { vol: 0.018, freq: 5200, q: 0.6, type: 'highpass', delay, bus: 'musik' });
    }
  }

  // ---------- Geräusche ----------
  sfx(name) {
    if (!this.enabled) return;
    if (!this.ctx) this.start();
    if (!this.ctx || this.ctx.state === 'suspended') return;
    switch (name) {
      case 'klick':
        this.ton(620, 0.07, { type: 'triangle', vol: 0.16, slideTo: 420 });
        break;
      case 'zurueck':
        this.ton(420, 0.09, { type: 'triangle', vol: 0.13, slideTo: 300 });
        break;
      case 'fehler':
        this.ton(180, 0.12, { type: 'square', vol: 0.09, slideTo: 130 });
        break;
      case 'spur':
        this.rauschen(0.07, { vol: 0.1, freq: 1600, q: 1.2, slideTo: 900 });
        break;
      case 'sprung':
        this.ton(300, 0.17, { type: 'triangle', vol: 0.19, slideTo: 680 });
        break;
      case 'doppelsprung':
        this.ton(460, 0.2, { type: 'triangle', vol: 0.16, slideTo: 980 });
        this.rauschen(0.22, { vol: 0.1, freq: 2400, slideTo: 4200, q: 0.7 });
        break;
      case 'rutschen':
        this.rauschen(0.32, { vol: 0.16, freq: 900, slideTo: 260, q: 0.9, type: 'lowpass' });
        break;
      case 'angriff':
        this.ton(190, 0.12, { type: 'sawtooth', vol: 0.15, slideTo: 80 });
        this.rauschen(0.09, { vol: 0.16, freq: 1700, slideTo: 600, q: 0.8 });
        break;
      case 'kaefer':
        this.rauschen(0.16, { vol: 0.2, freq: 520, q: 0.6, type: 'lowpass' });
        this.ton(150, 0.15, { type: 'square', vol: 0.12, slideTo: 70 });
        this.ton(880, 0.12, { type: 'triangle', vol: 0.08, delay: 0.03, slideTo: 1320 });
        break;
      case 'treffer':
        this.ton(150, 0.28, { type: 'sawtooth', vol: 0.22, slideTo: 55 });
        this.rauschen(0.24, { vol: 0.22, freq: 700, q: 0.7, type: 'lowpass' });
        break;
      case 'schild':
        this.ton(880, 0.22, { type: 'sine', vol: 0.18, delay: 0 });
        this.ton(1320, 0.3, { type: 'triangle', vol: 0.16, delay: 0.06 });
        this.rauschen(0.2, { vol: 0.1, freq: 3200, q: 1.4 });
        break;
      case 'sammeln':
        this.ton(780, 0.09, { type: 'triangle', vol: 0.15 });
        this.ton(1170, 0.12, { type: 'triangle', vol: 0.14, delay: 0.055 });
        break;
      case 'sammelnGut':
        this.ton(660, 0.09, { type: 'triangle', vol: 0.15 });
        this.ton(990, 0.1, { type: 'triangle', vol: 0.14, delay: 0.05 });
        this.ton(1320, 0.16, { type: 'triangle', vol: 0.13, delay: 0.1 });
        break;
      case 'bossAlarm':
        for (let i = 0; i < 3; i++) {
          this.ton(220, 0.2, { type: 'sawtooth', vol: 0.13, delay: i * 0.26 });
          this.ton(165, 0.2, { type: 'square', vol: 0.09, delay: i * 0.26 + 0.11 });
        }
        break;
      case 'bossTreffer':
        this.ton(240, 0.14, { type: 'square', vol: 0.18, slideTo: 110 });
        this.rauschen(0.13, { vol: 0.2, freq: 1100, q: 0.7 });
        this.ton(680, 0.1, { type: 'triangle', vol: 0.08, delay: 0.03 });
        break;
      case 'bossBesiegt':
        [523, 659, 784, 1047].forEach((f, i) => this.ton(f, 0.24, { type: 'triangle', vol: 0.16, delay: i * 0.09 }));
        this.rauschen(0.5, { vol: 0.12, freq: 2600, q: 0.5, type: 'highpass', delay: 0.1 });
        break;
      case 'bossWeg':
        this.ton(330, 0.3, { type: 'triangle', vol: 0.14, slideTo: 140 });
        break;
      case 'ueberhitzt':
        this.rauschen(0.6, { vol: 0.24, freq: 2400, slideTo: 300, q: 0.6 });
        this.ton(160, 0.45, { type: 'sawtooth', vol: 0.14, slideTo: 50 });
        break;
      case 'etage':
        [262, 392, 523].forEach((f, i) => this.ton(f, 0.3, { type: 'triangle', vol: 0.11, delay: i * 0.08 }));
        break;
      case 'mission':
        [440, 554, 659, 880].forEach((f, i) => this.ton(f, 0.2, { type: 'triangle', vol: 0.14, delay: i * 0.07 }));
        break;
      case 'freischalten':
        [659, 784, 988, 1319, 1568].forEach((f, i) => this.ton(f, 0.24, { type: 'sine', vol: 0.13, delay: i * 0.065 }));
        break;
      case 'bauen':
        for (let i = 0; i < 4; i++) this.rauschen(0.045, { vol: 0.16, freq: 1500 + i * 150, q: 1.2, delay: i * 0.08 });
        [392, 523, 659, 784].forEach((f, i) => this.ton(f, 0.26, { type: 'triangle', vol: 0.13, delay: 0.34 + i * 0.07 }));
        break;
      case 'gameover':
        [392, 330, 262, 196].forEach((f, i) => this.ton(f, 0.34, { type: 'triangle', vol: 0.16, delay: i * 0.16 }));
        break;
      case 'start':
        [392, 523, 659, 784].forEach((f, i) => this.ton(f, 0.16, { type: 'triangle', vol: 0.13, delay: i * 0.055 }));
        break;
      default:
        break;
    }
  }
}

// Kurze Vibration, falls erlaubt.
export function vibriere(muster, optionen = {}) {
  if (optionen.enabled === false) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(muster);
  } catch {
    /* ignorieren */
  }
}
