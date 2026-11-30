// Web Audio API continuous sleep soundscape synthesizer (zero external audio dependencies)

export type SoundscapeId = 'pink' | 'rain' | 'womb';

class SoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private currentId: SoundscapeId | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public start(id: SoundscapeId, volume: number): void {
    this.stop();
    const ctx = this.ensureContext();
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4; // 4-second seamless noise buffer
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    // Voss-McCartney style pink-noise approximation
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
      b6 = white * 0.115926;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const targetGain = Math.max(0.01, Math.min(0.65, volume * 0.55));
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(targetGain, ctx.currentTime + 0.45);

    if (id === 'pink') {
      filter.type = 'lowpass';
      filter.frequency.value = 1100;
      src.connect(filter);
      filter.connect(gain);
    } else if (id === 'rain') {
      filter.type = 'bandpass';
      filter.frequency.value = 1600;
      filter.Q.value = 0.45;
      src.connect(filter);
      filter.connect(gain);
    } else {
      // Soft rhythmic womb shush (low-pass + gentle LFO swell)
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const shushGain = ctx.createGain();
      shushGain.gain.value = 0.75;
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.32; // calm breathing/whoosh rhythm
      lfoGain.gain.value = 0.25;
      lfo.connect(lfoGain);
      lfoGain.connect(shushGain.gain);
      lfo.start();
      this.lfoOsc = lfo;

      src.connect(filter);
      filter.connect(shushGain);
      shushGain.connect(gain);
    }

    gain.connect(ctx.destination);
    src.start();

    this.sourceNode = src;
    this.masterGain = gain;
    this.currentId = id;
  }

  public setVolume(volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const targetGain = Math.max(0.01, Math.min(0.65, volume * 0.55));
    this.masterGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.08);
  }

  public stop(): void {
    try {
      this.sourceNode?.stop();
      this.sourceNode?.disconnect();
    } catch {
      // already stopped
    }
    try {
      this.lfoOsc?.stop();
      this.lfoOsc?.disconnect();
    } catch {
      // already stopped
    }
    try {
      this.masterGain?.disconnect();
    } catch {
      // ignore
    }
    this.sourceNode = null;
    this.lfoOsc = null;
    this.masterGain = null;
    this.currentId = null;
  }

  public getActive(): SoundscapeId | null {
    return this.currentId;
  }
}

export const soundscapeEngine = new SoundscapeEngine();
