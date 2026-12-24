import type { PathShape } from '../../../render/rig/types';

/** What each costume wears, by symbol name. */
export const WEAR: Record<string, () => PathShape[]> = {};
