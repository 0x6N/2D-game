"""python3 verify.py [name ...]  - the last look at what has been rendered: is everything music.json promises really in assets/audio, does it decode,
is it long enough, does every loop join up the way src/audio/audio.ts joins it, is every chord map in order, and how loud is it all
(EBU R128, by ffmpeg)? Prints a table; exit code 1 if anything is wrong. render_all.py has to have been run first."""
import glob, os, re, sys
from lib import *

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'assets', 'audio'))
LEAD = 0.25  # where the game drops the needle in a looping file: the same number as in audio.ts


def decode(f):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2)


def r128(files):
    ins = sum((['-i', f] for f in files), [])
    mix = ''.join(f'[{i}:a]' for i in range(len(files))) + (f'amix=inputs={len(files)}:normalize=0,' if len(files) > 1 else 'anull,') + 'ebur128=framelog=quiet'
    log = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', *ins, '-filter_complex', mix, '-f', 'null', '-'], capture_output=True, text=True).stderr
    return [float(re.findall(p, log)[-1]) for p in (r'I:\s+(-?[\d.]+) LUFS', r'LRA:\s+(-?[\d.]+) LU')]


def look(name, v):
    bad, files = [], [os.path.join(OUT, f'{name}.{s}.mp3') for s in v['stems']]
    if not all(map(os.path.exists, files)):
        return ['a stem is not there'], ''
    xs = [decode(f) for f in files]
    if min(map(len, xs)) / SR < v['seconds'] + (LEAD if v['loop'] else 0):
        bad.append('a file is shorter than its music')
    if any(not np.isfinite(x).all() or np.abs(x).max() < 1e-3 for x in xs):
        bad.append('a stem is silent or broken')
    t = sum(x[:min(map(len, xs))] for x in xs)
    step = ''
    if v['loop']:
        a, b, w = int(LEAD * SR), int(round((LEAD + v['seconds']) * SR)), 2205
        near = np.abs(np.diff(np.concatenate([t[b - w:b], t[a:a + w]]), axis=0))
        near[w - 1] = 0
        k = float(np.abs(t[a] - t[b - 1]).max() / (near.max() + 1e-5))  # the jump at the join, against the biggest the sound makes anyway just there
        step = f'{k:.2f}'
        if k > 1.5:
            bad.append('the loop clicks')
        c = v['chords']
        if not c or c[0][0] != 0 or any(p[0] >= q[0] for p, q in zip(c, c[1:])) or c[-1][0] >= v['beats']:
            bad.append('no chord map, or one that is out of order')
        if any(not 0 <= d < v['seconds'] for d in v.get('doors') or []):
            bad.append('a door that opens on nothing')
    loud, spread = r128(files)
    return bad, f"{name:12s} {v['key']:3s} {v['meter']:>4} {v['bpm']:7.2f} {v['seconds']:7.2f}  {'+'.join(v['stems']):16s} {loud:6.1f} {spread:5.1f} {np.abs(t).max():5.2f}  {step}"


if __name__ == '__main__':
    man = json.load(open(os.path.join(OUT, 'music.json')))
    want = {os.path.basename(p)[4:-3] for p in glob.glob(os.path.join(HERE, 'cue_*.py'))}
    wrong = [f'{k}: not in music.json' for k in sorted(want - set(man))] + [f'{k}: in music.json, but nobody wrote it' for k in sorted(set(man) - want)]
    print('cue          key metre   bpm seconds  stems              LUFS   LRA  peak  join')
    for k in sys.argv[1:] or sorted(man):
        bad, row = look(k, man[k])
        print(row, flush=True)
        wrong += [f'{k}: {b}' for b in bad]
    print('\n'.join(wrong) or f'All {len(man)} cues are there, whole, and join up.')
    sys.exit(bool(wrong))
