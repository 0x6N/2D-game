// Everything that opens on top: pause, settings, talk, shops, choices, endings of nights.
import type { App } from './app.ts';
import { Shelf } from './shelf.ts';
import { curl, h, rich } from '../ui/kit.ts';
import { type Action, DEFAULT_BINDS, keyName, PAD_BINDS, padName, type UiAction } from './input.ts';
import { loadSettings, exportSave, importSave, wipeSave } from './settings.ts';
import { patchList, pockets, sums } from './tonight.ts';
import type { Line, Speaker } from '../content/text/types.ts';
import { PATTERN_IDS, PATTERNS } from '../sim/patterns.ts';
import type { RunState } from '../run/types.ts';
import { portrait } from '../art/portraits.ts';
import { REEL } from '../art/box.ts';
import { badge } from '../art/badges.ts';
import type { Badge } from '../run/badges.ts';

const NAMES: Record<Speaker, string> = { pomfret: 'Mr. Pomfret', agnes: 'Dame Agnes', reel: 'Reel', inch: 'Inch', tin: 'The Button Tin', cat: 'Herringbone', unwin: 'Mr. Unwin', wick: 'Wick', pocket: 'Pocket', narr: '' };

/** Shows lines one at a time. Resolves when the last has been read. */
export const talk = (app: App, owner: Speaker, lines: readonly Line[]): Promise<void> => new Promise((done) => {
  let i = -1, full = '', shown = 0, timer = 0, blip = 0;
  const face = h('div', { class: 'face' }), who = h('div', { class: 'who' }), say = h('div', { class: 'say' }), more = h('div', { class: 'more disp' }, '✂');
  const box = h('div', { class: 'talk linen on drop' }, face, h('div', { class: 'grow' }, who, say), more);
  const layer = h('div', { class: 'layer on', onclick: () => next() }, box);
  const render = (): void => {
    // Typed text without breaking inline markup: hide the tail with a transparent span.
    const plain = full.replace(/\*\*|\*|\[\[|\]\]/g, '');
    if (shown >= plain.length) {
      say.replaceChildren(...rich(full));
      more.style.visibility = 'visible';
    } else {
      say.replaceChildren(document.createTextNode(plain.slice(0, shown)), h('span', { style: { opacity: '0' } }, plain.slice(shown)));
      more.style.visibility = 'hidden';
    }
  };
  let speaker: Speaker = owner;
  const next = (): void => {
    const len = full.replace(/\*\*|\*|\[\[|\]\]/g, '').length;
    if (i >= 0 && shown < len) {
      shown = len;
      render();
      return;
    }
    i++;
    if (i >= lines.length) {
      clearInterval(timer);
      close();
      done();
      return;
    }
    const l = lines[i]!;
    speaker = typeof l === 'string' ? owner : l[0];
    full = curl(typeof l === 'string' ? l : l[1]);
    shown = app.settings.calm ? full.length : 0;
    who.textContent = NAMES[speaker];
    box.classList.toggle('narr', speaker === 'narr');
    const p = speaker === 'narr' ? null : portrait(speaker);
    face.replaceChildren(...(p ? [app.ui.icon(`face.${speaker}${speaker === 'pocket' ? app.coat : speaker === 'reel' && REEL.wound ? 'red' : ''}`, p, 2)] : []));
    face.style.display = p ? '' : 'none';
    face.classList.remove('pop');
    void face.offsetWidth;
    face.classList.add('pop');
    app.audio.sfx('ui.page', { bus: 'ui', gain: 0.6 });
    render();
  };
  timer = window.setInterval(() => {
    const plain = full.replace(/\*\*|\*|\[\[|\]\]/g, '');
    if (shown >= plain.length) return;
    shown = Math.min(plain.length, shown + 2);
    if (speaker !== 'narr' && blip++ % 2 === 0 && /[a-z0-9]/i.test(plain[shown - 1] ?? '')) app.audio.sfx(`talk.${speaker}`, { bus: 'ui', gain: 0.75, jitter: 0.09, min: 0.045 });
    render();
  }, 26);
  layer.addEventListener('ui', (e) => {
    const a = (e as CustomEvent<string>).detail;
    if (a === 'ok' || a === 'back' || a === 'right' || a === 'down') {
      e.preventDefault();
      next();
    }
  });
  layer.tabIndex = 0;
  const close = app.ui.push(layer, null, layer);
  next();
});

