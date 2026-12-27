// Player preferences and the save box. Storage may be missing or full; the game must not care.
import { type Bindings, DEFAULT_BINDS, PAD_BINDS, type PadBinds } from './input.ts';

export interface Settings {
  master: number;
  music: number;
  sfx: number;
  shake: number;
  flash: number;
  textScale: number;
  /** 0 none .. 1 generous */
  assist: number;
  aimMode: 'cursor' | 'move';
  holdRepeat: boolean;
  /** Render scale */
  quality: 'auto' | 'low' | 'medium' | 'high';
  calm: boolean;
  rumble: boolean;
  /** Gentle nights: each step softens the Fray. 0..5 */
  gentle: number;
  /** Getting hurt does not break the thread. */
  strongThread: boolean;
  /** Dotted line showing the next lunge. */
  aimLine: boolean;
  speed: number;
  showTimer: boolean;
  /** A pale edge round the thread, for eyes that do not separate red from green. */
  outline: boolean;
  /** Tonight's patches along the bottom during a fight. */
  strip: boolean;
  binds: Bindings;
  /** Buttons on the pad. */
  pad: PadBinds;
  /** Walk with the right stick, aim with the left. */
  swapSticks: boolean;
  /** Thumbs: the buttons under the left one, and the walking under the right. */
  lefty: boolean;
  /** And how large those buttons are. */
  thumbs: number;
  /** A finger that stays on the cloth goes on lunging. */
  holdThumb: boolean;
}

export const defaultSettings = (): Settings => ({
  master: 0.8, music: 0.75, sfx: 0.9, shake: 1, flash: 1, textScale: 1, assist: 0.5, aimMode: 'cursor', holdRepeat: true, quality: 'auto',
  calm: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, rumble: true, gentle: 0, strongThread: false, aimLine: true, speed: 1, showTimer: false, outline: false, strip: true,
  binds: structuredClone(DEFAULT_BINDS), pad: structuredClone(PAD_BINDS), swapSticks: false, lefty: false, thumbs: 1, holdThumb: false,
});

const mem = new Map<string, string>();
export const store = {
  get(k: string): string | null {
    // What was written this time is never older than what is on the shelf, which may have been full.
    const now = mem.get(k);
    if (now !== undefined) return now;
    try {
      return localStorage.getItem(`whipstitch.${k}`);
    } catch {
      return null;
    }
  },
  /** Another window has the box: this one keeps its hands to itself. */
  frozen: false,
  /** The browser will not keep anything for us: what is written here is gone when the page is. */
  refused: false,
  /** Told whenever something is written down. */
  onWrite: null as (() => void) | null,
  /** When anything was last written down, in milliseconds. */
  at(): number {
    return Number(store.get('at') ?? 0) || 0;
  },
  /** A saved game was found that could not be read. Said once. */
  torn: false,
  set(k: string, v: string): void {
    const news = store.get(k) !== v;
    mem.set(k, v);
    if (store.frozen) return;
    try {
      localStorage.setItem(`whipstitch.${k}`, v);
      store.refused = false;
    } catch {
      // Private mode, or full. The copy in memory will do for as long as the page is open; somebody ought to be told.
      store.refused = true;
    }
    if (news && (k === 'meta' || k === 'run')) store.wrote();
  },
  /** Leaves the time on what has just been written, for telling two copies of a box apart. */
  wrote(): void {
    store.set('at', String(Date.now()));
    store.onWrite?.();
  },
  del(k: string): void {
    const had = store.get(k) !== null;
    mem.delete(k);
    if (store.frozen) return;
    try {
      localStorage.removeItem(`whipstitch.${k}`);
    } catch { /* same */ }
    if (had && (k === 'run' || k === 'meta')) store.wrote();
  },
  /** Will anything put here stay? Found out by trying. */
  probe(): void {
    try {
      localStorage.setItem('whipstitch.probe', '1');
      localStorage.removeItem('whipstitch.probe');
    } catch {
      store.refused = true;
    }
  },
};

/** Is this the same sort of thing as that? */
const alike = (a: unknown, b: unknown): boolean => (a === null ? true : Array.isArray(a) ? Array.isArray(b) : typeof a === 'number' ? typeof b === 'number' && Number.isFinite(b) : typeof a === typeof b && b !== null && !Array.isArray(b));
/** Whatever is on the shelf, laid over a fresh one. Anything torn or of the wrong sort is left as new rather than allowed to spoil the rest. */
export const loadJson = <T extends object>(k: string, fallback: () => T): T => {
  const f = fallback() as Record<string, unknown>, s = store.get(k);
  if (!s) return f as T;
  try {
    const v = JSON.parse(s) as Record<string, unknown>, out = { ...f };
    if (!alike({}, v)) throw new Error('not one of ours');
    for (const [n, x] of Object.entries(v)) if (!(n in f) || alike(f[n], x)) out[n] = x;
    return out as T;
  } catch {
    // Unreadable. Keep it by, in case somebody can make something of it.
    if (k !== 'run') store.set(`${k}.torn`, s);
    if (k === 'meta') store.torn = true;
    return f as T;
  }
};
export const loadSettings = (): Settings => {
  const s = loadJson('settings', defaultSettings);
  // Every action keeps at least one key.
  s.binds = { ...structuredClone(DEFAULT_BINDS), ...Object.fromEntries(Object.entries(s.binds).filter(([, v]) => Array.isArray(v) && v.length > 0 && v.every((c) => typeof c === 'string'))) } as Bindings;
  s.textScale = Math.min(1.3, Math.max(0.9, s.textScale));
  s.speed = Math.min(1, Math.max(0.5, s.speed));
  s.pad = { ...structuredClone(PAD_BINDS), ...Object.fromEntries(Object.entries(s.pad).filter(([, v]) => Array.isArray(v) && v.every((c) => typeof c === 'number'))) } as PadBinds;
  return s;
};
export const saveJson = (k: string, v: unknown): void => store.set(k, JSON.stringify(v));

const KEYS = ['meta', 'run', 'settings'] as const;
/** Everything there is to keep, in one piece. */
export const packed = (): string => {
  const o: Record<string, unknown> = { whipstitch: 1 };
  for (const k of KEYS) {
    const v = store.get(k);
    try {
      if (v) o[k] = JSON.parse(v);
    } catch { /* torn: leave it out */ }
  }
  return JSON.stringify(o);
};
/** What is in a piece like that, if it is one of ours. */
export const unpack = (s: string): Record<string, unknown> | null => {
  const o = JSON.parse(s) as Record<string, unknown>;
  return o['whipstitch'] === 1 && typeof o['meta'] === 'object' && o['meta'] !== null && typeof (o['meta'] as { nights?: unknown }).nights === 'number' ? o : null;
};
/** Puts all of it where it belongs, instead of what is there. */
export const takeIn = (o: Record<string, unknown>): void => {
  for (const k of KEYS) {
    if (o[k]) saveJson(k, o[k]);
    else store.del(k);
  }
};
/** The same, as one line of text you can put somewhere safe. */
export const exportSave = (): string => {
  const bytes = new TextEncoder().encode(packed());
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};
/** Returns false, and changes nothing, unless this really is one of ours. */
export const importSave = (text: string): boolean => {
  try {
    const raw = atob(text.replace(/\s+/g, '')), o = unpack(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    if (o) takeIn(o);
    return !!o;
  } catch {
    return false;
  }
};
export const wipeSave = (): void => {
  store.del('meta');
  store.del('run');
};
