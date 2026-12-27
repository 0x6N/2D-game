// Music that listens to the fight, and sound effects that are in key.
//  - Each looping cue has synchronised stems (base / tune / drive, or main / lift) whose levels follow the action.
//  - The engine always knows which chord is sounding, so every pierce plays the next note up it.
// Everything degrades silently: no audio files, no AudioContext, no problem.
import { clamp } from '../core/math.ts';

interface CueInfo {
  bpm: number;
  beats: number;
  seconds: number;
  loop: boolean;
  stems: string[];
  meter: number;
  key: string;
  /** [beat, pitch classes, bass pitch class] */
  chords: [number, number[], number][] | null;
  /** Seconds into the loop where a new room may come in: the upbeat of the tune, then the tops of its other sections. */
  doors?: number[];
}
interface Playing {
  name: string;
  info: CueInfo;
  t0: number;
  out: GainNode;
  stems: Record<string, GainNode>;
  src: AudioBufferSourceNode[];
}

/** Loops start this far into the file: safely past any encoder padding. */
const LEAD = 0.25;
/** The effects are one long strip, and there is a tick at this point of it (tools/music/sfx.py). Wherever the tick turns up tells us what the decoder has put in front. */
const SHEET = 'sfx.mp3', MARK = 0.1;

export class Audio {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private duck!: GainNode;
  private fx!: GainNode;
  private ui!: GainNode;
  private room!: ConvolverNode;
  private manifest: Record<string, CueInfo> = {};
  private index: Record<string, [number, number][]> = {};
  private sheet: AudioBuffer | null = null;
  private shift = 0;
  /** Files on their way, or here but not unpacked yet. */
  private readonly raw = new Map<string, Promise<ArrayBuffer | null>>();
  private lists: Promise<void> | null = null;
  private readonly buffers = new Map<string, Promise<AudioBuffer | null>>();
  private playing: Playing | null = null;
  private wanted: string | null = null;
  /** How often each cue has been begun. */
  private readonly begun = new Map<string, number>();
  private levels: Record<string, number> = { base: 1, main: 1, tune: 0, drive: 0, lift: 0 };
  private last = new Map<string, number>();
  private voices = 0;
  private vol = { master: 0.8, music: 0.75, sfx: 0.9 };
  private ready: Promise<void> | null = null;
  private loops = new Map<string, { src: AudioBufferSourceNode; g: GainNode }>();
  constructor(private readonly root = 'audio/') {}

