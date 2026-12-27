// The other shelf. What a browser keeps can be cleared at any time, and stays on the one machine. A page that lives inside claude.ai has a second
// place to put things: it belongs to whoever is playing, goes where they go, and nobody else can see into it, the page's owner included.
// Anywhere else there is no such place, and none of this does anything.
import { packed, store, unpack } from './settings.ts';

interface Doc {
  exists: boolean;
  data(): Record<string, unknown> | undefined;
  metadata: { fromCache: boolean };
}
interface Ref {
  get(): Promise<Doc>;
  set(d: Record<string, unknown>): Promise<void>;
}
interface Host {
  use(name: string): Promise<unknown>;
}
const host = (): Host | null => (globalThis as unknown as { claude?: Host }).claude ?? null;

/** Never waits for longer than it is worth. */
const within = <T>(ms: number, p: Promise<T>): Promise<T | null> => Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), ms))]);

const zip = async (s: string): Promise<string> => {
  const b = new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  let t = '';
  for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(t);
};
const unzip = async (s: string): Promise<string> => new Response(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();

/** A box that was found there. */
export interface Found {
  at: number;
  nights: number;
  words: number;
  text: string;
}

export class Shelf {
  private ref: Ref | null = null;
  private put = '';
  private busy = false;
  private due = 0;
  /** Things put here will still be here tomorrow. */
  ready = false;
  /** Until it is settled whose box is whose, nothing is taken across. */
  held = true;

  /** Looks for it, and at what is on it. Null: nothing there, or no such shelf. */
  async open(): Promise<Found | null> {
    const h = host();
    if (!h?.use || typeof CompressionStream === 'undefined') return null;
    const got = await within(20000, Promise.all([h.use('db'), h.use('user')]));
    const db = got?.[0] as { doc(p: string): Ref } | null | undefined, user = got?.[1] as { id(): Promise<string | null> } | null | undefined;
    if (!db || !user) return null;
    const id = await within(8000, user.id());
    if (!id) return null;
    this.ref = db.doc(`data/users/${id}/box`);
    const d = await within(12000, this.ref.get());
    // No answer is not the same as nothing there. What cannot be read must not be written over.
    if (!d || (!d.exists && d.metadata.fromCache)) return null;
    this.ready = true;
    const v = d.exists ? d.data() : undefined;
    if (!v || typeof v['zip'] !== 'string') return null;
    try {
      const text = await unzip(v['zip']), m = unpack(text)?.['meta'] as { nights?: number; words?: unknown[] } | undefined;
      if (!m) return null;
      this.put = text;
      return { at: Number(v['at']) || 0, nights: m.nights ?? 0, words: m.words?.length ?? 0, text };
    } catch {
      return null;
    }
  }

  /** Something has been written down here. It is taken across in a little while, or at once if everybody is leaving. */
  touch(soon = false): void {
    if (!this.ready || this.held || store.frozen) return;
    clearTimeout(this.due);
    if (soon) void this.carry();
    else this.due = window.setTimeout(() => void this.carry(), 4000);
  }

  private async carry(): Promise<void> {
    if (!this.ref || this.held || store.frozen) return;
    if (this.busy) return this.touch();
    const text = packed();
    if (text === this.put) return;
    this.busy = true;
    try {
      await this.ref.set({ v: 1, at: store.at(), zip: await zip(text) });
      this.put = text;
    } catch (e) {
      // Not one of the people who may write here: then this is not a shelf after all.
      if ((e as { code?: string }).code === 'invalid_argument') this.ready = false;
      else this.due = window.setTimeout(() => void this.carry(), 30000);
    }
    this.busy = false;
  }

  /** Whether this page can be given a window of its own on somebody's desktop, and how to ask for it. */
  static async desktop(): Promise<(() => void) | null> {
    const h = host();
    if (!h?.use) return null;
    const d = (await within(20000, h.use('desktop'))) as { install?: { state(): Promise<string>; request(): Promise<void> } } | null, i = d?.install;
    return i && (await within(8000, i.state())) === 'available' ? () => void i.request().catch(() => undefined) : null;
  }
}
