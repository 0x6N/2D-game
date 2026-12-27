"""A tiny scoring desk: write notes in beats, render them through a real sampled orchestra
(fluidsynth + MuseScore_General, MIT), then mix with numpy. Every cue in the game is built with this."""
import os, struct, subprocess, tempfile, hashlib, json
import threading
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
SF2 = '/usr/share/sounds/sf2/MuseScore_General_Full.sf2'
CACHE = os.path.join(os.path.dirname(__file__), '..', '..', '.cache', 'music')
os.makedirs(CACHE, exist_ok=True)

NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def n(s):
    """'F#4' -> 66"""
    if isinstance(s, (int, np.integer)):
        return int(s)
    p = NAMES[s[0].upper()]
    i = 1
    while i < len(s) and s[i] in '#b':
        p += 1 if s[i] == '#' else -1
        i += 1
    return p + 12 * (int(s[i:]) + 1)


# (bank, program) for the instruments we use. "x" variants respond to CC11 swells.
INST = dict(
    piano=(8, 0), grand=(0, 0), harpsi=(0, 6), celesta=(0, 8), glock=(0, 9), musicbox=(0, 10), vibes=(0, 11), marimba=(0, 12), xylo=(0, 13),
    tubular=(0, 14), dulcimer=(0, 15), reedorgan=(17, 20), accordion=(18, 21), bandoneon=(17, 23), nylon=(0, 24), mandolin=(16, 25), uke=(8, 24),
    abass=(0, 32), violin=(17, 40), slowviolin=(18, 40), viola=(17, 41), cello=(17, 42), contrabass=(17, 43),
    trem=(17, 44), pizz=(0, 45), harp=(0, 46), timpani=(0, 47), strings=(17, 48), slowstrings=(17, 49), choir=(17, 52), oohs=(17, 53),
    trumpet=(17, 56), trombone=(17, 57), tuba=(17, 58), mute=(17, 59), horns=(17, 60), brass=(17, 61),
    oboe=(17, 68), cor=(17, 69), bassoon=(17, 70), clarinet=(17, 71), piccolo=(17, 72), flute=(17, 73), recorder=(17, 74), whistle=(17, 78), ocarina=(17, 79),
    calliope=(17, 82), glass=(17, 92), kalimba=(0, 108), fiddle=(17, 110), tinker=(0, 112), woodblock=(0, 115), taiko=(0, 116), tom=(0, 117), castanets=(8, 115), bigdrum=(8, 116),
    vtrem=(21, 44), vpizz=(20, 45), vfast=(21, 48), vslow=(21, 49), v2pizz=(25, 45), v2fast=(26, 48), v2slow=(26, 49),
    vapizz=(30, 45), vafast=(31, 48), vaslow=(31, 49), cpizz=(40, 45), cfast=(41, 48), cslow=(41, 49), bpizz=(50, 45), bfast=(51, 48), bslow=(51, 49), ctrem=(41, 44),
    warmpad=(17, 89), bowed=(17, 92),
    kit=(128, 0), room=(128, 8), jazz=(128, 32), brush=(128, 40), orchkit=(128, 48), snare=(128, 56),
)


_cal_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'calib.json')
CALIB = json.load(open(_cal_path)) if os.path.exists(_cal_path) else {}
REF = -26.0  # every instrument at gain=0, velocity 80 plays at this loudness


