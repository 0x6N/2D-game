"""The end. Nell's Lullaby, all of it.

 0  A music box runs down on the bar where it has always run down, on the C sharp. One whole bar of nothing.
    The Linnet call answers, and it was never a call: it is the upbeat to the bars nobody would sing.
 A  Piano, and a cello walking down D C Bb A.
 A  The cello has the tune; the bass takes the long way down, by semitones; violins hang suspensions over it.
 B  F major. The pit band, one chair at a time.
 A  Verse and bridge at once. They were always two halves of a duet: violins sing the one, horns the other, the violas
    sew the same tune three times as fast (the Machine), and the lament goes on underneath and is not sad any more.
    It stops on the C sharp, where it stops. Two beats. The bird. And then F SHARP, for the first time in the whole song.
 .  D major. The lament comes down once more (D C B Bb A) as an inner voice, and lies down. The box finishes its own tune.

The only cue that may use LULLABY_END. Non-loop. Everything is in quarter beats; bars start at B(k)."""
from lib import *
from themes import *

# ------------------------------------------------------------------------------------------------------------ hands
# The font's "Expr." sounds ignore velocity: their loudness is breath (CC). So sustained lines are written with a
# breath curve and struck ones with velocities, scaled so that one number means the same loudness for both.
BREATH = {17, 18, 21, 26, 31, 41, 51}
# struck instruments are not even across their compass; (pitch, dB) measured, and mostly undone here
UNEVEN = dict(harp=[(38, 3), (40, 1), (45, 0), (47, 5), (54, 4), (57, 1), (60, 5), (62, 5), (63, 0), (69, 3), (72, -2), (75, -3), (76, -7), (81, -9), (82, -14), (90, -16)],
              piano=[(50, 1), (64, 1), (70, 3), (75, 2), (76, -1), (78, -6), (80, -1), (82, -5), (91, -9)],
              mandolin=[(55, 4), (62, 2), (70, 2), (72, -1), (76, -4), (83, -6), (86, -9)], bpizz=[(28, 4), (33, 1), (40, 0), (41, 7), (44, 7), (47, 0), (57, -1)])


def level(v, x):
    """a loudness: a number, or marks [(beat, number), ...] joined by straight lines"""
    return float(np.interp(x, [a for a, _ in v], [b for _, b in v])) if isinstance(v, (list, tuple)) else float(v)


def curve(tr, t0, t1, f, step=0.1):
    """breath: f(beat) in velocity-like numbers, from t0 to t1"""
    k = max(1, int(np.ceil((t1 - t0) / step)))
    for i in range(k):
        x = t0 + (t1 - t0) * i / k
        tr.cc.append((max(0, x - 0.03), 11, int(max(1, min(127, round(1.2 * f(x)))))))


def strike(tr, t, d, p, v=70):
    off = UNEVEN.get(tr.inst)
    if off:
        v *= 10 ** (-0.65 * np.interp(n(p), [a for a, _ in off], [b for _, b in off]) / 33.3)
    return tr.note(t, d, p, max(1, min(127, v)))


def sing(tr, t, seq, v=80, legato=0.98, bloom=0.08, fall=0.55):
    """A line with phrasing. seq as in Track.line; v a number or marks relative to the start of the line. Sustained
    notes open and close (bloom); the last note before a rest dies away to `fall`."""
    q = [(a.split(':')[0], a.split(':')[1]) for a in seq.split()]
    q = [(p, float(d.rstrip('~!.')), d[len(d.rstrip('~!.')):]) for p, d in q]
    at = 0.0
    for i, (p, d, fl) in enumerate(q):
        if p != 'r':
            a = t + at
            end = i + 1 == len(q) or q[i + 1][0] == 'r'
            hold = d * (0.42 if '.' in fl else 1.05 if '~' in fl else legato)
            k = 1.15 if '!' in fl else 1.0
            if INST[tr.inst][0] in BREATH:
                tr.note(a, hold, p, 80)
                pts = [(0, 1.0), (d, 0.92)] if d < 0.9 else [(0, 0.93), (d * 0.38, 1 + bloom), (d * 0.78, 0.99), (d, 0.84)]
                if end:
                    pts = [(0, 0.96), (d * 0.35, 1 + bloom / 2), (d * 0.6, 0.92), (d, fall)]
                xs, ys = [x for x, _ in pts], [y for _, y in pts]
                curve(tr, a, a + d, lambda x: level(v, x - t) * np.interp(x - a, xs, ys) * (1 + (k - 1) * np.exp(-(x - a) / 0.3)))
            else:
                strike(tr, a, hold, p, level(v, at) * k)
        at += d
    return t + at


