"""python3 render_all.py [cue_x ...] - renders cues to assets/audio/*.mp3 (one file per stem) and writes assets/audio/music.json."""
import glob, importlib, os, sys
from concurrent.futures import ProcessPoolExecutor
from lib import *

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'audio')
TARGET = -17.5  # LUFS of all stems together, before the game's own mixer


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
    info = dict(bpm=c.bpm, beats=c.beats, seconds=round(c.seconds, 5), loop=c.loop, stems=[], meter=getattr(m, 'METER', 3), key=getattr(m, 'KEY', 'Dm'), chords=getattr(m, 'CHORD_MAP', None))
    for k, x in crop.items():
        y = limit(x * g * (0.98 / pk if pk > 0.98 * 1.6 else 1), -1.0)
        f = f'{c.name}.{k}.mp3'
        encode(y, os.path.join(OUT, f), 96 if len(crop) > 1 else 128)
        info['stems'].append(k)
    return c.name, info


if __name__ == '__main__':
    mods = [a.replace('.py', '') for a in sys.argv[1:]] or sorted(os.path.basename(p)[:-3] for p in glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cue_*.py')))
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, 'music.json')
    man = json.load(open(path)) if os.path.exists(path) else {}
    with ProcessPoolExecutor(3) as ex:
        for name, info in ex.map(one, mods):
            man[name] = info
            print(name, info['seconds'], info['stems'])
    json.dump(man, open(path, 'w'), indent=1, sort_keys=True)