const slider = (app: App, label: string, get: () => number, set: (v: number) => void, max = 1, fmt = (v: number): string => `${Math.round(v * 100)}`): HTMLElement => {
  const val = h('span', { class: 'val' }, fmt(get())), fill = h('i', { style: { width: `${(get() / max) * 100}%` } });
  const bar = h('div', { class: 'bar' }, fill);
  const at = (e: PointerEvent): void => {
    const r = bar.getBoundingClientRect();
    put(((e.clientX - r.left) / r.width) * max);
  };
  // A finger's worth of room around it, and it can be dragged.
  const reach = h('div', { class: 'reach on', onpointerdown: (e: PointerEvent) => {
    reach.setPointerCapture(e.pointerId);
    at(e);
  }, onpointermove: (e: PointerEvent) => {
    if (reach.hasPointerCapture(e.pointerId)) at(e);
  } }, bar);
  const put = (v: number): void => {
    v = Math.round(Math.max(0, Math.min(max, v)) * 20) / 20;
    if (v === get()) return;
    set(v);
    // (Some things will only go so far.)
    v = get();
    val.textContent = fmt(v);
    fill.style.width = `${(v / max) * 100}%`;
    app.apply();
    app.ui.onSound('ui.move');
  };
  const row = h('div', { class: 'opt on', tabindex: '0', 'data-nav': true }, h('span', { class: 'grow' }, label), reach, val);
  row.addEventListener('ui', (e) => {
    const a = (e as CustomEvent<string>).detail;
    if (a === 'left' || a === 'right') {
      e.preventDefault();
      put(get() + (a === 'right' ? 0.05 : -0.05) * max);
    }
  });
  return row;
};
const choice = <T extends string | number | boolean>(app: App, label: string, opts: readonly (readonly [T, string])[], get: () => T, set: (v: T) => void, note?: string): HTMLElement => {
  const val = h('span', { class: 'pick' });
  const paint = (): void => void (val.textContent = opts.find((o) => o[0] === get())?.[1] ?? String(get()));
  const move = (d: number): void => {
    const i = opts.findIndex((o) => o[0] === get());
    set(opts[(i + d + opts.length) % opts.length]![0]);
    paint();
    app.apply();
    app.resize();
    app.ui.onSound('ui.move');
  };
  paint();
  const row = h('div', { class: 'opt on', tabindex: '0', 'data-nav': true }, h('span', { class: 'grow' }, label, note ? h('small', null, note) : null),
    h('button', { class: 'arrow on', tabindex: '-1', onclick: () => move(-1), 'aria-label': 'previous' }, '‹'), val, h('button', { class: 'arrow on', tabindex: '-1', onclick: () => move(1), 'aria-label': 'next' }, '›'));
  row.addEventListener('ui', (e) => {
    const a = (e as CustomEvent<string>).detail;
    if (a === 'left' || a === 'right') {
      e.preventDefault();
      move(a === 'right' ? 1 : -1);
    }
  });
  return row;
};

/** Changing pages throws away the tab that was pressed: give the new one its place. */
export const keepFocus = (bar: HTMLElement, i: number): void => {
  if (bar.isConnected) (bar.children[i] as HTMLElement | undefined)?.focus({ preventScroll: true });
};

const ONOFF = [[true, 'On'], [false, 'Off']] as const;

/** Where the game can be put on somebody's desktop, a row that offers to. Anywhere else, nothing. */
let desk: Promise<(() => void) | null> | null = null;
const ownWindow = (app: App): HTMLElement => {
  const row = h('div', { class: 'opt', style: { display: 'none' } }, h('span', { class: 'grow' }, 'A window of its own', h('small', null, 'On the desktop, with its own icon')));
  void (desk ??= Shelf.desktop()).then((ask) => {
    if (!ask) return;
    row.append(app.ui.button('Put it there', ask, { class: 'quiet small' }));
    row.style.display = '';
  });
  return row;
};

