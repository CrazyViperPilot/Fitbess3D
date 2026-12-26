import * as THREE from 'three';
import { Sfx } from './audio';
import { type FrameInput, XRInput } from './input';
import { type GameEvent, PunchGame } from './logic/game';
import { hapticStrength } from './logic/punch';
import { Gloves } from './view/gloves';
import { Hud } from './view/hud';
import { SnakeViews } from './view/snakeView';
import { Sparks } from './view/sparks';
import { World } from './view/world';

const startButton = document.querySelector<HTMLButtonElement>('#start')!;
const note = document.querySelector<HTMLElement>('#note')!;
const debug = new URLSearchParams(location.search).has('debug');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setClearColor(0, 0);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation(0.5);

const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 50);
const world = new World();
const snakes = new SnakeViews();
const sparks = new Sparks();
const gloves = new Gloves();
const hud = new Hud();
world.scene.add(snakes.root, sparks.mesh, gloves.root, hud.root);

const game = new PunchGame();
const input = new XRInput();
let sfx: Sfx | null = null;
let recentered = false;
let lastTime = 0;
let frames = 0;
let maxCalls = 0;

function react(e: GameEvent): void {
  switch (e.type) {
    case 'count':
      return sfx?.count();
    case 'go':
      return sfx?.go();
    case 'finish':
      return sfx?.finish();
    case 'spawn':
      return sfx?.hiss(e.viper.hole, e.viper.spec.delay + 0.8);
    case 'strike':
      return sfx?.lunge(e.viper.hole);
    case 'weak':
      sfx?.weak(e.viper.pos);
      hud.popup('Schneller!', e.viper.pos);
      return input.pulse(e.hand, 0.15, 30);
    case 'bite':
      world.bite();
      return sfx?.bite();
    case 'hit': {
      const strength = hapticStrength(e.speed);
      sfx?.hit(e.viper.pos, strength);
      sparks.burst(e.viper.pos, strength);
      gloves.hit(e.hand);
      hud.popup(`+${e.points}`, e.viper.pos);
      return input.pulse(e.hand, strength, 50 + strength * 70);
    }
  }
}

function render(time: number, frame?: XRFrame): void {
  const space = renderer.xr.getReferenceSpace();
  if (!frame || !space) return;
  const dt = lastTime ? (time - lastTime) / 1000 : 0;
  lastTime = time;

  const f: FrameInput = input.read(frame, space);
  const events = game.update(dt, {
    head: f.head,
    left: f.hands.left?.pos ?? null,
    right: f.hands.right?.pos ?? null,
    holding: f.holding,
    pausePressed: f.pausePressed,
    recentered,
  });
  recentered = false;
  events.forEach(react);

  const step = Math.min(dt, 0.1);
  if (f.head) sfx?.listen(f.head);
  world.update(step, game.arena, f.head?.pos ?? null, game.outside && game.phase === 'running');
  snakes.update(game.vipers, time / 1000);
  if (game.phase !== 'paused') sparks.update(step);
  gloves.update(step, f.hands, { left: game.hands.left.speed, right: game.hands.right.speed });
  hud.update(step, game, f.head);
  renderer.render(world.scene, camera);

  frames++;
  if (debug) publishDebug();
}

function publishDebug(): void {
  maxCalls = Math.max(maxCalls, renderer.info.render.calls);
  Object.assign(window, {
    __viper: {
      phase: game.phase,
      frames,
      maxCalls,
      remaining: game.clock.remaining,
      stats: game.stats,
      vipers: game.vipers.map((v) => ({ id: v.id, phase: v.phase, pos: v.pos, progress: v.progress })),
    },
  });
}

async function start(): Promise<void> {
  startButton.disabled = true;
  note.hidden = true;
  sfx ??= new Sfx();
  sfx.unlock();
  try {
    const session = await navigator.xr!.requestSession('immersive-ar', { requiredFeatures: ['local-floor'] });
    session.addEventListener('end', () => {
      startButton.disabled = false;
      lastTime = 0;
    });
    session.addEventListener('visibilitychange', () => {
      if (session.visibilityState !== 'visible') game.pause();
    });
    if (session.supportedFrameRates?.includes(90)) session.updateTargetFrameRate?.(90).catch(() => {});
    game.restart();
    await renderer.xr.setSession(session);
    renderer.xr.getReferenceSpace()?.addEventListener('reset', () => {
      recentered = true;
    });
  } catch (err) {
    console.error(err);
    startButton.disabled = false;
    note.hidden = false;
    note.textContent = 'Mixed Reality ließ sich nicht starten. Erlaube den Zugriff, wenn der Browser fragt, und versuch es noch einmal.';
  }
}

async function init(): Promise<void> {
  const supported = (await navigator.xr?.isSessionSupported('immersive-ar').catch(() => false)) ?? false;
  startButton.hidden = !supported;
  note.hidden = supported;
  note.textContent = 'Öffne diese Seite auf deiner Meta Quest 3 im Browser. Hier gibt es keine Mixed Reality.';
  startButton.addEventListener('click', () => void start());
  renderer.setAnimationLoop(render);
}

void init();
