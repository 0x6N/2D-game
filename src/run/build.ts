// Turns the state of the night into live hooks for a room.
import type { World } from '../sim/world.ts';
import type { Hooks } from '../sim/hooks.ts';
import type { Fabric, PatchDef, RunState } from './types.ts';
import { idx, linkOf, neighbours } from './quilt.ts';

export const isHeirloom = (patches: Map<string, PatchDef>) => (id: string | null): boolean => id !== null && patches.get(id)?.rarity === 'heirloom';

export interface ActivePatch {
  square: number;
  def: PatchDef;
  matched: boolean;
  nine: boolean;
  lv: number;
  hooks: Hooks;
}

export const activePatches = (run: RunState, patches: Map<string, PatchDef>): ActivePatch[] => {
  const wild = isHeirloom(patches);
  const mended = run.squares.filter((q) => q.state === 'mended');
  const count = (f: Fabric): number => mended.filter((q) => q.patch !== null && q.fabric === f).length;
  const night = { buttons: run.buttons, mended: mended.length, clock: run.clock, count, hp: run.hp };
  const out: ActivePatch[] = [];
  for (const q of mended) {
    if (!q.patch) continue;
    const def = patches.get(q.patch);
    if (!def) continue;
    const l = linkOf(run, q, wild), k = idx(q.c, q.r);
    // Bias Binding: any mended neighbour will do.
    if (!l.matched && run.bindings.includes('bias') && neighbours(run, q).some((n) => n.state === 'mended' && n.patch !== null)) l.matched = true;
    const mem = (run.mem[k] ??= {});
    out.push({ square: k, def, matched: l.matched, nine: l.nine, lv: q.level, hooks: def.make({ matched: l.matched, lv: q.level, mem, night }) });
  }
  return out;
};

export const equip = (w: World, active: readonly ActivePatch[], extra: readonly Hooks[] = []): void => {
  // Whatever the room itself does (tide, spotlight, a rule) was hooked in when it was built: keep it.
  w.hooks = [...w.hooks, ...extra];
  for (const a of active) {
    w.hooks.push(a.hooks);
    if (a.nine) w.hooks.push(a.hooks);
  }
  w.applyStats();
  w.player.charges = w.stats.pins;
  for (const h of w.hooks) h.roomStart?.(w);
};
