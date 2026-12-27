import type { Brain, Ent } from './types.ts';
import type { World } from './world.ts';
import type { Material, ShapeId } from './patterns.ts';

export type Guard = 'ok' | 'block' | 'hurt';

/** Everything a content author needs to describe a creature. See docs/CONTENT.md. */
export interface EnemyDef {
  id: string;
  name: string;
  /**
   * What its label says the first time you ever meet one, and in Inch's book: one dry line of at most
   * 64 characters, about what it does to your thread or what to do about it. "Climbs your thread. Do not dawdle."
   */
  about?: string;
  hp: number;
  /** How far it reaches up from where it stands, for the camera. Bosses only; guessed from `r` otherwise. */
  tall?: number;
  r: number;
  mass: number;
  speed: number;
  /** Bead value when strung. */
  weight: number;
  /** Damage on touch. 0 = harmless to touch. */
  contact: number;
  /** Director budget cost. */
  cost: number;
  /** Buttons dropped on death. */
  loot: number;
  /** Bosses and elites resist being reeled and cannot be sewn into a tear. */
  rank?: 'fray' | 'elite' | 'boss';
  /** Defaults to id. */
  species?: string;
  /** What it is made of, for sets. Defaults to 'wing' for fliers, otherwise 'fluff'. */
  kind?: Material;
  flying?: boolean;
  fixed?: boolean;
  /** Has begun to watch the needle: from the middle of the quilt up it hops out of the way of it, once. See World.startle. False: never does, whatever else is going on. */
  wary?: boolean;
  /** Has never hurt anybody, whatever it costs to put in a square. */
  harmless?: boolean;
  /** Flat reduction of every hit. Running Stitch ignores it. */
  armor?: number;
  /**
   * What happens when it blunders into a laid thread. 'catch' (default): it is snagged and joins the
   * thread. 'over': passes over (fliers, heavies). 'break': tears through, losing that stroke and all before it.
   */
  thread?: 'catch' | 'over' | 'break';
  brain: (e: Enemy, w: World) => Brain;
  /** Asked when a needle comes in along (dx,dy). Default: always pierceable. */
  guard?: (e: Enemy, w: World, dx: number, dy: number) => Guard;
  onStrung?: (e: Enemy, w: World) => void;
  /** Called every tick while it hangs on the thread, with how long it has been there. Live beads: scissors cut, fuses burn. */
  onHeld?: (e: Enemy, w: World, held: number, dt: number) => void;
  /** This creature was reeled into something. */
  onLand?: (e: Enemy, w: World, into: Ent, power: number) => void;
  onHurt?: (e: Enemy, w: World, amount: number) => void;
  onDeath?: (e: Enemy, w: World) => void;
  onTick?: (e: Enemy, w: World, dt: number) => void;
}

export class Enemy implements Ent {
  readonly etype = 'enemy' as const;
  x = 0;
  y = 0;
  px = 0;
  py = 0;
  /** Steering velocity, set by the brain. */
  vx = 0;
  vy = 0;
  /** Knockback velocity, decays. */
  kx = 0;
  ky = 0;
  r: number;
  mass: number;
  weight: number;
  species: string;
  fixed: boolean;
  dead = false;
  strung = 0;
  yank = 0;

  hp: number;
  maxHp: number;
  /** Animation state name chosen by the brain. */
  anim = 'idle';
  animT = 0;
  /** Facing angle; sprites flip on its sign. */
  face = 0;
  age = 0;
  /** Seconds left of emerging from a tear: harmless and invulnerable to nothing but being strung. */
  emerge = 0;
  stun = 0;
  flash = 0;
  burn = 0;
  burnTick = 0;
  chill = 0;
  shock = 0;
  /** Contact and pierce are disabled while hidden (burrowed, off-stage...). */
  hidden = false;
  /** Set by brains for guarded states. */
  guarding = false;
  spiky = false;
  /** Id of the tear that spawned this, or 0. */
  tear = 0;
  elite = false;
  invuln = 0;
  armor = 0;
  /** Scratch space for brains and renderers. */
  n: Record<string, number> = {};
  brain: Brain | null = null;
  scale = 1;
  /** Being thrown into the room by a tear: harmless, already stringable. */
  toss: { x0: number; y0: number; x1: number; y1: number; dur: number; /** Off its own bat, and not far. */ hop?: boolean } | null = null;
  /** Drops nothing: it is only here because a tear was left open. */
  poor = false;