class Track:
    """One instrument line. Times and durations are in quarter-note beats."""

    def __init__(self, inst, gain=0.0, pan=0.0, send=0.25, human=0.012, vel_human=6, lo=None, hi=None, width=1.0, delay=0.0):
        self.inst, self.gain, self.pan, self.send = inst, gain, pan, send
        self.human, self.vel_human, self.lo, self.hi, self.width, self.delay = human, vel_human, lo, hi, width, delay
        self.notes, self.cc = [], []

    def note(self, t, dur, pitch, vel=80):
        if pitch is None:
            return self
        self.notes.append((float(t), float(dur), n(pitch), int(vel)))
        return self

    def chord(self, t, dur, pitches, vel=70, strum=0.0):
        for i, p in enumerate(pitches):
            self.note(t + i * strum, dur - i * strum, p, vel - (2 * i if strum else 0))
        return self

    def line(self, t, seq, vel=80, legato=0.96, shape=None):
        """seq: 'A4:2 D5:1 E5:1.5 r:0.5' ; '~' suffix ties legato overlap, '!' accents, '.' staccato."""
        items = seq.split() if isinstance(seq, str) else seq
        total = sum(float(q.split(':')[1].rstrip('~!.')) if ':' in q else 1 for q in items)
        at = 0.0
        for q in items:
            name, d = q.split(':') if ':' in q else (q, '1')
            flags = d[len(d.rstrip('~!.')):]
            d = d.rstrip('~!.')
            # allow 0.5-style numbers that lost a trailing dot flag
            dur = float(d)
            v = vel
            if shape:
                v = vel * shape(at / max(total, 1e-6))
            if '!' in flags:
                v += 14
            leg = legato
            if '~' in flags:
                leg = 1.06
            if name != 'r':
                self.note(t + at, dur * (0.45 if flags.endswith('.') else leg), name, max(1, min(127, v)))
            at += dur
        return self

    def swell(self, t0, t1, v0, v1, steps=None):
        steps = steps or max(2, int((t1 - t0) * 6))
        for i in range(steps + 1):
            k = i / steps
            self.cc.append((t0 + (t1 - t0) * k, 11, int(max(0, min(127, v0 + (v1 - v0) * k)))))
        return self

    def breathe(self, t0, t1, period, lo=70, hi=112):
        t = t0
        while t < t1 - 1e-6:
            self.swell(t, t + period * 0.45, lo, hi)
            self.swell(t + period * 0.45, t + period, hi, lo)
            t += period
        return self


# How far from true the sampled soloists are, in cents, measured note by note: each figure holds from its note until the next one.
# The cello, who is Nell, was the worst of them: her F and her E, which are the whole tune, were a fifth of a semitone too close together.
# A good player listens; so before every note the strings are turned back by as much (`intonate`). Only for people playing one note at a time.
OUT_OF_TUNE = dict(
    cello='C2:-5 Eb2:6 F2:10 G2:-6 C3:-5 C#3:3 F3:11 A3:2 C#4:7 D4:12 F4:-10 G4:1 Ab4:-4 Bb4:13 B4:16',  # (her C sharp is allowed to lean a little: it wants to go up)
    violin='G3:1 D4:-2 F4:-4 G4:-7 Ab4:-1 C5:-7 D5:-9 Eb5:-3 F5:0 F#5:4 A5:-4 Eb6:-3', fiddle='G3:1 D4:-2 F4:-4 G4:-7 Ab4:-1 C5:-7 D5:-9 Eb5:-3 F5:0 F#5:4 A5:-4 Eb6:-3',
    viola='C3:1 Eb3:-5 F#3:9 A3:1 C4:-3 Eb4:1 F#4:2 A4:0 C5:-9 Eb5:-3', flute='C5:-1 E5:7 G5:4 Bb5:16 C#6:3', bassoon='C2:19 D2:-1 Ab2:-11 A2:-8 B2:-2 F3:2 Ab3:1', oboe='D4:-2 E4:-4 F#4:-1 A4:3 C5:-6 E5:-1 Ab5:-8',
    whistle='D5:7 E5:2 F5:7 F#5:-5 G5:-1 A5:6 Bb5:0 B5:14 C#6:2 D6:13 E6:3 F6:12 G6:16 B6:5')  # (a tin whistle may stay a hair sharp)
_tune = {}

