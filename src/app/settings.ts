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
  binds: Bindings;
}

export const defaultSettings = (): Settings => ({
  master: 0.8, music: 0.75, sfx: 0.9, shake: 1, flash: 1, textScale: 1, assist: 0.5, aimMode: 'cursor', holdRepeat: true, quality: 'auto',
  calm: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, rumble: true, gentle: 0, strongThread: false, aimLine: true, speed: 1, showTimer: false,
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
