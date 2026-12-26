import { CFG } from '../config';
import { type Arena, Calibrator, centerDistance, toWorld } from './arena';
import { SessionClock } from './clock';
import { HandTracker, sweptHit } from './punch';
import { Spawner } from './spawner';
import type { HeadPose, V3 } from './vec';
import { Viper } from './viper';

export type Hand = 'left' | 'right';
export type Phase = 'calibrate' | 'countdown' | 'running' | 'paused' | 'result';

export interface GameInput {
  head: HeadPose | null;
  left: V3 | null;
  right: V3 | null;
  /** Beide Trigger gedrückt. */
  holding: boolean;
  /** Pausentaste in diesem Bild neu gedrückt. */
  pausePressed: boolean;
  /** Das System hat den Raumursprung verschoben. */
  recentered: boolean;
}

export type GameEvent =
  | { type: 'calibrated' | 'go' | 'paused' | 'finish' }
  | { type: 'count'; left: number }
  | { type: 'spawn' | 'strike' | 'bite'; viper: Viper }
  | { type: 'weak'; viper: Viper; hand: Hand }
  | { type: 'hit'; viper: Viper; hand: Hand; speed: number; points: number };

export interface Stats {
  points: number;
  hits: number;
  bites: number;
  combo: number;
  bestCombo: number;
  maxSpeed: number;
  speedSum: number;
}

const HANDS: Hand[] = ['left', 'right'];

const emptyStats = (): Stats => ({
  points: 0,
  hits: 0,
  bites: 0,
  combo: 0,
  bestCombo: 0,
  maxSpeed: 0,
  speedSum: 0,
});

export class PunchGame {
  phase: Phase = 'calibrate';
  arena: Arena | null = null;
  vipers: Viper[] = [];
  outside = false;
  readonly hands: Record<Hand, HandTracker> = { left: new HandTracker(), right: new HandTracker() };
  readonly calibrator = new Calibrator();
  stats!: Stats;
  clock!: SessionClock;
  private spawner!: Spawner;
  private nextId = 1;
  private wasHolding = false;
  private handsMissing = 0;
  private resultAge = 0;

  constructor(private readonly rng: () => number = Math.random) {
    this.restart();
  }

  get noControllers(): boolean {
    return !this.hands.left.pos && !this.hands.right.pos;
  }

  restart(): void {
    this.phase = 'calibrate';
    this.arena = null;
    this.stats = emptyStats();
    this.clock = new SessionClock(CFG.session.duration, CFG.session.countdown);
    this.spawner = new Spawner(this.rng);
    this.vipers = [];
    this.outside = false;
    this.calibrator.reset();
  }

  pause(): void {
    if (this.phase !== 'running' && this.phase !== 'countdown') return;
    this.clock.pause();
    this.phase = 'paused';
  }

  update(dt: number, input: GameInput): GameEvent[] {
    // Handtempo braucht die echte Bilddauer, die Spielzeit eine begrenzte.
    this.hands.left.update(input.left, dt);
    this.hands.right.update(input.right, dt);
    const step = Math.min(dt, CFG.session.maxStep);
    const pressed = input.holding && !this.wasHolding;
    this.wasHolding = input.holding;

    if (input.recentered && this.phase !== 'result' && this.phase !== 'calibrate') {
      this.clock.pause();
      this.arena = null;
      this.vipers = [];
      this.calibrator.reset();
      this.phase = 'calibrate';
    }

    switch (this.phase) {
      case 'calibrate':
        return this.calibrate(step, input);
      case 'result':
        this.resultAge += step;
        if (pressed && this.resultAge >= CFG.session.resultLock) this.restart();
        return [];
      case 'paused':
        if (pressed || input.pausePressed) this.resume();
        return [];
      default:
        return this.play(step, input);
    }
  }

  private resume(): void {
    this.handsMissing = 0;
    this.clock.resume();
    this.phase = 'countdown';
  }

  private calibrate(dt: number, input: GameInput): GameEvent[] {
    const arena = this.calibrator.update(dt, input.head, input.holding);
    if (!arena) return [];
    this.arena = arena;
    this.resume();
    return [{ type: 'calibrated' }];
  }

