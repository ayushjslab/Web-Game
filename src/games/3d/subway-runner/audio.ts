type SoundName = "start" | "step" | "lane" | "jump" | "slide" | "coin" | "power" | "whoosh" | "crash" | "shield";

const PRESETS: Record<SoundName, { from: number; to: number; duration: number; wave: OscillatorType; gain: number }> = {
  start: { from: 260, to: 820, duration: .34, wave: "sine", gain: .14 },
  step: { from: 104, to: 48, duration: .065, wave: "triangle", gain: .065 },
  lane: { from: 480, to: 260, duration: .1, wave: "sine", gain: .06 },
  jump: { from: 240, to: 760, duration: .2, wave: "triangle", gain: .12 },
  slide: { from: 180, to: 58, duration: .2, wave: "sawtooth", gain: .055 },
  coin: { from: 690, to: 1420, duration: .15, wave: "sine", gain: .13 },
  power: { from: 340, to: 1320, duration: .42, wave: "sine", gain: .12 },
  whoosh: { from: 320, to: 62, duration: .32, wave: "triangle", gain: .07 },
  crash: { from: 112, to: 28, duration: .44, wave: "sawtooth", gain: .18 },
  shield: { from: 520, to: 210, duration: .25, wave: "triangle", gain: .12 },
};

export class RunnerAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private unlocked = false;
  private muted = false;
  private lastStep = 0;
  private combo = 0;

  unlock(): void {
    if (typeof window === "undefined") return;
    try {
      this.context ??= new AudioContext();
      if (!this.master) {
        this.master = this.context.createGain();
        this.master.gain.value = this.muted ? 0 : .58;
        this.master.connect(this.context.destination);
      }
      if (this.context.state === "suspended") void this.context.resume();
      this.unlocked = true;
      this.play("start");
    } catch {
      this.unlocked = false;
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.context) this.master.gain.setTargetAtTime(muted ? 0 : .58, this.context.currentTime, .025);
  }

  play(name: SoundName, intensity = 1): void {
    if (!this.unlocked || this.muted || !this.context || !this.master) return;
    const now = this.context.currentTime;
    const preset = PRESETS[name];
    try {
      const oscillator = this.context.createOscillator();
      const envelope = this.context.createGain();
      const filter = this.context.createBiquadFilter();
      oscillator.type = preset.wave;
      oscillator.frequency.setValueAtTime(preset.from * Math.max(.65, intensity), now);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(24, preset.to * intensity), now + preset.duration);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(name === "coin" ? 5200 : 2100, now);
      envelope.gain.setValueAtTime(preset.gain, now);
      envelope.gain.exponentialRampToValueAtTime(.001, now + preset.duration);
      oscillator.connect(filter);
      filter.connect(envelope);
      envelope.connect(this.master);
      oscillator.start(now);
      oscillator.stop(now + preset.duration + .02);
      oscillator.onended = () => {
        oscillator.disconnect();
        filter.disconnect();
        envelope.disconnect();
      };
    } catch {
      // Audio failure is isolated from simulation and rendering.
    }
  }

  footstep(nowMs: number, speed: number): void {
    const interval = Math.max(165, 390 - speed * 7);
    if (nowMs - this.lastStep < interval) return;
    this.lastStep = nowMs;
    this.play("step", .8 + Math.min(.5, speed / 42));
  }

  collectCoin(): void {
    this.combo = Math.min(14, this.combo + 1);
    this.play("coin", .86 + this.combo * .045);
  }

  resetCombo(): void { this.combo = 0; }

  dispose(): void {
    this.unlocked = false;
    this.master?.disconnect();
    this.master = null;
    if (this.context && this.context.state !== "closed") void this.context.close();
    this.context = null;
  }
}
