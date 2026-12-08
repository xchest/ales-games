const MUTE_KEY = 'ales_games_muted_v1';

class SoundManager {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
    return this.muted;
  }

  private tone(freq: number, endFreq: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.12, delay = 0): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public playPop(): void {
    this.tone(420, 680, 0.08, 'sine', 0.1);
  }

  public playHarvest(): void {
    this.tone(520, 880, 0.09, 'triangle', 0.11, 0);
    this.tone(720, 1080, 0.09, 'triangle', 0.09, 0.05);
  }

  public playCoin(): void {
    this.tone(987, 1318, 0.08, 'sine', 0.12, 0);
    this.tone(1318, 1760, 0.14, 'sine', 0.11, 0.06);
  }

  public playBuild(): void {
    this.tone(220, 140, 0.1, 'square', 0.07, 0);
    this.tone(330, 520, 0.14, 'triangle', 0.12, 0.06);
  }

  public playChime(): void {
    this.tone(587, 587, 0.1, 'sine', 0.09, 0);
    this.tone(784, 784, 0.14, 'sine', 0.1, 0.08);
    this.tone(1046, 1046, 0.22, 'sine', 0.1, 0.16);
  }

  public playTrain(): void {
    this.tone(293, 277, 0.28, 'sawtooth', 0.06, 0);
    this.tone(370, 349, 0.28, 'sawtooth', 0.06, 0.02);
    this.tone(293, 277, 0.35, 'sawtooth', 0.05, 0.34);
  }

  public playHelicopter(): void {
    for (let i = 0; i < 6; i++) {
      this.tone(110 + (i % 2) * 18, 85, 0.07, 'triangle', 0.06, i * 0.075);
    }
  }

  public playLevelUp(): void {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => this.tone(n, n * 1.02, 0.18, 'triangle', 0.12, idx * 0.09));
  }

  public playError(): void {
    this.tone(210, 140, 0.16, 'sawtooth', 0.08, 0);
  }
}

export const audio = new SoundManager();
