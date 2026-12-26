// One night from dusk to whatever ends it: map, room, map, seam, map...
import type { App } from './app.ts';
import { MapScene } from './scenes/map.ts';
import { RoomScene, type RoomResult } from './scenes/room.ts';
import { ENEMIES, GARDEN_ROOMS, PATCHES } from '../content/index.ts';
import { PROPS } from '../content/props.ts';
import { GARDEN_FLOOR } from '../art/floors.ts';
import { DEFAULT_MOOD } from '../gfx/renderer.ts';
import { crossSeam, difficulty, mendSquare, newRun, patchSource } from '../run/run.ts';
import { activePatches, equip } from '../run/build.ts';
import { buildWorld, makeRoom } from '../run/rooms.ts';
import { idx } from '../run/quilt.ts';
import type { RunState, Square } from '../run/types.ts';
import { saveJson, store } from './settings.ts';

const BANDS = ['The Garden', 'The Harbour', 'The Theatre', 'The Kitchen'];
const BOSSES = ['Because I said so', 'You\'ll catch your death', 'After all I\'ve done for you', 'Then go'];

export class Night {
  readonly run: RunState;
  onOver: (run: RunState) => void = () => undefined;
  onPause: () => void = () => undefined;

  constructor(private readonly app: App, seed: number, run?: RunState) {
    this.run = run ?? newRun({ seed, night: 1 }, { patch: patchSource(PATCHES), memory: () => 'm', rule: () => '' });
    app.run = this.run;
  }

  save(): void {
    if (this.run.over) store.del('run');
    else saveJson('run', this.run);
  }

  map(fresh?: number): void {
    this.save();
    if (this.run.over) {
      this.onOver(this.run);
      return;
    }
    this.app.go(() => new MapScene(this.app, this.run, {
      patches: PATCHES, icons: () => null, bandNames: BANDS, bossNames: BOSSES, memory: () => 'The kettle that sang in B flat.', fresh,
      onPause: () => this.onPause(),
      onGo: (p) => {
        if (p.kind === 'seam') {
          crossSeam(this.run);
          this.map();
        } else this.enter(p.q);
      },
    }));
  }

  private enter(q: Square): void {
    const run = this.run;
    if (q.type === 'tea' || q.type === 'stall' || q.type === 'keepsake') {
      if (q.type === 'tea') run.hp = Math.min(6, run.hp + 3);
      mendSquare(run, q, false);
      this.map(idx(q.c, q.r));
      return;
    }
    const spec = makeRoom(q.seed, q.type, difficulty(run), GARDEN_ROOMS, q.rule);
    const w = buildWorld(spec, ENEMIES, PROPS);
    w.player.hp = run.hp;
    equip(w, activePatches(run, PATCHES));
    const bank = (r: RoomResult): void => {
      run.hp = r.world.player.hp;
      run.buttons += r.world.n['buttons'] ?? 0;
      run.stats.time += r.time;
    };
    this.app.go(() => new RoomScene(this.app, w, {
      palette: GARDEN_FLOOR, mood: { ...DEFAULT_MOOD }, seed: q.seed & 0xffff, buttons: run.buttons, caption: 'The kettle that sang in *B flat*.',
      onPause: () => this.onPause(),
      onClear: (r) => {
        bank(r);
        q.stitch = r.stitch;
        mendSquare(run, q, r.time < spec.par);
        this.map(idx(q.c, q.r));
      },
      onDeath: (r) => {
        bank(r);
        run.over = 'fell';
        this.save();
        this.onOver(run);
      },
    }));
  }
}