  private play(dt: number, input: GameInput): GameEvent[] {
    if (!input.head || !this.arena) return [];
    this.handsMissing = this.noControllers ? this.handsMissing + dt : 0;
    if (input.pausePressed || this.handsMissing > CFG.session.controllerTimeout) {
      this.pause();
      return [{ type: 'paused' }];
    }
    this.outside = centerDistance(this.arena, input.head.pos) > CFG.arena.radius;

    if (this.phase === 'countdown') return this.countdown(dt);

    const events: GameEvent[] = [];
    this.clock.update(dt);
    if (this.clock.state === 'done') {
      this.vipers = [];
      this.phase = 'result';
      this.resultAge = 0;
      return [{ type: 'finish' }];
    }
    if (!this.outside) this.spawn(dt, events);
    for (const viper of this.vipers) this.advance(viper, dt, input.head, events);
    this.vipers = this.vipers.filter((v) => v.phase !== 'gone');
    return events;
  }

  private countdown(dt: number): GameEvent[] {
    const before = Math.ceil(this.clock.countdownLeft - 1e-6);
    const first = this.clock.countdownLeft === CFG.session.countdown;
    this.clock.update(dt);
    if (this.clock.state === 'running') {
      this.phase = 'running';
      return [{ type: 'go' }];
    }
    const now = Math.ceil(this.clock.countdownLeft - 1e-6);
    return first || now < before ? [{ type: 'count', left: now }] : [];
  }

  private spawn(dt: number, events: GameEvent[]): void {
    for (const spec of this.spawner.update(dt, this.clock.elapsed)) {
      const d = CFG.arena.holeDistance;
      const hole = toWorld(this.arena!, Math.sin(spec.bearing) * d, CFG.arena.holeHeight, Math.cos(spec.bearing) * d);
      const viper = new Viper(this.nextId++, hole, spec);
      this.vipers.push(viper);
      events.push({ type: 'spawn', viper });
    }
  }

  private advance(viper: Viper, dt: number, head: HeadPose, events: GameEvent[]): void {
    const before = viper.phase;
    viper.update(dt, aimAt(head.pos, viper));
    if (before === 'telegraph') {
      if (viper.phase === 'strike') events.push({ type: 'strike', viper });
      return;
    }
    for (const hand of HANDS) {
      const h = this.hands[hand];
      if (!h.pos || !h.prev) continue;
      const reach = CFG.punch.gloveRadius + CFG.punch.viperRadius;
      if (!sweptHit(h.prev, h.pos, viper.prevPos, viper.pos, reach)) continue;
      if (h.speed >= CFG.punch.minSpeed) {
        events.push(this.scoreHit(viper, hand, h.speed));
        return;
      }
      if (!viper.warned) {
        viper.warned = true;
        events.push({ type: 'weak', viper, hand });
      }
    }
    if (viper.phase === 'gone') {
      this.stats.bites++;
      this.stats.combo = 0;
      this.stats.points = Math.max(0, this.stats.points - CFG.score.bite);
      events.push({ type: 'bite', viper });
    }
  }

  private scoreHit(viper: Viper, hand: Hand, speed: number): GameEvent {
    const s = this.stats;
    viper.phase = 'gone';
    s.hits++;
    s.combo++;
    s.bestCombo = Math.max(s.bestCombo, s.combo);
    s.maxSpeed = Math.max(s.maxSpeed, speed);
    s.speedSum += speed;
    const points = CFG.score.hit * Math.min(CFG.score.maxMultiplier, 1 + Math.floor(s.combo / CFG.score.comboStep));
    s.points += points;
    return { type: 'hit', viper, hand, speed, points };
  }
}

/** Zielpunkt knapp vor dem Kopf, leicht zur Seite des Lochs versetzt. */
function aimAt(head: V3, viper: Viper): V3 {
  const dx = viper.hole.x - head.x;
  const dz = viper.hole.z - head.z;
  const len = Math.hypot(dx, dz) || 1;
  const fx = dx / len;
  const fz = dz / len;
  const side = viper.spec.side * CFG.viper.aimSide;
  return {
    x: head.x + fx * CFG.viper.biteGap - fz * side,
    y: head.y * viper.spec.height,
    z: head.z + fz * CFG.viper.biteGap + fx * side,
  };
}
