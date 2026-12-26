import { describe, expect, it } from 'vitest';
import { Calibrator, centerDistance, toWorld } from '../src/logic/arena';

const head = (x: number, y: number, z: number, yaw = 0) => ({ pos: { x, y, z }, yaw });

describe('Calibrator', () => {
  it('liefert nach 1 s Halten gemittelte Mitte, Blickrichtung und Höhe', () => {
    const c = new Calibrator();
    let arena = null;
    for (let i = 0; i < 101 && !arena; i++) arena = c.update(0.01, head(i % 2 ? 0.9 : 1.1, 1.6, 2, 0.5), true);
    expect(arena).not.toBeNull();
    expect(arena!.x).toBeCloseTo(1, 1);
    expect(arena!.z).toBeCloseTo(2);
    expect(arena!.yaw).toBeCloseTo(0.5);
    expect(arena!.standHeight).toBeCloseTo(1.6);
  });

  it('mittelt die Blickrichtung über den Sprung bei 180 Grad richtig', () => {
    const c = new Calibrator();
    let arena = null;
    for (let i = 0; i < 101 && !arena; i++) arena = c.update(0.01, head(0, 1.6, 0, i % 2 ? 3.1 : -3.1), true);
    expect(Math.abs(arena!.yaw)).toBeGreaterThan(3);
  });

  it('beginnt beim Loslassen von vorn', () => {
    const c = new Calibrator();
    for (let i = 0; i < 90; i++) c.update(0.01, head(0, 1.6, 0), true);
    expect(c.progress).toBeGreaterThan(0.8);
    c.update(0.01, head(0, 1.6, 0), false);
    expect(c.progress).toBe(0);
  });

  it('lehnt Sitzen oder fehlende Bodenhöhe ab', () => {
    const c = new Calibrator();
    for (let i = 0; i < 300; i++) expect(c.update(0.01, head(0, 0.6, 0), true)).toBeNull();
    expect(c.tooLow).toBe(true);
  });

  it('kalibriert ohne Kopfposition nicht', () => {
    const c = new Calibrator();
    for (let i = 0; i < 300; i++) expect(c.update(0.01, null, true)).toBeNull();
  });
});

describe('Arena-Koordinaten', () => {
  it('dreht nach links bei positivem yaw', () => {
    const a = { x: 1, z: 1, yaw: Math.PI / 2, standHeight: 1.7 };
    const p = toWorld(a, 0, 1.5, 2);
    expect(p.x).toBeCloseTo(-1);
    expect(p.y).toBeCloseTo(1.5);
    expect(p.z).toBeCloseTo(1);
  });
  it('rechts ist +x bei yaw 0', () => {
    const p = toWorld({ x: 0, z: 0, yaw: 0, standHeight: 1.7 }, 1, 0, 2);
    expect(p.x).toBeCloseTo(1);
    expect(p.z).toBeCloseTo(-2);
  });
  it('misst den Abstand zur Mitte ohne Höhe', () => {
    expect(centerDistance({ x: 0, z: 0, yaw: 0, standHeight: 1.7 }, { x: 3, y: 9, z: 4 })).toBeCloseTo(5);
  });
});
