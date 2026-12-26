import { CFG } from '../config';
import { clamp, copy, distance, type V3 } from './vec';

/** Verfolgt einen Controller. Das Tempo ist die Spitze des letzten Moments, weil Arme kurz vor dem Treffer abbremsen. */
export class HandTracker {
  pos: V3 | null = null;
  prev: V3 | null = null;
  private recent: { speed: number; age: number }[] = [];

  get speed(): number {
    return this.recent.reduce((max, s) => Math.max(max, s.speed), 0);
  }

  update(pos: V3 | null, dt: number): void {
    const last = this.pos;
    this.pos = pos ? copy(pos) : null;
    this.prev = last ?? this.pos;
    if (!this.pos) {
      this.prev = null;
      this.recent = [];
      return;
    }
    if (!last || dt <= 0) return;

    const speed = distance(last, this.pos) / dt;
    if (speed > CFG.punch.maxSpeed) {
      this.prev = this.pos;
      this.recent = [];
      return;
    }
    for (const s of this.recent) s.age += dt;
    this.recent = this.recent.filter((s) => s.age < CFG.punch.peakWindow - 1e-6);
    this.recent.push({ speed, age: 0 });
  }
}

/** Kommen sich zwei linear bewegte Punkte (h0→h1, s0→s1) im selben Zeitschritt auf r nahe? */
export function sweptHit(h0: V3, h1: V3, s0: V3, s1: V3, r: number): boolean {
  const ax = h0.x - s0.x;
  const ay = h0.y - s0.y;
  const az = h0.z - s0.z;
  const dx = h1.x - s1.x - ax;
  const dy = h1.y - s1.y - ay;
  const dz = h1.z - s1.z - az;
  const len2 = dx * dx + dy * dy + dz * dz;
  const t = len2 > 0 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy + az * dz) / len2)) : 0;
  return Math.hypot(ax + dx * t, ay + dy * t, az + dz * t) <= r;
}

/** Vibrationsstärke: 1,5 m/s ergibt 0,4, ab 6 m/s volle Kraft. */
export function hapticStrength(speed: number): number {
  return clamp(0.4 + ((speed - CFG.punch.minSpeed) / 4.5) * 0.6, 0.4, 1);
}
