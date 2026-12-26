import { CFG } from '../config';
import type { HeadPose, V3 } from './vec';

export interface Arena {
  x: number;
  z: number;
  yaw: number;
  standHeight: number;
}

/** Punkt relativ zur Arenamitte, aus Sicht des kalibrierten Spielers. */
export function toWorld(a: Arena, right: number, up: number, forward: number): V3 {
  const s = Math.sin(a.yaw);
  const c = Math.cos(a.yaw);
  return { x: a.x + right * c - forward * s, y: up, z: a.z - right * s - forward * c };
}

export const centerDistance = (a: Arena, p: V3): number => Math.hypot(p.x - a.x, p.z - a.z);

/** Setzt die Arena, sobald der Spieler lange genug aufrecht beide Trigger hält. */
export class Calibrator {
  tooLow = false;
  private held = 0;
  private samples = 0;
  private sum = { x: 0, y: 0, z: 0, sin: 0, cos: 0 };

  get progress(): number {
    return Math.min(1, this.held / CFG.calibration.holdTime);
  }

  reset(): void {
    this.held = 0;
    this.samples = 0;
    this.sum = { x: 0, y: 0, z: 0, sin: 0, cos: 0 };
  }

  update(dt: number, head: HeadPose | null, holding: boolean): Arena | null {
    this.tooLow = head !== null && head.pos.y < CFG.calibration.minHeadHeight;
    if (!head || this.tooLow || !holding) {
      this.reset();
      return null;
    }
    this.held += dt;
    this.samples++;
    this.sum.x += head.pos.x;
    this.sum.y += head.pos.y;
    this.sum.z += head.pos.z;
    this.sum.sin += Math.sin(head.yaw);
    this.sum.cos += Math.cos(head.yaw);
    if (this.held < CFG.calibration.holdTime) return null;

    const n = this.samples;
    const arena = {
      x: this.sum.x / n,
      z: this.sum.z / n,
      yaw: Math.atan2(this.sum.sin, this.sum.cos),
      standHeight: this.sum.y / n,
    };
    this.reset();
    return arena;
  }
}