  /** Must be called from a user gesture at least once. Safe to call often. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC({ latencyHint: 'interactive' });
    } catch {
      return;
    }
    const c = this.ctx;
    this.master = c.createGain();
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -9;
    lim.knee.value = 8;
    lim.ratio.value = 6;
    lim.attack.value = 0.003;
    lim.release.value = 0.16;
    this.master.connect(lim).connect(c.destination);
    this.duck = c.createGain();
    this.music = c.createGain();
    this.music.connect(this.duck).connect(this.master);
    this.fx = c.createGain();
    this.fx.connect(this.master);
    this.ui = c.createGain();
    this.ui.connect(this.master);
    this.room = c.createConvolver();
    this.room.buffer = this.impulse(0.5);
    const wet = c.createGain();
    wet.gain.value = 0.2;
    this.room.connect(wet).connect(this.fx);
    this.applyVolumes();
    this.ready = this.load();
    if (this.wanted) this.play(this.wanted);
  }

  /** Nobody is looking: hold everything where it is. */
  sleep(on: boolean): void {
    if (!this.ctx) return;
    if (on) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private impulse(sec: number): AudioBuffer {
    const c = this.ctx!, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        lp += ((Math.random() * 2 - 1) - lp) * 0.32;
        d[i] = lp * Math.exp((-6.5 * i) / n);
      }
    }
    return b;
  }

  /** Sends for the effects, and for the cue that will be wanted first, before anybody has touched anything: fetching needs no permission, only playing does. */
  prime(cue: string): void {
    void this.fetched(SHEET);
    void this.manifests().then(() => {
      for (const s of this.manifest[cue]?.stems ?? []) void this.fetched(`${cue}.${s}.mp3`);
    });
  }

  private fetched(f: string): Promise<ArrayBuffer | null> {
    const hit = this.raw.get(f);
    if (hit) return hit;
    const p = fetch(this.root + f).then((r) => (r.ok ? r.arrayBuffer() : null), () => null);
    this.raw.set(f, p);
    return p;
  }

  private load(): Promise<void> {
    // The music does not wait for the effects, nor the effects for the music.
    void this.decode(SHEET).then((b) => {
      if (!b) return;
      const d = b.getChannelData(0), n = Math.min(d.length, Math.floor(b.sampleRate * 0.28));
      let at = 0;
      for (let i = 1; i < n; i++) if (Math.abs(d[i]!) > Math.abs(d[at]!)) at = i;
      this.shift = Math.abs(d[at]!) > 0.3 ? at / b.sampleRate - MARK : 0;
      this.sheet = b;
    });
    return this.manifests();
  }

  private manifests(): Promise<void> {
    return (this.lists ??= this.readLists());
  }
  private async readLists(): Promise<void> {
    const json = async <T>(f: string): Promise<T | null> => {
      try {
        const r = await fetch(this.root + f);
        return r.ok ? ((await r.json()) as T) : null;
      } catch {
        return null;
      }
    };
    const [m, i] = await Promise.all([json<Record<string, CueInfo>>('music.json'), json<Record<string, [number, number][]>>('sfx.json')]);
    if (m) this.manifest = m;
    if (i) this.index = i;
  }

  private decode(f: string): Promise<AudioBuffer | null> {
    const hit = this.buffers.get(f);
    if (hit) return hit;
    const p = (async (): Promise<AudioBuffer | null> => {
      try {
        const r = await this.fetched(f);
        this.raw.delete(f);
        return r && this.ctx ? await this.ctx.decodeAudioData(r) : null;
      } catch {
        return null;
      }
    })();
    this.buffers.set(f, p);
    return p;
  }

  volumes(master: number, music: number, sfx: number): void {
    this.vol = { master, music, sfx };
    this.applyVolumes();
  }
  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, sq = (v: number): number => v * v;
    this.master.gain.setTargetAtTime(sq(this.vol.master) * 1.25, t, 0.03);
    this.music.gain.setTargetAtTime(sq(this.vol.music) * 1.05, t, 0.03);
    this.fx.gain.setTargetAtTime(sq(this.vol.sfx) * 1.1, t, 0.03);
    this.ui.gain.setTargetAtTime(sq(this.vol.sfx) * 0.9, t, 0.03);
  }

  // ------------------------------------------------------------------ music

  /** Cross-fades to a cue; `wait` holds the new one back for that many seconds (for a sting that wants silence round it). Unknown names fade to silence. */
  play(name: string | null, fade = 1.1, wait = 0): void {
    this.wanted = name;
    if (!this.ctx || (this.playing && this.playing.name === name)) return;
    void this.start(name, fade, wait);
  }

  get current(): string | null {
    return this.playing?.name ?? null;
  }

  /** Warm the cache for a cue that will be needed soon. */
  private next: string | null = null;
  prepare(name: string): void {
    this.next = name;
    void this.ready?.then(() => {
      const m = this.manifest[name];
      if (m) for (const s of m.stems) void this.decode(`${name}.${s}.mp3`);
    });
  }

  private async start(name: string | null, fade: number, wait: number): Promise<void> {
    await this.ready;
    const c = this.ctx!, due = c.currentTime + wait;
    const info = name ? this.manifest[name] : undefined;
    const bufs = info ? await Promise.all(info.stems.map((s) => this.decode(`${name}.${s}.mp3`))) : [];
    if (this.wanted !== name) return;
    const old = this.playing;
    if (old) {
      old.out.gain.cancelScheduledValues(c.currentTime);
      old.out.gain.setTargetAtTime(0, c.currentTime, fade / 3.2);
      for (const s of old.src) s.stop(c.currentTime + fade * 1.6);
      this.playing = null;
    }
    // A decoded cue is some 25 MB a stem: keep only this one, the last one, whatever is expected next, and the stingers.
    const keep = new Set([name, old?.name, this.next]);
    for (const k of [...this.buffers.keys()]) if (k !== SHEET && !k.startsWith('sting_') && !keep.has(k.slice(0, k.indexOf('.')))) this.buffers.delete(k);
    if (!info || !name) return;
    const out = c.createGain(), t0 = Math.max(c.currentTime + 0.06, due);
    // A room lasts twenty seconds and a cue seventy. Each room comes in by the next door, or nobody would ever hear the second verse.
    const doors = info.loop && info.doors?.length ? info.doors : [0], nth = this.begun.get(name) ?? 0, at = doors[nth % doors.length]!;
    this.begun.set(name, nth + 1);
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.setTargetAtTime(1, t0, old ? fade / 3.5 : 0.05);
    out.connect(this.music);
    const p: Playing = { name, info, t0: t0 - at, out, stems: {}, src: [] };
    info.stems.forEach((s, i) => {
      const b = bufs[i];
      if (!b) return;
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = b;
      if (info.loop) {
        src.loop = true;
        src.loopStart = LEAD;
        src.loopEnd = Math.min(b.duration, LEAD + info.seconds);
      }
      g.gain.value = info.stems.length === 1 ? 1 : (this.levels[s] ?? 1);
      src.connect(g).connect(out);
      src.start(t0, info.loop ? LEAD + at : 0);
      p.stems[s] = g;
      p.src.push(src);
    });
    this.playing = p;
  }

  /** Target level per stem; eased so layers breathe in and out. */
  mix(levels: Record<string, number>, tau = 0.5): void {
    Object.assign(this.levels, levels);
    if (!this.ctx || !this.playing || this.playing.info.stems.length === 1) return;
    for (const [k, g] of Object.entries(this.playing.stems)) g.gain.setTargetAtTime(this.levels[k] ?? 1, this.ctx.currentTime, tau);
  }

  /** Plays a one-shot cue over the music, ducking it. */
  async sting(name: string, duck = 0.25, hold = 1.6): Promise<void> {
    if (!this.ctx) return;
    await this.ready;
    const c = this.ctx, b = await this.decode(`${name}.main.mp3`);
    if (!b) return;
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = b;
    g.gain.value = 1.05;
    s.connect(g).connect(this.master);
    g.gain.value *= this.vol.music * this.vol.music * 1.15;
    s.start();
    this.dip(duck, hold);
  }

  /** Lower the music for a moment. */
  dip(to: number, hold: number, tau = 0.06): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, g = this.duck.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(to, t, tau);
    g.setTargetAtTime(1, t + hold, 0.5);
  }

  /** Pitch classes sounding now, bass first. */
  /** How many seconds of such a cue have been heard, for whoever is staging something to it; or -1. */
  into(name: string): number {
    const p = this.playing;
    return p && this.ctx && p.name === name ? this.ctx.currentTime - p.t0 : -1;
  }

  chord(): number[] {
    const p = this.playing;
    if (!p || !this.ctx || !p.info.chords?.length) return [2, 5, 9];
    const beat = (((this.ctx.currentTime - p.t0) % p.info.seconds) / p.info.seconds) * p.info.beats;
    let c = p.info.chords[0]!;
    for (const q of p.info.chords) if (q[0] <= beat + 0.05) c = q;
    return c[1].length ? c[1] : [2, 5, 9];
  }

  /** Playback rate that brings something recorded in C major into the chord that is sounding (over a minor chord, its relative major). */
  inKey(): number {
    const pcs = this.chord(), has = (p: number): boolean => pcs.includes(((p % 12) + 12) % 12);
    let root = pcs[0] ?? 0;
    for (const r of pcs) if (has(r + 4) && has(r + 7)) return Audio.shift(r);
    for (const r of pcs) if (has(r + 3) && has(r + 7)) return Audio.shift(r + 3);
    for (const r of pcs) if (has(r + 4)) root = r;
    return Audio.shift(root);
  }
  private static shift(pc: number): number {
    const s = ((pc % 12) + 12) % 12;
    return Math.pow(2, (s > 6 ? s - 12 : s) / 12);
  }

  /** The n-th note up the current chord from about G4. */
  note(n: number, vel = 1, pan = 0): void {
    const pcs = this.chord().slice().sort((a, b) => a - b), notes: number[] = [];
    for (let m = 64; m < 103; m++) if (pcs.includes(m % 12)) notes.push(m);
    if (!notes.length) return;
    const m = notes[Math.min(notes.length - 1, Math.max(0, n))]!;
    const roots: [string, number][] = [['pluck.c4', 60], ['pluck.c5', 72], ['pluck.c6', 84]];
    const r = roots.reduce((a, b) => (Math.abs(b[1] - m) < Math.abs(a[1] - m) ? b : a));
    this.sfx(r[0], { rate: Math.pow(2, (m - r[1]) / 12), gain: vel, pan, jitter: 0 });
  }

  // ------------------------------------------------------------------ effects

  has(id: string): boolean {
    return this.index[id] !== undefined;
  }

  sfx(id: string, o: { gain?: number; rate?: number; pan?: number; delay?: number; jitter?: number; min?: number; bus?: 'fx' | 'ui'; wet?: number } = {}): void {
    const c = this.ctx, v = this.index[id];
    if (!c || !this.sheet || !v?.length || this.voices > 40) return;
    const now = c.currentTime, min = o.min ?? 0.024;
    if (now - (this.last.get(id) ?? -9) < min) return;
    this.last.set(id, now);
    const [at, dur] = v[Math.floor(Math.random() * v.length)]!;
    const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner();
    s.buffer = this.sheet;
    s.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * (o.jitter ?? 0.045));
    g.gain.value = o.gain ?? 1;
    p.pan.value = clamp(o.pan ?? 0, -0.8, 0.8);
    s.connect(g).connect(p);
    p.connect(o.bus === 'ui' ? this.ui : this.fx);
    if (o.bus !== 'ui' && (o.wet ?? 1) > 0) p.connect(this.room);
    this.voices++;
    s.onended = () => {
      this.voices--;
      p.disconnect();
    };
    s.start(now + (o.delay ?? 0), at + this.shift, dur);
  }

  /** Sustained effect loops (purr, rain). */
  loop(id: string, on: boolean, gain = 1): void {
    const c = this.ctx, v = this.index[id];
    const cur = this.loops.get(id);
    if (!on) {
      if (cur && c) {
        cur.g.gain.setTargetAtTime(0, c.currentTime, 0.3);
        cur.src.stop(c.currentTime + 1.5);
      }
      this.loops.delete(id);
      return;
    }
    if (!c || !this.sheet || !v?.length || cur) return;
    const [from, dur] = v[0]!, at = from + this.shift, src = c.createBufferSource(), g = c.createGain();
    src.buffer = this.sheet;
    src.loop = true;
    src.loopStart = at + 0.02;
    src.loopEnd = at + dur - 0.02;
    g.gain.value = 0;
    g.gain.setTargetAtTime(gain, c.currentTime, 0.4);
    src.connect(g).connect(this.fx);
    src.start(0, at + 0.02);
    this.loops.set(id, { src, g });
  }
}
