import type { SfxName } from "../types";
import { eventBus } from "./event-bus";

const MUTE_KEY = "survival_game_muted";

class AudioManager {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      this.muted = false;
    }

    eventBus.on("sfx", (name) => this.play(name));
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
    if (!this.muted) {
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
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = "sine",
    gainVal = 0.08,
    delay = 0,
    endFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public play(name: SfxName): void {
    if (this.muted) return;

    switch (name) {
      case "click":
        this.tone(520, 0.06, "triangle", 0.06, 0, 680);
        break;
      case "coin":
        this.tone(987, 0.08, "sine", 0.08, 0);
        this.tone(1318, 0.16, "sine", 0.08, 0.07);
        break;
      case "harvest":
        this.tone(440, 0.07, "triangle", 0.08, 0, 660);
        this.tone(660, 0.1, "triangle", 0.07, 0.06, 880);
        break;
      case "plant":
        this.tone(240, 0.09, "sine", 0.09, 0, 340);
        break;
      case "mine":
        this.tone(140, 0.16, "sawtooth", 0.06, 0, 90);
        this.tone(180, 0.14, "square", 0.04, 0.08, 120);
        break;
      case "cook_start":
        this.tone(320, 0.12, "triangle", 0.07, 0, 480);
        this.tone(480, 0.12, "triangle", 0.06, 0.09, 600);
        break;
      case "cook_done":
        this.tone(660, 0.1, "sine", 0.08, 0);
        this.tone(880, 0.1, "sine", 0.08, 0.09);
        this.tone(1100, 0.22, "sine", 0.09, 0.18);
        break;
      case "eat":
        this.tone(380, 0.06, "triangle", 0.08, 0, 260);
        this.tone(430, 0.08, "triangle", 0.08, 0.08, 300);
        break;
      case "splash":
        this.tone(320, 0.18, "sine", 0.08, 0, 120);
        break;
      case "catch":
        this.tone(523, 0.08, "triangle", 0.09, 0);
        this.tone(659, 0.08, "triangle", 0.09, 0.07);
        this.tone(784, 0.16, "triangle", 0.09, 0.14);
        break;
      case "perfect":
        this.tone(587, 0.08, "sine", 0.09, 0);
        this.tone(784, 0.08, "sine", 0.09, 0.07);
        this.tone(1046, 0.1, "sine", 0.09, 0.14);
        this.tone(1318, 0.24, "sine", 0.1, 0.22);
        break;
      case "sleep":
        this.tone(392, 0.24, "sine", 0.06, 0);
        this.tone(330, 0.26, "sine", 0.06, 0.18);
        this.tone(262, 0.36, "sine", 0.06, 0.36);
        break;
      case "upgrade":
        this.tone(440, 0.08, "triangle", 0.08, 0);
        this.tone(554, 0.08, "triangle", 0.08, 0.07);
        this.tone(659, 0.08, "triangle", 0.08, 0.14);
        this.tone(880, 0.22, "triangle", 0.1, 0.21);
        break;
      case "error":
        this.tone(180, 0.12, "sawtooth", 0.06, 0, 130);
        this.tone(140, 0.14, "sawtooth", 0.06, 0.1, 110);
        break;
      case "teleport":
        this.tone(320, 0.22, "sine", 0.06, 0, 640);
        break;
    }
  }
}

export const audioManager = new AudioManager();
