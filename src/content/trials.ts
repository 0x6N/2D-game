// One Pull: a still life, a few strokes of thread, and a single pull that has to be worth more than every number in the
// room at once. Used by the One Pull squares of the quilt and by Dame Agnes's trials.
//
// The scoring is the game's own (World.tally). Only the noise is taken out: needles do not prick, knots do not splash and
// nothing wanders. What is on the thread takes the pull; what the thread ends on takes it twice; what is not on it takes
// nothing. Nothing from the night comes in either: no patches, no borrowed needles, so a trial is the same trial for everybody.
import { World } from '../sim/world.ts';
import { Arena } from '../sim/arena.ts';
import { Thread } from '../sim/thread.ts';
import type { Enemy, EnemyDef, PropDef } from '../sim/ents.ts';
import type { Hooks } from '../sim/hooks.ts';
import type { Rng } from '../core/rng.ts';
import { frontal } from '../sim/brain.ts';
import { bigButton, reel } from './props.ts';

/** What can stand on the cloth. */
export type ThingKind =
  /** Calico. Has a number. Beat it. */
  | 'dummy'
  /** The same, under glass: a needle will not go in. A loop will go round. */
  | 'jar'
  /** The same, in a tin hat: steel, and only a Running Stitch goes through. */
  | 'tin'
  /** The same, behind a button: cannot be gone through from the front. */
  | 'guard'
  /** Things to take along. Reel and button and mushroom are buttons as far as sets go; bobbins are steel; shuttlecocks are wing. */
  | 'reel' | 'button' | 'mushroom' | 'bobbin' | 'shuttlecock'
  /** A hat pin, driven in. Lunges stop dead against it. */
  | 'post'
  /** A rip: `hp` is its strain, `n` its eyelets, `ang` how it lies. */
  | 'tear';

export interface Thing {
  kind: string;
  x: number;
  y: number;
  /** What the single pull must be worth. */
  hp?: number;
  /** Degrees, clockwise from east: which way a `guard` faces, or how a `tear` lies. */
  ang?: number;
  /** Eyelets of a tear. */
  n?: number;
}

export interface PullPuzzle {
  id: string;
  name: string;
  /** Rows of cells, 160 units each: '.' void, '#' floor. */
  mask: string[];
  start: { x: number; y: number };
  /** Dummies and props to be caught. `hp` is what the single pull must be worth. */
  things: Thing[];
  strokes: number;
  /** 0 first steps .. 4 fiendish */
  tier: number;
  hint?: string;
  /** What it teaches or turns on; for sorting, for Dame Agnes, and for tools/solve.ts. */
  about: string;
  /** Boots sewn to the spot: every lunge starts where the last one stopped. */
  still?: boolean;
  /** One way through, for when somebody asks to be shown: where each lunge starts and its heading in degrees, all at full stretch. */
  show?: readonly (readonly [x: number, y: number, deg: number])[];
}

// ------------------------------------------------------------------ the furniture

const stand = (id: string, name: string, kind: string, o: Partial<EnemyDef> = {}): EnemyDef => ({
  id, name, hp: 1, r: 16, mass: 3, speed: 0, weight: 5, contact: 0, cost: 0, loot: 0, thread: 'over', species: 'dummy',
  *brain() {
    while (true) yield;
  },
  ...({ kind } as Partial<EnemyDef>), ...o,
});

export const DUMMIES: EnemyDef[] = [
  stand('dummy', 'Dummy', 'fluff'),
  stand('jar', 'Dummy, under Glass', 'fluff', { r: 19, guard: () => 'block' }),
  stand('tin', 'Dummy in a Tin Hat', 'steel'),
  stand('guard', 'Dummy with a Button', 'fluff', { guard: (e, _w, dx, dy) => (frontal(e, dx, dy, Math.PI / 2) ? 'block' : 'ok') }),
];
const DUMMY_MAP = new Map(DUMMIES.map((d) => [d.id, d]));

const prop = (id: string, r: number, weight: number, mass: number, kind: string, o: Partial<PropDef> = {}): PropDef => ({ id, r, solid: false, fixed: false, weight, mass, ...({ kind } as Partial<PropDef>), ...o });
/** A darning mushroom. Wood, and pleased with itself. */
export const mushroom = prop('mushroom', 18, 6, 1.6, 'button');
/** A steel bobbin out of the machine. */
export const bobbin = prop('bobbin', 15, 3, 0.7, 'steel');
/** Feathers and a cork. Nobody has ever found the other one. */
export const shuttlecock = prop('shuttlecock', 15, 2, 0.3, 'wing');
/** A hat pin driven into the cloth: nothing goes through it, least of all you. */
export const hatpin = prop('hatpin', 13, 1, 1e6, 'steel', { solid: true, fixed: true, hard: true });

