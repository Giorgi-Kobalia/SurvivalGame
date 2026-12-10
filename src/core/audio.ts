import type { SfxName } from "../types";
import { eventBus } from "./event-bus";

const MUTE_KEY = "survival_game_muted";

/**
 * Action-Driven Procedural Web Audio Engine.
 * Zero continuous background loops — crisp bespoke Foley & vocal effects
 * triggered exclusively on user actions, clicks, and moving objects.
 */
class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private unlocked = false;

  // Rate-limiting & alternating state
  private lastHoverAt = 0;
  private stepParity = 0;
  private cartTickParity = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      this.muted = false;
    }

    eventBus.on("sfx", (name) => this.play(name));

    if (typeof window !== "undefined") {
      const unlockHandler = () => {
        this.unlocked = true;
        this.ensureContext();
        window.removeEventListener("pointerdown", unlockHandler);
        window.removeEventListener("keydown", unlockHandler);
      };
      window.addEventListener("pointerdown", unlockHandler, { passive: true });
      window.addEventListener("keydown", unlockHandler, { passive: true });

      document.addEventListener("visibilitychange", () => {
        if (!this.masterGain || !this.ctx) return;
        const target = document.hidden || this.muted ? 0 : 1;
        this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
      });
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0");
    } catch {
      // ignore storage failure
    }

    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : 1,
        this.ctx.currentTime,
        0.04
      );
    }

    if (!this.muted) {
      this.unlocked = true;
      this.ensureContext();
      this.play("click");
    }
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.006;
      comp.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);

      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 2.0);
      this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.28) * 1.4));
      }
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  // ==================== LOW-LEVEL SYNTHESIS PRIMITIVES ====================

  private jitter(base: number, pct = 0.06): number {
    return base * (1 + (Math.random() * 2 - 1) * pct);
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = "sine",
    gainVal = 0.08,
    delay = 0,
    endFreq?: number,
    attack = 0.01
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + Math.max(0.015, duration)
      );
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + Math.min(attack, duration * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  private noiseBurst(options: {
    duration: number;
    gain: number;
    delay?: number;
    filterType?: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    q?: number;
    attack?: number;
  }): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;

    const {
      duration,
      gain: gainVal,
      delay = 0,
      filterType = "bandpass",
      freqStart,
      freqEnd,
      q = 1.6,
      attack = 0.008,
    } = options;

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, freqStart), now);
    if (freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, freqEnd),
        now + Math.max(0.015, duration)
      );
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + Math.min(attack, duration * 0.45));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    src.start(now, Math.random() * 1.4, duration + 0.03);
  }

  /**
   * Formant-filtered human-like voice syllable (two parallel vocal-tract bandpass
   * formants F1 + F2 driven by a warm glottal sawtooth oscillator!).
   */
  private vocalSyllable(options: {
    pitchStart: number;
    pitchEnd: number;
    f1Start: number;
    f1End?: number;
    f2Start: number;
    f2End?: number;
    duration: number;
    gain: number;
    delay?: number;
    attack?: number;
    vibratoHz?: number;
  }): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const {
      pitchStart,
      pitchEnd,
      f1Start,
      f1End = f1Start,
      f2Start,
      f2End = f2Start,
      duration,
      gain: gainVal,
      delay = 0,
      attack = 0.025,
      vibratoHz = 0,
    } = options;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(Math.max(50, pitchStart), now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(50, pitchEnd),
      now + Math.max(0.02, duration)
    );

    if (vibratoHz > 0) {
      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vib.frequency.value = vibratoHz;
      vibGain.gain.value = pitchStart * 0.028;
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);
      vib.start(now);
      vib.stop(now + duration + 0.03);
    }

    // Two parallel vocal formants F1 & F2
    const f1 = ctx.createBiquadFilter();
    f1.type = "bandpass";
    f1.Q.value = 5.5;
    f1.frequency.setValueAtTime(f1Start, now);
    f1.frequency.exponentialRampToValueAtTime(f1End, now + duration);

    const f2 = ctx.createBiquadFilter();
    f2.type = "bandpass";
    f2.Q.value = 7.0;
    f2.frequency.setValueAtTime(f2Start, now);
    f2.frequency.exponentialRampToValueAtTime(f2End, now + duration);

    const f1Gain = ctx.createGain();
    f1Gain.gain.value = 1.0;
    const f2Gain = ctx.createGain();
    f2Gain.gain.value = 0.65;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gainVal, now + Math.min(attack, duration * 0.35));
    env.gain.setValueAtTime(gainVal * 0.9, now + duration * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(f1);
    osc.connect(f2);
    f1.connect(f1Gain);
    f2.connect(f2Gain);
    f1Gain.connect(env);
    f2Gain.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.035);
  }

  // ==================== ACTION & CHARACTER SOUND EFFECTS ====================

  public play(name: SfxName): void {
    if (this.muted) return;
    if (!this.unlocked && name !== "click") {
      return;
    }

    switch (name) {
      case "click": {
        const p = this.jitter(1, 0.05);
        this.tone(290 * p, 0.055, "triangle", 0.085, 0, 135 * p, 0.004);
        this.noiseBurst({
          duration: 0.032,
          gain: 0.055,
          filterType: "bandpass",
          freqStart: 1450 * p,
          freqEnd: 780 * p,
          q: 2.4,
          attack: 0.003,
        });
        break;
      }

      case "hover": {
        const nowMs = performance.now();
        if (nowMs - this.lastHoverAt < 65) return;
        this.lastHoverAt = nowMs;
        const p = this.jitter(1, 0.08);
        this.tone(420 * p, 0.026, "triangle", 0.02, 0, 260 * p, 0.003);
        break;
      }

      case "modal_open": {
        this.noiseBurst({
          duration: 0.15,
          gain: 0.05,
          filterType: "bandpass",
          freqStart: 720,
          freqEnd: 1620,
          q: 1.5,
          attack: 0.02,
        });
        this.tone(240, 0.08, "triangle", 0.048, 0.02, 340, 0.008);
        break;
      }

      case "modal_close": {
        this.noiseBurst({
          duration: 0.11,
          gain: 0.045,
          filterType: "bandpass",
          freqStart: 1320,
          freqEnd: 560,
          q: 1.5,
          attack: 0.015,
        });
        this.tone(300, 0.06, "triangle", 0.04, 0, 190, 0.005);
        break;
      }

      case "bag_open": {
        this.tone(680, 0.04, "triangle", 0.04, 0, 440, 0.004);
        this.noiseBurst({
          duration: 0.13,
          gain: 0.05,
          delay: 0.02,
          filterType: "bandpass",
          freqStart: 540,
          freqEnd: 1120,
          q: 1.2,
          attack: 0.02,
        });
        break;
      }

      case "bag_close": {
        this.noiseBurst({
          duration: 0.1,
          gain: 0.045,
          filterType: "bandpass",
          freqStart: 950,
          freqEnd: 460,
          q: 1.3,
          attack: 0.01,
        });
        this.tone(230, 0.06, "triangle", 0.055, 0.03, 130, 0.005);
        break;
      }

      case "footstep": {
        // Alternating left/right crunchy boot step during travel!
        this.stepParity = 1 - this.stepParity;
        const p = (this.stepParity === 0 ? 0.96 : 1.05) * this.jitter(1, 0.04);
        this.tone(115 * p, 0.075, "sine", 0.075, 0, 52 * p, 0.005);
        this.noiseBurst({
          duration: 0.085,
          gain: 0.065,
          filterType: "bandpass",
          freqStart: 1150 * p,
          freqEnd: 560 * p,
          q: 1.4,
          attack: 0.008,
        });
        break;
      }

      case "coin": {
        const notes = [2350, 3140, 2790, 3960];
        notes.forEach((f, idx) => {
          const d = idx * 0.042;
          const jf = this.jitter(f, 0.025);
          this.tone(jf, 0.13 + idx * 0.03, "sine", 0.05, d, jf * 0.992, 0.003);
          this.tone(jf * 1.5, 0.07, "triangle", 0.022, d, jf * 1.48, 0.003);
        });
        break;
      }

      case "plant": {
        // Juicy soil dig + pat + sprouting chime
        this.tone(145, 0.09, "sine", 0.095, 0, 72, 0.005);
        this.noiseBurst({
          duration: 0.12,
          gain: 0.07,
          filterType: "bandpass",
          freqStart: 620,
          freqEnd: 320,
          q: 1.1,
          attack: 0.01,
        });
        this.tone(392, 0.09, "triangle", 0.058, 0.055, 540, 0.008);
        break;
      }

      case "harvest": {
        this.noiseBurst({
          duration: 0.1,
          gain: 0.06,
          filterType: "highpass",
          freqStart: 1400,
          freqEnd: 2200,
          q: 0.9,
          attack: 0.008,
        });
        this.tone(440, 0.09, "triangle", 0.08, 0.01, 587, 0.005);
        this.tone(659, 0.13, "triangle", 0.075, 0.07, 784, 0.005);
        break;
      }

      case "mine": {
        // Heavy minecart push-off onto iron rails
        this.tone(135, 0.12, "triangle", 0.08, 0, 88, 0.005);
        this.noiseBurst({
          duration: 0.11,
          gain: 0.065,
          filterType: "bandpass",
          freqStart: 1350,
          freqEnd: 620,
          q: 2.6,
          attack: 0.004,
        });
        break;
      }

      case "cart_tick": {
        // Rhythmic steel-wheel rail clack-clack while carts are rolling!
        this.cartTickParity = 1 - this.cartTickParity;
        const p = (this.cartTickParity === 0 ? 0.94 : 1.07) * this.jitter(1, 0.03);
        this.tone(155 * p, 0.065, "triangle", 0.055, 0, 92 * p, 0.003);
        this.noiseBurst({
          duration: 0.055,
          gain: 0.048,
          filterType: "bandpass",
          freqStart: 1550 * p,
          freqEnd: 760 * p,
          q: 3.0,
          attack: 0.003,
        });
        break;
      }

      case "cart_return": {
        this.tone(160, 0.11, "triangle", 0.075, 0, 95, 0.005);
        this.noiseBurst({
          duration: 0.14,
          gain: 0.06,
          delay: 0.04,
          filterType: "bandpass",
          freqStart: 1100,
          freqEnd: 480,
          q: 2.0,
          attack: 0.008,
        });
        this.tone(523, 0.08, "triangle", 0.065, 0.09, 659, 0.006);
        this.tone(784, 0.14, "sine", 0.07, 0.16, 880, 0.006);
        break;
      }

      case "pickaxe": {
        const p = this.jitter(1, 0.06);
        this.tone(1820 * p, 0.09, "sine", 0.045, 0, 1650 * p, 0.002);
        this.tone(2720 * p, 0.07, "triangle", 0.025, 0, 2480 * p, 0.002);
        this.noiseBurst({
          duration: 0.05,
          gain: 0.045,
          filterType: "bandpass",
          freqStart: 2300 * p,
          freqEnd: 980 * p,
          q: 2.2,
          attack: 0.002,
        });
        break;
      }

      case "gnome_voice": {
        // Gruff cheerful dwarf "Heh-ho!" + crisp metallic pickaxe clink!
        this.vocalSyllable({
          pitchStart: 118,
          pitchEnd: 132,
          f1Start: 560,
          f1End: 520,
          f2Start: 1720,
          f2End: 1580,
          duration: 0.12,
          gain: 0.1,
          delay: 0,
        });
        this.vocalSyllable({
          pitchStart: 138,
          pitchEnd: 108,
          f1Start: 500,
          f1End: 430,
          f2Start: 920,
          f2End: 820,
          duration: 0.19,
          gain: 0.11,
          delay: 0.13,
        });
        // Pickaxe ring right after!
        this.tone(1860, 0.11, "sine", 0.04, 0.11, 1740, 0.002);
        this.tone(2780, 0.08, "triangle", 0.024, 0.11, 2600, 0.002);
        break;
      }

      case "scarecrow": {
        // Dry straw rustle + wooden post creak + comical distant crow "Caw-caw!"
        this.noiseBurst({
          duration: 0.18,
          gain: 0.07,
          filterType: "highpass",
          freqStart: 1650,
          freqEnd: 2400,
          q: 1.0,
          attack: 0.01,
        });
        this.tone(185, 0.16, "triangle", 0.05, 0.02, 138, 0.02);
        // Comical crow "Caw-caw!"
        [0.09, 0.28].forEach((d, idx) => {
          const p = idx === 0 ? 1 : 0.92;
          this.vocalSyllable({
            pitchStart: 390 * p,
            pitchEnd: 310 * p,
            f1Start: 880,
            f1End: 740,
            f2Start: 1620,
            f2End: 1380,
            duration: 0.15,
            gain: 0.085,
            delay: d,
            attack: 0.012,
          });
        });
        break;
      }

      case "farmer_voice": {
        // Friendly cheerful farmer village whistle + soft watering splash!
        this.tone(660, 0.12, "sine", 0.065, 0, 880, 0.018);
        this.tone(880, 0.09, "sine", 0.055, 0.13, 784, 0.012);
        this.tone(1046, 0.18, "sine", 0.065, 0.22, 987, 0.015);
        this.noiseBurst({
          duration: 0.14,
          gain: 0.035,
          delay: 0.16,
          filterType: "bandpass",
          freqStart: 1550,
          freqEnd: 850,
          q: 1.5,
          attack: 0.02,
        });
        break;
      }

      case "fisherman_voice": {
        // Warm hearty old fisherman "Ahoy!" + fishing reel zip-zip!
        this.vocalSyllable({
          pitchStart: 126,
          pitchEnd: 145,
          f1Start: 700,
          f1End: 620,
          f2Start: 1180,
          f2End: 1050,
          duration: 0.12,
          gain: 0.095,
          delay: 0,
        });
        this.vocalSyllable({
          pitchStart: 155,
          pitchEnd: 128,
          f1Start: 500,
          f1End: 390,
          f2Start: 920,
          f2End: 1920,
          duration: 0.24,
          gain: 0.11,
          delay: 0.11,
          vibratoHz: 5.5,
        });
        // Crisp brass reel clicks
        [0.18, 0.23, 0.28, 0.33].forEach((d) => {
          this.tone(1450, 0.025, "triangle", 0.03, d, 920, 0.002);
        });
        break;
      }

      case "vendor_greet": {
        // Cheerful medieval merchant call: "ЭХХХЕЙЙ!" ("Ehh-heeey!")
        // Soft welcoming breath "Эхх..."
        this.noiseBurst({
          duration: 0.11,
          gain: 0.045,
          delay: 0.06,
          filterType: "bandpass",
          freqStart: 1550,
          freqEnd: 1950,
          q: 1.8,
          attack: 0.015,
        });
        // Syllable 1: warm chesty "Эх—"
        this.vocalSyllable({
          pitchStart: 148,
          pitchEnd: 162,
          f1Start: 560,
          f1End: 620,
          f2Start: 1780,
          f2End: 1680,
          duration: 0.13,
          gain: 0.11,
          delay: 0,
          attack: 0.018,
        });
        // Syllable 2: exuberant rising-then-warm "—ХЕЙЙ!"
        this.vocalSyllable({
          pitchStart: 178,
          pitchEnd: 238,
          f1Start: 580,
          f1End: 420,
          f2Start: 1760,
          f2End: 2220,
          duration: 0.18,
          gain: 0.13,
          delay: 0.13,
          attack: 0.02,
        });
        this.vocalSyllable({
          pitchStart: 238,
          pitchEnd: 192,
          f1Start: 420,
          f1End: 360,
          f2Start: 2220,
          f2End: 2100,
          duration: 0.24,
          gain: 0.11,
          delay: 0.29,
          attack: 0.01,
          vibratoHz: 6.2,
        });
        // Little wooden shop bell chime underneath
        this.tone(880, 0.18, "sine", 0.035, 0.02, undefined, 0.004);
        break;
      }

      case "villager_chat": {
        // Quick friendly two-syllable townsperson greeting murmur
        const isHigh = Math.random() < 0.5;
        const p = isHigh ? 215 + Math.random() * 40 : 132 + Math.random() * 28;
        this.vocalSyllable({
          pitchStart: p,
          pitchEnd: p * 1.15,
          f1Start: 540,
          f1End: 620,
          f2Start: 1620,
          f2End: 1480,
          duration: 0.11,
          gain: 0.08,
          delay: 0,
        });
        this.vocalSyllable({
          pitchStart: p * 1.18,
          pitchEnd: p * 0.94,
          f1Start: 620,
          f1End: 460,
          f2Start: 1480,
          f2End: 1120,
          duration: 0.14,
          gain: 0.075,
          delay: 0.11,
        });
        break;
      }

      case "water_pour": {
        const f = this.jitter(680, 0.16);
        this.tone(f, 0.06, "sine", 0.025, 0, f * 1.4, 0.005);
        break;
      }

      case "cook_start": {
        this.noiseBurst({
          duration: 0.28,
          gain: 0.065,
          filterType: "lowpass",
          freqStart: 580,
          freqEnd: 240,
          q: 0.9,
          attack: 0.03,
        });
        this.tone(260, 0.07, "sine", 0.055, 0.08, 460, 0.006);
        this.tone(330, 0.07, "sine", 0.05, 0.17, 560, 0.006);
        break;
      }

      case "cook_done": {
        const chord = [587.3, 739.9, 880, 1174.6];
        chord.forEach((f, i) => {
          this.tone(f, 0.34, "sine", 0.065, i * 0.075, f * 0.996, 0.005);
          this.tone(f * 2, 0.14, "triangle", 0.02, i * 0.075, undefined, 0.004);
        });
        break;
      }

      case "eat": {
        [0, 0.13].forEach((d) => {
          this.noiseBurst({
            duration: 0.08,
            gain: 0.075,
            delay: d,
            filterType: "bandpass",
            freqStart: 1350,
            freqEnd: 620,
            q: 1.6,
            attack: 0.006,
          });
          this.tone(250, 0.06, "triangle", 0.055, d, 145, 0.005);
        });
        this.tone(523, 0.11, "sine", 0.045, 0.24, 659, 0.01);
        break;
      }

      case "splash": {
        this.noiseBurst({
          duration: 0.12,
          gain: 0.05,
          filterType: "bandpass",
          freqStart: 1850,
          freqEnd: 640,
          q: 2.2,
          attack: 0.01,
        });
        this.tone(410, 0.13, "sine", 0.085, 0.08, 145, 0.006);
        this.noiseBurst({
          duration: 0.24,
          gain: 0.07,
          delay: 0.09,
          filterType: "bandpass",
          freqStart: 1150,
          freqEnd: 420,
          q: 1.2,
          attack: 0.012,
        });
        break;
      }

      case "catch": {
        this.noiseBurst({
          duration: 0.18,
          gain: 0.065,
          filterType: "bandpass",
          freqStart: 1300,
          freqEnd: 520,
          q: 1.3,
          attack: 0.01,
        });
        this.tone(523.2, 0.09, "triangle", 0.08, 0.03, undefined, 0.006);
        this.tone(659.2, 0.1, "triangle", 0.08, 0.1, undefined, 0.006);
        this.tone(783.9, 0.2, "sine", 0.09, 0.17, undefined, 0.006);
        break;
      }

      case "perfect": {
        this.noiseBurst({
          duration: 0.22,
          gain: 0.075,
          filterType: "bandpass",
          freqStart: 1500,
          freqEnd: 480,
          q: 1.2,
          attack: 0.01,
        });
        const notes = [587.3, 739.9, 880, 1174.6, 1479.9];
        notes.forEach((f, i) => {
          this.tone(f, 0.24, "sine", 0.075, 0.03 + i * 0.06, undefined, 0.005);
          this.tone(f * 0.5, 0.18, "triangle", 0.035, 0.03 + i * 0.06, undefined, 0.005);
        });
        break;
      }

      case "fish_miss": {
        this.tone(360, 0.11, "sine", 0.065, 0, 180, 0.006);
        this.tone(310, 0.14, "triangle", 0.06, 0.09, 210, 0.008);
        break;
      }

      case "sleep": {
        this.tone(195, 0.22, "triangle", 0.035, 0, 160, 0.05);
        const lullaby = [523.2, 392.0, 329.6, 261.6];
        lullaby.forEach((f, i) => {
          this.tone(f, 0.42, "sine", 0.055, 0.08 + i * 0.18, f * 0.995, 0.02);
        });
        break;
      }

      case "upgrade": {
        this.tone(1560, 0.18, "sine", 0.055, 0, 1520, 0.002);
        this.tone(2340, 0.12, "triangle", 0.03, 0, 2290, 0.002);
        const chord = [440, 554.4, 659.2, 880];
        chord.forEach((f, i) => {
          this.tone(f, 0.26, "triangle", 0.075, 0.06 + i * 0.065, undefined, 0.006);
        });
        break;
      }

      case "dog_bark": {
        // Playful cheerful puppy double "Woof-woof!"
        [0, 0.16].forEach((d, idx) => {
          const p = (idx === 0 ? 1.0 : 1.12) * this.jitter(1, 0.04);
          this.vocalSyllable({
            pitchStart: 320 * p,
            pitchEnd: 175 * p,
            f1Start: 620,
            f1End: 420,
            f2Start: 1250,
            f2End: 850,
            duration: 0.11,
            gain: 0.11,
            delay: d,
            attack: 0.008,
          });
          this.noiseBurst({
            duration: 0.08,
            gain: 0.045,
            delay: d,
            filterType: "bandpass",
            freqStart: 950 * p,
            freqEnd: 450 * p,
            q: 2.0,
            attack: 0.006,
          });
        });
        break;
      }

      case "cat_meow": {
        // Expressive sweet kitty "Meow~"
        const p = this.jitter(1, 0.05);
        this.vocalSyllable({
          pitchStart: 540 * p,
          pitchEnd: 780 * p,
          f1Start: 780,
          f1End: 920,
          f2Start: 2150,
          f2End: 1750,
          duration: 0.14,
          gain: 0.095,
          delay: 0,
          attack: 0.02,
        });
        this.vocalSyllable({
          pitchStart: 780 * p,
          pitchEnd: 490 * p,
          f1Start: 920,
          f1End: 560,
          f2Start: 1750,
          f2End: 1100,
          duration: 0.22,
          gain: 0.09,
          delay: 0.12,
          attack: 0.015,
        });
        break;
      }

      case "pet_play": {
        this.play("dog_bark");
        window.setTimeout(() => this.play("cat_meow"), 260);
        break;
      }

      case "error": {
        this.tone(175, 0.085, "triangle", 0.075, 0, 120, 0.005);
        this.tone(140, 0.11, "triangle", 0.07, 0.095, 96, 0.005);
        break;
      }

      case "teleport": {
        this.noiseBurst({
          duration: 0.22,
          gain: 0.06,
          filterType: "bandpass",
          freqStart: 580,
          freqEnd: 1280,
          q: 1.2,
          attack: 0.03,
        });
        this.tone(330, 0.16, "triangle", 0.045, 0.03, 440, 0.015);
        break;
      }
    }
  }
}

export const audioManager = new AudioManager();