def voices(tr, t, bars, v=60, legato=1.02):
    """Chords as part-writing. bars: [(beats, [low..high]), ...]; a pitch that stays in its voice is held, not struck again.
    v: number or marks relative to t."""
    held, at = {}, 0.0
    for d, ps in bars + [(0, [])]:
        for k in list(held):
            if k >= len(ps) or ps[k] != held[k][0]:
                p, a = held.pop(k)
                if p:
                    tr.note(t + a, (at - a) * legato, p, 80)
        for k, p in enumerate(ps):
            held.setdefault(k, (p, at))
        at += d
    curve(tr, t, t + at, lambda x: level(v, x - t), 0.125)
    return t + at


def arp(tr, t, seq, step=0.5, v=56, ring=1.5, first=8):
    """a broken chord; the first note leans"""
    for i, p in enumerate(seq.split()):
        if p != 'r':
            strike(tr, t + i * step, ring if i else ring * 1.6, p, level(v, i * step) + (first if i == 0 else 0) - (3 if i % 2 else 0))


def conduct(c, marks, step=0.25):
    """Tempo as a line through marks [(beat, bpm), ...]. Makes c.seconds true, and returns beat->seconds and
    beat->nominal beat (perc and the game's chord map count nominal beats)."""
    xs, ys = [a for a, _ in marks], [b for _, b in marks]
    g = np.arange(0, c.beats + 24, step)
    bpm = np.round(np.interp(g + step / 2, xs, ys), 2)
    c.tempo = [(float(a), float(b)) for i, (a, b) in enumerate(zip(g, bpm)) if i == 0 or b != bpm[i - 1]]
    s = np.concatenate([[0], np.cumsum(step * 60 / bpm)])
    g = np.append(g, g[-1] + step)
    sec = lambda b: float(np.interp(b, g, s))
    c.bpm = c.beats * 60 / sec(c.beats)
    return sec, lambda b: sec(b) * c.bpm / 60


up = lambda s, k=12: transpose(s, k)
tail = lambda s, k: ' '.join(s.split()[k:])

# ------------------------------------------------------------------------------------------------------------- plan
METER, KEY = 3, 'Dm'
BEATS = 157
TAIL = 4.5
LUFS = -18.5
B = lambda k: 1 + 3 * (k - 1)      # bar k of the piece; there is a one-beat upbeat
L = lambda k: B(k + 10)            # bar k of the lullaby proper (1-35), the arrival is L(36), then the coda

TEMPO = [(0, 80), (1, 82), (4, 78), (6.5, 70), (8, 58), (9, 48), (10, 42), (11.7, 42), (12, 86), (17, 86), (18, 78), (18.5, 58), (19, 66), (21, 68), (22, 62), (24, 55), (25, 60), (27, 72), (28, 80),
         (31, 84), (37, 87), (41.5, 80), (43, 86), (49, 85), (52, 77), (54, 80), (55, 87), (63, 89), (65.5, 82), (67, 89), (75, 87), (77.5, 84), (79, 95), (90, 99), (98, 98), (101, 88),
         (103, 90), (111, 93), (113.5, 88), (115, 93), (120, 89), (122, 78), (124, 62), (126, 56), (127.9, 56), (128, 84), (128.9, 82), (129, 58), (130, 57), (132, 61), (133, 53), (134.5, 47), (135.9, 42),
         (136, 58), (139, 66), (142, 62), (145, 50), (147, 41), (148, 50), (157, 54)]