export const TRIAL_PROPS: Record<string, PropDef> = { reel, button: bigButton, mushroom, bobbin, shuttlecock, post: hatpin };

export const isDummy = (e: { etype: string }): e is Enemy => e.etype === 'enemy' && DUMMY_MAP.has((e as Enemy).def.id);

// ------------------------------------------------------------------ the rules of the table

const runs = (l: readonly { id: string }[]): boolean => l.some((q) => q.id === 'running');

/** Would a pull made this instant beat this dummy? The numbers on their chests turn gold by this. */
export const beaten = (w: World, e: Enemy): boolean => {
  const t = w.thread.tally;
  if (!t || t.beads < 1 || (!e.strung && !w.thread.has(e))) return false;
  if (e.def.id === 'tin' && !runs(t.patterns)) return false;
  return t.total * (w.thread.anchor()?.ent === e ? 2 : 1) >= e.hp;
};

const place = (w: World, p: PullPuzzle, pop: number): void => {
  w.enemies = w.enemies.filter((e) => !isDummy(e));
  w.props = [];
  w.tears = [];
  w.tearsShut = 0;
  w.thread = new Thread();
  // Dummies are planted: a stitch does not drag them out of place.
  w.thread.tether = () => undefined;
  for (const t of p.things) {
    if (t.kind === 'tear') {
      const q = w.addTear({ x: t.x, y: t.y, ang: ((t.ang ?? 0) * Math.PI) / 180, eyelets: t.n ?? 3, strain: t.hp ?? 40, opensAt: 0 });
      q.spawnT = Infinity;
      continue;
    }
    if (DUMMY_MAP.has(t.kind)) {
      const e = w.spawn(t.kind, t.x, t.y, { emerge: pop });
      e.hp = e.maxHp = t.hp ?? 1;
      e.face = ((t.ang ?? 90) * Math.PI) / 180;
      continue;
    }
    const d = TRIAL_PROPS[t.kind];
    if (!d) throw new Error(`${p.id}: no such thing as a "${t.kind}"`);
    w.addProp(d, t.x, t.y);
  }
};

/**
 * A room that runs itself: strokes are counted in pins, one pull is judged, and if anything is left standing it is all
 * put back. Any scene that can show a fight can show this; it is over when the world is cleared.
 *   w.n.puzzle   1, for scenes that want to know       w.n.left      strokes left
 *   w.n.tries    pulls that did not do it              w.n.verdict   1 beaten, -1 not, 0 still sewing
 */