  constructor(readonly id: number, readonly def: EnemyDef) {
    this.r = def.r;
    this.mass = def.mass;
    this.weight = def.weight;
    this.species = def.species ?? def.id;
    this.fixed = def.fixed ?? false;
    this.hp = this.maxHp = def.hp;
    this.armor = def.armor ?? 0;
  }

  get boss(): boolean {
    return this.def.rank === 'boss';
  }
  get tough(): boolean {
    return this.elite || this.def.rank === 'elite' || this.def.rank === 'boss';
  }

  setAnim(a: string): void {
    if (this.anim !== a) {
      this.anim = a;
      this.animT = 0;
    }
  }
}

export interface ShotOpts {
  kind?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r?: number;
  dmg?: number;
  life?: number;
  weight?: number;
  owner?: number;
  /** Heavy shots cannot be strung. */
  solid?: boolean;
  tick?: (s: Shot, w: World, dt: number) => void;
  onEnd?: (s: Shot, w: World) => void;
}

export class Shot implements Ent {
  readonly etype = 'shot' as const;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  r: number;
  mass = 0.2;
  weight: number;
  species: string;
  fixed = false;
  dead = false;
  strung = 0;
  yank = 0;
  kind: string;
  dmg: number;
  life: number;
  age = 0;
  owner: number;
  /** Whose doing it is. */
  from: Enemy | null = null;
  solid: boolean;
  spin: number;
  n: Record<string, number> = {};
  tick: ShotOpts['tick'];
  onEnd: ShotOpts['onEnd'];

  constructor(readonly id: number, o: ShotOpts) {
    this.x = this.px = o.x;
    this.y = this.py = o.y;
    this.vx = o.vx;
    this.vy = o.vy;
    this.r = o.r ?? 7;
    this.kind = o.kind ?? 'pin';
    this.species = `shot:${this.kind}`;
    this.dmg = o.dmg ?? 1;
    this.life = o.life ?? 6;
    this.weight = o.weight ?? 1;
    this.owner = o.owner ?? 0;
    this.solid = o.solid ?? false;
    this.spin = Math.atan2(o.vy, o.vx);
    this.tick = o.tick;
    this.onEnd = o.onEnd;
  }
}

export interface PropDef {
  id: string;
  /** Furniture that does something: its label for a first meeting. Leave both out for plain scenery. */
  name?: string;
  about?: string;
  /** What this square is about: introduced before anybody else in it. */
  lead?: true;
  r: number;
  /** Blocks walking. */
  solid: boolean;
  fixed: boolean;
  weight: number;
  mass: number;
  /** What it is made of, for sets. Defaults to 'button'. */
  kind?: Material;
  /** A pearl-headed pin: bends the thread and gives a lunge back, but is not a body. */
  pin?: boolean;
  /** Hits it can take before breaking; 0 = indestructible. */
  hp?: number;
  /** Cannot be pierced at all: lunges stop against it. */
  hard?: boolean;
  onPierce?: (p: Prop, w: World) => void;
  onLand?: (p: Prop, w: World, into: Ent, power: number) => void;
  /** Something was reeled into this prop. */
  onStruck?: (p: Prop, w: World, by: Ent, power: number) => void;
  onBreak?: (p: Prop, w: World) => void;
  onTick?: (p: Prop, w: World, dt: number) => void;
}

export class Prop implements Ent {
  readonly etype = 'prop' as const;
  px: number;
  py: number;
  vx = 0;
  vy = 0;
  r: number;
  mass: number;
  weight: number;
  species: string;
  fixed: boolean;
  dead = false;
  strung = 0;
  yank = 0;
  hp: number;
  wobble = 0;
  wobbleA = 0;
  age = 0;
  n: Record<string, number> = {};

  constructor(readonly id: number, readonly def: PropDef, public x: number, public y: number) {
    this.px = x;
    this.py = y;
    this.r = def.r;
    this.mass = def.mass;
    this.weight = def.weight;
    this.species = `prop:${def.id}`;
    this.fixed = def.fixed;
    this.hp = def.hp ?? 0;
  }
}

