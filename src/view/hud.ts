import * as THREE from 'three';
import { CFG } from '../config';
import { type Arena, toWorld } from '../logic/arena';
import type { PunchGame } from '../logic/game';
import type { HeadPose, V3 } from '../logic/vec';

const FONT = 'system-ui, sans-serif';

/** Textfläche, die nur neu gezeichnet wird, wenn sich ihr Inhalt ändert. */
class Panel {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly canvas = document.createElement('canvas');
  private readonly texture: THREE.CanvasTexture;
  private key = '';

  constructor(
    private readonly w: number,
    private readonly h: number,
    width: number,
  ) {
    this.canvas.width = w;
    this.canvas.height = h;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, (width * h) / w),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, depthWrite: false }),
    );
    this.mesh.renderOrder = 10;
    this.mesh.visible = false;
  }

  draw(key: string, paint: (c: CanvasRenderingContext2D, w: number, h: number) => void): void {
    if (key === this.key) return;
    this.key = key;
    const c = this.canvas.getContext('2d')!;
    c.clearRect(0, 0, this.w, this.h);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    paint(c, this.w, this.h);
    this.texture.needsUpdate = true;
  }
}

const clock = (s: number): string => {
  const t = Math.ceil(s - 1e-6);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

const comma = (n: number): string => n.toFixed(1).replace('.', ',');

export interface Message {
  title: string;
  lines: string[];
  progress?: number;
  big?: boolean;
}

/** Was der Spieler gerade lesen soll, oder null während des Kampfs. */
export function messageFor(g: PunchGame): Message | null {
  switch (g.phase) {
    case 'calibrate':
      if (g.noControllers) return { title: 'Controller fehlen', lines: ['Schalte beide Controller ein', 'und nimm sie in die Hand.'] };
      if (g.calibrator.tooLow) return { title: 'Bitte aufstehen', lines: ['Du boxt im Stehen.', 'Stehst du schon? Dann richte in der Quest', 'die Bodenhöhe neu ein.'] };
      return {
        title: g.clock.elapsed > 0 ? 'Ansicht verschoben' : 'Stell dich in die Mitte',
        lines: ['Etwa einen Meter Platz rundum,', 'Blick nach vorn. Halte beide Trigger.'],
        progress: g.calibrator.progress,
      };
    case 'countdown':
      return { title: String(Math.max(1, Math.ceil(g.clock.countdownLeft - 1e-6))), lines: [], big: true };
    case 'paused':
      return { title: 'Pause', lines: ['Weiter: beide Trigger drücken'] };
    case 'result': {
      const s = g.stats;
      const total = s.hits + s.bites;
      const rate = total ? Math.round((s.hits / total) * 100) : 0;
      return {
        title: `${s.points} Punkte`,
        lines: [
          `${s.hits} von ${total} Vipern getroffen (${rate} %)`,
          `Längste Combo: ${s.bestCombo}`,
          `Schlagtempo: ${comma(s.hits ? s.speedSum / s.hits : 0)} m/s, Spitze ${comma(s.maxSpeed)} m/s`,
          'Nochmal: beide Trigger halten',
        ],
      };
    }
    case 'running':
      return g.outside ? { title: 'Zurück in den Ring', lines: ['Folge dem Pfeil am Boden.'] } : null;
  }
}

export class Hud {
  readonly root = new THREE.Group();
  private readonly status = new Panel(1024, 256, 1.3);
  private readonly message = new Panel(1024, 512, 1.1);
  private readonly labels = new Map<string, THREE.CanvasTexture>();
  private readonly popups: { sprite: THREE.Sprite; age: number }[] = [];
  private nextPopup = 0;

  constructor() {
    this.root.add(this.status.mesh, this.message.mesh);
    for (let i = 0; i < 4; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false }));
      sprite.scale.set(0.4, 0.1, 1);
      sprite.renderOrder = 11;
      sprite.visible = false;
      this.root.add(sprite);
      this.popups.push({ sprite, age: 9 });
    }
    for (const t of ['+100', '+200', '+300', '+400', 'Schneller!']) this.label(t);
  }

  popup(text: string, at: V3): void {
    // Ein Treffer löst den Hinweis „Schneller!“ derselben Szene ab.
    for (const old of this.popups) if (old.sprite.material.map === this.label('Schneller!')) old.sprite.visible = false;
    const p = this.popups[this.nextPopup];
    this.nextPopup = (this.nextPopup + 1) % this.popups.length;
    p.sprite.material.map = this.label(text);
    p.sprite.material.needsUpdate = true;
    p.sprite.position.set(at.x, at.y + 0.12, at.z);
    p.sprite.visible = true;
    p.age = 0;
  }

  update(dt: number, g: PunchGame, head: HeadPose | null): void {
    this.updateStatus(g);
    this.updateMessage(dt, g, head);
    for (const p of this.popups) {
      if (!p.sprite.visible) continue;
      p.age += dt;
      p.sprite.position.y += dt * 0.35;
      p.sprite.material.opacity = Math.max(0, 1 - p.age / 0.8);
      p.sprite.visible = p.age < 0.8;
    }
  }

  private updateStatus(g: PunchGame): void {
    const mesh = this.status.mesh;
    mesh.visible = g.arena !== null && (g.phase === 'running' || g.phase === 'countdown' || g.phase === 'paused');
    if (!mesh.visible) return;
    placeInArena(mesh, g.arena!, g.arena!.standHeight + 0.45, 2.3);
    const time = clock(g.clock.remaining);
    const { points, combo } = g.stats;
    this.status.draw(`${time}|${points}|${combo}`, (c, w, h) => {
      c.fillStyle = 'rgba(11, 15, 12, 0.7)';
      c.beginPath();
      c.roundRect(8, 8, w - 16, h - 40, 36);
      c.fill();
      c.fillStyle = '#ffffff';
      c.font = `700 150px ${FONT}`;
      c.fillText(time, 512, 100);
      c.font = `600 72px ${FONT}`;
      c.fillText(String(points), 170, 100);
      c.fillStyle = combo >= CFG.score.comboStep ? '#7dff4f' : '#ffffff';
      c.fillText(`${combo}×`, 854, 100);
      c.font = `400 40px ${FONT}`;
      c.fillStyle = '#c8d8c6';
      c.fillText('Punkte', 170, 175);
      c.fillText('Combo', 854, 175);
    });
  }

  private updateMessage(dt: number, g: PunchGame, head: HeadPose | null): void {
    const msg = messageFor(g);
    const mesh = this.message.mesh;
    const appeared = !mesh.visible;
    mesh.visible = msg !== null && head !== null;
    if (!msg || !head) return;

    // Folgt dem Blick weich, statt starr am Kopf zu kleben.
    const x = head.pos.x - Math.sin(head.yaw) * 1.5;
    const z = head.pos.z - Math.cos(head.yaw) * 1.5;
    const k = appeared ? 1 : 1 - Math.exp(-dt * 4);
    mesh.position.x += (x - mesh.position.x) * k;
    mesh.position.y += (head.pos.y - 0.08 - mesh.position.y) * k;
    mesh.position.z += (z - mesh.position.z) * k;
    mesh.rotation.y = Math.atan2(head.pos.x - mesh.position.x, head.pos.z - mesh.position.z);

    const progress = Math.round((msg.progress ?? 0) * 40) / 40;
    this.message.draw(JSON.stringify([msg.title, msg.lines, progress]), (c, w, h) => {
      if (msg.big) {
        c.font = `800 400px ${FONT}`;
        c.fillStyle = '#7dff4f';
        c.fillText(msg.title, w / 2, h / 2 + 20);
        return;
      }
      c.fillStyle = 'rgba(11, 15, 12, 0.88)';
      c.beginPath();
      c.roundRect(8, 8, w - 16, h - 16, 36);
      c.fill();
      c.fillStyle = '#7dff4f';
      c.font = `700 84px ${FONT}`;
      c.fillText(msg.title, w / 2, 100);
      c.fillStyle = '#ffffff';
      c.font = `400 46px ${FONT}`;
      msg.lines.forEach((line, i) => c.fillText(line, w / 2, 215 + i * 66));
      if (msg.progress !== undefined) {
        c.fillStyle = '#2b3a2c';
        c.fillRect(162, 400, 700, 28);
        c.fillStyle = '#7dff4f';
        c.fillRect(162, 400, 700 * progress, 28);
      }
    });
  }

  private label(text: string): THREE.CanvasTexture {
    let t = this.labels.get(text);
    if (!t) {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 128;
      const c = canvas.getContext('2d')!;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `800 96px ${FONT}`;
      c.fillStyle = text.startsWith('+') ? '#7dff4f' : '#ffd54a';
      c.fillText(text, 256, 68);
      t = new THREE.CanvasTexture(canvas);
      t.colorSpace = THREE.SRGBColorSpace;
      this.labels.set(text, t);
    }
    return t;
  }
}

function placeInArena(o: THREE.Object3D, a: Arena, up: number, forward: number): void {
  const p = toWorld(a, 0, up, forward);
  o.position.set(p.x, p.y, p.z);
  o.rotation.set(0, a.yaw, 0);
}
