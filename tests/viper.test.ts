import { describe, expect, it } from 'vitest';
import { CFG } from '../src/config';
import { Spawner, type SpawnSpec } from '../src/logic/spawner';
import { Viper } from '../src/logic/viper';

const hole = { x: 0, y: 1.2, z: -2.5 };

describe('Viper', () => {
  it('kündigt sich 0,8 s an und fliegt dann in der Flugzeit ins Ziel', () => {
    const v = new Viper(1, hole, { bearing: 0, side: 1, delay: 0, flight: 1, height: 0.9 });
    const aim = { x: 0.1, y: 1.5, z: -0.2 };
    for (let i = 0; i < 79; i++) v.update(0.01, aim);
    expect(v.phase).toBe('telegraph');
    for (let i = 0; i < 2; i++) v.update(0.01, aim);
    expect(v.phase).toBe('strike');
    for (let i = 0; i < 101; i++) v.update(0.01, { x: 5, y: 5, z: 5 });
    expect(v.phase).toBe('gone');
    expect(v.pos.x).toBeCloseTo(0.1);
    expect(v.pos.z).toBeCloseTo(-0.2);
  });
  it('wartet die Verzögerung eines Doppels zusätzlich ab', () => {
    const v = new Viper(1, hole, { bearing: 0, side: 1, delay: 0.25, flight: 1, height: 0.9 });
    for (let i = 0; i < 100; i++) v.update(0.01, hole);
    expect(v.phase).toBe('telegraph');
    for (let i = 0; i < 6; i++) v.update(0.01, hole);
    expect(v.phase).toBe('strike');
  });
});

const collect = (rng: () => number) => {
  const s = new Spawner(rng);
  const out: { t: number; spec: SpawnSpec }[] = [];
  for (let t = 0; t < 120; t += 0.01) for (const spec of s.update(0.01, t)) out.push({ t, spec });
  return out;
};

describe('Spawner', () => {
  it('wird von 1,8 s auf 0,9 s Abstand schneller', () => {
    const o = collect(() => 0.99);
    expect(o[1].t - o[0].t).toBeCloseTo(1.8, 1);
    expect(o.at(-1)!.t - o.at(-2)!.t).toBeCloseTo(0.9, 1);
    expect(o[0].spec.flight).toBeCloseTo(1.1, 1);
    expect(o.at(-1)!.spec.flight).toBeCloseTo(0.75, 1);
  });
  it('wechselt die Seiten und bleibt innerhalb von 35 Grad', () => {
    const o = collect(Math.random);
    for (let i = 1; i < o.length; i++) expect(o[i].spec.side).toBe(-o[i - 1].spec.side);
    for (const { spec } of o) {
      expect(Math.abs(spec.bearing)).toBeLessThanOrEqual(CFG.spawn.maxBearing);
      expect(Math.sign(spec.bearing)).toBe(spec.side);
    }
  });
  it('schickt Doppel erst ab 60 s', () => {
    const d = collect(() => 0).filter((o) => o.spec.delay > 0);
    expect(d.length).toBeGreaterThan(0);
    expect(d[0].t).toBeGreaterThanOrEqual(60);
  });
  it('schickt nichts, was vor dem Ende nicht mehr ankommt', () => {
    for (const { t, spec } of collect(() => 0)) {
      expect(t + spec.delay + CFG.viper.telegraph + spec.flight).toBeLessThanOrEqual(120);
    }
  });
});
