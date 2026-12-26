export interface V3 {
  x: number;
  y: number;
  z: number;
}

/** yaw 0 blickt nach -z, positive Werte drehen nach links. */
export interface HeadPose {
  pos: V3;
  yaw: number;
}

export const copy = (a: V3): V3 => ({ x: a.x, y: a.y, z: a.z });

export const distance = (a: V3, b: V3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const lerp3 = (a: V3, b: V3, t: number): V3 => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  z: lerp(a.z, b.z, t),
});

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
