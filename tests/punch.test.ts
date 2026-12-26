import { describe, expect, it } from 'vitest';
import { HandTracker, hapticStrength, sweptHit } from '../src/logic/punch';

const v = (x: number, y = 0, z = 0) => ({ x, y, z });

describe('HandTracker', () => {
  it('misst das Tempo', () => {
    const h = new HandTracker();
    for (let i = 0; i < 20; i++) h.update(v(i * 0.02), 0.01);
    expect(h.speed).toBeCloseTo(2);
  });
  it('merkt sich die Spitze nur 0,1 s', () => {
    const h = new HandTracker();
    for (let i = 0; i < 10; i++) h.update(v(i * 0.03), 0.01);
    for (let i = 0; i < 5; i++) h.update(v(0.27), 0.01);
    expect(h.speed).toBeCloseTo(3);
    for (let i = 0; i < 10; i++) h.update(v(0.27), 0.01);
    expect(h.speed).toBe(0);
  });
  it('wertet einen Trackingsprung nicht als Schlag', () => {
    const h = new HandTracker();
    h.update(v(0), 0.01);
    h.update(v(1), 0.01);
    expect(h.speed).toBe(0);
    expect(h.prev).toEqual(h.pos);
  });
  it('wertet Aussetzer und Wiederkehr nicht als Schlag', () => {
    const h = new HandTracker();
    h.update(v(0), 0.01);
    h.update(null, 0.01);
    expect(h.pos).toBeNull();
    h.update(v(0.1), 0.01);
    expect(h.speed).toBe(0);
    expect(h.prev).toEqual(h.pos);
  });
  it('übernimmt keine Referenz auf wiederverwendete Vektoren', () => {
    const h = new HandTracker();
    const p = v(0);
    h.update(p, 0.01);
    p.x = 0.02;
    h.update(p, 0.01);
    expect(h.speed).toBeCloseTo(2);
  });
});

describe('sweptHit', () => {
  it('trifft beim Durchschuss zwischen zwei Bildern', () => {
    expect(sweptHit(v(-1), v(1), v(0), v(0), 0.2)).toBe(true);
  });
  it('berücksichtigt die Bewegung beider Körper', () => {
    expect(sweptHit(v(-1), v(0.1), v(1), v(-0.1), 0.05)).toBe(true);
  });
  it('trifft nicht beim parallelen Vorbeiflug', () => {
    expect(sweptHit(v(-1, 0.5), v(1, 0.5), v(0), v(0), 0.2)).toBe(false);
  });
  it('trifft bei ruhender Überlappung', () => {
    expect(sweptHit(v(0), v(0), v(0.1), v(0.1), 0.2)).toBe(true);
  });
});

describe('hapticStrength', () => {
  it('steigt mit dem Schlagtempo von 0,4 auf 1', () => {
    expect(hapticStrength(1.5)).toBeCloseTo(0.4);
    expect(hapticStrength(3.75)).toBeCloseTo(0.7);
    expect(hapticStrength(6)).toBeCloseTo(1);
    expect(hapticStrength(12)).toBe(1);
  });
});