# Nor is any plucked player even from key to key: a bass walking from E to F gets three times as loud, and there are two notes in the violas, B and C, that
# honk. dB against each one's own median, measured; each figure holds until the next.
UNEVEN_TOUCH = dict(
    bpizz='E1:2 F1:1 A1:0 C#2:-2 F2:6 A2:3 B2:0', cpizz='C2:2 C#2:1 D2:0 Ab2:2 A2:3 B2:-1 C#3:1 D3:-4 Eb3:0 E3:-1 F3:-2 F#3:-1 G3:-2 A3:2 B3:-4 C4:1 C#4:0 D4:-2',
    vapizz='C3:2 D3:-1 E3:0 F#3:2 G3:1 A3:4 B3:8 C#4:0 Eb4:1 E4:2 F4:1 F#4:-1 A4:0 B4:1 C#5:-1 D5:-2 E5:-3',
    vpizz='G3:1 Ab3:3 A3:0 Bb3:-1 C4:1 C#4:2 Eb4:3 E4:1 F#4:2 G4:1 Ab4:3 A4:-1 B4:-2 C5:2 D5:0 F#5:-3 G5:0 Ab5:-1 B5:-2 C#6:-1',
    harp='A1:0 E2:-1 B2:2 Ab3:1 C4:4 Eb4:-1 F#4:0 A4:3 Bb4:2 C5:-1 Eb5:-2 E5:-5')


def even_touch(c, only=None, per=34):
    """Call last thing in build(). Every plucked player makes up for his own instrument with his finger (`per` dB for ten times the velocity), and as a whole
    stays exactly as loud as he was. (Not for players whose cue already does this for them: all of box, tea and trial, and whoever goes through `strike`.)"""
    for tr in (tr for ts in c.stems.values() for tr in ts if tr.inst in (only or UNEVEN_TOUCH) and tr.notes):
        tab = [(n(q.split(':')[0]), float(q.split(':')[1])) for q in UNEVEN_TOUCH[tr.inst].split()]
        off = [next((x for q, x in reversed(tab) if p >= q), 0.0) for _, _, p, _ in tr.notes]
        w = [(v / 80) ** (per / 10) for *_, v in tr.notes]
        tr.gain += 10 * np.log10(sum(a * 10 ** (o / 10) for a, o in zip(w, off)) / sum(w))
        tr.notes = [(t, d, p, int(max(1, min(127, round(v * 10 ** (-o / per)))))) for (t, d, p, v), o in zip(tr.notes, off)]
    return c


# Two of the blown and squeezed players, the same way: dB on a held note / on a quick one. The bassoon mumbles just where his big notes are.
UNEVEN_BREATH = dict(bassoon='Bb1:-2/-4 C2:0/-1 F2:0/0 D3:1/0 F3:-3/-3 Ab3:3/2 B3:1/0 D4:-5/-6 F4:-1/-4', bandoneon='G3:4/1 C4:1/0 C#4:-3/-3 F#4:-2/-3 Bb4:0/0 F5:1/2 G5:3/1 A5:2/2')


def uneven_breath(inst, p, sec):
    """How many dB too loud this player will be on this note, if it lasts so many seconds."""
    w = next((q.split(':')[1] for q in reversed(UNEVEN_BREATH.get(inst, '').split()) if n(q.split(':')[0]) <= n(p)), '0/0')
    return float(np.interp(sec, [0.2, 0.6], [float(x) for x in w.split('/')[::-1]]))


def intonate(inst, notes, delay=0.0):
    """Channel fine tuning (RPN 1), set just before each note of a line. Nothing for chords, or for anybody who is already in tune."""
    if inst not in OUT_OF_TUNE or not notes:
        return []
    if inst not in _tune:
        _tune[inst] = [(n(q.split(':')[0]), float(q.split(':')[1])) for q in OUT_OF_TUNE[inst].split()]
    ns = sorted(notes)
    if sum(1 for a, b in zip(ns, ns[1:]) if b[0] - a[0] < 0.03) > 0.15 * len(ns):
        return []
    out, last = [], None
    for t, d, p, v in ns:
        c = next((x for q, x in reversed(_tune[inst]) if p >= q), 0.0)
        if c != last:
            k, w = max(0.0, t + delay), int(round(8192 - c * 81.92))
            out += [(k, 101, 0), (k, 100, 1), (k, 38, w & 127), (k, 6, w >> 7)]
            last = c
    return out


def _vlq(v):
    b = [v & 0x7F]
    v >>= 7
    while v:
        b.append((v & 0x7F) | 0x80)
        v >>= 7
    return bytes(reversed(b))