/** `onRestore` is only given where swapping saves is safe: at the title. */
export const settings = (app: App, onRestore?: () => void, startTab = 0, onClose?: () => void): void => {
  const s = app.settings;
  /** Paints every row of keys again: taking a key from one of them shows on that one as well. */
  let rows: (() => void)[] = [];
  /** Stops waiting for a key. */
  let asking: (() => void) | null = null;
  /** Thumbs, but they have asked to see the keys. */
  let keyed = false;
  const tabs: [string, () => HTMLElement[]][] = [
    ['Sound', () => [
      slider(app, 'Everything', () => s.master, (v) => (s.master = v)),
      slider(app, 'Music', () => s.music, (v) => (s.music = v)),
      slider(app, 'Effects', () => s.sfx, (v) => (s.sfx = v)),
    ]],
    ['Picture', () => [
      // (Some telephones do not have such a thing, and some pages are not allowed to ask. Then there is no button that does nothing.)
      ...(document.fullscreenEnabled ? [h('div', { class: 'opt' }, h('span', { class: 'grow' }, 'Full screen'), app.ui.button('Toggle', () => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else document.documentElement.requestFullscreen?.().catch(() => undefined);
      }, { class: 'quiet small' }))] : []),
      ownWindow(app),
      choice(app, 'Quality', [['auto', 'Automatic'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']] as const, () => s.quality, (v) => (s.quality = v)),
      slider(app, 'Screen shake', () => s.shake, (v) => (s.shake = v), 1.5),
      slider(app, 'Flashes', () => s.flash, (v) => (s.flash = v)),
      choice(app, 'Text size', [[0.9, 'Small'], [1, 'Normal'], [1.15, 'Large'], [1.3, 'Largest']] as const, () => s.textScale, (v) => (s.textScale = v)),
      choice(app, 'Outline the thread', ONOFF, () => s.outline, (v) => (s.outline = v), 'A pale edge, for when red on green is no use'),
      choice(app, 'Calm motion', ONOFF, () => s.calm, (v) => (s.calm = v), 'Fewer bounces, no typing effect'),
      choice(app, 'Patches during a fight', ONOFF, () => s.strip, (v) => (s.strip = v), 'Along the bottom. They light up as they work'),
      choice(app, 'Show a timer', ONOFF, () => s.showTimer, (v) => (s.showTimer = v)),
    ]],
    ['Help', () => [
      choice(app, 'Gentle nights', [[0, 'Off'], [1, 'A little'], [2, 'Some'], [3, 'Plenty'], [4, 'Lots'], [5, 'Can\'t be hurt']] as const, () => s.gentle, (v) => (s.gentle = v), 'Softens the Fray. Change it whenever you like; nothing is locked away for using it.'),
      choice(app, 'Strong thread', ONOFF, () => s.strongThread, (v) => (s.strongThread = v), 'Being hurt does not break your thread'),
      slider(app, 'Game speed', () => s.speed, (v) => (s.speed = Math.max(0.5, v)), 1),
      choice(app, 'Aiming line', ONOFF, () => s.aimLine, (v) => (s.aimLine = v), 'Shows where a lunge will land, and any figure it would finish'),
      slider(app, 'Aim help', () => s.assist, (v) => (s.assist = v)),
    ]],
    // (Somebody with nothing but thumbs is told about thumbs. Whoever has put a keyboard beside it can still say so.)
    ['Controls', () => app.input.device === 'touch' && !keyed ? [
      h('div', { class: 'glass', 'aria-hidden': 'true' }, h('span', { class: 'walk' }, 'Slide here to walk'), h('span', { class: 'cloth' }, h('span', null, ...rich('**Tap** to lunge there,\nor swipe to go that way'))), h('b', null, 'Pull')),
      choice(app, 'Pull with', [[false, 'the right thumb'], [true, 'the left thumb']] as const, () => s.lefty, (v) => (s.lefty = v)),
      choice(app, 'Leave a finger down to keep lunging', ONOFF, () => s.holdThumb, (v) => (s.holdThumb = v)),
      choice(app, 'Buttons', [[0.85, 'Small'], [1, 'Normal'], [1.25, 'Large']] as const, () => s.thumbs, (v) => (s.thumbs = v)),
      h('div', { class: 'opt' }, h('span', { class: 'grow' }, 'Keys and pads', h('small', null, 'If you have put one beside it')), app.ui.button('Show', () => {
        keyed = true;
        show(3);
      }, { class: 'quiet small' })),
    ] : ((rows = []), [
      choice(app, 'Lunge toward', [['cursor', 'the pointer'], ['move', 'where you walk']] as const, () => s.aimMode, (v) => (s.aimMode = v)),
      choice(app, 'Hold to keep lunging', ONOFF, () => s.holdRepeat, (v) => (s.holdRepeat = v)),
      choice(app, 'Rumble', ONOFF, () => s.rumble, (v) => (s.rumble = v)),
      choice(app, 'Swap the sticks', ONOFF, () => s.swapSticks, (v) => (s.swapSticks = v), 'Walk with the right one, aim with the left'),
      ...(['up', 'left', 'down', 'right', 'lunge', 'pull', 'notion', 'interact', 'quilt', 'pause'] as Action[]).map((a) => {
        const names: Record<string, string> = { up: 'Walk up', down: 'Walk down', left: 'Walk left', right: 'Walk right', lunge: 'Lunge', pull: 'Pull', notion: 'Use notion', interact: 'Talk / confirm', quilt: 'See your patches', pause: 'Pause' };
        const keys = h('button', { class: 'keys on', onclick: () => listen() });
        const paint = (): void => keys.replaceChildren(...s.binds[a].map((k) => h('span', { class: 'key' }, keyName(k))), ...(s.pad[a].length ? [h('span', { class: 'key pad' }, s.pad[a].slice(0, 2).map(padName).join(', '))] : []));
        rows.push(paint);
        const listen = (): void => {
          if (keys.dataset['asking']) return;
          asking?.();
          keys.dataset['asking'] = '1';
          keys.replaceChildren(h('em', null, 'press a key or a button, or click here'));
          const from = performance.now();
          const over = (): void => {
            window.removeEventListener('keydown', kd, true);
            window.removeEventListener('mousedown', md, true);
            app.input.onPad = null;
            clearTimeout(late);
            asking = null;
            // (Until the click that did it is quite over.)
            setTimeout(() => delete keys.dataset['asking'], 250);
            app.apply();
            for (const f of rows) f();
          };
          const take = (code: string): void => {
            if (code !== 'Escape') {
              for (const o of Object.keys(s.binds) as Action[]) if (o !== a) {
                s.binds[o] = s.binds[o].filter((k) => k !== code);
                // Nobody is left with nothing: they get back one of their own, or what this one had.
                if (!s.binds[o].length) s.binds[o] = [DEFAULT_BINDS[o].find((k) => k !== code && !Object.values(s.binds).some((l) => l.includes(k))) ?? s.binds[a][0]!];
              }
              s.binds[a] = [code, ...s.binds[a].filter((k) => k !== code)].slice(0, 3);
            }
            over();
          };
          const takePad = (b: number): void => {
            // Walking is for the stick, and talking is always whatever says yes in a menu.
            if (['up', 'down', 'left', 'right', 'interact'].includes(a)) return over();
            for (const o of ['lunge', 'pull', 'notion', 'quilt', 'pause'] as Action[]) if (o !== a) {
              s.pad[o] = s.pad[o].filter((k) => k !== b);
              if (!s.pad[o].length) s.pad[o] = [PAD_BINDS[o].find((k) => k !== b && !Object.values(s.pad).some((l) => l.includes(k))) ?? s.pad[a][0]!];
            }
            s.pad[a] = [b, ...s.pad[a].filter((k) => k !== b)].slice(0, 3);
            over();
          };
          const kd = (e: KeyboardEvent): void => {
            e.preventDefault();
            e.stopImmediatePropagation();
            take(e.code);
          };
          const md = (e: MouseEvent): void => {
            // Clicked somewhere else: changed your mind.
            if (!keys.contains(e.target as Node)) return over();
            e.preventDefault();
            e.stopImmediatePropagation();
            // The second half of a double click is not an answer.
            if (performance.now() - from > 450) take(`Mouse${e.button}`);
          };
          const late = setTimeout(over, 7000);
          asking = over;
          setTimeout(() => {
            if (asking !== over) return;
            window.addEventListener('keydown', kd, true);
            window.addEventListener('mousedown', md, true);
            app.input.onPad = takePad;
          }, 60);
        };
        paint();
        return h('div', { class: 'opt' }, h('span', { class: 'grow' }, names[a]!), keys);
      }),
      h('div', { class: 'opt' }, h('span', { class: 'grow' }, 'Put the keys back'), app.ui.button('Reset', () => {
        s.binds = structuredClone(DEFAULT_BINDS);
        s.pad = structuredClone(PAD_BINDS);
        app.apply();
        show(3);
      }, { class: 'quiet small' })),
    ])],
    ['Save', () => {
      if (!onRestore) return [h('p', null, 'You can keep a copy, bring one back or begin again from the title.')];
      const box = h('textarea', { class: 'savebox on', rows: 4, spellcheck: 'false', 'aria-label': 'Save code' }), said = h('small', { class: 'dim' }, 'The game saves itself. This is for keeping a copy, or for moving house.');
      return [
        h('div', { class: 'opt' }, h('span', { class: 'grow' }, 'Your save, as text', said), app.ui.button('Copy', () => {
          box.value = exportSave();
          box.select();
          said.textContent = 'There it is. Copy it and keep it somewhere dry.';
          navigator.clipboard?.writeText(box.value).then(() => (said.textContent = 'Copied. Keep it somewhere dry.'), () => undefined);
        }, { class: 'quiet small' })),
        box,
        h('div', { class: 'opt' }, h('span', { class: 'grow' }, 'Bring one back', h('small', null, 'Paste it above first. It replaces what is here.')), app.ui.button('Restore', () => {
          if (!importSave(box.value)) {
            said.textContent = 'That does not look like one of ours. Nothing has been changed.';
            app.audio.sfx('ui.no', { bus: 'ui' });
            return;
          }
          app.settings = loadSettings();
          back();
          onRestore();
        }, { class: 'quiet small' })),
        h('div', { class: 'opt' }, h('span', { class: 'grow' }, 'Begin again', h('small', null, 'Every night, button and word. There is no undoing this one.')), app.ui.button('Unpick it all', () => confirm(app, 'All of it?', 'Every night, every button, every word she has sewn. It will be the first evening again.', 'Unpick it all', () => {
          wipeSave();
          back();
          onRestore();
        }), { class: 'quiet small' })),
      ];
    }],
  ];
  const body = h('div', { class: 'scroll on body tall' }), bar = h('div', { class: 'tabs' });
  const show = (i: number): void => {
    bar.replaceChildren(...tabs.map(([n], j) => h('button', { class: `tab on ${i === j ? 'sel' : ''}`, onclick: () => show(j) }, n)));
    body.replaceChildren(...tabs[i]![1]());
    body.scrollTop = 0;
    keepFocus(bar, i);
  };
  show(startTab);
  const panel = h('div', { class: 'panel linen drop' }, h('h1', null, 'Settings'), bar, h('div', { class: 'stitch' }), body, h('div', { class: 'foot' }, app.ui.button('Done', () => back())));
  const back = (): void => {
    asking?.();
    close();
    app.apply();
    onClose?.();
  };
  const close = app.ui.push(h('div', { class: 'layer veil on center' }, panel), back);
};

export type PauseTab = 'figures' | 'patches' | 'pockets' | 'sums';
let lastTab: PauseTab = 'figures';
export const pause = (app: App, o: { run: RunState | null; onQuit: () => void; onAbandon?: () => void; tab?: PauseTab }): void => {
  const u = app.ui, run = o.run;
  // (Laid out for the glass as it was when she came in. It cannot be picked up and turned round with her in it.)
  const at = app.scene as { askew?: boolean; fighting?: boolean } | null;
  const askew = at?.askew ? h('p', { class: 'small askew' }, 'This square was laid out for the other way up. It is easier to see if you turn it back.') : null;
  const figures = (): Node[] => [h('p', { class: 'small lead' }, rich('A pull is worth everything on the thread, added up, times your **multiplier**. A **figure** is a shape your lunges make; a **set** is several of a kind on one thread. Either adds this much to the multiplier, and the more there is of it, the more it adds. Every lunge of a figure has to go *through* something, and it need not be something new.')), ...PATTERN_IDS.map((id) => {
    const p = PATTERNS[id], lv = o.run?.slips[id] ?? 0;
    return h('div', { class: 'hand' }, h('b', null, p.name, lv ? h('span', { class: 'red' }, ` +${lv}`) : null), h('span', { class: 'mult' }, id === 'whipstitch' ? `×${(1.33 + lv * 0.165).toFixed(2)}` : `+${[p.base, p.base + p.per * (p.max - 1)].map((v) => (v * (1 + lv * 0.5)).toFixed(1).replace(/\.0$/, '')).join('–')}`), h('p', null, p.how, ' ', h('em', null, p.does)));
  })];
  const n = run ? run.squares.filter((q) => q.state === 'mended' && q.patch).length : 0;
  const tabs: [PauseTab, string, () => Node[]][] = [['figures', 'Figures and sets', figures]];
  if (run) tabs.push(['patches', `Patches (${n})`, () => patchList(app, run)], ['pockets', 'Pockets', () => pockets(run, app.input.device === 'touch' ? 'The pocket button' : `[[${app.input.label('notion')}]]`)], ['sums', 'Sums', () => sums(app, run)]);
  const bar = h('div', { class: 'tabs' }), body = h('div', { class: 'scroll on hands' });
  const show = (id: PauseTab): void => {
    const t = tabs.find((q) => q[0] === id) ?? tabs[0]!;
    if (run) lastTab = t[0];
    bar.replaceChildren(...(tabs.length > 1 ? tabs.map(([k, name]) => h('button', { class: `tab on ${k === t[0] ? 'sel' : ''}`, onclick: () => show(k) }, name)) : [h('h2', null, tabs[0]![1])]));
    body.replaceChildren(...t[2]());
    body.scrollTop = 0;
    if (tabs.length > 1) keepFocus(bar, tabs.indexOf(t));
  };
  show(o.tab ?? lastTab);
  const panel = h('div', { class: 'panel wide linen drop' }, h('div', { class: 'twocol' },
    h('div', { class: 'col side' }, h('h1', null, 'Paused'), askew, u.button('Carry on', () => close()), u.button('Settings', () => settings(app), { class: 'quiet' }), o.onAbandon ? u.button('Give up the night', () => confirm(app, 'Leave it till tomorrow?', run?.stats.mended ? 'The night ends here. You keep your buttons.' : 'Nothing has been mended yet, so it will not have been a night at all.', 'End the night', () => { close(); o.onAbandon!(); }), { class: 'quiet' }) : null, u.button('Save and stop', () => { close(); o.onQuit(); }, { class: 'quiet' }),
      run && at?.fighting ? h('p', { class: 'small askew' }, 'If you stop now, this square begins again from the start, with the stuffing you have left.') : null),
    h('div', { class: 'grow col' }, bar, h('div', { class: 'stitch' }), body)));
  const close = u.push(h('div', { class: 'layer veil on center' }, panel), () => close());
};

/** The morning after: the quilt you made, as you made it, and what came home in her pockets. */
/** Puts a few lines where they can be pasted; where that is not allowed, shows them ready to be copied by hand. */
const copyOut = async (app: App, text: string, b: HTMLElement): Promise<void> => {
  try {
    await navigator.clipboard.writeText(text);
    b.textContent = 'Copied';
  } catch {
    const box = h('textarea', { class: 'copy', readonly: true, rows: text.split('\n').length + 1 });
    box.value = text;
    const close = app.ui.push(h('div', { class: 'layer veil on center' }, h('div', { class: 'panel narrow linen drop' }, h('h2', null, 'Copy it out'), box, h('div', { class: 'row end' }, app.ui.button('Done', () => close())))), () => close());
    box.focus();
    box.select();
  }
};

export const morningCard = (app: App, o: { /** What the button says, if it is not morning. */ go?: string; /** The quilt in a few lines, for showing to somebody. */ share?: string; name: string; how: string; picture: HTMLElement; turn?: HTMLElement; rows: [string, string][]; /** What is new on Inch's chart, and at Mr. Unwin's. */ news?: HTMLElement[]; found: string[]; best: boolean; scraps?: { name: string; text: string; cloth: string; icon: HTMLElement }[] }): Promise<void> => new Promise((done) => {
  const u = app.ui, end = (): void => {
    close();
    done();
  };
  const on = u.button(o.go ?? 'Morning', end);
  const show = u.button('Show somebody', () => void copyOut(app, o.share!, show), { class: 'quiet' });
  // The quilt has the whole height to itself. Everything there is to say about it goes beside it, and scrolls if it must.
  const panel = h('div', { class: 'panel morning linen drop' }, h('div', { class: 'pic pop' }, o.picture), h('div', { class: 'grow col' }, h('div', { class: 'scroll on body' },
    h('h1', null, o.name), h('p', { class: 'how' }, rich(o.how)), h('div', { class: 'stitch' }),
    h('div', { class: 'figs' }, ...o.rows.map(([a, b]) => h('div', { class: `fig ${a.length + b.length > 27 ? 'wide' : ''}` }, h('span', null, a), h('b', null, b)))),
    o.best ? h('p', { class: 'red small' }, 'Your best single pull so far.') : null,
    ...(o.news ?? []),
    o.found.length ? h('p', { class: 'small' }, `In your pocket: a button off ${o.found.join('; one off ')}.`) : null,
    o.scraps?.length ? h('div', { class: 'scraps' }, h('h2', { class: 'fabhead' }, 'New in the ragbag', h('small', null, ' may turn up in any quilt from now on')), h('div', { class: `grid ${o.scraps.length > 2 ? 'three' : 'two'}` }, ...o.scraps.map((p) => h('div', { class: 'cell' }, p.icon, h('b', null, p.name), h('small', null, h('i', null, `${p.cloth}. `), ...rich(p.text)))))) : null),
    h('div', { class: 'row end' }, o.turn ?? null, o.share ? show : null, on)));
  const close = u.push(h('div', { class: 'layer veil on center' }, panel), end, on);
  // Two stitches, one each way: and there it is.
  if (panel.querySelector('.sew')) for (const t of [1150, 1800]) setTimeout(() => { if (panel.isConnected) app.audio.sfx('stitch', { bus: 'ui' }); }, t);
});

export const confirm = (app: App, title: string, text: string, yes: string, go: () => void): void => {
  const panel = h('div', { class: 'panel narrow felt drop' }, h('h2', null, title), h('p', null, text), h('div', { class: 'row end' }, app.ui.button('No', () => close(), { class: 'quiet' }), app.ui.button(yes, () => { close(); go(); })));
  const close = app.ui.push(h('div', { class: 'layer veil on center' }, panel), () => close());
};

/** A badge arrives: slides in, is looked at, goes. One at a time. */
let queue: Promise<void> = Promise.resolve();
export const award = (app: App, list: readonly Badge[]): void => {
  // Not in the middle of a fight, nor on top of something that is being read. It will still have been earned afterwards.
  const lull = async (): Promise<void> => { while (app.scene?.tense || app.ui.modal || app.busy) await new Promise((r) => setTimeout(r, 300)); };
  const show = (b: Badge): Promise<void> => lull().then(() => new Promise<boolean>((done) => {
    const t = h('div', { class: 'toast linen drop' }, app.ui.icon(`badge.${b.id}`, badge(b.id), 2), h('div', null, h('small', null, 'Badge'), h('b', null, b.name), h('span', null, b.text)));
    app.ui.root.append(t);
    app.audio.sfx('matched', { bus: 'ui', gain: 0.8 });
    // (Somebody has gone on into the next fight: it gets out of the way at once, and comes back if there was no time to read it.)
    const from = performance.now(), watch = setInterval(() => {
      const t1 = performance.now() - from, early = !!app.scene?.tense || app.busy;
      if (t1 < 3600 && !early) return;
      clearInterval(watch);
      t.classList.add('leave');
      setTimeout(() => { t.remove(); done(t1 > 1700); }, early ? 200 : 450);
    }, 100);
  })).then((read) => (read ? undefined : show(b)));
  for (const b of list) queue = queue.then(() => show(b));
};

const LEAVE = /^(Done|That will|Leave them|Back\b|Another time|Not yet|Never mind|Just an ordinary|Neither|They fit)/;
export interface ChoiceOpt {
  label: string;
  note?: string;
  disabled?: boolean;
  icon?: HTMLElement | null;
  /** It has to be paid for, and there is no taking it back. */
  costs?: boolean;
}
/** A small story card with options. Resolves to the index picked. */
/** Something in the picture that stands for option `i`: so far to either side of (x, y). */
export interface Spot { i: number; x: number; y: number; w: number; h: number }
export const choose = (app: App, o: { title: string; text: string; options: ChoiceOpt[]; picture?: HTMLElement | null; cls?: string; /** The one to start on. Null: none, until somebody reaches for one. For cards that come up at the end of a conversation, under a key that is still being pressed to get on with it. */ at?: number | null; /** Beside a place, not over it. */ aside?: boolean; /** Saying no to all of it cannot be taken back. It has to be picked, then: Escape is only the pause. */ stay?: boolean; /** Told whenever another option is pointed at. */ on?: (i: number) => void; /** Where the things themselves are to be seen beside the card, in CSS pixels: those can be pointed at and clicked as well. */ spots?: () => readonly Spot[] }): Promise<number> => new Promise((done) => {
  let first: HTMLElement | undefined;
  // Backing out does whatever the last thing on the list says, if that is a way of saying no. On a long list it stays in sight below.
  const n = o.options.length - 1, out = n > 0 && LEAVE.test(o.options[n]!.label), leave = out ? (): void => {
    close();
    done(n);
  } : null;
  const rows: HTMLElement[] = [];
  // (A finger cannot point without touching, and it is the same finger that moves the list: the first time it says which, and the second time it means it.)
  let asked = -1;
  const ask = (i: number): void => {
    asked = i;
    rows.forEach((r, k) => r.classList.toggle('sure', k === i && !!o.options[k]!.costs));
    if (!o.options[i]!.disabled) rows[i]!.focus({ preventScroll: true });
  };
  const panel = h('div', { class: `panel ${o.cls ?? 'linen'} drop choose` }, h('div', { class: 'row top' }, o.picture ? h('div', { class: 'pic' }, o.picture) : null, h('div', { class: 'grow' }, h('h1', null, o.title), h('p', null, rich(o.text)))),
    h('div', { class: 'opts scroll on' }, ...o.options.map((c, i) => {
      const b = h('button', { class: 'choice tag on', disabled: c.disabled, onclick: (e: MouseEvent) => {
        const finger = (e as PointerEvent).pointerType ? (e as PointerEvent).pointerType === 'touch' : app.input.device === 'touch';
        if (c.costs && finger && e.isTrusted && asked !== i) {
          app.ui.onSound('ui.move');
          return ask(i);
        }
        app.ui.onSound('ui.ok');
        close();
        done(i);
      } }, c.icon ?? null, h('span', { class: 'grow' }, h('b', null, rich(c.label)), c.note ? h('small', null, rich(c.note)) : null));
      b.addEventListener('focus', () => o.on?.(i));
      b.addEventListener('pointerenter', () => o.on?.(i));
      // What is pointed at is what Enter would take. (Pointed at: not merely lying under a mouse that somebody has let go of.)
      b.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && !c.disabled && document.activeElement !== b) b.focus({ preventScroll: true }); });
      if (i === o.at && !c.disabled) first = b;
      rows.push(b);
      return b;
    })));
  if (o.aside) panel.classList.add('aside');
  // Where there is no way of saying no, or it would cost something, Escape stops the game and not the conversation. (Start does that anywhere.)
  const back = (a?: UiAction): void => (leave && !o.stay && a !== 'pause' ? leave() : app.scene?.pause?.());
  const layer = h('div', { class: o.aside ? 'layer on beside' : 'layer veil on center' }, panel), close = app.ui.push(layer, back, o.at === null ? layer : first, 520);
  // A list that has to be scrolled keeps its way out in sight underneath. (Measured, and not counted: it depends on how large it is written.)
  const list = panel.querySelector('.opts')!;
  if (out && list.scrollHeight > list.clientHeight + 4) panel.append(h('div', { class: 'foot' }, rows[n]!));
  if (o.spots) {
    let was = -1;
    const hit = (e: MouseEvent): number => (e.target !== layer || layer.classList.contains('fresh') ? -1 : o.spots!().find((s) => Math.abs(e.clientX - s.x) < s.w && Math.abs(e.clientY - s.y) < s.h)?.i ?? -1);
    layer.addEventListener('pointermove', (e) => {
      // (Fingers wobble. That is not pointing.)
      if (e.pointerType === 'touch') return;
      const i = hit(e);
      if (i === was) return;
      was = i;
      layer.style.cursor = i >= 0 && !o.options[i]!.disabled ? 'pointer' : '';
      if (i >= 0) rows[i]!.focus({ preventScroll: true });
      rows[i]?.scrollIntoView({ block: 'nearest' });
    });
    layer.addEventListener('click', (e) => {
      const i = hit(e);
      if (i < 0) return;
      if (i === was || i === asked) return rows[i]!.click();
      was = i;
      ask(i);
      // (Only as far as it has to: the next tap is on its way, and is meant for whatever was there a moment ago.)
      rows[i]!.scrollIntoView({ block: 'nearest' });
    });
  }
  // Back from trying something on: the list is where it was left.
  if (first) requestAnimationFrame(() => first?.scrollIntoView({ block: 'center' }));
});

export const notice = (app: App, title: string, text: string, button = 'Go on', cls = 'linen', picture?: HTMLElement, aside = false): Promise<void> => new Promise((done) => {
  const panel = h('div', { class: `panel narrow ${cls} drop ${picture ? 'withpic' : ''}` }, picture ? h('div', { class: 'pic' }, picture) : null, title ? h('h2', null, title) : null, h('p', null, rich(text)), h('div', { class: 'row end' }, app.ui.button(button, () => { close(); done(); })));
  if (aside) panel.classList.add('aside');
  const close = app.ui.push(h('div', { class: aside ? 'layer on beside' : 'layer veil on center' }, panel), () => { close(); done(); });
});
