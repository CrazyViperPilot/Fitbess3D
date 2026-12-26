import type { Hand } from './logic/game';
import type { HeadPose, V3 } from './logic/vec';

export interface HandPose {
  pos: V3;
  rot: DOMPointReadOnly;
}

export interface FrameInput {
  head: HeadPose | null;
  hands: Record<Hand, HandPose | null>;
  holding: boolean;
  pausePressed: boolean;
}

/** Linker Controller: Menütaste (je nach Browserversion 7 oder 12), ersatzweise X. */
const PAUSE_BUTTONS = [4, 7, 12];

export class XRInput {
  private pauseDown = false;
  private sources: Partial<Record<Hand, XRInputSource>> = {};

  read(frame: XRFrame, space: XRReferenceSpace): FrameInput {
    const hands: Record<Hand, HandPose | null> = { left: null, right: null };
    const trigger: Record<Hand, boolean> = { left: false, right: false };
    let pause = false;
    this.sources = {};

    for (const src of frame.session.inputSources) {
      if (src.handedness === 'none' || src.hand || !src.gripSpace) continue;
      const hand = src.handedness;
      this.sources[hand] = src;
      const pose = frame.getPose(src.gripSpace, space);
      if (pose) hands[hand] = { pos: toV3(pose.transform.position), rot: pose.transform.orientation };
      trigger[hand] = src.gamepad?.buttons[0]?.pressed ?? false;
      if (hand === 'left') pause = PAUSE_BUTTONS.some((i) => src.gamepad?.buttons[i]?.pressed);
    }

    const pausePressed = pause && !this.pauseDown;
    this.pauseDown = pause;
    const viewer = frame.getViewerPose(space);
    return {
      head: viewer
        ? { pos: toV3(viewer.transform.position), yaw: yawOf(viewer.transform.orientation) }
        : null,
      hands,
      holding: trigger.left && trigger.right,
      pausePressed,
    };
  }

  pulse(hand: Hand, strength: number, ms: number): void {
    const actuator = this.sources[hand]?.gamepad?.hapticActuators?.[0] as
      | { pulse?: (value: number, duration: number) => Promise<unknown> }
      | undefined;
    actuator?.pulse?.(strength, ms)?.catch(() => {});
  }
}

const toV3 = (p: DOMPointReadOnly): V3 => ({ x: p.x, y: p.y, z: p.z });

function yawOf(q: DOMPointReadOnly): number {
  const fx = -2 * (q.x * q.z + q.w * q.y);
  const fz = -(1 - 2 * (q.x * q.x + q.y * q.y));
  return Math.atan2(-fx, -fz);
}