def _midi(track, tempo_map, seed, end_beat):
    PPQ = 480
    rng = np.random.default_rng(seed)
    bank, prog = INST[track.inst] if isinstance(track.inst, str) else track.inst
    ch = 9 if bank == 128 else 0
    ev = []
    ev.append((0, 0, bytes([0xB0 | ch, 0, bank if bank < 128 else 0])))
    ev.append((0, 0, bytes([0xB0 | ch, 32, 0])))
    ev.append((0, 1, bytes([0xC0 | ch, prog])))
    ev.append((0, 1, bytes([0xB0 | ch, 7, 110])))
    # The "Expr." presets take their dynamics from breath (CC2); everything else from expression (CC11).
    dyn = 2 if bank in (17, 18, 21, 26, 31, 41, 51) else 11
    ev.append((0, 1, bytes([0xB0 | ch, dyn, 96])))
    for t, c, v in track.cc:
        ev.append((max(0, int(round(t * PPQ))), 2, bytes([0xB0 | ch, dyn if c == 11 else c, v])))
    for t, d, p, v in track.notes:
        j = rng.normal(0, track.human) if track.human else 0
        vv = int(max(1, min(127, v + rng.normal(0, track.vel_human)))) if track.vel_human else v
        a = max(0, int(round((t + j + track.delay) * PPQ)))
        b = max(a + 12, int(round((t + j + track.delay + d) * PPQ)))
        ev.append((a, 4, bytes([0x90 | ch, p, vv])))
        ev.append((b, 3, bytes([0x80 | ch, p, 0])))
    for beat, bpm in tempo_map:
        us = int(60e6 / bpm)
        ev.append((int(round(beat * PPQ)), -1, b'\xff\x51\x03' + struct.pack('>I', us)[1:]))
    ev.append((int(end_beat * PPQ), 9, b'\xff\x2f\x00'))
    ev.sort(key=lambda e: (e[0], e[1]))
    data, last = b'', 0
    for t, _, m in ev:
        data += _vlq(t - last) + m
        last = t
    return b'MThd' + struct.pack('>IHHH', 6, 0, 1, PPQ) + b'MTrk' + struct.pack('>I', len(data)) + data


def _cached(mid):
    """Renders a MIDI file unless it is already in the cache. Returns its path, or the audio itself if there is nowhere to keep it."""
    key = hashlib.sha1(mid).hexdigest()[:20]
    path = os.path.join(CACHE, key + '.npy')
    if os.path.exists(path):
        try:
            np.load(path, mmap_mode='r')
            os.utime(path)  # so that pruning drops what has gone longest without being used
            return path
        except Exception:
            pass
    with tempfile.TemporaryDirectory() as d:
        m, w = os.path.join(d, 'a.mid'), os.path.join(d, 'a.raw')
        with open(m, 'wb') as f:
            f.write(mid)
        subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.6', '-r', str(SR), '-O', 'float', '-T', 'raw', '-F', w, SF2, m],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        x = np.fromfile(w, dtype=np.float32).reshape(-1, 2)
    try:
        tmp = f'{path}.{os.getpid()}.{threading.get_ident()}.tmp.npy'
        np.save(tmp, x)
        os.replace(tmp, path)
        _prune()
        return path
    except OSError:
        return x  # no room: the render is still good, it is just not remembered


def _render(mid):
    r = _cached(mid)
    return np.load(r) if isinstance(r, str) else r


def _prune(cap=8e9, keep=6e9):
    """Keeps the render cache to a few gigabytes by forgetting whatever has gone longest without being used."""
    fs = []
    for q in os.scandir(CACHE):
        try:
            st = q.stat()
        except OSError:
            continue
        fs.append((st.st_mtime, st.st_size, q.path))
    total = sum(f[1] for f in fs)
    if total <= cap:
        return
    for _, size, q in sorted(fs):
        if total <= keep:
            break
        try:
            os.remove(q)
            total -= size
        except OSError:
            pass


# ---------------------------------------------------------------- effects

def db(x):
    return 10 ** (x / 20)


def filt(x, kind, freq, order=2):
    sos = butter(order, np.array(freq) / (SR / 2), btype=kind, output='sos')
    return sosfilt(sos, x, axis=0)


def shelf(x, freq, gain_db, high=True):
    """Gentle first-order shelf."""
    part = filt(x, 'high' if high else 'low', freq, 1)
    return x + part * (db(gain_db) - 1)


