"""Measure every instrument once so that `gain=0` means 'equally loud' for all of them."""
from lib import *
import lib
RANGE = dict(piano='C4', grand='C4', harpsi='C4', celesta='C5', glock='C6', musicbox='C5', vibes='C4', marimba='C4', xylo='C5', tubular='C4', dulcimer='C4', harp='C4', kalimba='C5', tinker='C5',
             abass='C2', contrabass='C2', bpizz='C2', bfast='C2', bslow='C2', tuba='C2', timpani='C2', taiko='C3', tom='C3', bigdrum='C2', cello='C3', cslow='C3', cfast='C3', ctrem='C3', cpizz='C3', bassoon='C3', trombone='C3', horns='C3',
             flute='C5', piccolo='C6', whistle='C5', recorder='C5', ocarina='C5', violin='C5', slowviolin='C5', vslow='C5', vfast='C5', vtrem='C5', v2slow='C4', v2fast='C4', fiddle='C5')
KITS = {'kit', 'room', 'jazz', 'brush', 'orchkit', 'snare'}


def one(name):
    c = Cue('cal_' + name, 100, 16, loop=False)
    t = c.track('m', name, send=0, human=0, vel_human=0)
    t._raw = True
    if name in KITS:
        for i in range(16):
            t.note(i, 0.9, 38 if i % 2 else 36, 80)
    else:
        r = n(RANGE.get(name, 'C4'))
        for i, k in enumerate([0, 4, 7, 12, 7, 4, 0, 5, 9, 12, 9, 5, 7, 11, 14, 12]):
            t.note(i, 0.96, r + k, 80)
    x = _raw(c)
    return name, round(lufs(x[:int(SR * 9.8)]), 2)


def _raw(c):
    tr = c.stems['m'][0]
    return lib._render(lib._midi(tr, c.tempo, 1, 20)).astype(np.float64)


if __name__ == '__main__':
    import sys
    from concurrent.futures import ProcessPoolExecutor
    names = list(INST)
    with ProcessPoolExecutor(4) as ex:
        res = dict(ex.map(one, names))
    json.dump(res, open(os.path.join(os.path.dirname(__file__), 'calib.json'), 'w'), indent=0)
    print(' '.join(f'{k}:{v}' for k, v in res.items()))
