import { CFG } from '../config';
import type { SpawnSpec } from './spawner';
import { copy, lerp3, type V3 } from './vec';

export type ViperPhase = 'telegraph' | 'strike' | 'gone';

/** Stoßviper: lugt aus dem Loch, dann schnellt sie auf den Punkt zu, an dem der Kopf beim Losschnellen war. */
export class Viper {
  phase: ViperPhase = 'telegraph';
  pos: V3;
  prevPos: V3;
  target: V3;
  warned = false;
  /** 0 bis 1 innerhalb der aktuellen Phase. */
  progress = 0;
  private time = 0;

  constructor(
    readonly id: number,
    readonly hole: V3,
    readonly spec: SpawnSpec,
  ) {
    this.pos = copy(hole);
    this.prevPos = copy(hole);
    this.target = copy(hole);
  }

  update(dt: number, aim: V3): void {
    this.prevPos = copy(this.pos);
    this.time += dt;
    if (this.phase === 'telegraph') {
      const total = this.spec.delay + CFG.viper.telegraph;
      this.target = copy(aim);
      this.progress = Math.min(1, Math.max(0, (this.time - this.spec.delay) / CFG.viper.telegraph));
      if (this.time >= total) {
        this.time -= total;
        this.phase = 'strike';
        this.progress = 0;
      }
    } else if (this.phase === 'strike') {
      this.progress = Math.min(1, this.time / this.spec.flight);
      this.pos = lerp3(this.hole, this.target, this.progress);
      if (this.progress >= 1) this.phase = 'gone';
    }
  }
}