export const puzzleWorld = (p: PullPuzzle, seed = 1): World => {
  const w = new World(new Arena(p.mask, 160), seed, DUMMY_MAP), pl = w.player;
  w.autoClear = false;
  w.tearTotal = p.things.filter((t) => t.kind === 'tear').length;
  let used = 0, pulled = false, read = 0;
  const refill = (): void => {
    pl.charges = w.n['left'] = Math.max(0, p.strokes - used);
    // Nothing gives a pin back here.
    pl.refunded = false;
    (pl as unknown as { crossRefunds: number }).crossRefunds = 99;
  };
  const judge: Hooks = {
    stats: (s) => {
      s.pins = p.strokes;
      s.pinRegen = 1e9;
      s.spool = Math.max(s.spool, p.strokes);
      s.prick = s.shove = s.impact = s.knotDamage = s.crossDamage = s.gather = s.buttonGain = 0;
      (s as unknown as { bite: number }).bite = 0;
      if (p.still) s.speed = 0;
    },
    tick: () => {
      // Cloth does not tire while somebody is thinking.
      for (const t of w.tears) (t as unknown as { openT: number }).openT = 0;
      if (pl.charges !== w.n['left']) pl.charges = w.n['left'] ?? 0;
      // A lunge that stops dead against something is still a lunge: it draws like any other.
      const th = w.thread;
      if (!th.drawing && th.strokes.length !== read) {
        read = th.strokes.length;
        th.read(w.levels);
      }
    },
    lunge: () => {
      used++;
      refill();
    },
    pierce: refill,
    lungeEnd: () => {
      // No skid: the next stroke begins exactly where this one ended.
      pl.vx = pl.vy = 0;
      refill();
    },
    pull: (_w, c) => {
      pulled = true;
      used = p.strokes;
      refill();
      const on = new Set<unknown>([...c.flights.map((f) => f.ent), ...c.still]);
      let all = true;
      for (const t of w.tears) if (!t.dead && !t.mending) all = false;
      for (const e of w.enemies) {
        if (!isDummy(e)) continue;
        const held = on.has(e) || c.anchor.ent === e, through = e.def.id !== 'tin' || c.forms.running !== undefined;
        e.n['fate'] = held && through && c.total * (c.anchor.ent === e ? 2 : 1) >= e.hp ? 1 : 0;
        e.n['deaf'] = through ? 0 : 1;
        if (!e.n['fate']) all = false;
      }
      w.n['verdict'] = all ? 1 : -1;
    },
    damage: (_w, d) => {
      const e = d.ent as Enemy;
      if (!isDummy(e)) return;
      d.pierce = true;
      // Beaten things fall at the last blow and not before; the rest are left with what you were short by.
      if (e.n['fate']) d.amount = d.src === 'cinch' ? e.hp : 0;
      else d.amount = e.n['deaf'] ? 0 : Math.min(d.amount, e.hp - 1);
    },
  };
  w.hooks = [judge];
  w.applyStats();
  pl.x = pl.px = p.start.x;
  pl.y = pl.py = p.start.y;
  pl.aim = -Math.PI / 2;
  w.n['puzzle'] = 1;
  w.n['tries'] = 0;
  w.n['verdict'] = 0;
  place(w, p, 0);
  refill();
  w.script = (function* () {
    const hold = function* (sec: number): Generator<void, void, void> {
      for (const end = w.t + sec; w.t < end; ) yield;
    };
    while (true) {
      let idle = 0;
      while (!pulled) {
        // Out of thread with nothing on it: no sense making anybody ask.
        idle = used >= p.strokes && pl.state === 'free' && !w.thread.beads.length ? idle + w.dt : 0;
        if (idle > 0.7) break;
        yield;
      }
      if (pulled) {
        while (w.cinches.length) yield;
        if (w.n['verdict'] === 1) {
          yield* hold(0.25);
          w.clear();
          return;
        }
        for (const e of w.enemies) if (isDummy(e)) e.setAnim('still');
        w.emit({ e: 'sfx', id: 'ui.no', x: pl.x, y: pl.y });
        yield* hold(1.25);
      }
      w.n['tries'] = (w.n['tries'] ?? 0) + 1;
      used = 0;
      pulled = false;
      place(w, p, 0.3);
      if (p.still) {
        pl.x = pl.px = p.start.x;
        pl.y = pl.py = p.start.y;
      }
      refill();
      w.n['verdict'] = 0;
      w.emit({ e: 'sfx', id: 'ui.page', x: pl.x, y: pl.y });
      yield;
    }
  })();
  return w;
};

// ------------------------------------------------------------------ the still lifes
//
// Numbers are not typed in here. Each thing says how many times over the pull must beat it (1, or 2 for what the thread
// had better end on), and tools/solve.ts works out what the pull can be worth and writes the table at the bottom.

const thing = (kind: ThingKind) => (x: number, y: number, hp?: number, ang?: number, n?: number): Thing => ({ kind, x, y, ...(hp === undefined ? {} : { hp }), ...(ang === undefined ? {} : { ang }), ...(n === undefined ? {} : { n }) });
/** Dummy, jar, tin hat, guard: position, times over, and which way a guard faces (0 east, 90 toward you). */
const D = (x: number, y: number, k = 1): Thing => thing('dummy')(x, y, k), J = (x: number, y: number, k = 1): Thing => thing('jar')(x, y, k), H = (x: number, y: number, k = 1): Thing => thing('tin')(x, y, k), G = (x: number, y: number, ang: number, k = 1): Thing => thing('guard')(x, y, k, ang);
/** Reel, button, mushroom, bobbin, shuttlecock, hat pin. */
const R = thing('reel'), B = thing('button'), M = thing('mushroom'), O = thing('bobbin'), F = thing('shuttlecock'), P = thing('post');
/** Tear: position, times over, how it lies, eyelets. */
const Q = (x: number, y: number, k: number, ang: number, n: number): Thing => thing('tear')(x, y, k, ang, n);
const ring = (n: number, r: number, f: (x: number, y: number, i: number, deg: number) => Thing, turn = -90, cx = 0, cy = 0): Thing[] =>
  Array.from({ length: n }, (_, i) => {
    const deg = turn + (i * 360) / n, a = (deg * Math.PI) / 180;
    return f(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), i, Math.round(deg));
  });

