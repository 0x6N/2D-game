// Patch icons, merged from the packs in src/art/icons/. Drawn around a point at roughly 50 units across, on a dark felt disc.
import type { Icon } from '../view/mapview.ts';
import { COTTON_ICONS } from './icons/cotton.ts';
import { DENIM_ICONS } from './icons/denim.ts';
import { SILK_ICONS } from './icons/silk.ts';
import { VELVET_ICONS } from './icons/velvet.ts';
import { WOOL_ICONS } from './icons/wool.ts';
import { LACE_ICONS } from './icons/lace.ts';
import { HEIRLOOM_ICONS } from './icons/heirloom.ts';

export const ICONS: Record<string, Icon> = { ...COTTON_ICONS, ...DENIM_ICONS, ...SILK_ICONS, ...VELVET_ICONS, ...WOOL_ICONS, ...LACE_ICONS, ...HEIRLOOM_ICONS };
export const addIcons = (p: Record<string, Icon>): void => void Object.assign(ICONS, p);
export const patchIcon = (id: string): Icon | null => ICONS[id] ?? null;
