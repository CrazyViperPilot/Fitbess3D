import { describe, expect, it } from 'vitest';
import { PunchGame, type GameEvent, type GameInput } from '../src/logic/game';
import type { V3 } from '../src/logic/vec';

const DT = 0.01;
const LEFT: V3 = { x: -0.25, y: 1.2, z: -0.2 };
const RIGHT: V3 = { x: 0.25, y: 1.2, z: -0.2 };

const input = (over: Partial<GameInput> = {}): GameInput => ({
  head: { pos: { x: 0, y: 1.6, z: 0 }, yaw: 0 },
  left: LEFT,
  right: RIGHT,
  holding: false,
  pausePressed: false,
  recentered: false,
  ...over,
});

function run(g: PunchGame, seconds: number, over: Partial<GameInput> = {}): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) events.push(...g.update(DT, input(over)));
  return events;
}

function started(): PunchGame {
  const g = new PunchGame(() => 0.5);
  run(g, 1.05, { holding: true });
  expect(g.phase).toBe('countdown');
  run(g, 3.05);
  expect(g.phase).toBe('running');
  return g;
}

/** Lässt die rechte Hand mit festem Tempo durch die vorderste fliegende Viper fahren. */
function punch(g: PunchGame, speed: number): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < 1000; i++) {
    const v = g.vipers.find((s) => s.phase === 'strike');
    if (v && v.pos.z > -0.9) {
      const start = { x: v.pos.x + 0.5, y: v.pos.y, z: v.pos.z };
      for (let k = 0; k < 60; k++) {
        const live = g.vipers.find((s) => s.id === v.id);
        if (!live) return events;
        const hand = { x: start.x - k * speed * DT, y: live.pos.y, z: live.pos.z };
        events.push(...g.update(DT, input({ right: hand })));
      }
      return events;
    }
    events.push(...g.update(DT, input()));
  }
  throw new Error('keine Viper gekommen');
}

const types = (e: GameEvent[]) => e.map((x) => x.type);

