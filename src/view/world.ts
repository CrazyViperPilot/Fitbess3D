import * as THREE from 'three';
import { CFG } from '../config';
import type { Arena } from '../logic/arena';
import type { V3 } from '../logic/vec';

export const COLORS = { venom: 0x7dff4f, violet: 0x8b3dff, danger: 0xff3b30 };

/** Licht, abgedunkelter Raum, Bodenring und Pfeil zurück zur Mitte. */
export class World {
  readonly scene = new THREE.Scene();
  private readonly shade: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly arrow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private flash = 0;

  constructor() {
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(1, 3, 2);
    this.scene.add(new THREE.HemisphereLight(0xdfffe0, 0x4a2a80, 1.6), sun);

    this.shade = new THREE.Mesh(
      new THREE.SphereGeometry(20, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, side: THREE.BackSide, depthTest: false, depthWrite: false }),
    );
    this.shade.renderOrder = -10;
    this.shade.frustumCulled = false;

    const r = CFG.arena.radius;
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.025, r + 0.025, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: COLORS.venom, transparent: true, opacity: 0.9 }),
    );
    this.ring.visible = false;

    const shape = new THREE.Shape();
    shape.moveTo(0, 0.28).lineTo(0.16, 0).lineTo(0.06, 0).lineTo(0.06, -0.2).lineTo(-0.06, -0.2).lineTo(-0.06, 0).lineTo(-0.16, 0);
    this.arrow = new THREE.Mesh(
      new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: COLORS.danger, side: THREE.DoubleSide }),
    );
    this.arrow.visible = false;
    this.scene.add(this.shade, this.ring, this.arrow);
  }

  bite(): void {
    this.flash = 1;
  }

  update(dt: number, arena: Arena | null, head: V3 | null, outside: boolean): void {
    this.flash = Math.max(0, this.flash - dt * 3);
    this.shade.material.color.setRGB(this.flash * 0.9, 0, 0);
    this.shade.material.opacity = 0.3 + this.flash * 0.25;
    if (head) this.shade.position.set(head.x, head.y, head.z);

    this.ring.visible = arena !== null;
    this.arrow.visible = outside && arena !== null && head !== null;
    if (!arena) return;
    this.ring.position.set(arena.x, 0.01, arena.z);
    this.ring.material.color.setHex(outside ? COLORS.danger : COLORS.venom);
    if (head && this.arrow.visible) {
      const dx = arena.x - head.x;
      const dz = arena.z - head.z;
      const len = Math.hypot(dx, dz) || 1;
      this.arrow.position.set(head.x + (dx / len) * 0.5, 0.02, head.z + (dz / len) * 0.5);
      this.arrow.rotation.y = Math.atan2(-dx, -dz);
    }
  }
}
