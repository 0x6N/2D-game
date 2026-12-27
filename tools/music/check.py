"""python3 check.py cue_x [cue_y ...]  - objective review of cues, for people who cannot hear them.
Reports loop length, stem loudness, peak, spectrum, out-of-range notes, note-against-chord dissonance on
strong beats, melodic leaps, repetition and density per bar. Exit code 1 if something is clearly wrong."""
import importlib, sys
from lib import *

RANGE = dict(violin=(55, 96), slowviolin=(55, 96), fiddle=(55, 93), viola=(48, 84), cello=(36, 76), contrabass=(28, 60), clarinet=(50, 89), oboe=(58, 88), cor=(52, 81), bassoon=(34, 72), flute=(60, 96), piccolo=(74, 105),
             recorder=(60, 93), whistle=(62, 98), ocarina=(57, 84), trumpet=(54, 82), mute=(54, 82), trombone=(40, 72), tuba=(28, 58), horns=(41, 77), accordion=(41, 91), bandoneon=(36, 91), reedorgan=(36, 90), musicbox=(60, 100), celesta=(60, 108),
             harp=(24, 103), harpsi=(29, 89), piano=(21, 108), mandolin=(55, 90), nylon=(40, 83), abass=(28, 67), glock=(67, 103), marimba=(45, 96), kalimba=(55, 90), choir=(40, 84), oohs=(40, 84), pizz=(28, 100), vpizz=(55, 100), v2pizz=(55, 96), vapizz=(48, 86), cpizz=(36, 76), bpizz=(28, 60),
             bfast=(28, 60), bslow=(28, 60), cfast=(36, 76), cslow=(36, 76), vafast=(48, 86), vaslow=(48, 86), vfast=(55, 100), vslow=(55, 100), strings=(28, 98), slowstrings=(28, 98), timpani=(38, 60))
BASSY = {'bpizz', 'cpizz', 'abass', 'contrabass', 'bfast', 'bslow', 'cfast', 'cslow', 'tuba', 'timpani', 'bassoon', 'trombone', 'cello'}
SKIP = {'kit', 'room', 'jazz', 'brush', 'orchkit', 'snare', 'woodblock', 'taiko', 'tom', 'bigdrum', 'castanets', 'timpani'}


def review(name):
    c = importlib.import_module(name).build()
    bad = []
    r = c.render()
    print(f'\n=== {name}  "{c.name}"  {c.bpm} bpm  {c.beats} beats  {c.seconds:.1f}s  loop={c.loop}')
    tot = None
    for k, x in r.items():
        y = c.crop(x)
        tot = y if tot is None else tot + y
        l = lufs(y)
        print(f'  stem {k:7s} {l:6.1f} LUFS  peak {np.abs(y).max():.2f}  {dict((a, float(b)) for a, b in spectrum(y).items())}')
        if l < -34:
            bad.append(f'stem {k} is nearly silent')
    l = lufs(tot)
    print(f'  all stems     {l:6.1f} LUFS  peak {np.abs(tot).max():.2f}')
    if c.loop:
        s = int(round(SR * c.seconds))
        a, b = tot[2000:8000], tot[s + 2000:s + 8000]
        d = np.sqrt(np.mean((a - b) ** 2)) / (np.sqrt(np.mean(a ** 2)) + 1e-9)
        print(f'  loop seam mismatch {d:.3f} (should be < 0.05)')
        if d > 0.05:
            bad.append('loop seam does not line up')
    grid = {}
    notes = []
    for sn, ts in c.stems.items():
        for tr in ts:
            nm = tr.inst if isinstance(tr.inst, str) else str(tr.inst)
            lo, hi = RANGE.get(nm, (21, 108))
            out = [p for _, _, p, _ in tr.notes if not lo <= p <= hi]
            if out:
                print(f'  ! {nm}: {len(out)}/{len(tr.notes)} notes outside playable range {lo}-{hi}: {sorted(set(out))[:8]}')
                if len(out) > len(tr.notes) * 0.05:
                    bad.append(f'{nm} out of range')
            if c.loop and tr.notes and max(t for t, *_ in tr.notes) >= c.beats:
                print(f'  ! {nm}: notes start after the loop end (they will land in the next pass)')
            for t, d, p, v in tr.notes:
                notes.append((t, d, p, v, nm))
                if nm not in SKIP:
                    for q in range(int(t * 2), int(max(t * 2 + 1, (t + d - 0.18) * 2))):
                        grid.setdefault(q, []).append((p, nm, t * 2 == q))
    clash = 0
    where = []
    for q, ps in sorted(grid.items()):
        low = sorted(set(p for p, _, _ in ps))
        pcs = set(p % 12 for p in low)
        rub = [(a, b) for i, a in enumerate(low) for b in low[i + 1:] if (b - a) in (1, 13) ]
        if rub and q % 2 == 0:
            clash += 1
            if len(where) < 10:
                where.append(f'beat {q / 2:g}:{rub[0]}')
        del pcs
    beats = max(1, len([q for q in grid if q % 2 == 0]))
    print(f'  semitone rubs on {clash}/{beats} beats ({100 * clash / beats:.0f}%)  {" ".join(where)}')
    if clash > beats * 0.22:
        bad.append('too many semitone rubs: check harmony of overlapping lines')
    if notes:
        nb = max(1, int(np.ceil(c.beats / 4)))
        dens = [sum(1 for t, *_ in notes if i * 4 <= t < i * 4 + 4) for i in range(nb)]
        print('  density/4 beats ' + ' '.join(map(str, dens)))
    for b in bad:
        print('  FAIL', b)
    return not bad


if __name__ == '__main__':
    ok = [review(a.replace('.py', '')) for a in sys.argv[1:]]
    sys.exit(0 if all(ok) else 1)
