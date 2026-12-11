/**
 * Procedural Web Audio API ambient space drone synthesizer.
 * Zero external audio files, off by default, smoothly fades on toggle.
 */

class AmbientSpaceAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private lfo: OscillatorNode | null = null;
  private active = false;

  private ensureGraph(): boolean {
    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    if (this.ctx) return true;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = 0.0001;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 1.4;

    filter.connect(master);
    master.connect(ctx.destination);

    // Subtle harmonic space chord (D2, A2, D3, F#3)
    const freqs = [73.42, 110.0, 146.83, 185.0];
    const types: OscillatorType[] = ['sine', 'triangle', 'sine', 'sine'];
    const gains = [0.28, 0.14, 0.1, 0.045];

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = types[idx];
      osc.frequency.value = f;
      osc.detune.value = (idx - 1.5) * 4.5;
      g.gain.value = gains[idx];
      osc.connect(g);
      g.connect(filter);
      osc.start();
      this.oscillators.push(osc);
    });

    // Slow cosmic filter drift LFO
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    this.ctx = ctx;
    this.masterGain = master;
    this.lfo = lfo;
    return true;
  }

  public async setEnabled(enabled: boolean): Promise<boolean> {
    if (enabled) {
      if (!this.ensureGraph() || !this.ctx || !this.masterGain) return false;
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.exponentialRampToValueAtTime(0.14, now + 1.1);
      this.active = true;
      return true;
    } else {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
        this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      }
      this.active = false;
      return false;
    }
  }

  public isEnabled(): boolean {
    return this.active;
  }

  public dispose(): void {
    this.oscillators.forEach((o) => {
      try {
        o.stop();
      } catch {
        // ignore
      }
    });
    try {
      this.lfo?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.oscillators = [];
    this.lfo = null;
    this.ctx = null;
    this.masterGain = null;
    this.active = false;
  }
}

export const ambientAudio = new AmbientSpaceAudio();
