import type { PursuitLevel } from './timeline.ts';

/**
 * Synthesised Web Audio siren + browser Speech Synthesis loudspeaker.
 * Muted by default; starts only after explicit user interaction.
 */
export class PursuitAudioController {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private enabled = false;
  private lastSpokenLevel: PursuitLevel = 0;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.startSiren();
    } else {
      this.stopSiren();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      this.lastSpokenLevel = 0;
    }
    return this.enabled;
  }

  private startSiren(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.osc) {
      this.osc = this.ctx.createOscillator();
      this.gain = this.ctx.createGain();
      this.osc.type = 'triangle';
      this.gain.gain.value = 0.03;
      this.osc.connect(this.gain);
      this.gain.connect(this.ctx.destination);
      this.osc.start();
    }
  }

  private stopSiren(): void {
    if (this.gain && this.ctx) {
      this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  public update(level: PursuitLevel, speechLine: string | null, tSec: number): void {
    if (!this.enabled) return;

    if (this.osc && this.gain && this.ctx) {
      if (level >= 1) {
        const freq = 620 + Math.sin(tSec * 6.5) * 180;
        this.osc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.04);
        this.gain.gain.setTargetAtTime(0.028, this.ctx.currentTime, 0.05);
      } else {
        this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
    }

    if (speechLine && level !== this.lastSpokenLevel) {
      this.lastSpokenLevel = level;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(speechLine);
        utter.rate = 1.05;
        utter.pitch = 0.95;
        utter.volume = 0.7;
        window.speechSynthesis.speak(utter);
      }
    }
  }

  public dispose(): void {
    this.enabled = false;
    if (this.osc) {
      try {
        this.osc.stop();
        this.osc.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.osc = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}
