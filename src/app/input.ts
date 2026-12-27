// One place for keyboard, mouse, gamepad and touch. Gameplay asks for a PlayerInput; menus ask for
// discrete UI actions. The last device touched decides which prompts are shown.
import { clamp, len } from '../core/math.ts';
import type { PlayerInput } from '../sim/types.ts';

export type Device = 'kbm' | 'pad' | 'touch';
export type Action = 'up' | 'down' | 'left' | 'right' | 'lunge' | 'pull' | 'notion' | 'interact' | 'quilt' | 'pause';
export type UiAction = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'tabL' | 'tabR' | 'alt' | 'pause';

export type Bindings = Record<Action, string[]>;

export const DEFAULT_BINDS: Bindings = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  lunge: ['Mouse0', 'KeyJ', 'ShiftLeft'],
  pull: ['Mouse2', 'Space', 'KeyK'],
  notion: ['KeyQ', 'KeyL'],
  interact: ['KeyE', 'Enter'],
  quilt: ['Tab', 'KeyI'],
  pause: ['Escape', 'KeyP'],
};

/** Standard-mapping gamepad buttons. */
export type PadBinds = Record<Action, number[]>;
export const PAD_BINDS: PadBinds = {
  up: [], down: [], left: [], right: [],
  lunge: [0, 5, 7], // A, RB, RT
  pull: [2, 6, 1], // X, LT, B
  notion: [3, 4], // Y, LB
  interact: [0],
  quilt: [8],
  pause: [9],
};

/** Milliseconds of holding before it counts as holding. People click for about a tenth of a second, and slowly for a fifth. */
const LEAN = 260;
const DEAD = 0.22;

export interface TouchZone {
  id: number;
  x0: number; y0: number;
  x: number; y: number;
  t: number;
  /** The same, by the browser's own account of when it happened. (Not every browser starts counting at the same moment, so this is only good for comparing with another of its kind.) */
  at: number;
  /** Where the last swipe-lunge fired from. */
  sx: number; sy: number;
  fired: boolean;
  /** Has stayed put long enough to have been a lunge. */
  leaned?: boolean;
  role: 'move' | 'swipe' | 'button';
}

