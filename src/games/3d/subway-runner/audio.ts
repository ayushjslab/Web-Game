type SoundName = "start" | "step" | "lane" | "jump" | "slide" | "coin" | "power" | "warning" | "crash" | "shield";

const SOUND: Record<SoundName, { frequency: number; end: number; duration: number; type: OscillatorType; volume: number }> = {
  start: { frequency: 320, end: 760, duration: 0.32, type: "sine", volume: 0.16 },
  step: { frequency: 92, end: 48, duration: 0.055, type: "triangle", volume: 0.055 },
  lane: { frequency: 420, end: 230, duration: 0.11, type: "sine", volume: 0.075 },
  jump: { frequency: 250, end: 680, duration: 0.22, type: "triangle", volume: 0.12 },
  slide: { frequency: 180, end: 75, duration: 0.18, type: "sawtooth", volume: 0.055 },
  coin: { frequency: 740, end: 1320, duration: 0.14, type: "sine", volume: 0.13 },
  power: { frequency: 390, end: 1180, duration: 0.38, type: "sine", volume: 0.14 },
  warning: { frequency: 170, end: 110, duration: 0.42, type: "sawtooth", volume: 0.08 },
  crash: { frequency: 115, end: 32, duration: 0.42, type: "sawtooth", volume: 0.18 },
  shield: { frequency: 520, end: 220, duration: 0.24, type: "triangle", volume: 0.13 },
};

export class RunnerAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private unlocked = false;
  private lastStepAt = 0;
  private combo = 0;

  unlock(): void {
    if (typeof window === "undefined") return;
    try {
      this.context ??= new AudioContext();
      if (!this.master) {
        this.master = this.context.createGain();
        this.master.gain.value = 0.62;
        this.master.connect(this.context.destination);
      }
      if (this.context.state === "suspended") void this.context.resume();
      this.unlocked = true;
    } catch {
      this.unlocked = false;
    }
  }

  play(name: SoundName, intensity = 1): void {
    if (!this.unlocked || !this.context || !this.master) return;
    const now = this.context.currentTime;
    const preset = SOUND[name];
    try {
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      const filter = this.context.createBiquadFilter();
      oscillator.type = preset.type;
      oscillator.frequency.setValueAtTime(preset.frequency * Math.max(0.6, intensity), now);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(24, preset.end * intensity), now + preset.duration);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(name === "coin" ? 4200 : 1800, now);
      gain.gain.setValueAtTime(preset.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + preset.duration);
      oscillator.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      oscillator.start(now);
      oscillator.stop(now + preset.duration + 0.015);
      oscillator.onended = () => {
        oscillator.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
    } catch {
      // Audio is optional; a suspended or unavailable context never blocks gameplay.
    }
  }

  footstep(now: number, speed: number): void {
    const interval = Math.max(190, 390 - speed * 8);
    if (now - this.lastStepAt < interval) return;
    this.lastStepAt = now;
    this.play("step", 0.8 + Math.min(0.4, speed / 45));
  }

  collectCoin(): void {
    this.combo = Math.min(12, this.combo + 1);
    this.play("coin", 0.9 + this.combo * 0.045);
  }

  resetCombo(): void {
    this.combo = 0;
  }

  dispose(): void {
    this.unlocked = false;
    this.master?.disconnect();
    this.master = null;
    if (this.context && this.context.state !== "closed") void this.context.close();
    this.context = null;
  }
}
