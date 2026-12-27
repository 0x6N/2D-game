// Turns the state of the night into live hooks for a room.
import type { World } from '../sim/world.ts';
import type { Hooks } from '../sim/hooks.ts';
import type { Fabric, PatchDef, RunState } from './types.ts';
import { idx, linkOf } from './quilt.ts';

export const isHeirloom = (patches: Map<string, PatchDef>) => (id: string | null): boolean => id !== null && patches.get(id)?.rarity === 'heirloom';

export interface ActivePatch {
  square: number;
  def: PatchDef;
  matched: boolean;
  nine: boolean;
  lv: number;
  hooks: Hooks;
}

/** Puts a name to a set of hooks, so that the sum at the end of a pull can say whose doing it was. */
export const signed = (by: string, hooks: Hooks): Hooks => ({ ...hooks, by });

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
    const mem = (run.mem[k] ??= {});
    out.push({ square: k, def, matched: l.matched, nine: l.nine, lv: q.level, hooks: signed(`patch.${def.id}`, def.make({ matched: l.matched, lv: q.level, mem, night })) });
  }
  // Sleepless nights: the quilts underneath still do their part, though nothing up here touches them.
  (run.folded ?? []).forEach((f, i) => {
    const def = patches.get(f.patch);
    if (def) out.push({ square: -1 - i, def, matched: false, nine: false, lv: f.level, hooks: signed(`patch.${def.id}`, def.make({ matched: false, lv: f.level, mem: (run.mem[-1 - i] ??= {}), night })) });
  });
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
