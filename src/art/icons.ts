// Patch icons, merged from the packs in src/art/icons/. Drawn around a point at roughly 50 units across, on a dark felt disc.
import type { Icon } from '../view/mapview.ts';

export const ICONS: Record<string, Icon> = {};
export const addIcons = (p: Record<string, Icon>): void => void Object.assign(ICONS, p);
export const patchIcon = (id: string): Icon | null => ICONS[id] ?? null;