def build():
    c = Cue('ending', 78, BEATS, space='hall', loop=False, seed=5)
    sec, nom = conduct(c, TEMPO)

    # the pit, left to right
    box = c.track('main', 'musicbox', gain=0, pan=0.05, send=0.5, human=0.005, vel_human=3)
    cel = c.track('main', 'celesta', gain=-6, pan=0.12, send=0.5, vel_human=3)
    bird = c.track('main', 'flute', gain=-3, pan=0.42, send=0.6, human=0.004)
    pno = c.track('main', 'piano', gain=-1, pan=-0.08, send=0.38, human=0.010, vel_human=4)
    harp = c.track('main', 'harp', gain=-6, pan=-0.45, send=0.42, vel_human=4)
    vc = c.track('main', 'cello', gain=-1.5, pan=0.26, send=0.42, human=0.016)
    vln = c.track('main', 'violin', gain=0, pan=-0.2, send=0.45, human=0.014)
    fl = c.track('main', 'flute', gain=-6, pan=0.12, send=0.45, human=0.012)
    ob = c.track('main', 'oboe', gain=-7, pan=0.16, send=0.42, human=0.012)
    cl = c.track('main', 'clarinet', gain=-4, pan=-0.12, send=0.42, human=0.014)
    hn = c.track('main', 'horns', gain=-2, pan=-0.3, send=0.55, human=0.012)
    acc = c.track('main', 'accordion', gain=-10, pan=0.3, send=0.35, human=0.010)
    man = c.track('main', 'mandolin', gain=-8, pan=-0.38, send=0.3, human=0.008)
    v1 = c.track('main', 'vfast', gain=0, pan=-0.3, send=0.5, human=0.010)
    v2 = c.track('main', 'v2slow', gain=-5, pan=-0.14, send=0.5, human=0.010)
    va = c.track('main', 'vaslow', gain=-6, pan=0.16, send=0.5, human=0.010)
    vam = c.track('main', 'vafast', gain=-9, pan=0.2, send=0.3, human=0.008)
    vcs = c.track('main', 'cslow', gain=-6, pan=0.28, send=0.45, human=0.010)
    cb = c.track('main', 'bslow', gain=-5, pan=0.12, send=0.4, human=0.010)
    ab = c.track('main', 'abass', gain=-4, pan=0.1, send=0.25, human=0.008)
    timp = c.track('main', 'timpani', gain=-6, pan=0.08, send=0.5, human=0.004)

    # ---------------------------------------------------------------------------------- 0: where it has always stopped
    sing(box, 0, up(LULLABY_A2_OPEN), v=[(0, 78), (4, 82), (7, 74), (10, 66)])
    for t, p, v in [(B(1), 'F4', 54), (B(1) + 1, 'D5', 46), (B(2), 'G4', 50), (B(2) + 1, 'D5', 42), (B(3), 'A4', 44)]:
        strike(box, t, 1, p, v)                                 # the left hand gives out first
    # bar 5: nothing at all.
    call = 'D6:0.5 G6:0.5 A6:0.12 E6:0.88~'
    sing(bird, B(6) + 1, call + ' F6:1.5', v=[(0, 74), (1, 78), (2, 66), (3, 44)], fall=0.3)
    sing(box, B(7), up(tail(LULLABY_END, 3)), v=[(0, 80), (3, 74), (6, 70)])
    sing(cel, B(7), tail(LULLABY_END, 3), v=[(0, 66), (3, 60), (6, 54)])
    voices(cb, B(7), [(3, ['G2']), (3, ['A2']), (6, ['D2'])], v=[(0, 44), (3, 54), (6, 46), (9, 40), (12, 40)])
    voices(vcs, B(7), [(3, ['D3']), (3, ['E3']), (6, ['D3'])], v=[(0, 46), (3, 56), (6, 48), (12, 34)])
    voices(va, B(7), [(3, ['Bb3']), (1, ['A3']), (2, ['G3']), (6, ['A3'])], v=[(0, 46), (3, 58), (6, 48), (12, 32)])
    voices(v2, B(7), [(4, ['D4']), (2, ['C#4']), (6, ['D4'])], v=[(0, 46), (3, 60), (6, 48), (12, 30)])
    sing(hn, B(9), 'E4:3 F4:3', v=[(0, 40), (3, 46), (6, 30)], fall=0.4)          # the second leans on the minor third; see L(36)
    return c


if __name__ == '__main__':
    c = build()
    print(round(c.seconds, 1))
