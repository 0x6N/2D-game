"""python3 render_all.py [cue_x ...] - renders cues to assets/audio/*.mp3 (one file per stem) and writes assets/audio/music.json.
python3 render_all.py --maps       - writes the chord maps (and doors) again from the cue files, and renders nothing."""
import glob, importlib, os, sys
from concurrent.futures import ProcessPoolExecutor
from lib import *

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'audio')
TARGET = -17.5  # LUFS of all stems together, before the game's own mixer
LEAD = 0.25  # seconds into a looping file where the game drops the needle (audio.ts has the same number)


def heard_chords(m, c):
    """The cue's CHORD_MAP counts from the first sample of the file. The game counts from where it drops the needle, so a loop's map is moved
    up by as much; otherwise every pierce is tuned to the chord of a quarter of a second ago. (audio.ts must therefore NOT add LEAD itself.)"""
    cm = getattr(m, 'CHORD_MAP', None)
    if not cm or not c.loop:
        return cm
    out = sorted([round((b - LEAD * c.bpm / 60) % c.beats, 3), pcs, bass] for b, pcs, bass in cm)
    return out if out[0][0] == 0 else [[0, *out[-1][1:]]] + out


def doors(m, c):
    """Where the needle may come down, in seconds on the game's clock (0 is LEAD into the file, like the chord maps). A room lasts twenty seconds and a
    cue seventy: if everybody came in at bar 1 every time, nobody would ever hear the second verse. And the Stitch begins on an upbeat, so whoever comes
    in on bar 1 has missed the first word of the tune.
    UPBEAT in a cue file: how many seconds before bar 1 the first door is (none: a quarter of a second into bar 1, where a cue without doors starts).
    DOORS: the bars that have one, bar 1 first; the others open half a second early, so that the fade is over by the downbeat."""
    if not c.loop or not (hasattr(m, 'DOORS') or hasattr(m, 'UPBEAT')):
        return None
    first = c.seconds - LEAD - m.UPBEAT if hasattr(m, 'UPBEAT') else 0
    return [round(first, 3)] + [round(((b - 1) * m.METER + getattr(m, 'TURN', 0)) * 60 / c.bpm - LEAD - 0.5, 3) for b in getattr(m, 'DOORS', [1])[1:]]


def one(mod):
    m = importlib.import_module(mod)
    c = m.build()
    r = c.render(workers=2)
    crop = {k: c.crop(x) for k, x in r.items()}
    if not c.loop:
        n = int(SR * (c.seconds + getattr(m, 'TAIL', 3.0)))
        crop = {k: x[:n] for k, x in r.items()}
    tot = sum(crop.values())
    g = db(getattr(m, 'LUFS', TARGET) - lufs(tot))
    pk = np.abs(tot * g).max()
    info = dict(bpm=c.bpm, beats=c.beats, seconds=round(c.seconds, 5), loop=c.loop, stems=[], meter=getattr(m, 'METER', 3), key=getattr(m, 'KEY', 'Dm'), chords=heard_chords(m, c))
    if doors(m, c):
        info['doors'] = doors(m, c)
    for k, x in crop.items():
        y = limit(x * g * (0.98 / pk if pk > 0.98 * 1.6 else 1), -1.0)
        f = f'{c.name}.{k}.mp3'
        encode(y, os.path.join(OUT, f), 96 if len(crop) > 1 else 128)
        info['stems'].append(k)
    return c.name, info


def write(man, path):
    """All of it or none of it: this machine has been known to stop in the middle of a sentence."""
    with open(path + '.new', 'w') as f:
        json.dump(man, f, indent=1, sort_keys=True)
    os.replace(path + '.new', path)


if __name__ == '__main__':
    mods = [a.replace('.py', '') for a in sys.argv[1:] if a != '--maps'] or sorted(os.path.basename(p)[:-3] for p in glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cue_*.py')))
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, 'music.json')
    man = json.load(open(path)) if os.path.exists(path) else {}
    if '--maps' in sys.argv:
        for mod in mods:
            m = importlib.import_module(mod)
            c = m.build()
            man[c.name]['chords'] = heard_chords(m, c)
            if doors(m, c):
                man[c.name]['doors'] = doors(m, c)
        write(man, path)
        sys.exit()
    with ProcessPoolExecutor(3) as ex:
        for name, info in ex.map(one, mods):
            man = json.load(open(path)) if os.path.exists(path) else {}
            man[name] = info
            write(man, path)
            print(name, info['seconds'], info['stems'])