export const LAYOUTS_1P: PullPuzzle[] = [
  // ---- 0: first steps
  { id: 'how-do-you-do', name: 'How Do You Do', tier: 0, strokes: 1, about: 'plain, lining up', hint: 'Walking is free.', mask: ['####', '####'], start: { x: 0, y: 100 }, things: [D(-64, -34), D(64, -34)] },
  { id: 'threes-a-crowd', name: 'Three\'s a Crowd', tier: 0, strokes: 2, about: 'plain, one thread', hint: 'Everything on the thread counts for everything else on it.', mask: ['####', '####', '####'], start: { x: 0, y: 160 }, things: [D(-120, -70), D(50, -90), D(110, 70)] },
  { id: 'last-word', name: 'The Last Word', tier: 0, strokes: 2, about: 'plain, anchor', hint: 'Whatever you finish on takes it twice.', mask: ['####', '####', '####'], start: { x: 0, y: 190 }, things: [D(-130, -70), D(110, -100), D(10, 50, 2)] },
  { id: 'bring-a-bottle', name: 'Bring a Bottle', tier: 0, strokes: 1, about: 'plain, weight', hint: 'Buttons are heavy. Heavy is good.', mask: ['####', '####'], start: { x: 0, y: 100 }, things: [D(-72, -30, 2), B(72, -30)] },
  { id: 'in-the-way', name: 'In the Way', tier: 0, strokes: 2, about: 'plain, hat pins', hint: 'Hat pins do not move. You do.', mask: ['#####', '#####'], start: { x: 0, y: 100 }, things: [D(-190, -40), D(-80, -40), P(20, -40), D(120, -40)] },
  { id: 'mind-the-gap', name: 'Mind the Gap', tier: 0, strokes: 1, about: 'plain, leaping', hint: 'You may leap a hole. You may not land in one.', mask: ['##.##', '##.##'], start: { x: -200, y: 90 }, things: [D(-118, -40), D(118, -40)] },
  { id: 'round-the-back', name: 'Round the Back', tier: 0, strokes: 1, about: 'plain, guards', hint: 'It is only brave from the front.', mask: ['###', '###', '###'], start: { x: 0, y: 190 }, things: [G(0, -60, 90), D(0, 50)] },
  { id: 'under-glass', name: 'Under Glass', tier: 0, strokes: 4, about: 'plain, loops', hint: 'Not through. Round.', mask: ['####', '####', '####'], start: { x: 0, y: 190 }, things: [J(0, -10)] },
  { id: 'the-queue', name: 'The Queue', tier: 0, strokes: 1, about: 'running, tin', hint: 'Three in one lunge is a Running Stitch. It goes through tin.', mask: ['####', '####'], start: { x: 0, y: 100 }, things: [D(-88, -20), H(0, -38), D(88, -14)] },
  { id: 'wallflowers', name: 'Wallflowers', tier: 0, strokes: 1, about: 'running, guards', hint: 'There is just room behind them.', mask: ['####', '####'], start: { x: 0, y: 100 }, things: [G(-84, -118, 90), G(0, -110, 90), G(84, -102, 90)] },
  // ---- 1: the figures, one at a time
  { id: 'bus-stop', name: 'Bus Stop', tier: 1, strokes: 2, about: 'running', hint: 'Four in a lunge beats three.', mask: ['####', '####', '####'], start: { x: 0, y: 190 }, things: [D(-115, -30), D(-38, -56), D(42, -34), D(118, -60), D(20, 90)] },
  { id: 'kiss', name: 'Kiss', tier: 1, strokes: 2, about: 'cross', hint: 'Two lunges that cross.', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: [D(-80, -90), D(80, -90), D(-80, 60), D(80, 60)] },
  { id: 'banisters', name: 'Banisters', tier: 1, strokes: 4, about: 'zigzag', hint: 'Left, right, left. Sharply.', mask: ['######'], start: { x: -420, y: 0 }, things: [D(-300, 44), D(-150, -44), D(0, 44), D(150, -44), D(300, 44)] },
  { id: 'frost', name: 'Frost on the Glass', tier: 1, strokes: 3, about: 'snowflake', hint: 'Three lunges, and each of them crosses the other two.', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: ring(6, 92, (x, y) => D(x, y), 0) },
  { id: 'noughts', name: 'Noughts and Crosses', tier: 1, strokes: 4, about: 'basket', hint: 'Two one way, two across.', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: [D(-42, -110), D(42, -110), D(110, -42), D(110, 42), D(42, 110), D(-42, 110), D(-110, 42), D(-110, -42)] },
  { id: 'five-points', name: 'Five Points', tier: 1, strokes: 5, about: 'star', hint: 'You drew these in the margins at school.', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: [...ring(5, 130, (x, y) => D(x, y)), ...ring(5, 52, (x, y) => D(x, y), 90)] },
  { id: 'odd-man-out', name: 'Odd Man Out', tier: 1, strokes: 2, about: 'top1, matched', hint: 'Four or more of one stuff, and room for one stranger.', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: [D(-100, -80), D(-10, -100), D(-84, 60), D(40, 76), F(96, -60), F(-160, 0), O(120, 30)] },
  { id: 'one-of-everything', name: 'One of Everything', tier: 1, strokes: 2, about: 'sampler, anchor', hint: 'Calico, steel, feather, button.', mask: ['#####', '#####', '#####'], start: { x: 0, y: 200 }, things: [D(0, 60, 2), B(-150, -80), B(-60, -110), O(80, -80), F(170, -40), R(190, 90)] },
  { id: 'cucumber-frame', name: 'Cucumber Frame', tier: 1, strokes: 4, about: 'plain, loops', hint: 'The thread follows you when you walk. Loops may be as big as you like.', mask: ['#####', '#####', '#####'], start: { x: 0, y: 200 }, things: [J(-39, -39), J(39, -39), J(-39, 39), J(39, 39)] },
  { id: 'once-more', name: 'Once More with Feeling', tier: 1, strokes: 2, about: 'running, anchor', hint: 'Going through a thing twice counts once, but you may still finish on it.', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: [D(-90, -60), D(-10, -50, 2), D(72, -58), D(-20, 80)] },
  { id: 'upstaged', name: 'Upstaged', tier: 1, strokes: 2, about: 'top1, anchor, reels', hint: 'If a lunge goes through a reel, the thread ends on the reel.', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: [D(-120, -60), D(0, -40, 2), R(110, -20), D(-40, 80)] },
  // ---- 2: two things at once
  { id: 'sardines', name: 'Sardines', tier: 1, strokes: 2, about: 'running', hint: 'Seven in a lunge is as good as it gets.', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: [-90, -54, -18, 18, 54, 90].flatMap((x, i) => [D(x, -46 + (i % 2) * 9), D(x + 8, 30 + (i % 2) * 9)]) },
  { id: 'garden-gate', name: 'Garden Gate', tier: 2, strokes: 4, about: 'top1, loops, anchor', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: [J(0, -10), D(-110, -90), D(110, -90), D(0, 110, 2)] },
  { id: 'darning', name: 'Darning', tier: 2, strokes: 5, about: 'top2, whipstitch', hint: 'Every eyelet, five on the thread, and finish on the hole.', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: [Q(0, 0, 2.4, 0, 3), D(-74, -104), D(0, -118), D(74, -104), D(-60, 104), D(60, 104)] },
  { id: 'elephant', name: 'The Elephant in the Room', tier: 2, strokes: 4, about: 'top1, anchor', mask: ['#####', '#####', '#####'], start: { x: 0, y: 200 }, things: [...ring(6, 104, (x, y) => D(x, y), 0), D(0, 0, 2)] },
  { id: 'musical-chairs', name: 'Musical Chairs', tier: 2, strokes: 4, about: 'top1, guards', mask: ['####', '####', '####'], start: { x: 0, y: 0 }, things: ring(5, 100, (x, y, _i, deg) => G(x, y, deg)) },
  { id: 'left-luggage', name: 'Left Luggage', tier: 2, strokes: 3, about: 'sampler, anchor', mask: ['#####', '#####', '#####'], start: { x: 0, y: 200 }, things: [D(0, -100, 2), P(-60, -100), P(60, -100), B(-180, 0), M(-90, 60), R(100, 30), O(190, 70), F(200, -90)] },
  { id: 'not-in-front', name: 'Not in Front of the Guests', tier: 2, strokes: 3, about: 'top1, guards, anchor', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: [G(-90, -30, 0), G(90, -30, 180), D(0, -110), D(0, 60, 2)] },
  { id: 'good-chairs', name: 'The Good Chairs', tier: 2, strokes: 3, about: 'running, tin, anchor', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: [H(-120, 40), H(120, 40), D(-60, -60), D(60, -60), D(0, -110), D(0, 20, 2)] },
  { id: 'duck-pond', name: 'Duck Pond', tier: 2, strokes: 3, about: 'top1, leaping', mask: ['###', '#.#', '###'], start: { x: 0, y: 200 }, things: [D(-118, -20), D(118, 24), D(-20, 116), D(24, -116), D(-112, 96), D(100, -104)] },
  { id: 'stepping-stones', name: 'Stepping Stones', tier: 2, strokes: 4, about: 'zigzag, leaping', mask: ['....#', '..#.#', '..#.#', '#.#..', '#.#..'], start: { x: -320, y: 250 }, things: [D(-264, 128), D(-58, 104), D(14, 60), D(6, -96), D(58, -176), D(262, -196), D(322, -250), D(318, -350)] },
  { id: 'revolving-door', name: 'Revolving Door', tier: 3, strokes: 5, about: 'top1, guards', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: [...ring(5, 116, (x, y, _i, deg) => G(x, y, deg + 90)), D(0, 0)] },
  { id: 'hopscotch', name: 'Hopscotch', tier: 2, strokes: 4, still: true, about: 'zigzag', hint: 'Both boots are sewn down. Lunges only.', mask: ['#####', '#####', '#####'], start: { x: -370, y: 90 }, things: [D(-284, 14), D(-192, -52), D(-98, 14), D(82, 14), D(174, -52), D(266, 14)] },
  // ---- 3: several
  { id: 'nothing-fancy', name: 'Nothing Fancy', tier: 3, strokes: 3, about: 'running, tin', hint: 'Tin is only ever impressed by a Running Stitch. Do not show it anything cleverer.', mask: ['#####', '#####', '#####'], start: { x: 0, y: 200 }, things: [H(-80, -80), H(0, -90), H(80, -80), D(-90, 10), D(0, 0), D(90, 10), H(0, 90, 2)] },
  { id: 'save-some', name: 'Save Some for Later', tier: 3, strokes: 5, about: 'star', hint: 'A lunge that goes through nothing new draws nothing.', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: ring(5, 140, (x, y) => D(x, y)) },
  { id: 'last-biscuit', name: 'The Last Biscuit', tier: 3, strokes: 3, about: 'top1, reels, anchor', hint: 'Everybody can see it. Nobody can get at it without touching a reel.', mask: ['#####', '#####', '#####'], start: { x: 0, y: 200 }, things: [D(0, -20, 2), ...ring(6, 106, (x, y) => R(x, y), -60, 0, -20), D(-190, 40), D(190, 40), D(0, 150)] },
  { id: 'cats-cradle', name: 'Cat\'s Cradle', tier: 4, strokes: 5, about: 'top1', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: [-92, -46, 0, 46, 92].flatMap((y) => [D(-104, y), D(104, y)]) },
  { id: 'bakers-dozen', name: 'Baker\'s Dozen', tier: 3, strokes: 3, about: 'top1, loops', mask: ['#####', '#####', '#####'], start: { x: 0, y: 200 }, things: [D(-74, -74), D(-24, -82), D(30, -70), D(80, -76), D(-86, -24), D(-34, -30), D(20, -18), D(72, -22), D(-68, 30), D(-14, 34), D(40, 28), D(88, 36), D(6, 84)] },
  { id: 'croquet', name: 'Croquet', tier: 3, strokes: 3, about: 'top1, hat pins', mask: ['#####', '#####', '#####'], start: { x: 0, y: 200 }, things: [B(-150, -110), B(150, -110), B(0, 130), D(-96, -56), D(96, -56), D(0, 60), D(0, -30, 2), P(-76, -96), P(-128, -40), P(76, -96), P(128, -40), P(-37, 96), P(37, 96)] },
  { id: 'seating-plan', name: 'The Seating Plan', tier: 3, strokes: 4, about: 'sampler', mask: ['#####', '#####', '#####'], start: { x: 0, y: 200 }, things: [...ring(8, 112, (x, y, i) => ([D, O, D, F, D, B, D, M] as ((x: number, y: number) => Thing)[])[i]!(x, y)), D(0, 0, 2)] },
  { id: 'sheepdog', name: 'Sheepdog', tier: 3, strokes: 3, about: 'top1, loops', mask: ['#####', '#####', '#####'], start: { x: 0, y: 200 }, things: [D(-60, -60), D(10, -80), D(76, -50), D(-90, 0), D(-20, -10), D(50, 14), D(110, 10), D(-50, 60), D(20, 74)] },
  { id: 'the-plough', name: 'The Plough', tier: 3, strokes: 3, about: 'top1', mask: ['######', '######', '######'], start: { x: 0, y: 200 }, things: [D(-300, -90), D(-190, -70), D(-90, -30), D(20, -10), D(50, 90), D(210, 70), D(200, -40)] },
  // ---- 4: fiendish
  { id: 'fairy-on-top', name: 'Fairy on Top', tier: 4, strokes: 5, about: 'star, loops, anchor', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: [...ring(5, 152, (x, y, i) => D(x, y, i === 0 ? 2 : 1), -90, 0, 8), J(0, 8)] },
  { id: 'grandmother', name: 'Grandmother\'s Footsteps', tier: 3, strokes: 4, about: 'top1, guards', hint: 'They are all looking at you.', mask: ['####', '####', '####'], start: { x: 0, y: 200 }, things: [...ring(5, 134, (x, y) => G(x, y, 90)), G(0, 52, 90)] },
  { id: 'invisible-mending', name: 'Invisible Mending', tier: 4, strokes: 5, about: 'top1, whipstitch', hint: 'There is a figure that fits a hole this size exactly.', mask: ['####', '####', '####'], start: { x: 0, y: 210 }, things: [Q(0, 6, 2.4, 0, 4), ...ring(5, 134, (x, y) => D(x, y), -90, 0, 6), D(-44, 40), D(44, 40)] },
  { id: 'not-even-agnes', name: 'Not Even Agnes', tier: 4, strokes: 5, about: 'top1, whipstitch', hint: 'Sixty years, and she has never managed this one.', mask: ['####', '####', '####'], start: { x: 0, y: 210 }, things: [Q(0, 6, 2.4, 0, 4), ...ring(5, 130, (x, y, i) => (i === 0 ? D(x, y) : G(x, y, i * 72)), -90, 0, 6), D(0, 62)] },
];
void [J, H, G, R, B, M, O, F, P, Q, ring];