export interface TearOpts {
  x: number;
  y: number;
  ang: number;
  /** Number of eyelet pairs along it. */
  eyelets: number;
  /** How strong a pull it takes to close. */
  strain?: number;
  /** Seconds before it rips open. */
  opensAt?: number;
  /** Comes out in a rush as it opens. Prefix '*' for an elite. */
  burst?: string[];
  /** Spawn list, cycled through afterwards. */
  brood?: string[];
  /** Seconds between breaths. */
  every?: number;
  /** Max creatures alive from this tear at once. */
  cap?: number;
  first?: number;
  /** How many come out in one breath after the first. */
  gust?: number;
  /** Wants closing with this figure: half as much again if you do. */
  swatch?: ShapeId | null;
  /** And feels only this much of anything else: 1 if it is not left out. */
  stubborn?: number;
}

export const EYELET_GAP = 46;

/** A rip in the cloth. Lunge across it near each eyelet to lace it, then pull it shut. */
export class Tear implements Ent {
  readonly etype = 'tear' as const;
  /** How fast it pulls itself open again between two pulls: 1 is ordinary cloth, 0 is none. */
  knits = 1;
  x: number;
  y: number;
  px: number;
  py: number;
  vx = 0;
  vy = 0;
  r = 14;
  mass = 1e6;
  weight = 1;
  species = 'tear';
  fixed = true;
  dead = false;
  strung = 0;
  yank = 0;
  ang: number;
  len: number;
  /** One entry per eyelet: 0 open, 1 laced by the live thread. */
  eyelets: number[];
  strain: number;
  maxStrain: number;
  /** Flash timer when struck by a pull that did not close it. */
  flash = 0;
  open = false;
  /** 0..1 opening animation; drops back to 0 when mended. */
  gape = 0;
  age = 0;
  opensAt: number;
  burst: string[];
  brood: string[];
  every: number;
  cap: number;
  first: number;
  spawnT: number;
  spawned = 0;
  gust: number;
  swatch: ShapeId | null;
  /** How much it feels of anything but the figure it asks for: 1, unless it is the stubborn kind. */
  stubborn: number;
  /** Seconds since it ripped open. */
  openT = 0;
  /** Pulls that have ended on it. */
  tugs = 0;
  /** An elite tied to this tear by a cord: while it is loose, nothing you do here holds. */
  warden: Enemy | null = null;
  /** Last figure it threw its brood in. */
  dealt = '';
  /** Drawing breath: seconds until it bursts (0 when it is not), and what it will throw. */
  swell = 0;
  held: string[] = [];
  mending = false;
  /** True while the live thread would close it. */
  ready = false;

  constructor(readonly id: number, o: TearOpts) {
    this.x = this.px = o.x;
    this.y = this.py = o.y;
    this.ang = o.ang;
    this.eyelets = new Array<number>(o.eyelets).fill(0);
    this.len = o.eyelets * EYELET_GAP + 24;
    this.strain = this.maxStrain = o.strain ?? 40;
    this.opensAt = o.opensAt ?? 0.4;
    this.burst = [...(o.burst ?? [])];
    this.brood = o.brood ?? [];
    this.every = o.every ?? 4;
    this.cap = o.cap ?? 4;
    this.first = o.first ?? 0.5;
    this.gust = o.gust ?? 4;
    this.swatch = o.swatch ?? null;
    this.stubborn = o.stubborn ?? 1;
    this.spawnT = this.burst.length ? 0.3 : this.first;
  }

  get dx(): number {
    return Math.cos(this.ang);
  }
  get dy(): number {
    return Math.sin(this.ang);
  }
  eyeletPos(i: number): { x: number; y: number } {
    const u = (i - (this.eyelets.length - 1) / 2) * EYELET_GAP;
    return { x: this.x + this.dx * u, y: this.y + this.dy * u };
  }
  /** Its strain once patience has run out: from 25 seconds the cloth itself starts to give, until almost anything will shut it. */
  get full(): number {
    return this.maxStrain * Math.max(0.03, 1 - 0.02 * Math.max(0, this.openT - 25));
  }
  /** What every pull loses to springing back. */
  spring(bite: number): number {
    return Math.round(this.full * bite);
  }
  /** The number a pull has to beat. */
  need(bite: number): number {
    return Math.ceil(this.strain + this.spring(bite));
  }
  /** Eyelets not yet laced by the live thread. */
  get left(): number {
    let n = 0;
    for (const e of this.eyelets) if (e === 0) n++;
    return n;
  }
}
