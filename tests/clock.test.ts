import { describe, expect, it } from 'vitest';
import { SessionClock } from '../src/logic/clock';

const run = (c: SessionClock, s: number) => {
  for (let i = 0; i < Math.round(s * 100); i++) c.update(0.01);
};

describe('SessionClock', () => {
  it('zählt erst herunter und endet dann bei genau 120 s', () => {
    const c = new SessionClock(120, 3);
    run(c, 2.9);
    expect(c.state).toBe('countdown');
    expect(c.elapsed).toBe(0);
    run(c, 0.2);
    expect(c.state).toBe('running');
    run(c, 121);
    expect(c.state).toBe('done');
    expect(c.elapsed).toBe(120);
    expect(c.remaining).toBe(0);
  });
  it('friert in der Pause ein und läuft erst nach 3 s Countdown weiter', () => {
    const c = new SessionClock(120, 3);
    run(c, 13);
    c.pause();
    const before = c.elapsed;
    run(c, 60);
    expect(c.elapsed).toBe(before);
    c.resume();
    run(c, 2.9);
    expect(c.elapsed).toBe(before);
    run(c, 1.1);
    expect(c.elapsed).toBeCloseTo(before + 1, 1);
  });
  it('lässt sich nach dem Ende nicht pausieren', () => {
    const c = new SessionClock(1, 0);
    run(c, 2);
    c.pause();
    expect(c.state).toBe('done');
  });
});