_IR = {}


def ir(kind='room', seed=3):
    """Synthetic but believable: early reflections + frequency-dependent diffuse tail."""
    if (kind, seed) in _IR:
        return _IR[(kind, seed)]
    T, pre, bright, size = dict(room=(0.7, 0.008, 6500, 1.0), chamber=(1.35, 0.016, 5600, 1.5), hall=(2.6, 0.026, 4800, 2.2), attic=(1.9, 0.012, 2900, 1.2), cathedral=(4.2, 0.04, 4000, 3))[kind]
    rng = np.random.default_rng(seed)
    L = int(SR * (T * 1.15 + pre))
    t = np.arange(L) / SR
    out = np.zeros((L, 2))
    bands = [(60, 300, 1.12), (300, 1200, 1.0), (1200, 3600, 0.74), (3600, 9000, 0.42)]
    for lo, hi, k in bands:
        nz = rng.standard_normal((L, 2))
        b = filt(nz, 'band', [lo, min(hi, 20000)], 2)
        b /= np.sqrt(np.mean(b ** 2)) + 1e-9
        out += b * np.exp(-6.9 * t / (T * k))[:, None] * (0.9 if hi < 4000 else 0.45)
    build = 1 - np.exp(-t / (0.012 * size))
    out *= build[:, None]
    out = filt(out, 'low', bright, 1)
    e = np.zeros((L, 2))
    for i in range(11):
        d = pre + size * 0.0035 * (i + 1) ** 1.35 + rng.uniform(0, 0.003)
        k = int(d * SR)
        if k < L:
            pan = rng.uniform(-0.8, 0.8)
            g = 0.75 ** i * rng.choice([-1, 1])
            e[k, 0] += g * (1 - pan) * 6
            e[k, 1] += g * (1 + pan) * 6
    out = np.roll(out, int(pre * SR), axis=0)
    out[:int(pre * SR)] = 0
    out = out + filt(e, 'low', bright * 1.2, 1)
    out /= np.sqrt(np.sum(out ** 2) / 2)
    _IR[(kind, seed)] = out
    return out


def reverb(x, kind):
    h = ir(kind)
    return np.stack([fftconvolve(x[:, c], h[:, c])[:len(x)] for c in (0, 1)], axis=1)


def compress(x, thresh=-18, ratio=2.2, attack=0.012, release=0.18, makeup=0):
    """Feed-forward RMS-ish compressor, vectorised in blocks."""
    blk = 128
    m = np.max(np.abs(x), axis=1)
    pad = (-len(m)) % blk
    lv = np.sqrt(np.mean(np.pad(m, (0, pad)).reshape(-1, blk) ** 2, axis=1)) + 1e-9
    ldb = 20 * np.log10(lv)
    want = np.minimum(0, (thresh - ldb) * (1 - 1 / ratio))
    g = np.empty_like(want)
    a, r = np.exp(-blk / SR / attack), np.exp(-blk / SR / release)
    s = 0.0
    for i, w in enumerate(want):
        k = a if w < s else r
        s = w + (s - w) * k
        g[i] = s
    gi = np.interp(np.arange(len(m)), np.arange(len(g)) * blk + blk / 2, g)
    return x * db(gi + makeup)[:, None]


def limit(x, ceiling=-1.0):
    c = db(ceiling)
    peak = np.max(np.abs(x), axis=1)
    if peak.max() <= c:
        return x
    # lookahead peak limiter via windowed max of required gain reduction
    need = np.minimum(1, c / np.maximum(peak, 1e-9))
    w = 220
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = uniform_filter1d(minimum_filter1d(need, w * 2 + 1), w)
    y = x * g[:, None]
    return np.clip(y, -c, c)


