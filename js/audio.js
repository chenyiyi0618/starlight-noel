// Procedural crystalline Christmas celesta & sparkle soundscape (Web Audio API).
// Zero external MP3 dependencies -> instant playback inside car browsers.

const NOTES = {
  G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77,
  C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98,
  C3: 130.81, F3: 174.61, G3: 196.0, A3: 220.0, E3: 164.81,
};

// Gentle festive music-box phrase inspired by winter starlight chimes
const MELODY = [
  ["G4", 0.5, "C3"], ["C5", 0.5, null], ["C5", 0.25, null], ["D5", 0.25, null],
  ["C5", 0.25, null], ["B4", 0.25, null], ["A4", 0.5, "F3"], ["A4", 0.5, null],
  ["A4", 0.5, null], ["D5", 0.5, "G3"], ["D5", 0.25, null], ["E5", 0.25, null],
  ["D5", 0.25, null], ["C5", 0.25, null], ["B4", 0.5, "E3"], ["G4", 0.5, null],
  ["G4", 0.5, null], ["E5", 0.5, "A3"], ["E5", 0.25, null], ["F5", 0.25, null],
  ["E5", 0.25, null], ["D5", 0.25, null], ["C5", 0.5, "F3"], ["A4", 0.5, null],
  ["G4", 0.25, "G3"], ["G4", 0.25, null], ["A4", 0.5, null], ["D5", 0.5, null],
  ["B4", 0.5, null], ["C5", 1.2, "C3"],
];

export class FestiveAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.delay = null;
    this.playing = false;
    this.stepIdx = 0;
    this.timer = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.28;

      // Lush shimmering stereo-like echo tail
      this.delay = this.ctx.createDelay(1.0);
      this.delay.delayTime.value = 0.34;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.38;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 3400;

      this.delay.connect(lp);
      lp.connect(fb);
      fb.connect(this.delay);
      lp.connect(this.master);
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  bell(freq, vol = 0.25, dur = 1.6, when = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq, t);
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq * 2.0, t);

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.16, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.45);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    osc1.connect(g);
    osc2.connect(g2);
    g2.connect(g);
    g.connect(this.master);
    g.connect(this.delay);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.05);
    osc2.stop(t + dur + 0.05);
  }

  pad(freq, dur = 2.6) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  playTransitionChime(mode) {
    if (!this.playing) return;
    this.ensureContext();
    if (mode === "galaxy") {
      [NOTES.C5, NOTES.E5, NOTES.G5, NOTES.B5, NOTES.D6, NOTES.G6].forEach((f, i) =>
        this.bell(f, 0.16, 1.5, i * 0.045)
      );
    } else if (mode === "heart") {
      [NOTES.F5, NOTES.A5, NOTES.C6, NOTES.E6].forEach((f, i) =>
        this.bell(f, 0.18, 2.0, i * 0.065)
      );
    } else if (mode === "text") {
      [NOTES.G5, NOTES.B5, NOTES.D6, NOTES.G6].forEach((f, i) =>
        this.bell(f, 0.17, 1.8, i * 0.055)
      );
    } else {
      [NOTES.E6, NOTES.C6, NOTES.G5, NOTES.E5, NOTES.C5].forEach((f, i) =>
        this.bell(f, 0.15, 1.4, i * 0.045)
      );
    }
  }

  _tick() {
    if (!this.playing) return;
    const [noteName, beats, bassName] = MELODY[this.stepIdx];
    this.bell(NOTES[noteName], 0.22, 1.75, 0);
    if (bassName) this.pad(NOTES[bassName], 2.4);
    this.stepIdx = (this.stepIdx + 1) % MELODY.length;
    const ms = beats * 640;
    this.timer = setTimeout(() => this._tick(), ms);
  }

  start() {
    if (this.playing) return;
    this.ensureContext();
    this.playing = true;
    this._tick();
  }

  stop() {
    this.playing = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  toggle() {
    if (this.playing) {
      this.stop();
      return false;
    }
    this.start();
    return true;
  }
}
