import type { HeadPose, V3 } from './logic/vec';

/** Alle Klänge entstehen im Browser, es werden keine Dateien geladen. */
export class Sfx {
  private readonly ctx = new AudioContext();
  private readonly out: DynamicsCompressorNode;
  private readonly noise: AudioBuffer;

  constructor() {
    this.out = this.ctx.createDynamicsCompressor();
    this.out.connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  /** Muss aus einem Klick heraus aufgerufen werden, sonst bleibt der Browser stumm. */
  unlock(): void {
    void this.ctx.resume();
  }

  listen(head: HeadPose): void {
    const l = this.ctx.listener;
    if (!l.positionX) return;
    l.positionX.value = head.pos.x;
    l.positionY.value = head.pos.y;
    l.positionZ.value = head.pos.z;
    l.forwardX.value = -Math.sin(head.yaw);
    l.forwardY.value = 0;
    l.forwardZ.value = -Math.cos(head.yaw);
  }

  hiss(at: V3, seconds: number): void {
    this.burst(at, seconds, 5200, 1.2, 0.5, 0.15);
  }

  lunge(at: V3): void {
    this.burst(at, 0.35, 1400, 0.8, 0.8, 0.04);
  }

  hit(at: V3, strength: number): void {
    this.tone(at, 170, 45, 0.18, 'sine', 0.7 + strength * 0.5);
    this.burst(at, 0.09, 1800 + strength * 1500, 0.7, 0.5 + strength * 0.6, 0.002);
  }

  weak(at: V3): void {
    this.tone(at, 240, 200, 0.08, 'triangle', 0.35);
  }

  bite(): void {
    this.tone(null, 110, 55, 0.3, 'sawtooth', 0.35);
  }

  count(): void {
    this.tone(null, 520, 520, 0.12, 'square', 0.12);
  }

  go(): void {
    this.tone(null, 1040, 1040, 0.35, 'square', 0.14);
  }

  finish(): void {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(null, f, f, 0.4, 'triangle', 0.35, i * 0.14));
  }

  private target(at: V3 | null): AudioNode {
    if (!at) return this.out;
    const p = new PannerNode(this.ctx, {
      panningModel: 'HRTF',
      refDistance: 1,
      rolloffFactor: 0.7,
      positionX: at.x,
      positionY: at.y,
      positionZ: at.z,
    });
    p.connect(this.out);
    return p;
  }

  private play(src: AudioScheduledSourceNode, at: V3 | null, gain: GainNode, start: number, end: number): void {
    const target = this.target(at);
    gain.connect(target);
    src.onended = () => {
      gain.disconnect();
      if (target !== this.out) target.disconnect();
    };
    src.start(start);
    src.stop(end);
  }

  private envelope(volume: number, start: number, attack: number, end: number): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(volume, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    return g;
  }

  private tone(at: V3 | null, from: number, to: number, seconds: number, type: OscillatorType, volume: number, delay = 0): void {
    const start = this.ctx.currentTime + delay;
    const end = start + seconds;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, end);
    const gain = this.envelope(volume, start, 0.005, end);
    osc.connect(gain);
    this.play(osc, at, gain, start, end);
  }

  private burst(at: V3, seconds: number, freq: number, q: number, volume: number, attack: number): void {
    const start = this.ctx.currentTime;
    const end = start + seconds;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = this.envelope(volume, start, attack, end);
    src.connect(filter).connect(gain);
    this.play(src, at, gain, start, end);
  }
}