def lufs(x):
    """Approximate integrated loudness (K-weighting-ish, gated)."""
    y = filt(x, 'high', 60, 2)
    y = shelf(y, 1500, 4.0, True)
    b = int(SR * 0.4)
    m = [np.mean(y[i:i + b] ** 2) * 2 for i in range(0, max(1, len(y) - b), b // 4)]
    m = np.array(m) + 1e-12
    l = -0.691 + 10 * np.log10(m)
    g = m[l > -70]
    if len(g) == 0:
        return -99.0
    rel = -0.691 + 10 * np.log10(np.mean(g)) - 10
    g = m[(l > -70) & (l > rel)]
    return float(-0.691 + 10 * np.log10(np.mean(g)))


class Cue:
    """A piece made of named stems. Loops seamlessly: we render two passes and keep the second."""

    def __init__(self, name, bpm, beats, space='chamber', loop=True, tail=0.0, seed=1):
        self.name, self.bpm, self.beats, self.space, self.loop, self.tail, self.seed = name, bpm, beats, space, loop, tail, seed
        self.stems = {}
        self.tempo = [(0, bpm)]

    def track(self, stem, inst, **k):
        t = Track(inst, **k)
        self.stems.setdefault(stem, []).append(t)
        return t

    def perc(self, stem, events, gain=0.0, send=0.12, human=0.004):
        """Haberdashery percussion (perc.py). events: (beat, name, vel, pan); see perc.grid."""
        self.percs = getattr(self, 'percs', [])
        self.percs.append((stem, list(events), gain, send, human))
        self.stems.setdefault(stem, [])

    @property
    def seconds(self):
        return self.beats * 60 / self.bpm

    def performance(self, sname, i, tr):
        """One player's part as MIDI: humanised once, then the very same performance on every pass, so that loops are periodic."""
        seed = int(hashlib.sha1(f'{self.name}{sname}{i}{self.seed}'.encode()).hexdigest()[:8], 16)
        rng = np.random.default_rng(seed)
        base = [(t + (rng.normal(0, tr.human) if tr.human else 0), d, p, int(max(1, min(127, v + (rng.normal(0, tr.vel_human) if tr.vel_human else 0))))) for t, d, p, v in tr.notes]
        src = Track(tr.inst, tr.gain, tr.pan, tr.send, 0, 0, width=tr.width, delay=tr.delay)
        src.notes, src.cc = base, list(tr.cc)
        if self.loop:
            src.notes = base + [(t + self.beats, d, p, v) for t, d, p, v in base] + [(t + self.beats * 2, d, p, v) for t, d, p, v in base if t < 16]
            src.cc = tr.cc + [(t + self.beats, c, v) for t, c, v in tr.cc] + [(t + self.beats * 2, c, v) for t, c, v in tr.cc if t < 16]
        src.cc = src.cc + intonate(tr.inst, src.notes, tr.delay)
        return _midi(src, self.tempo, seed, self.beats * (2 if self.loop else 1) + 16 + self.tail)

    def render(self, workers=4):
        jobs = [(sname, tr, self.performance(sname, i, tr)) for sname, tracks in self.stems.items() for i, tr in enumerate(tracks)]
        # Everything goes through the disk cache and is mixed one track at a time, one stem at a time: a long cue
        # held in memory all at once is several gigabytes, and other people are using this machine.
        with ThreadPoolExecutor(workers) as ex:
            audio = list(ex.map(lambda j: _cached(j[2]), jobs))
        spb = 60 / self.bpm
        total = int(SR * (self.beats * (2 if self.loop else 1) + 14 + self.tail) * spb)
        import perc as P
        percs = list(enumerate(getattr(self, 'percs', [])))
        order = []
        for k in [j[0] for j in jobs] + [p[1][0] for p in percs] + list(self.stems):
            if k not in order:
                order.append(k)
        res = {}
        for stem in order:
            dry, wet = np.zeros((total, 2), np.float32), np.zeros((total, 2), np.float32)
            for (sname, tr, mid_), a in zip(jobs, audio):
                if sname != stem:
                    continue
                if isinstance(a, str):
                    try:
                        a = np.load(a, mmap_mode='r')
                    except Exception:
                        a = _render(mid_)  # pruned from under us
                x = np.zeros((total, 2), np.float32)
                m = min(total, len(a))
                x[:m] = a[:m]
                if tr.lo:
                    x = filt(x, 'high', tr.lo, 2)
                if tr.hi:
                    x = filt(x, 'low', tr.hi, 2)
                mid, side = (x[:, 0] + x[:, 1]) / 2, (x[:, 0] - x[:, 1]) / 2 * tr.width
                pl, pr = np.cos((tr.pan + 1) * np.pi / 4) * 1.414, np.sin((tr.pan + 1) * np.pi / 4) * 1.414
                g = db(tr.gain + min(20, REF - CALIB.get(tr.inst, REF)))
                for ch, v in ((0, (mid + side) * (pl * g)), (1, (mid - side) * (pr * g))):
                    v = v.astype(np.float32)
                    dry[:, ch] += v
                    wet[:, ch] += v * np.float32(tr.send)
                del x, mid, side, v
            for i, (sname, ev, g, send, hum) in percs:
                if sname != stem:
                    continue
                rng = np.random.default_rng(self.seed * 31 + i)
                ev = [(b + (rng.normal(0, hum) / spb if hum else 0), a, v * rng.uniform(0.92, 1.05), q, k) for k, (b, a, v, q) in enumerate(sorted(ev))]
                if self.loop:
                    ev = ev + [(b + self.beats, a, v, q, k) for b, a, v, q, k in ev] + [(b + self.beats * 2, a, v, q, k) for b, a, v, q, k in ev if b < 16]
                x = (P.render(ev, total, spb) * db(g - 9)).astype(np.float32)
                dry += x
                wet += x * np.float32(send)
                del x
            res[stem] = (dry + reverb(filt(wet, 'high', 180, 1), self.space)).astype(np.float32)
            del dry, wet
        return res

    def crop(self, x, lead=1.6):
        """The second pass, with what would have come next folded into its first 60 ms, then a little repeat
        so the player can put its loop points anywhere (MP3 decoders disagree about where a file starts)."""
        if not self.loop:
            return x
        s, f = int(round(SR * self.seconds)), int(SR * 0.06)
        y = x[s:s * 2].copy()
        k = np.linspace(0, 1, f)[:, None]
        y[:f] = y[:f] * np.sin(k * np.pi / 2) + x[s * 2:s * 2 + f] * np.cos(k * np.pi / 2)
        return np.concatenate([y, y[:int(SR * lead)]])


def balance(c, stem=None):
    """Print how loud each track sits over time: the closest thing to listening on a deaf machine."""
    ref = None
    for sname, tracks in c.stems.items():
        if stem and sname != stem:
            continue
        for tr in tracks:
            solo = Cue(c.name, c.bpm, c.beats, c.space, loop=False)
            solo.tempo = c.tempo
            solo.stems = {'m': [tr]}
            y = solo.render()['m'][:int(SR * c.seconds)]
            step = max(1.0, c.seconds / 48)
            act = [np.sqrt(np.mean(y[int(SR * a):int(SR * (a + step))] ** 2)) for a in np.arange(0, c.seconds - step + 0.01, step)]
            print(f'{sname[:8]:8s} {tr.inst:11s} {lufs(y):6.1f}  ' + ''.join(' .:-=+*#%@'[int(max(0, min(9, (20 * np.log10(a + 1e-6) + 58) / 3.8)))] for a in act))


def spectrum(x):
    """Energy per band in dB relative to the total; a quick mud/harshness check."""
    m = x.mean(axis=1)
    f = np.abs(np.fft.rfft(m * np.hanning(len(m)))) ** 2
    fr = np.fft.rfftfreq(len(m), 1 / SR)
    tot = f.sum()
    out = {}
    for lo, hi in [(20, 80), (80, 200), (200, 500), (500, 1500), (1500, 4000), (4000, 9000), (9000, 18000)]:
        out[f'{lo}-{hi}'] = round(10 * np.log10(f[(fr >= lo) & (fr < hi)].sum() / tot + 1e-9), 1)
    return out


def encode(x, path, kbps=112):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    codec = ['-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-joint_stereo', '1'] if path.endswith('.mp3') else (['-c:a', 'libvorbis', '-q:a', '4'] if path.endswith('.ogg') else [])
    root, ext = os.path.splitext(path)
    new = f'{root}.new{ext}'  # (all or nothing: half a file would be worse than an old one)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', *codec, new], input=pcm, check=True)
    os.replace(new, path)
