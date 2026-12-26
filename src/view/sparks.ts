import * as THREE from 'three';
import type { V3 } from '../logic/vec';
import { COLORS } from './world';

const COUNT = 240;
const LIFE = 0.7;

interface Shard {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  size: number;
}

/** Splitter einer zerplatzten Viper, ein einziger Zeichenaufruf. */
export class Sparks {
  readonly mesh = new THREE.InstancedMesh(
    new THREE.TetrahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial(),
    COUNT,
  );
  private readonly shards: Shard[] = [];
  private next = 0;
  private readonly dummy = new THREE.Object3D();

  constructor() {
    this.mesh.frustumCulled = false;
    const c = new THREE.Color();
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    for (let i = 0; i < COUNT; i++) {
      this.shards.push({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), age: LIFE, size: 0 });
      this.mesh.setColorAt(i, c.setHex([COLORS.venom, 0xe8ffd8, COLORS.violet][i % 3]));
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
  }

  burst(at: V3, strength: number): void {
    const n = Math.round(30 + strength * 40);
    for (let i = 0; i < n; i++) {
      const s = this.shards[this.next];
      this.next = (this.next + 1) % COUNT;
      s.pos.set(at.x, at.y, at.z);
      s.vel.randomDirection().multiplyScalar((0.6 + Math.random() * 2.2) * (0.6 + strength));
      s.vel.y += 0.8;
      s.age = Math.random() * 0.15;
      s.size = 0.012 + Math.random() * 0.022;
    }
  }

  update(dt: number): void {
    for (let i = 0; i < COUNT; i++) {
      const s = this.shards[i];
      if (s.age < LIFE) {
        s.age += dt;
        s.vel.y -= 6 * dt;
        s.pos.addScaledVector(s.vel, dt);
      }
      this.dummy.position.copy(s.pos);
      this.dummy.rotation.set(s.age * 9 + i, s.age * 7, 0);
      this.dummy.scale.setScalar(s.size * Math.max(0, 1 - s.age / LIFE));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
