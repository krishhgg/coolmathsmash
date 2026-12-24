import type { View } from './model';

/**
 * The views Wheely is drawn in. He is parked three quarters on, his nose turned YAW degrees to the viewer, and the cabin
 * is turned a little further, the way a head turns before the shoulders.
 */
export const YAW = 36;
const STEP = 18;
/** How much further round the cabin is than the hull. */
export const HEAD = 9;

/** The turns, nose-up angles and bends drawn. Only the parked turn has every nose-up angle and bend. */
export const YAWS = [-90, -72, -54, -36, -18, 0, 18, 36, 54, 72, 90];
export const PITCHES = [-12, 0, 12, 24, 36];
export const BENDS = [-12, -6, 0, 6, 12];
export const HEADS = [-90, -81, -63, -45, -27, -9, 9, 27, 45, 63, 81, 90];

export const nearest = (list: readonly number[], v: number): number =>
  list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
export const nearestYaw = (deg: number): number => Math.max(-90, Math.min(90, Math.round(deg / STEP) * STEP));

export const level = (yaw: number): View => ({ yaw, pitch: 0, bend: 0 });
export const PARKED = level(YAW);

/** Every view of the hull and wings. */
export const HULL_VIEWS: View[] = [
  ...YAWS.filter((yaw) => yaw !== YAW).map(level),
  ...PITCHES.flatMap((pitch) => BENDS.map((bend) => ({ yaw: YAW, pitch, bend }))),
];
/** Every view of the cabin. */
export const CABIN_VIEWS: View[] = [
  ...HEADS.filter((yaw) => yaw !== YAW + HEAD).map(level),
  ...PITCHES.map((pitch) => ({ yaw: YAW + HEAD, pitch, bend: 0 })),
];

export const hullName = ({ yaw, pitch, bend }: View) => `hull/${yaw}/${pitch}/${bend}`;
export const wingsName = ({ yaw, pitch, bend }: View) => `wings/${yaw}/${pitch}/${bend}`;
export const cabinName = ({ yaw, pitch }: View) => `cabin/${yaw}/${pitch}`;
export const eyesName = (look: string, yaw: number) => `eyes/${look}/${yaw}`;
export const mouthName = (kind: string, yaw: number) => `mouth/${kind}/${yaw}`;
export const jawName = (yaw: number) => `jaw/${yaw}`;
/** A tyre `yaw` degrees round, on one of TREADS drawings of its tread, or blurred. */
export const TREADS = 3;
export const tyreName = (yaw: number, tread: number | 'blur') => `tyre/${yaw}/${tread}`;
