// Player preferences and the save box. Storage may be missing or full; the game must not care.
import { DEFAULT_BINDS, type Bindings } from './input.ts';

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
}

export const defaultSettings = (): Settings => ({
  master: 0.8, music: 0.75, sfx: 0.9, shake: 1, flash: 1, textScale: 1, assist: 0.5, aimMode: 'cursor', holdRepeat: true, quality: 'auto',
  calm: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, rumble: true, gentle: 0, strongThread: false, aimLine: true, speed: 1, showTimer: false, outline: false, strip: true,
  binds: structuredClone(DEFAULT_BINDS),
});

const mem = new Map<string, string>();
export const store = {
  get(k: string): string | null {
    try {
      return localStorage.getItem(`whipstitch.${k}`) ?? mem.get(k) ?? null;
    } catch {
      return mem.get(k) ?? null;
    }
  },
  set(k: string, v: string): void {
    mem.set(k, v);
    try {
      localStorage.setItem(`whipstitch.${k}`, v);
    } catch { /* private mode or quota: the copy in memory will do */ }
  },
  del(k: string): void {
    mem.delete(k);
    try {
      localStorage.removeItem(`whipstitch.${k}`);
    } catch { /* same */ }
  },
};

export const loadJson = <T extends object>(k: string, fallback: () => T): T => {
  const f = fallback();
  try {
    const s = store.get(k);
    if (!s) return f;
    const v = JSON.parse(s) as Partial<T>;
    return { ...f, ...v };
  } catch {
    return f;
  }
};
export const saveJson = (k: string, v: unknown): void => store.set(k, JSON.stringify(v));

const KEYS = ['meta', 'run', 'settings'] as const;
/** Everything there is to keep, as one line of text you can put somewhere safe. */
export const exportSave = (): string => {
  const o: Record<string, unknown> = { whipstitch: 1 };
  for (const k of KEYS) {
    const v = store.get(k);
    if (v) o[k] = JSON.parse(v);
  }
  const bytes = new TextEncoder().encode(JSON.stringify(o));
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};
/** Returns false, and changes nothing, unless this really is one of ours. */
export const importSave = (text: string): boolean => {
  try {
    const raw = atob(text.replace(/\s+/g, '')), o = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0)))) as Record<string, unknown>;
    if (o['whipstitch'] !== 1 || typeof o['meta'] !== 'object' || o['meta'] === null || typeof (o['meta'] as { nights?: unknown }).nights !== 'number') return false;
    for (const k of KEYS) {
      if (o[k]) saveJson(k, o[k]);
      else store.del(k);
    }
    return true;
  } catch {
    return false;
  }
};
export const wipeSave = (): void => {
  store.del('meta');
  store.del('run');
};