describe('PunchGame', () => {
  it('zählt einen schnellen Schlag als Treffer', () => {
    const g = started();
    const e = punch(g, 4);
    expect(types(e)).toContain('hit');
    expect(g.stats.hits).toBe(1);
    expect(g.stats.combo).toBe(1);
    expect(g.stats.points).toBe(100);
    expect(g.stats.maxSpeed).toBeGreaterThan(1.5);
  });

  it('meldet einen zu langsamen Schlag höchstens einmal je Viper und wertet ihn nicht', () => {
    const g = started();
    const e: GameEvent[] = [];
    while (g.stats.bites === 0) {
      const v = g.vipers.find((s) => s.phase === 'strike' && s.pos.z > -0.45);
      e.push(...g.update(DT, input({ right: v ? { x: 0.02, y: 1.41, z: -0.3 } : { x: 0.02, y: 1.4, z: -0.3 } })));
    }
    const first = e.filter((x) => x.type === 'weak' && x.viper.id === 1);
    expect(first.length).toBe(1);
    expect(g.stats.hits).toBe(0);
  });

  it('kostet beim Biss Combo und Punkte, aber keine Zeit', () => {
    const g = started();
    punch(g, 4);
    const before = g.clock.elapsed;
    const e = run(g, 5);
    expect(types(e)).toContain('bite');
    expect(g.stats.combo).toBe(0);
    expect(g.stats.bestCombo).toBe(1);
    expect(g.clock.elapsed).toBeCloseTo(before + 5);
  });

  it('lässt die Punkte nie negativ werden', () => {
    const g = started();
    run(g, 30);
    expect(g.stats.bites).toBeGreaterThan(5);
    expect(g.stats.points).toBe(0);
  });

  it('begrenzt ein langes Bild auf 0,1 s', () => {
    const g = started();
    const before = g.clock.elapsed;
    g.update(5, input());
    expect(g.clock.elapsed - before).toBeCloseTo(0.1);
  });

  it('wertet Handbewegung über ein langes Bild nicht als schnellen Schlag', () => {
    const g = started();
    g.update(5, input({ right: { x: 0.9, y: 1.2, z: -0.2 } }));
    expect(g.hands.right.speed).toBeLessThan(0.5);
  });

  it('schickt außerhalb des Rings keine neuen Vipern, die Uhr läuft weiter', () => {
    const g = started();
    const head = { pos: { x: 0.9, y: 1.6, z: 0 }, yaw: 0 };
    run(g, 3, { head });
    const before = g.clock.elapsed;
    expect(g.outside).toBe(true);
    expect(types(run(g, 10, { head }))).not.toContain('spawn');
    expect(g.vipers.length).toBe(0);
    expect(g.clock.elapsed).toBeCloseTo(before + 10);
    expect(types(run(g, 3))).toContain('spawn');
  });

  it('kalibriert nach dem Neuzentrieren neu und behält Restzeit und Punkte', () => {
    const g = started();
    punch(g, 4);
    const { elapsed } = g.clock;
    g.update(DT, input({ recentered: true }));
    expect(g.phase).toBe('calibrate');
    expect(g.vipers.length).toBe(0);
    expect(g.arena, 'alter Ring darf nicht an falscher Stelle stehen bleiben').toBeNull();
    const head = { pos: { x: 3, y: 1.6, z: 1 }, yaw: 1 };
    run(g, 1.05, { holding: true, head });
    run(g, 2.5, { head });
    expect(g.phase).toBe('countdown');
    expect(g.clock.elapsed).toBeCloseTo(elapsed);
    run(g, 0.6, { head });
    expect(g.phase).toBe('running');
    expect(g.arena!.x).toBeCloseTo(3);
    expect(g.stats.hits).toBe(1);
  });

  it('pausiert per Taste, friert Vipern ein und zählt beim Fortsetzen herunter', () => {
    const g = started();
    run(g, 1);
    expect(types(g.update(DT, input({ pausePressed: true })))).toContain('paused');
    const z = g.vipers.map((v) => v.pos.z);
    run(g, 5);
    expect(g.vipers.map((v) => v.pos.z)).toEqual(z);
    g.update(DT, input({ pausePressed: true }));
    expect(g.phase).toBe('countdown');
    expect(g.vipers.map((v) => v.pos.z)).toEqual(z);
  });

  it('setzt nach dem Absetzen der Brille erst auf neuen Triggerdruck fort', () => {
    const g = started();
    run(g, 0.5, { holding: true });
    g.pause();
    run(g, 1, { holding: true });
    expect(g.phase).toBe('paused');
    run(g, 0.1);
    run(g, 0.1, { holding: true });
    expect(g.phase).toBe('countdown');
  });

  it('pausiert, wenn beide Controller länger als 2 s fehlen', () => {
    const g = started();
    run(g, 1.9, { left: null, right: null });
    expect(g.phase).toBe('running');
    run(g, 0.2, { left: null, right: null });
    expect(g.phase).toBe('paused');
  });

  it('friert ein, solange die Kopfposition fehlt', () => {
    const g = started();
    const before = g.clock.elapsed;
    run(g, 2, { head: null });
    expect(g.clock.elapsed).toBe(before);
  });

  it('endet nach 120 s ohne übrige Vipern und startet auf Triggerdruck neu', () => {
    const g = started();
    const e = run(g, 121);
    expect(types(e).filter((t) => t === 'finish')).toHaveLength(1);
    expect(g.phase).toBe('result');
    expect(g.clock.elapsed).toBe(120);
    expect(g.vipers.length).toBe(0);
    run(g, 2);
    run(g, 0.1, { holding: true });
    expect(g.phase).toBe('calibrate');
    run(g, 1.05, { holding: true });
    expect(g.phase).toBe('countdown');
    expect(g.stats.bites).toBe(0);
    expect(g.clock.elapsed).toBe(0);
  });

  it('überspringt das Ergebnis nicht durch noch gehaltene Trigger', () => {
    const g = started();
    run(g, 125, { holding: true });
    expect(g.phase).toBe('result');
  });

  it('hält das Ergebnis 2 s lang gegen versehentlichen Triggerdruck', () => {
    const g = started();
    run(g, 120.05);
    expect(g.phase).toBe('result');
    run(g, 0.5);
    run(g, 0.2, { holding: true });
    expect(g.phase).toBe('result');
  });

  it('erhöht den Multiplikator alle 10 Treffer in Folge', () => {
    const g = started();
    for (let i = 0; i < 11; i++) punch(g, 4);
    expect(g.stats.combo).toBe(11);
    expect(g.stats.points).toBe(9 * 100 + 2 * 200);
  });
});
