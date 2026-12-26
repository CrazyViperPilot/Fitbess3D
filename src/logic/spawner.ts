import { CFG } from '../config';
import { lerp } from './vec';

export interface SpawnSpec {
  /** Richtung des Lochs, positiv nach rechts, im Bogenmaß. */
  bearing: number;
  side: 1 | -1;
  /** Zusätzliche Wartezeit vor dem Angriff, für Doppel. */
  delay: number;
  flight: number;
  /** Zielhöhe als Anteil der Kopfhöhe. */
  height: number;
}

/** Fester, langsam schneller werdender Angriffsplan. In Schritt 3 übernimmt das die Anpassung. */
export class Spawner {
  private wait = CFG.spawn.firstDelay;
  private side: 1 | -1 = 1;

  constructor(
    private readonly rng: () => number,
    private readonly duration: number = CFG.session.duration,
  ) {}

  update(dt: number, elapsed: number): SpawnSpec[] {
    this.wait -= dt;
    if (this.wait > 0) return [];

    const s = CFG.spawn;
    const t = Math.min(1, elapsed / this.duration);
    this.wait += lerp(s.intervalStart, s.intervalEnd, t);

    const flight = lerp(s.flightStart, s.flightEnd, t);
    const specs = [this.make(0, flight)];
    if (elapsed >= s.doubleFrom && this.rng() < s.doubleChance) specs.push(this.make(s.doubleGap, flight));
    return specs.filter((x) => elapsed + x.delay + CFG.viper.telegraph + x.flight <= this.duration);
  }

  private make(delay: number, flight: number): SpawnSpec {
    const side = this.side;
    this.side = side === 1 ? -1 : 1;
    return {
      side,
      delay,
      flight,
      bearing: side * lerp(0.15, 1, this.rng()) * CFG.spawn.maxBearing,
      height: lerp(CFG.viper.aimLow, CFG.viper.aimHigh, this.rng()),
    };
  }
}