/** Written by `tools/solve.ts write`: what the pull must be worth, and one way of getting there. Do not edit by hand. */
// <solved>
const SOLVED: Record<string, { n: number; show: readonly (readonly [number, number, number])[] }> = {
  'how-do-you-do': { n: 13, show: [[-78, -34, -0.1]] },
  'threes-a-crowd': { n: 22, show: [[107, -90, 169.7], [-130, -62, 29]] },
  'last-word': { n: 22, show: [[167, -125, 172.1], [-177, -124, 43.5]] },
  'bring-a-bottle': { n: 18, show: [[-98, -30, 1.1]] },
  'in-the-way': { n: 22, show: [[-188, -57, 14.2], [144, -68, 157.3]] },
  'mind-the-gap': { n: 13, show: [[-134, -44, -1.5]] },
  'round-the-back': { n: 13, show: [[3, -94, 88.9]] },
  'under-glass': { n: 3, show: [[-115, -21, 102.9], [138, -148, 300.8], [-202, 5, -4.6]] },
  'the-queue': { n: 36, show: [[122, -31, 176.7]] },
  'wallflowers': { n: 36, show: [[-105, -121, 5.1]] },
  'bus-stop': { n: 115, show: [[130, -51, 177.9], [-134, -23, 36.1]] },
  'kiss': { n: 75, show: [[-116, 84, 316.3], [-92, -100, 40.7]] },
  'banisters': { n: 135, show: [[156, -64, 72.3], [-333, 42, 334.1], [121, -61, 33.3], [-28, 51, 335.9]] },
  'frost': { n: 210, show: [[-45, -88, 62.7], [-73, 126, -61.2], [119, 2, 181]] },
  'noughts': { n: 370, show: [[-82, -129, 400.6], [83, -142, 138.3], [-114, -50, 404.3], [145, -50, 499.4]] },
  'five-points': { n: 700, show: [[83, -46, 125], [-72, 132, 286.1], [166, -8, 560.5], [84, 114, -103.8], [-149, -60, 749.2]] },
  'odd-man-out': { n: 90, show: [[130, 41, 171], [-147, -66, -9.9]] },
  'one-of-everything': { n: 130, show: [[184, -45, 194], [27, 64, -140.7]] },
  'cucumber-frame': { n: 28, show: [[87, 192, 218.6], [157, 88, 244.4], [-205, 63, 10.3]] },
  'once-more': { n: 70, show: [[-106, -80, 8.8], [-5, 94, -90.8]] },
  'upstaged': { n: 50, show: [[-112, -52, 11.1], [-59, 120, -72.7]] },
  'sardines': { n: 600, show: [[-286, -51, 1.8], [-172, 6, 8.8]] },
  'garden-gate': { n: 95, show: [[144, 113, 255.8], [-98, -83, 0.9], [-83, 130, 226.2], [126, -126, 118.5]] },
  'darning': { n: 175, show: [[24, 118, 246.2], [-75, 109, -43], [-19, -143, 431], [-137, -29, -21.9], [53, 128, 227.4]] },
  'elephant': { n: 300, show: [[-64, -100, 746.9], [147, -49, 143.2], [71, -133, 500.7], [62, 89, 226.7]] },
  'musical-chairs': { n: 140, show: [[34, -36, 74.7], [127, -98, 183.6], [-49, 176, 302.8], [114, 61, 203.5]] },
  'left-luggage': { n: 150, show: [[225, -102, 134.1], [-219, -32, 34.2], [212, 70, -139.8]] },
  'not-in-front': { n: 110, show: [[87, -23, 159.7], [10, -121, 89.9], [-101, -61, 44.6]] },
  'good-chairs': { n: 95, show: [[131, -147, 135.2], [-146, 59, -50.5], [220, 43, 184.8]] },
  'duck-pond': { n: 160, show: [[119, 32, 164], [19, -125, 101.4], [113, -114, 158.3]] },
  'stepping-stones': { n: 310, show: [[-285, 128, -7.4], [-12, -128, 82.7], [41, -191, 1], [328, -346, 101.5]] },
  'revolving-door': { n: 330, show: [[97, -49, 123.8], [-124, 69, -37], [95, 113, -173.2], [-62, 208, -98.7], [-18, -111, 56.6]] },
  'hopscotch': { n: 185, show: [[-370, 90, 320.4], [-167, -78, 53.4], [-26, 111, 316.9], [189, -89, 42.6]] },
  'nothing-fancy': { n: 115, show: [[-96, -70, -7.9], [101, -6, 177.7], [-132, 1, 37.2]] },
  'save-some': { n: 260, show: [[3, -179, 99.7], [-163, -67, 27.4], [64, -28, 138.5], [-81, -24, 353.4], [-20, -89, 60.3]] },
  'last-biscuit': { n: 135, show: [[-214, 82, 311.5], [-30, 168, -55.5], [239, 80, -157.7]] },
  'cats-cradle': { n: 700, show: [[91, 109, -90.3], [164, -58, 179.3], [-118, 110, -22.2], [98, 136, 213], [-101, -207, 87.7]] },
  'bakers-dozen': { n: 675, show: [[-104, -71, 390], [115, -106, 515.6], [26, 136, 255.8]] },
  'croquet': { n: 190, show: [[127, -97, 136.3], [89, 67, 216.2], [1, 190, -86.9]] },
  'seating-plan': { n: 370, show: [[-69, 66, -18.5], [47, -150, 136.1], [95, -94, 113.5], [107, 91, 220.8]] },
  'sheepdog': { n: 390, show: [[-128, 10, 357.8], [36, -157, 108.8], [41, 91, 236]] },
  'the-plough': { n: 210, show: [[-36, -22, -165.6], [-10, -17, 23.4], [19, 89, -37.8]] },
  'fairy-on-top': { n: 190, show: [[-245, -97, 33], [70, 198, 287.1], [-94, -141, 90.1], [-188, -3, -33.4]] },
  'grandmother': { n: 230, show: [[74, -43, 131.3], [5, -147, 74.7], [150, -41, 146.7], [-147, -70, 49.9]] },
  'invisible-mending': { n: 410, show: [[122, 163, 235.8], [-157, -56, 21.2], [3, 141, 303], [87, 138, 218.5], [-87, 100, -71]] },
  'not-even-agnes': { n: 330, show: [[48, 144, 225.2], [-140, -51, 3.4], [151, -35, 144.9], [-54, 109, -76.5], [29, -113, 80.3]] },
};
// </solved>

const numbered = (p: PullPuzzle): PullPuzzle => {
  const s = SOLVED[p.id], n = s?.n ?? 10;
  return { ...p, show: s?.show, things: p.things.map((t) => (t.hp === undefined ? t : { ...t, hp: Math.round(t.hp * n) })) };
};
export const PUZZLES: PullPuzzle[] = LAYOUTS_1P.map(numbered);

// ------------------------------------------------------------------ handing them out

/** One the player has not met, near the right difficulty; falls back to old friends. */
export const pickPuzzle = (rng: Rng, tier: number, done: readonly string[] = []): PullPuzzle => {
  for (const spread of [0, 1, 2, 4]) {
    const pool = PUZZLES.filter((p) => Math.abs(p.tier - tier) <= spread && !done.includes(p.id));
    if (pool.length) return rng.pick(pool);
  }
  return rng.pick(PUZZLES);
};
export const puzzleById = (id: string): PullPuzzle | undefined => PUZZLES.find((p) => p.id === id);