export class Input {
  /** (On something with no mouse and no keyboard to its name, nobody is going to press Esc.) */
  device: Device = typeof matchMedia !== 'undefined' && matchMedia('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'kbm';
  binds: Bindings = structuredClone(DEFAULT_BINDS);
  mouseX = 0;
  mouseY = 0;
  /** Lunge toward the cursor (default) or along movement. */
  aimMode: 'cursor' | 'move' = 'cursor';
  assistScale = 1;
  padBinds: PadBinds = structuredClone(PAD_BINDS);
  /** Somebody wants to know which button is pressed next, and it goes no further. */
  onPad: ((button: number) => void) | null = null;
  holdToRepeat = true;
  /** When the lunge was last pressed. A click is a click, however slow the finger: only leaning on it means more. */
  private lungeAt = -1e9;
  swapSticks = false;
  /** Thumbs the other way about. */
  lefty = false;
  /** How large the buttons for them are. */
  thumbs = 1;
  /** A finger that stays where it was put is a lunge as well, and another when that one is done. (In a fight. Elsewhere, resting a finger on the glass means something else.) */
  lean = false;
  /** And goes on lunging for as long as it is there. (Off, unless asked for: a thumb that is only resting would spend everything.) */
  leanOn = false;
  /** Is there anything there to lunge at? Asked in a fight, where the dark round the cloth is where thumbs come to rest. */
  cloth: ((x: number, y: number) => boolean) | null = null;
  /** When and where a thumb last let go of the stick. */
  private hold = { t: -1e9, x: 0, y: 0 };
  /** She has been sent somewhere with a stroke of the thumb. */
  swiped = false;
  touches: TouchZone[] = [];
  onDevice: ((d: Device) => void) | null = null;
  /** `card`: what it is to a card, if there is one up. Only for a button that has been told to do something else can that be another thing. */
  onUi: ((a: UiAction, card?: UiAction) => void) | null = null;
  /** Asks for the long list on show to be moved by so many pixels. */
  onScroll: ((px: number) => void) | null = null;
  /** While true, gameplay keys are swallowed so the page does not scroll. */
  capture = true;

  private down = new Set<string>();
  /** Still held down from before: these mean nothing until they have been let go. */
  private staleKeys = new Set<string>();
  private stalePad = new Set<number>();
  private pressed = new Set<Action>();
  private pad: Gamepad | null = null;
  private padPrev: boolean[] = [];
  private navT = 0;
  private navDir = '';
  private lastAim: [number, number] = [1, 0];
  private swipe: [number, number] | null = null;
  tapAt: [number, number] | null = null;
  /** Distance in CSS pixels to where the last lunge was asked to go, or null for as far as it will. */
  reachPx: number | null = null;
  /** There is a menu and a doll on show at once: the arrows, Enter and the d-pad are for the menu, and what is left moves the doll. */
  shared = false;
  /** Something on a menu was pressed with whatever has just been pressed. */
  answered = false;
  /** Counts every press of anything at all. */
  presses = 0;
  /** When the mouse last moved, and whether the last lunge was asked for on the keyboard. */
  private mouseT = -1e9;
  private byKey = false;
  /** She has been sent somewhere with a mouse. */
  private clicked = false;
  private typed = false;
  private readonly off: (() => void)[] = [];

  constructor(private readonly el: HTMLElement) {
    const on = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions): void => {
      window.addEventListener(t, f, o);
      this.off.push(() => window.removeEventListener(t, f, o));
    };
    on('keydown', (e) => {
      if ((e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) && e.code !== 'Escape') return;
      if (/^Key[A-Z]$/.test(e.code) && e.key.length === 1 && !e.altKey && !e.ctrlKey && !e.metaKey) PRINTED.set(e.code, e.key.toUpperCase());
      this.setDevice('kbm');
      if (!e.repeat) this.presses++;
      this.typed = true;
      const code = e.code;
      // Menus press their own buttons (see UI.action), so a key and a pad do exactly the same thing.
      if (this.capture && (code === 'Tab' || code === 'Space' || code === 'Enter' || code === 'NumpadEnter' || code.startsWith('Arrow'))) e.preventDefault();
      if (!e.repeat) {
        this.down.add(code);
        this.press(code);
      }
      this.uiKey(code, e.repeat);
    });
    const up = (code: string): void => {
      this.down.delete(code);
      this.staleKeys.delete(code);
    };
    on('keyup', (e) => up(e.code));
    on('blur', () => this.down.clear());
    on('mousemove', (e) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) {
        this.setDevice('kbm');
        this.mouseT = performance.now();
      }
    });
    const md = (e: MouseEvent): void => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.setDevice('kbm');
      this.presses++;
      this.mouseT = performance.now();
      this.down.add(`Mouse${e.button}`);
      this.press(`Mouse${e.button}`);
    };
    this.el.addEventListener('mousedown', md);
    on('mouseup', (e) => up(`Mouse${e.button}`));
    on('contextmenu', (e) => e.preventDefault());
    this.touch();
  }

  dispose(): void {
    for (const f of this.off) f();
  }

  /** Playing on the keyboard alone: something has been typed, and no mouse has stirred for a while. (Walking is typed by everybody. What counts is what she was last asked to lunge with.) */
  get keyed(): boolean {
    return this.device === 'kbm' && this.typed && performance.now() - this.mouseT > 4000 && (this.byKey || !this.clicked);
  }
  /** What to call this, to somebody playing the way they are playing now. */
  label(a: Action): string {
    if (this.device === 'pad') return padName(this.padBinds[a][0] ?? 0);
    const b = this.binds[a];
    return keyName((this.keyed ? b.find((c) => !c.startsWith('Mouse')) : undefined) ?? b[0]!);
  }
  /** What to call this to somebody who has not shown yet how they are going to play. Where there is a mouse and a keyboard that is two things. */
  either(a: Action): string[] {
    const b = this.binds[a], two = [b.find((c) => c.startsWith('Mouse')), b.find((c) => !c.startsWith('Mouse'))].filter((c): c is string => !!c);
    return this.device === 'kbm' && two.length > 1 ? two.map(keyName) : [this.label(a)];
  }
  /** Changes whenever the same thing would have to be called something else. */
  get hands(): string {
    return this.keyed ? 'keys' : this.device;
  }

  private setDevice(d: Device): void {
    if (this.device === d) return;
    this.device = d;
    this.onDevice?.(d);
  }

  private press(code: string): void {
    if (this.binds.lunge.includes(code)) {
      this.byKey = !code.startsWith('Mouse');
      this.clicked ||= !this.byKey;
      this.lungeAt = performance.now();
    }
    for (const a of Object.keys(this.binds) as Action[]) if (this.binds[a].includes(code)) this.pressed.add(a);
  }

  private held(a: Action): boolean {
    const walk = a === 'up' || a === 'down' || a === 'left' || a === 'right';
    for (const c of this.binds[a]) if (this.down.has(c) && (walk || !this.staleKeys.has(c))) return true;
    if (this.pad) for (const b of this.padBinds[a]) if (this.pad.buttons[b]?.pressed && (walk || !this.stalePad.has(b))) return true;
    return false;
  }

  /** Is this action being held right now? On touch, resting a finger on the right half counts as interact. */
  holding(a: Action): boolean {
    return this.held(a) || (a === 'interact' && this.touches.some((t) => t.role === 'swipe' && !t.fired && performance.now() - t.t > 350));
  }

  /** Was this action pressed since the last call? */
  take(a: Action): boolean {
    return this.pressed.delete(a);
  }
  /** Forget everything that has been pressed, and whatever is being leaned on now. */
  flush(): void {
    this.pressed.clear();
    this.staleKeys = new Set(this.down);
    this.stalePad = new Set(this.pad ? this.pad.buttons.flatMap((b, i) => (b.pressed ? [i] : [])) : []);
    this.swipe = null;
    this.tapAt = null;
  }
  /** An on-screen button. */
  push(a: Action): void {
    this.setDevice('touch');
    this.pressed.add(a);
  }

  private uiKey(code: string, repeat: boolean): void {
    const f = this.onUi;
    if (!f || (this.shared && /^(Key[WASDEQ]|Space)$/.test(code))) return;
    const m: Record<string, UiAction> = {
      ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
      Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', KeyE: 'ok', Escape: 'back', Backspace: 'back', KeyQ: 'alt', Tab: 'tabR', BracketLeft: 'tabL', BracketRight: 'tabR',
    };
    const far: Record<string, number> = { PageDown: 0.85, PageUp: -0.85, End: 1e4, Home: -1e4 };
    if (far[code]) this.onScroll?.(far[code]! * window.innerHeight * 0.6);
    const a = this.binds.pause.includes(code) && code !== 'Escape' ? 'pause' : m[code];
    if (a && (!repeat || a === 'up' || a === 'down' || a === 'left' || a === 'right')) f(a);
  }

  /** Every pad there is. Some pages are not allowed to ask. */
  private pads(): Gamepad[] {
    if (this.padless) return [];
    try {
      return [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => p !== null && p.connected);
    } catch {
      this.padless = true;
      return [];
    }
  }
  private padless = false;
  private padAt = -1;
  /** The one in somebody's hands: whichever was last touched, until another one is. (Wheels, pedals and things that only think they are pads are asked last: some of them are never still.) */
  private whose(): Gamepad | null {
    const every = this.pads(), std = every.filter((p) => p.mapping === 'standard'), all = std.length ? std : every;
    const busy = (p: Gamepad): boolean => p.buttons.some((b) => b.pressed || b.value > 0.5) || Math.hypot(p.axes[0] ?? 0, p.axes[1] ?? 0) > 0.55;
    const now = all.find((p) => p.index === this.padAt), next = now && busy(now) ? now : all.find(busy) ?? now ?? all[0] ?? null;
    if (next && next.index !== this.padAt) {
      this.padAt = next.index;
      this.padPrev = [];
    }
    return next;
  }

  /** Call once per rendered frame. */
  poll(dt: number): void {
    const p = (this.pad = this.whose());
    if (!p) return;
    const now = p.buttons.map((b) => b.pressed || b.value > 0.5);
    now.forEach((v, i) => {
      if (!v) this.stalePad.delete(i);
      if (v && !this.padPrev[i]) {
        this.setDevice('pad');
        this.presses++;
        if (this.onPad) return this.onPad(i);
        for (const a of Object.keys(this.padBinds) as Action[]) if (this.padBinds[a].includes(i)) this.pressed.add(a);
        if (this.padBinds.lunge.includes(i)) this.lungeAt = performance.now();
        const ui: Record<number, UiAction> = { 0: 'ok', 1: 'back', 2: 'alt', 3: 'alt', 4: 'tabL', 5: 'tabR', 12: 'up', 13: 'down', 14: 'left', 15: 'right' }, stop = this.padBinds.pause.includes(i);
        // (Whatever stops the clock in a fight, on a card A is still A.)
        if (stop || ui[i]) this.onUi?.(stop ? 'pause' : ui[i]!, ui[i] ?? 'pause');
      }
    });
    this.padPrev = now;
    const lx = p.axes[0] ?? 0, ly = p.axes[1] ?? 0;
    if (len(lx, ly) > 0.5) this.setDevice('pad');
    const ry = p.axes[3] ?? 0;
    if (Math.abs(ry) > 0.25) this.onScroll?.(ry * Math.abs(ry) * dt * window.innerHeight * 1.9);
    // Stick navigation in menus, with repeat.
    const dir = Math.abs(lx) > Math.abs(ly) ? (lx > 0.6 ? 'right' : lx < -0.6 ? 'left' : '') : ly > 0.6 ? 'down' : ly < -0.6 ? 'up' : '';
    this.navT -= dt;
    if (dir && !this.shared && (dir !== this.navDir || this.navT <= 0)) {
      this.onUi?.(dir as UiAction);
      this.navT = dir !== this.navDir ? 0.38 : 0.12;
    }
    this.navDir = dir;
  }

  rumble(strong: number, weak: number, ms: number): void {
    const a = this.pad?.vibrationActuator as { playEffect?: (t: string, o: object) => Promise<unknown> } | undefined;
    if (this.device !== 'pad' || !a?.playEffect) return;
    a.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) }).catch(() => undefined);
  }

  /** Fill in gameplay input. `px,py` is the heroine's position on screen in CSS pixels. */
  sample(out: PlayerInput, px: number, py: number): PlayerInput {
    let mx = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
    let my = (this.held('down') ? 1 : 0) - (this.held('up') ? 1 : 0);
    let ax = 0, ay = 0;
    this.reachPx = null;
    out.assist = 0.07;
    if (this.device === 'pad' && this.pad) {
      const g = this.pad;
      const stick = (i: number): [number, number] => {
        const x = g.axes[i] ?? 0, y = g.axes[i + 1] ?? 0, l = len(x, y);
        if (l < DEAD) return [0, 0];
        const k = Math.min(1, (l - DEAD) / (1 - DEAD - 0.05)) / l;
        return [x * k, y * k];
      };
      const l = stick(this.swapSticks ? 2 : 0), r = stick(this.swapSticks ? 0 : 2);
      if (l[0] || l[1]) [mx, my] = l;
      if (r[0] || r[1]) [ax, ay] = r;
      else if (mx || my) [ax, ay] = [mx, my];
      out.assist = 0.26;
    } else if (this.device === 'touch') {
      const m = this.touches.find((t) => t.role === 'move');
      if (m) {
        const dx = m.x - m.x0, dy = m.y - m.y0, l = len(dx, dy), k = Math.min(1, l / 46);
        if (l > 7) [mx, my] = [(dx / l) * k, (dy / l) * k];
      }
      const still = this.lean ? this.touches.find((t) => t.role === 'swipe' && !t.fired && performance.now() - t.t > LEAN && (this.cloth?.(t.x, t.y) ?? true)) : undefined;
      if (still && (!still.leaned || this.leanOn) && len(still.x - px, still.y - py) > 34) {
        still.leaned = true;
        this.tapAt = [still.x, still.y];
      }
      if (this.swipe) [ax, ay] = this.swipe;
      else if (this.tapAt) {
        [ax, ay] = [this.tapAt[0] - px, this.tapAt[1] - py];
        this.reachPx = len(ax, ay) + 26;
      } else if (mx || my) [ax, ay] = [mx, my];
      out.assist = this.tapAt ? 0.16 : 0.3;
    } else if (this.aimMode === 'cursor' && !(this.byKey && performance.now() - this.mouseT > 4000)) {
      // (Somebody playing on the keyboard alone lunges where she is walking, not at a pointer nobody is holding.)
      [ax, ay] = [this.mouseX - px, this.mouseY - py];
      this.reachPx = len(ax, ay);
    }
    else if (mx || my) [ax, ay] = [mx, my];
    if (len(ax, ay) > 0.01) this.lastAim = [ax, ay];
    else [ax, ay] = this.lastAim;
    out.assist *= this.assistScale;
    out.mx = mx;
    out.my = my;
    out.ax = ax;
    out.ay = ay;
    out.lunge = this.take('lunge') || this.swipe !== null || this.tapAt !== null || (this.holdToRepeat && this.held('lunge') && performance.now() - this.lungeAt > LEAN && (this.device !== 'kbm' || this.aimMode !== 'cursor' || len(ax, ay) > 34));
    out.pull = this.take('pull');
    out.notion = this.take('notion');
    this.swipe = null;
    this.tapAt = null;
    return out;
  }

  // ------------------------------------------------------------------ touch

  private touch(): void {
    const el = this.el;
    const find = (id: number): TouchZone | undefined => this.touches.find((t) => t.id === id);
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.setDevice('touch');
      this.presses++;
      for (const t of Array.from(e.changedTouches)) {
        const left = (this.lefty ? window.innerWidth - t.clientX : t.clientX) < window.innerWidth * 0.42 && !this.touches.some((q) => q.role === 'move');
        this.touches.push({ id: t.identifier, x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, t: performance.now(), at: e.timeStamp, fired: false, role: left ? 'move' : 'swipe' });
      }
    }, { passive: false });
    el.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        const q = find(t.identifier);
        if (!q) continue;
        q.x = t.clientX;
        q.y = t.clientY;
        if (q.role === 'move') {
          if (len(q.x - q.sx, q.y - q.sy) > 12) q.fired = true;
          // Drag the stick's origin along so a thumb never runs out of travel.
          const dx = q.x - q.x0, dy = q.y - q.y0, l = len(dx, dy);
          if (l > 58) {
            q.x0 += (dx / l) * (l - 58);
            q.y0 += (dy / l) * (l - 58);
          }
        } else {
          const dx = q.x - q.sx, dy = q.y - q.sy;
          if (len(dx, dy) > 30) {
            // Each fresh stroke is a lunge: a zigzag of the thumb is a zigzag of the needle.
            this.swipe = [dx, dy];
            this.swiped = true;
            q.sx = q.x;
            q.sy = q.y;
            q.fired = true;
          }
        }
      }
    }, { passive: false });
    const end = (e: TouchEvent): void => {
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        const q = find(t.identifier);
        if (!q) continue;
        // (By when the finger was lifted, and not by when somebody got round to hearing about it.)
        // A tap is a tap wherever it lands. (On the left it might have been a thumb coming down to walk, but then it would have gone somewhere.)
        const long = Math.min(performance.now() - q.t, e.timeStamp - q.at);
        // In a fight, not every touch is meant: a thumb that is put back on the stick, or that has just missed a button, comes down on the dark, and there is nothing there to lunge at.
        // (Nor when it has only just let go of the stick just there, and is taking hold of it again.)
        const again = q.role === 'move' && q.t - this.hold.t < 340 && len(q.x - this.hold.x, q.y - this.hold.y) < 90;
        if (q.role === 'move' && q.fired) this.hold = { t: performance.now(), x: q.x, y: q.y };
        const dark = this.lean && !!this.cloth && !this.cloth(q.x, q.y) && (q.role === 'move' || q.y > window.innerHeight - 64 - 104 * this.thumbs);
        if (!q.fired && !q.leaned && !dark && !again && long < (this.lean && q.role === 'move' ? 320 : 500)) this.tapAt = [q.x, q.y];
        this.touches = this.touches.filter((z) => z !== q);
      }
    };
    el.addEventListener('touchend', end, { passive: false });
    // (Taken away by the telephone, for a call or for something being pulled down over it. That was not a tap.)
    el.addEventListener('touchcancel', (e) => {
      const gone = new Set(Array.from(e.changedTouches).map((t) => t.identifier));
      this.touches = this.touches.filter((z) => !gone.has(z.id));
    });
  }
}

const NICE: Record<string, string> = { Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Space: 'Space', Escape: 'Esc', ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl', Enter: 'Enter', Tab: 'Tab', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
/** What is printed on a standard pad. */
export const padName = (i: number): string => ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right'][i] ?? `Button ${i + 1}`;
/** What is printed on the letters of the keyboard in front of them, which is not always what is printed on ours. Asked for at the start, where one may ask; otherwise learnt a key at a time. */
const PRINTED = new Map<string, string>();
void (navigator as { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } } | undefined)?.keyboard?.getLayoutMap?.().then((m) => m.forEach((v, k) => /^Key[A-Z]$/.test(k) && PRINTED.set(k, v.toUpperCase())), () => undefined);
export const keyName = (code: string): string => NICE[code] ?? PRINTED.get(code) ?? code.replace(/^Key|^Digit/, '');
