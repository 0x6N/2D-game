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
  /** Which box it is. Every one has a number of its own, from the first evening on. */
  seed: number;
  nights: number;
  words: number;
  text: string;
}

export class Shelf {
  private ref: Ref | null = null;
  private put = '';
  /** The time on it, when we last looked or put something there. If it says anything else, somebody has been at it from another machine. */
  private at = 0;
  private busy = false;
  private due = 0;
  /** Things put here will still be here tomorrow. */
  ready = false;
  /** Until it is settled whose box is whose, nothing is taken across. */
  held = true;
  /** Milliseconds between one asking and the next, and a little more each time. */
  static patience = 2000;
  /** It is not as we left it. */
  onNews: (() => void) | null = null;

  /** Looks for it, and at what is on it. Null: nothing there, or no such shelf. */
  async open(): Promise<Found | null> {
    // (Asked again, it has to answer again.)
    this.ready = false;
    const h = host();
    if (!h?.use || typeof CompressionStream === 'undefined') return null;
    // (Where there is nobody to answer it can take a minute and more to say so. Nothing is waiting for this.)
    const got = await within(90000, Promise.all([h.use('db'), h.use('user')]));
    const db = got?.[0] as { doc(p: string): Ref } | null | undefined, user = got?.[1] as { id(): Promise<string | null> } | null | undefined;
    if (!db || !user) return null;
    const id = await within(30000, user.id());
    if (!id) return null;
    this.ref = db.doc(`data/users/${id}/box`);
    // The first answer may be a copy from an earlier visit, which is no use for telling which is the newer. It is asked for until it is the thing itself.
    let d: Doc | null = null;
    for (let i = 0; i < 6; i++) {
      d = await within(15000, this.ref.get());
      if (d && !d.metadata.fromCache) break;
      d = null;
      await new Promise((r) => setTimeout(r, Shelf.patience * (i + 1)));
    }
    // No answer is not the same as nothing there. What cannot be read must not be written over.
    if (!d) return null;
    this.ready = true;
    const v = d.exists ? d.data() : undefined;
    this.at = Number(v?.['at']) || 0;
    if (!v || typeof v['zip'] !== 'string') return null;
    try {
      const text = await unzip(v['zip']), m = unpack(text)?.['meta'] as { seed?: number; nights?: number; words?: unknown[] } | undefined;
      if (!m) return null;
      this.put = text;
      return { at: this.at, seed: m.seed ?? 0, nights: m.nights ?? 0, words: m.words?.length ?? 0, text };
    } catch {
      return null;
    }
  }

  /** Has anybody been at it since? A page can be left open for days, and the same box gone on with in bed, on a telephone. Then this one waits for somebody to say. */
  private async moved(): Promise<'yes' | 'no' | 'no answer'> {
    const d = await within(8000, this.ref!.get());
    if (!d || d.metadata.fromCache) return 'no answer';
    if (!d.exists || (Number(d.data()?.['at']) || 0) === this.at) return 'no';
    this.held = true;
    this.onNews?.();
    return 'yes';
  }
  /** Looked at again, for instance because somebody has come back to this page. */
  async look(): Promise<void> {
    if (this.ref && this.ready && !this.held && !this.busy && !store.frozen) await this.moved();
  }

  /** The time on both of them when they last said the same. */
  static level(): number {
    return Number(store.get('level') ?? 0) || -1;
  }

  /** Something has been written down here. It is taken across in a little while, or at once if everybody is leaving. */
  touch(soon = false): void {
    if (!this.ready || this.held || store.frozen) return;
    clearTimeout(this.due);
    if (soon) void this.carry(true);
    else this.due = window.setTimeout(() => void this.carry(), 4000);
  }

  /** `now`: somebody has just said so, or is on the way out of the door. No time to look first. */
  private async carry(now = false): Promise<void> {
    if (!this.ref || this.held || store.frozen) return;
    if (this.busy) return this.touch();
    const text = packed();
    if (text === this.put) return;
    this.busy = true;
    const at = store.at();
    const news = now ? 'no' : await this.moved();
    if (news !== 'no') {
      this.busy = false;
      // Nobody there to ask: then nothing is written over, and it is tried again.
      if (news === 'no answer') this.due = window.setTimeout(() => void this.carry(), 30000);
      return;
    }
    try {
      await this.ref.set({ v: 1, at, zip: await zip(text) });
      this.put = text;
      this.at = at;
      store.set('level', String(at));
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
