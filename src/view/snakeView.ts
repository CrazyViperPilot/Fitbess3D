import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Viper } from '../logic/viper';
import { COLORS } from './world';

const SEGMENTS = 26;
const LEAD = 0.3;

function part(geo: THREE.BufferGeometry, color: number, at: [number, number, number], scale: [number, number, number], rotX = 0): THREE.BufferGeometry {
  const g = (geo.index ? geo.toNonIndexed() : geo).scale(...scale).rotateX(rotX).translate(...at);
  g.deleteAttribute('uv');
  const c = new THREE.Color(color);
  const n = g.getAttribute('position').count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  g.computeVertexNormals();
  return g;
}

const ball = () => new THREE.IcosahedronGeometry(1, 1);
const spike = () => new THREE.ConeGeometry(1, 1, 5);

/** Kopf blickt nach +z. */
const skull = mergeGeometries([
  part(ball(), COLORS.venom, [0, 0.02, -0.02], [0.125, 0.06, 0.12]),
  part(ball(), COLORS.venom, [0, 0.015, 0.1], [0.075, 0.042, 0.1]),
  part(ball(), 0x3f9e2a, [0.075, 0.055, 0.03], [0.035, 0.022, 0.05]),
  part(ball(), 0x3f9e2a, [-0.075, 0.055, 0.03], [0.035, 0.022, 0.05]),
  part(ball(), 0xffe14a, [0.085, 0.04, 0.055], [0.02, 0.02, 0.024]),
  part(ball(), 0xffe14a, [-0.085, 0.04, 0.055], [0.02, 0.02, 0.024]),
  part(spike(), 0xffffff, [0.04, -0.045, 0.15], [0.012, 0.075, 0.012], Math.PI),
  part(spike(), 0xffffff, [-0.04, -0.045, 0.15], [0.012, 0.075, 0.012], Math.PI),
]);

const jaw = mergeGeometries([
  part(ball(), 0x3f9e2a, [0, -0.01, 0.07], [0.08, 0.022, 0.12]),
  part(ball(), 0xc2185b, [0, 0.004, 0.08], [0.055, 0.016, 0.09]),
]);

const segment = new THREE.IcosahedronGeometry(1, 0);
const ringGeo = new THREE.TorusGeometry(0.27, 0.025, 6, 20);
const discGeo = new THREE.CircleGeometry(0.27, 20);
const trailGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 5, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);

const skinMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x1c4a10 });
const bodyMat = new THREE.MeshLambertMaterial({ flatShading: true, emissive: 0x1a1030 });
const ringMat = new THREE.MeshBasicMaterial({ color: COLORS.violet });
const discMat = new THREE.MeshBasicMaterial({ color: 0x050208 });

const dummy = new THREE.Object3D();
const tint = new THREE.Color();

class SnakeView {
  readonly root = new THREE.Group();
  private readonly hole = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly jaw = new THREE.Mesh(jaw, skinMat);
  private readonly body = new THREE.InstancedMesh(segment, bodyMat, SEGMENTS);
  private readonly trail = new THREE.Mesh(
    trailGeo,
    new THREE.MeshBasicMaterial({ color: COLORS.venom, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  private readonly from = new THREE.Vector3();
  private readonly tip = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly side = new THREE.Vector3();

  constructor() {
    this.hole.add(new THREE.Mesh(ringGeo, ringMat), new THREE.Mesh(discGeo, discMat));
    this.head.add(new THREE.Mesh(skull, skinMat), this.jaw);
    this.body.frustumCulled = false;
    for (let i = 0; i < SEGMENTS; i++) {
      this.body.setColorAt(i, tint.setHex(i % 4 < 2 ? 0x5fd63a : COLORS.violet));
    }
    this.root.add(this.hole, this.head, this.body, this.trail);
  }

  update(v: Viper, time: number): void {
    const striking = v.phase === 'strike';
    this.from.set(v.hole.x, v.hole.y, v.hole.z);
    this.dir.set(v.target.x, v.target.y, v.target.z).sub(this.from);
    const reach = this.dir.length() || 1;
    this.dir.divideScalar(reach);
    this.side.set(-this.dir.z, 0, this.dir.x).normalize();

    // In der Ankündigung lugt nur der Kopf heraus, der Vorsprung verliert sich im Flug.
    const lead = LEAD * (striking ? 1 - v.progress : easeOut(v.progress));
    this.tip.set(v.pos.x, v.pos.y, v.pos.z).addScaledVector(this.dir, lead);
    if (!striking) this.tip.addScaledVector(this.side, Math.sin(time * 9 + v.id) * 0.04 * v.progress);

    const open = striking ? 1 : Math.max(0, v.progress * 4 - 3);
    this.head.position.copy(this.tip);
    this.head.lookAt(v.target.x, v.target.y, v.target.z);
    this.jaw.rotation.x = 0.1 + open * 0.75;
    this.jaw.position.y = -0.015;

    const length = this.tip.distanceTo(this.from);
    for (let i = 0; i < SEGMENTS; i++) {
      const t = i / (SEGMENTS - 1);
      const wave = Math.sin(t * 9 + time * 14 + v.id) * 0.07 * Math.sin(Math.PI * t) * Math.min(1, length);
      dummy.position.lerpVectors(this.tip, this.from, t).addScaledVector(this.side, wave);
      dummy.rotation.set(0, i, 0);
      dummy.scale.setScalar(0.075 + 0.02 * Math.sin(Math.PI * t));
      dummy.updateMatrix();
      this.body.setMatrixAt(i, dummy.matrix);
    }
    this.body.instanceMatrix.needsUpdate = true;

    this.hole.position.copy(this.from);
    this.hole.lookAt(v.target.x, v.hole.y, v.target.z);
    this.hole.scale.setScalar(striking ? 1 : Math.max(0.01, easeOut(Math.min(1, v.progress * 3))));

    this.trail.position.copy(this.from);
    this.trail.lookAt(v.target.x, v.target.y, v.target.z);
    this.trail.scale.set(1, 1, reach);
    this.trail.material.opacity = striking ? 0.5 * (1 - v.progress) : 0.5 * v.progress;
  }

}

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

/** Hält je lebender Viper eine Ansicht und verwendet freie Ansichten wieder. */
export class SnakeViews {
  readonly root = new THREE.Group();
  private readonly active = new Map<number, SnakeView>();
  private readonly free: SnakeView[] = [];

  constructor() {
    // Vorab anlegen, damit beim ersten Angriff nichts ruckelt.
    for (let i = 0; i < 4; i++) this.free.push(new SnakeView());
  }

  update(vipers: Viper[], time: number): void {
    const alive = new Set(vipers.map((v) => v.id));
    for (const [id, view] of this.active) {
      if (alive.has(id)) continue;
      this.root.remove(view.root);
      this.active.delete(id);
      this.free.push(view);
    }
    for (const v of vipers) {
      let view = this.active.get(v.id);
      if (!view) {
        view = this.free.pop() ?? new SnakeView();
        this.active.set(v.id, view);
        this.root.add(view.root);
      }
      view.update(v, time);
    }
  }
}
