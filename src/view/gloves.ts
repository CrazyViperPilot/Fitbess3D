import * as THREE from 'three';
import { CFG } from '../config';
import type { HandPose } from '../input';
import type { Hand } from '../logic/game';
import { COLORS } from './world';

/** Handschuhe an den Controllern. Sie glühen, sobald der Schlag schnell genug ist. */
export class Gloves {
  readonly root = new THREE.Group();
  private readonly meshes: Record<Hand, THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>>;
  private readonly glow: Record<Hand, number> = { left: 0, right: 0 };

  constructor() {
    const geo = new THREE.IcosahedronGeometry(1, 1).scale(0.062, 0.062, 0.078);
    const make = () => {
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: COLORS.violet, flatShading: true, emissive: COLORS.venom, emissiveIntensity: 0 }));
      m.visible = false;
      this.root.add(m);
      return m;
    };
    this.meshes = { left: make(), right: make() };
  }

  hit(hand: Hand): void {
    this.glow[hand] = 1.6;
  }

  update(dt: number, poses: Record<Hand, HandPose | null>, speeds: Record<Hand, number>): void {
    for (const hand of ['left', 'right'] as const) {
      const pose = poses[hand];
      const mesh = this.meshes[hand];
      mesh.visible = pose !== null;
      this.glow[hand] = Math.max(0, this.glow[hand] - dt * 4);
      mesh.material.emissiveIntensity = Math.max(this.glow[hand], speeds[hand] >= CFG.punch.minSpeed ? 0.8 : 0);
      if (!pose) continue;
      mesh.position.set(pose.pos.x, pose.pos.y, pose.pos.z);
      mesh.quaternion.set(pose.rot.x, pose.rot.y, pose.rot.z, pose.rot.w);
    }
  }
}
