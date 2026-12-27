"""The end. Nell's Lullaby, all of it.

The cello has been Nell all through the score, and the flute has only ever been a bird with four notes. Here they are given parts.

  0     A music box runs down on the bar where it has always run down, on the C sharp. A whole bar of nothing. The bird
        answers; it was never a call, it is the upbeat to the bars nobody would sing.
  A     Piano, and the cello walking down D C Bb A.
  A'    The cello has the tune. The bass takes the long way down, by semitones, and one violin hangs suspensions above it.
  B     F major. The flute, which can sing after all, and the pit band, one chair at a time.
  A"    Instead of the tutti everyone expects: verse (cello) and bridge (flute) at once. They were always the two halves of
        a duet. The low notes of the Stitch turn out to be the circle of fifths: D G C F Bb E A. A music box does the sewing.
  A'''  And then the tutti, with the parts exchanged: flute and violins sing her mother's tune, cello and horns her daughter's,
        the Machine in the middle, the lament underneath. It stops on the C sharp, where it stops; the treadle coasts.
        The bird. And then F SHARP, for the first time in the whole song.
  .     D major. The lament comes down once more, D C B Bb A, as an inner voice, and lies down. The box finishes its tune.
        A thread is cut. The bird.

The only cue that may use LULLABY_END. No loop. Beats are quarters; bar k starts at B(k) (there is a one-beat upbeat).
Run this file for the clock (seconds of every event, for whoever is staging the scene)."""
from lib import *
from themes import *
from perc import grid

# ------------------------------------------------------------------------------------------------------------ hands
# The font's "Expr." sounds ignore velocity: their loudness is breath (CC). So sustained lines are written with a
# breath curve and struck ones with velocities, scaled so that one number means the same loudness for both.
BREATH = {17, 18, 21, 26, 31, 41, 51}
# no instrument is even across its compass; (pitch, dB) as measured, mostly undone here
UNEVEN = dict(cello=[(36, 1), (50, 1), (56, 0), (57, -1), (60, -1), (61, 2), (64, 3), (65, 1), (67, 0), (70, -3), (77, -4)], flute=[(60, -2), (69, 0), (84, 1), (85, 3)], tuba=[(28, -3), (35, 0), (40, 1), (44, 1), (45, 4), (49, 4), (50, 2)],
              trombone=[(40, -8), (43, -8), (44, -1), (57, 0), (60, 2), (61, 0)], bassoon=[(34, -2), (41, 0), (52, 1), (53, -3), (55, -2), (56, 3), (59, 2), (61, 2), (62, -4), (65, -1)],
              harp=[(38, 3), (40, 1), (45, 0), (47, 5), (54, 4), (57, 1), (60, 5), (62, 5), (63, 0), (69, 3), (72, -2), (75, -3), (76, -7), (81, -9), (82, -14), (90, -16)],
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


def even(tr, p):
    off = UNEVEN.get(tr.inst)
    return 10 ** (-0.65 * np.interp(n(p), [a for a, _ in off], [b for _, b in off]) / 33.3) if off else 1.0


def strike(tr, t, d, p, v=70):
    return tr.note(t, d, p, max(1, min(127, v * even(tr, p))))


def sing(tr, t, seq, v=80, legato=0.98, bloom=0.08, fall=0.55, vib=0):
    """A line with phrasing. seq as in Track.line; v a number or marks counted from the start of the line. Sustained
    notes open and close (bloom); the last note before a rest dies away to `fall`; vib warms the long ones."""
    q = [(a.split(':')[0], a.split(':')[1]) for a in seq.split()]
    q = [(p, float(d.rstrip('~!.')), d[len(d.rstrip('~!.')):]) for p, d in q]
    at = 0.0
    for i, (p, d, fl) in enumerate(q):
        if p != 'r':
            a = t + at
            end = i + 1 == len(q) or q[i + 1][0] == 'r'
            hold = d * (0.42 if '.' in fl else 1.05 if '~' in fl else legato)
            k, e = 1.15 if '!' in fl else 1.0, even(tr, p)
            if INST[tr.inst][0] in BREATH:
                tr.note(a, hold, p, 80)
                pts = [(0, 1.0), (d, 0.92)] if d < 0.9 else [(0, 0.93), (d * 0.38, 1 + bloom), (d * 0.78, 0.99), (d, 0.84)]
                if end:
                    pts = [(0, 0.96), (d * 0.35, 1 + bloom / 2), (d * 0.6, 0.92), (d, fall)]
                xs, ys = [x for x, _ in pts], [y for _, y in pts]
                curve(tr, a, a + d, lambda x: e * level(v, x - t) * np.interp(x - a, xs, ys) * (1 + (k - 1) * np.exp(-(x - a) / 0.3)))
                if vib and d >= 1:
                    tr.cc += [(a + d * x, 1, int(vib * min(1, max(0, (x - 0.2) / 0.35)))) for x in (0, 0.2, 0.3, 0.4, 0.5, 0.6)] + [(a + d, 1, 0)]
            else:
                strike(tr, a, hold, p, level(v, at) * k)
        at += d
    return t + at


def voices(tr, t, bars, v=60, legato=1.02):
    """Chords as part-writing. bars: [(beats, 'low .. high'), ...]; a pitch that stays in its voice is held, not struck
    again. v: a number or marks counted from t."""
    held, at = {}, 0.0
    for d, ps in [(d, s.split()) for d, s in bars] + [(0, [])]:
        for k in list(held):
            if k >= len(ps) or ps[k] != held[k][0]:
                p, a = held.pop(k)
                if p != 'r':
                    tr.note(t + a, (at - a) * legato, p, 80)
        for k, p in enumerate(ps):
            held.setdefault(k, (p, at))
        at += d
    curve(tr, t, t + at, lambda x: level(v, x - t), 0.125)
    return t + at


def arp(tr, t, seq, step=0.5, v=56, ring=1.5, first=8, damp=3.0):
    """a broken chord; the first note leans; everything is damped `damp` beats after it starts"""
    for i, p in enumerate(seq.split()):
        if p != 'r':
            strike(tr, t + i * step, min(damp - i * step, ring if i else max(ring, 1.4)), p, level(v, i * step) + (first if i == 0 else 0) - (3 if i % 2 else 0))


def bite(tr, skip=2500, attack=-2400):
    """Bowed samples take a fifth of a second to speak. Start a little way in (samples), with a shorter attack (timecents)."""
    for gen, val in ((0, skip), (34, attack)):
        d = max(0, min(16383, 8192 + val))
        tr.cc += [(0, 99, 120), (0, 98, gen), (0, 38, d & 127), (0, 6, d >> 7)]
    return tr


def slide(tr, t, frm, ms=110):
    """the hand travels up the string into the note at beat t"""
    tr.cc += [(max(0, t - 0.10), 65, 127), (max(0, t - 0.10), 5, ms >> 7), (max(0, t - 0.10), 37, ms & 127), (max(0, t - 0.07), 84, n(frm)), (t + 0.3, 65, 0)]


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
drop = lambda s, k: ' '.join(s.split()[k:])

# ------------------------------------------------------------------------------------------------------------- plan
METER, KEY = 3, 'Dm'
BEATS = 176
TAIL = 3.0
LUFS = -18.0
B = lambda k: 1 + 3 * (k - 1)      # bar k of the piece
L = lambda k: B(k + 9)             # bar k of the lullaby proper: A 1, A' 9, B 17, duet 25, tutti 33, the call 41, the end 42-44, coda

TEMPO = [(0, 83), (1, 85), (4, 81), (6.5, 73), (8, 60), (9, 48), (10, 42), (11.7, 42), (12, 92), (17, 92), (18, 80), (18.5, 60), (19, 67), (21, 70), (22, 64), (24, 58), (25, 66), (26.5, 78),
         (28, 90), (34, 94), (38.5, 85), (40, 93), (47, 91), (49.5, 80), (51, 87), (52, 94), (60, 97), (62.5, 88), (64, 97), (72, 93), (74.5, 90), (76, 102), (87, 106), (95, 105), (98, 94), (99.5, 76),
         (100, 89), (110.5, 88), (112, 94), (119, 95), (123, 89), (124, 95), (132, 98), (134.5, 93), (136, 98), (141, 94), (143, 82), (145, 65), (147, 60), (148.9, 60), (149, 88), (149.9, 86), (150, 59),
         (151, 59), (153, 63), (154, 55), (155.5, 49), (156.9, 44), (157, 61), (160, 68), (163, 65), (166, 53), (168, 44), (169, 58), (176, 60)]


def build():
    c = Cue('ending', 78, BEATS, space='hall', loop=False, seed=5)
    sec, nom = conduct(c, TEMPO)

    # the pit, roughly left to right
    box = c.track('main', 'musicbox', gain=-1.5, pan=0.05, send=0.5, human=0.005, vel_human=3)
    cel = c.track('main', 'celesta', gain=-6, pan=0.12, send=0.5, vel_human=3)
    bird = c.track('main', 'flute', gain=-3, pan=0.45, send=0.75, human=0.004)
    fl = c.track('main', 'flute', gain=0, pan=0.16, send=0.45, human=0.012)
    pno = c.track('main', 'piano', gain=-1, pan=-0.08, send=0.38, human=0.010, vel_human=4)
    harp = c.track('main', 'harp', gain=-6, pan=-0.45, send=0.42, vel_human=4)
    vc = bite(c.track('main', 'cello', gain=-1, pan=0.24, send=0.42, human=0.014, delay=-0.02), 1200, -1200)
    vln = c.track('main', 'violin', gain=0, pan=-0.2, send=0.45, human=0.014, delay=-0.03)
    ob = c.track('main', 'oboe', gain=-4.5, pan=0.2, send=0.42, human=0.012)
    cl = c.track('main', 'clarinet', gain=-4, pan=-0.12, send=0.42, human=0.014)
    hn = c.track('main', 'horns', gain=-2, pan=-0.3, send=0.55, human=0.012)
    acc = c.track('main', 'accordion', gain=-10, pan=0.3, send=0.35, human=0.010)
    man = c.track('main', 'mandolin', gain=-8, pan=-0.38, send=0.3, human=0.008)
    v1 = bite(c.track('main', 'vfast', gain=2.0, pan=-0.3, send=0.5, human=0.010, delay=-0.03), 1500, -1200)
    v2 = c.track('main', 'v2slow', gain=-5, pan=-0.14, send=0.5, human=0.010, delay=-0.10)
    va = c.track('main', 'vaslow', gain=-6, pan=0.16, send=0.5, human=0.010, delay=-0.10)
    vam = bite(c.track('main', 'vafast', gain=-8, pan=0.2, send=0.3, human=0.008))
    vcs = c.track('main', 'cslow', gain=-6, pan=0.28, send=0.45, human=0.010, delay=-0.10)
    cb = bite(c.track('main', 'bslow', gain=-5, pan=0.12, send=0.4, human=0.010, delay=-0.03), 1500, -1500)
    ab = c.track('main', 'abass', gain=-4, pan=0.1, send=0.25, human=0.008)
    timp = c.track('main', 'timpani', gain=-6, pan=0.08, send=0.5, human=0.004)
    gl = c.track('main', 'glock', gain=-7, pan=0.1, send=0.6, human=0.005)
    tu = c.track('main', 'tuba', gain=-6, pan=0.2, send=0.45, human=0.008)
    tb = c.track('main', 'trombone', gain=-7, pan=0.34, send=0.5, human=0.008)
    tp = c.track('main', 'trumpet', gain=-6, pan=0.22, send=0.5, human=0.008)

    # ---------------------------------------------------------------------------------- 0: where it has always stopped
    sing(box, 0, up(LULLABY_A2_OPEN), v=[(0, 78), (4, 82), (7, 74), (10, 66)])
    for t, p, v in [(B(1), 'F4', 54), (B(1) + 1, 'D5', 46), (B(2), 'G4', 50), (B(2) + 1, 'D5', 42), (B(3), 'A4', 44)]:
        strike(box, t, 1, p, v)                                 # the left hand gives out first
    # bar 5: nothing at all.
    call = 'D6:0.5 G6:0.5 A6:0.12 E6:0.88~'
    sing(bird, B(6) + 1, call + ' F6:1.5', v=[(0, 74), (1, 78), (2, 66), (3, 44)], fall=0.3)
    sing(box, B(7), up(drop(LULLABY_END, 3)), v=[(0, 80), (3, 74), (6, 70)])
    sing(cel, B(7), drop(LULLABY_END, 3), v=[(0, 66), (3, 60), (6, 54)])
    voices(cb, B(7), [(3, 'G2'), (3, 'A2'), (5, 'D2')], v=[(0, 44), (3, 54), (6, 46), (9, 36), (11, 26)])
    voices(vcs, B(7), [(3, 'D3'), (3, 'E3'), (5, 'D3')], v=[(0, 46), (3, 56), (6, 48), (11, 26)])
    voices(va, B(7), [(3, 'Bb3'), (1, 'A3'), (2, 'G3'), (5, 'A3')], v=[(0, 46), (3, 58), (6, 48), (11, 26)])
    voices(v2, B(7), [(4, 'D4'), (2, 'C#4'), (5, 'D4')], v=[(0, 46), (3, 60), (6, 48), (11, 26)])
    sing(hn, B(9), 'E4:3 F4:3', v=[(0, 42), (3, 48), (6, 32)], fall=0.4)          # the second leans on the minor third; compare L(44)

    # ---------------------------------------------------------------------------------- A: piano, and a cello underneath
    for k, s in enumerate(['D3 A3 D4 F4 D4 A3', 'C3 G3 C4 E4 C4 G3', 'Bb2 F3 Bb3 D4 Bb3 F3', 'A2 E3 G3 C#4 E4 r', 'F2 D3 A3 D4 A3 D3', 'G2 D3 Bb3 D4 Bb3 Bb2', 'A2 E3 G3 E4 C#4 E3', 'A2 E3 A3 C#4 E4 r']):
        arp(pno, L(1 + k), s, v=[(0, 44 + (k > 3) * 3), (1.5, 50 + (k > 3) * 3), (3, 42)], ring=0.5 if k == 1 else 0.95)
    sing(pno, L(1) - 1, LULLABY_A1, v=[(0, 62), (1.5, 78), (4.5, 74), (7.5, 70), (10, 72), (12, 62)])
    sing(pno, L(5) - 1, LULLABY_A2_OPEN, v=[(0, 66), (1.5, 86), (4.5, 80), (7.5, 74), (10, 72)])
    sing(pno, L(5), 'F5:1.5 E5:0.5 D5:1 D5:1.5 C5:0.5 Bb4:1 C#5:1.5 B4:0.5 G4:1 E4:2', v=[(0, 58), (6, 52), (11, 46)])   # a second voice, a third below
    sing(vc, L(1), 'D3:3 C3:3 Bb2:3 A2:3', v=[(0, 56), (3, 60), (9, 62), (12, 52)], bloom=0.14, vib=20)
    sing(vc, L(5), 'D3:1 F3:1 A3:1 Bb3:2 G3:1 G3:1.5 F3:0.5 E3:1 A2:1 E3:1', v=[(0, 58), (3, 68), (6, 64), (9, 56), (11, 66)], vib=20)

    # ---------------------------------------------------------------------------------- A': the cello's turn
    sing(vc, L(9) - 1, up(LULLABY_A1, -12), v=[(0, 66), (1.5, 79), (4.5, 76), (7.5, 74), (10, 77), (12, 66)], bloom=0.10, vib=24)
    sing(vc, L(13) - 1, up(LULLABY_A2, -12), v=[(0, 70), (1.5, 89), (4.5, 83), (7.5, 77), (10, 73), (12, 62)], bloom=0.10, vib=24)
    slide(vc, L(13), 'A3', 130)
    voices(cb, L(9), [(2, 'D2'), (1, 'C#2'), (2, 'C2'), (1, 'B1'), (2, 'Bb1'), (1, 'G#1'), (3, 'A1'), (3, 'F2'), (2, 'G2'), (1, 'Bb2'), (2, 'A2'), (1, 'A1'), (1, 'D2'), (1, 'Bb1'), (1, 'C2')],
           v=[(0, 66), (9, 76), (12, 70), (15, 62), (18, 64), (21, 74), (24, 70)])
    cradle = lambda t, seq, v, ring: arp(harp, t, seq, step=0.06, v=v, ring=ring, first=0, damp=ring)      # long, short: the harp rocks
    for k, (a, b) in enumerate([('D3 A3 D4 A4', 'A3 C#4 E4 A4'), ('C3 G3 C4 G4', 'G3 B3 D4 G4'), ('Bb2 F3 Bb3 F4', 'G#3 B3 D4')]):
        cradle(L(9 + k), a, 66, 1.9)
        cradle(L(9 + k) + 2, b, 56, 0.9)
    cradle(L(12), 'A2 E3 G3', 66, 1.0)
    for k, s in enumerate(['r r G3 A3 C#4 E4', 'F2 D3 A3 D4 F4 D4', 'G2 D3 G3 Bb3 D4 Bb3', 'A2 E3 G3 A3 C#4 E3', 'D3 A3 Bb2 F3 C3 G3']):
        arp(harp, L(12 + k), s, v=[(0, 56), (1.5, 62), (3, 56)], ring=0.6)
    sing(vln, L(9), 'A5:3~ A5:1 G5:2~ G5:1 F5:2~ F5:1 E5:2', v=[(0, 48), (3, 62), (4, 56), (6, 64), (7, 56), (9, 66), (10, 58), (12, 44)], bloom=0.04)      # 6-5, 6-5, 6-5
    sing(vln, L(13), 'D5:5 G5:3~ E5:1 F5:1', v=[(0, 46), (4, 56), (5.5, 66), (8, 62), (10, 58)], bloom=0.05)
    sing(cl, L(14), 'Bb4:1.5 A4:0.5 G4:1 G4:1.5 F4:0.5 E4:1 F4:1 F4:0.5 G4:0.5 A4:0.5 Bb4:0.5', v=[(0, 58), (3, 68), (6, 60), (7, 62), (9, 80)])

    # ---------------------------------------------------------------------------------- B: the pit, one chair at a time
    sing(fl, L(17), LULLABY_B, v=[(0, 86), (2, 98), (5, 90), (9, 94), (12, 84), (14, 102), (17, 96), (21, 100), (23, 104)], bloom=0.10)
    sing(vln, L(21), 'D5:1 F5:1 Bb5:1 A5:2 F5:1 G5:1.5 F5:0.5 E5:1 E5:2', v=[(0, 64), (3, 82), (9, 92), (11, 104)])
    sing(ob, L(23), 'G5:1.5 F5:0.5 E5:1 E5:2', v=[(0, 58), (5, 78)])
    for k, b1, b3 in [(17, 'F2', 'C2'), (18, 'E2', 0), (19, 'D2', 'A1'), (20, 'C2', 0), (21, 'Bb1', 'F2'), (22, 'A1', 'C2'), (23, 'G1', 'Bb1'), (24, 'A1', 0)]:
        strike(ab, L(k), 1.6, b1, 80 + (k > 20) * 8)
        if b3:
            strike(ab, L(k) + 2, 0.9, b3, 66 + (k > 20) * 8)
    pah = ['A3 C4 F4', 'G3 C4 E4', 'A3 D4 F4', 'A3 C4 E4', 'Bb3 D4 F4', 'A3 C4 F4', 'Bb3 D4 F4', 'A3 C#4 G4']
    for k, s in enumerate(pah):                                   # bass and harp; then the clarinet; then the accordion
        if k > 1:
            acc.chord(L(17 + k) + 1, 0.42, s.split(), 80)
        if 1 < k < 7:
            acc.chord(L(17 + k) + 2, 0.36, {1: 'Bb3 C4 E4', 6: 'Bb3 D4 G4'}.get(k, s).split(), 80)
    lilt = lambda x: 1 + 0.12 * (x % 3 < 1.9)                     # beat two leans on beat three
    curve(acc, L(17), L(25), lambda x: np.interp(x, [L(17), L(21), L(24), L(25)], [62, 74, 98, 98]) * lilt(x - L(17)))
    sing(cl, L(17), 'r:3 E4:0.5 F4:0.5 G4:0.5 A4:0.5 Bb4:0.5 G4:0.5 A4:2 F4:1 E4:0.5 C5:1! B4:0.5 A4:0.5 G4:0.5 F4:2 D4:1 C4:0.5 A4:1! G4:0.5 F4:0.5 A4:0.5 Bb4:1.5 A4:0.5 G4:1 C#4:0.5 A4:1! G4:0.5',
         v=[(0, 62), (3, 76), (6, 70), (9, 84), (12, 72), (15, 84), (18, 76), (21, 86), (23, 90)])
    sing(vc, L(20), 'E3:2 A3:1 D3:2 F3:1 C4:2 A3:1 Bb3:2 D4:1 C#4:1.5', v=[(0, 54), (3, 66), (9, 78), (13.5, 90)], vib=16)
    for k, s in [(17, 'F3 A3 C4 F4 A4 C5'), (18, 'G3 C4 E4 r r r'), (19, 'D3 A3 D4 F4 A4 D5'), (20, 'C3 A3 C4 E4 r r'), (21, 'Bb2 F3 Bb3 D4 F4 Bb4'), (22, 'A2 F3 A3 C4 F4 A4'), (23, 'G2 D3 Bb3 D4 G4 Bb4'), (24, 'A2 E3 A3 C#4')]:
        arp(harp, L(k), s, v=[(0, 54), (3, 64)] if k < 21 else [(0, 62), (3, 76)], ring=0.9)
    for k, s in enumerate(['D4 Bb4 F4 D4 Bb4 F4', 'C4 A4 F4 C4 A4 F4', 'Bb3 G4 D4 Bb3 G4 D4', 'E4 C#5 A4 E4']):
        arp(man, L(21 + k), s, v=[(0, 58 + k * 7), (3, 66 + k * 7)], ring=0.45)
    voices(hn, L(21), [(3, 'Bb3 D4'), (3, 'A3 C4'), (3, 'Bb3 D4'), (1.9, 'A3 C#4')], v=[(0, 46), (6, 58), (9, 68), (11, 94)])

    # ---------------------------------------------------------------------------------- A": not the tutti. Verse and bridge at once
    sing(vc, L(25) - 1, up(LULLABY_A1, -12), v=[(0, 52), (1.5, 64), (4.5, 62), (7.5, 61), (10, 64), (12, 59)], bloom=0.10, vib=24)
    sing(vc, L(29) - 1, up(LULLABY_A2_OPEN, -12), v=[(0, 60), (1.5, 74), (4.5, 74), (7.5, 80), (11, 94)], bloom=0.10, vib=24)
    slide(vc, L(25), 'A3', 120)
    sing(fl, L(25), 'C5:1 F5:0.5 G5:0.5 A5:1 ' + drop(LULLABY_B, 3), v=[(0, 70), (2, 84), (5, 79), (8, 84), (12, 76), (14, 94), (17, 90), (21, 100), (23, 105)], bloom=0.10)
    for k, s in enumerate(['A5 F6 E6 A5 F6 E6', 'G5 E6 D6 G5 E6 D6', 'F5 D6 C6 G5 D6 E6', 'E5 C#6 A5 G5 E6 C#6', 'A5 F6 E6 A5 F6 D6', 'A5 F6 C6 A5 F6 D6', 'G5 E6 C6 B5 E6 D6', 'A5 E6 C#6 A5 r r']):
        arp(box, L(25 + k), s, v=46 + k * 2, ring=0.45, first=7)
    for k, s in enumerate(['D2 r G2', 'C2 r F2', 'Bb1 r E2', 'A1 C#2 E2', 'F2 r G2', 'A2 r D3', 'C3 r B2', 'A2 r r']):              # down by fifths; then up the stairs
        for i, p in enumerate(s.split()):
            if p != 'r':
                strike(ab, L(25 + k) + i, 1.8 if i == 0 and k != 3 else 0.95, p, (72 if i == 0 else 62) + (k > 4) * 5)
    voices(vcs, L(25), [(3, 'F3'), (2, 'G3'), (1, 'A3'), (2, 'F3'), (4, 'G3'), (2, 'A3'), (1, 'Bb3'), (2, 'A3'), (1, 'Bb3'), (2, 'G3'), (1, 'G#3'), (2, 'A3')], v=[(0, 38), (9, 43), (12, 40), (20, 58), (23, 98)])
    voices(va, L(25), [(2, 'C4'), (1, 'B3'), (3, 'C4'), (3, 'Bb3'), (3, 'A3'), (3, 'D4'), (2, 'C4'), (1, 'D4'), (2, 'Bb3'), (1, 'D4'), (2, 'E4')], v=[(0, 40), (9, 45), (12, 42), (20, 62), (23, 100)])
    sing(cl, L(28), 'r:0.5 G4:0.5 A4:0.5 B4:0.5 C#5:1', v=[(0, 50), (3, 70)], fall=0.8)                                      # both of them hold; somebody has to move
    arp(harp, L(25), 'D3 A3 C4 A4 r r', v=50, ring=1.0)
    arp(harp, L(29), 'F2 D3 A3 D4 r r', v=54, ring=1.0)
    arp(harp, L(31), 'C3 G3 Bb3 C4 B3 G#3', v=[(0, 58), (3, 66)], ring=0.5)
    arp(harp, L(32), 'A2 E3 A3 C#4 E4 A4 C#5 E5', step=0.25, v=[(0, 62), (2, 90)], ring=0.6)
    for i in range(16):
        strike(timp, L(32) + i * 0.125, 0.12, 'A2', 22 + 56 * (i / 16) ** 1.5)

    # ---------------------------------------------------------------------------------- A''': everyone, and the parts exchanged
    A3 = [(0, 76), (1.5, 87), (4.5, 84), (7.5, 84), (10, 87), (12, 85)]
    A4 = [(0, 80), (1.5, 91), (4.5, 88), (7.5, 88), (10.5, 93), (12, 82)]
    for tr, k, dv in [(v1, 12, 0), (vln, 0, 10), (fl, 12, -10), (ob, 0, 0), (cel, 12, 6)]:
        sing(tr, L(33) - 1, up(LULLABY_A1, k), v=[(x, y + dv) for x, y in A3])
        sing(tr, L(37) - 1, up(LULLABY_A2_OPEN, k), v=[(x, y + dv) for x, y in A4])
    for k in (0, 12):
        sing(pno, L(33) - 1, up(LULLABY_A1, k), v=[(0, 66), (12, 74)])
        sing(pno, L(37) - 1, up(LULLABY_A2_OPEN, k), v=[(0, 74), (12, 82)])
    sing(tp, L(37) - 1, LULLABY_A2_OPEN, v=[(0, 60), (1.5, 78), (7.5, 76), (10.5, 84), (12, 74)])                  # the star comes in for the high note
    slide(vln, L(37), 'A4', 100)
    bridge = 'C4:1 F4:1 A4:1 G4:2 D4:1 F4:1.5 G4:0.5 A4:1 E4:3 D4:1 F4:1 Bb4:1 A4:2 F4:1 G4:1.5 F4:0.5 E4:1 E4:2'      # LULLABY_B an octave down, one note bent
    for tr, dv in [(hn, -5), (vc, -14), (cl, -8)]:
        sing(tr, L(33), bridge, v=[(0, 80 + dv), (2, 87 + dv), (6, 82 + dv), (11, 80 + dv), (14, 89 + dv), (17, 85 + dv), (23, 90 + dv)], bloom=0.06)
    walk = [(2, 'D2'), (1, 'C#2'), (2, 'C2'), (1, 'B1'), (3, 'Bb1'), (1, 'A1'), (0.5, 'B1'), (0.5, 'C#2'), (0.5, 'D2'), (0.5, 'E2'), (2, 'F2'), (1, 'G1'), (2, 'A1'), (1, 'D2'), (2, 'G1'), (1, 'G#1'), (2, 'A1')]
    f = [(0, 71), (6, 76), (12, 80), (15, 79), (23, 86)]
    voices(cb, L(33), walk, v=f)
    voices(vcs, L(33), [(d, p[:-1] + str(int(p[-1]) + 1)) for d, p in walk], v=f)
    at = L(33)
    for d, p in walk:
        strike(ab, at, d * 0.9, p, 78 + (at - L(33)) * 0.6)
        at += d
    voices(va, L(33), [(3, 'A3'), (3, 'G3'), (3, 'F3'), (3, 'G3'), (2, 'A3'), (1, 'Bb3'), (3, 'A3'), (2, 'Bb3'), (1, 'B3'), (2, 'A3')], v=f)
    voices(v2, L(33), [(2, 'D4'), (1, 'E4'), (2, 'E4'), (4, 'D4'), (3, 'C#4'), (3, 'D4'), (2, 'C4'), (4, 'D4'), (2, 'G4')], v=f)
    machine = ['A4 F5 D5 A4 E5 C#5', 'G4 E5 C5 G4 D5 B4', 'F4 D5 Bb4 F4 D5 A4', 'E4 C#5 A4 G4 E5 C#5', 'A4 F5 D5 A4 F5 D5', 'A4 F5 C5 A4 F5 D5', 'G4 E5 Bb4 G4 E5 B4', 'A4 E5 C#5 A4']      # up a sixth, down a third
    for i, s in enumerate(machine):
        arp(man, L(33 + i), s, v=78 + i * 2, ring=0.42, first=6)
        for j, p in enumerate(s.split()):
            vam.note(L(33 + i) + j * 0.5, 0.4, n(p) - 12, 80)
    curve(vam, L(33), L(41), lambda x: (76 + (x - L(33))) * (0.90 + 0.2 * np.exp(-((x - L(33)) % 1.5) / 0.3)))
    for i, s in enumerate(['D3 A3 D4 A4 C#5 E5', 'C3 G3 C4 G4 B4 D5', 'Bb2 F3 Bb3 D4 A4 D5', 'A2 E3 G3 C#4 E4 A4', 'F2 D3 A3 D4 F4 Bb4', 'A2 F3 A3 C4 D4 F4', 'G2 D3 G3 D4 E4 G#4', 'A2 E3 A3 C#4']):
        arp(harp, L(33 + i), s, v=[(0, 74), (3, 90)], ring=0.9)
    for i, (x, y) in enumerate([('A3 D4 F4', 'A3 E4 G4'), ('G3 C4 E4', 'G3 B3 D4'), ('F3 Bb3 D4', 'F3 Bb3 D4'), ('G3 C#4 E4', 'G3 C#4 E4'), ('A3 D4 F4', 'Bb3 D4 F4'), ('A3 C4 F4', 'A3 D4 F4'), ('Bb3 D4 G4', 'B3 D4 G#4')]):
        acc.chord(L(33 + i) + 1, 0.4, x.split(), 80)
        acc.chord(L(33 + i) + 2, 0.4, y.split(), 80)
    curve(acc, L(33), L(40), lambda x: 74 * lilt(x - L(33)))
    for t, p, v in [(L(33), 'D2', 90), (L(35), 'D2', 60), (L(36), 'A2', 66), (L(36) + 1, 'A2', 50), (L(36) + 2, 'A2', 58), (L(37), 'D2', 90), (L(38), 'A2', 62), (L(40), 'A2', 94)]:
        strike(timp, t, 1.5, p, v)

    # ---------------------------------------------------------------------------------- where it stops. And goes on.
    sing(bird, L(41) + 1, call, v=[(0, 80), (1, 86), (2, 98)], fall=1.0)
    end = 'F#5:1.5 E5:0.5 D5:1 E5:1 C#5:2 D5:3'                 # LULLABY_END, in the light
    for tr, k, dv in [(v1, 12, 0), (vln, 0, 0), (fl, 12, -4), (ob, 0, 0), (cel, 12, 4)]:
        sing(tr, L(42), up(end, k), v=[(0, 105 + dv), (3, 103 + dv), (4, 106 + dv), (6, 106 + dv), (7, 84 + dv), (9, 58)], fall=0.6)
    sing(tp, L(42), end, v=[(0, 102), (4, 104), (6, 102), (7, 70), (9, 36)], fall=0.5)
    for k in (0, 12):
        sing(pno, L(42), up(end, k), v=[(0, 96), (6, 96)])
    sing(gl, L(42), up(end), v=[(0, 88), (3, 84), (6, 88)])
    sing(hn, L(42), 'D4:1 F#4:1 A4:1 G4:1 A4:1 G4:1 E4:1 F#4:3', v=[(0, 92), (5, 96), (6, 92), (7, 98), (8, 80), (10, 46)], fall=0.4)     # the bridge again, D F# A G; then the third, late
    for t, ps, v in [(L(42), 'A1 A2 E3', 88), (L(42) + 2, 'B1 B2 F#3', 84), (L(43), 'E2 B2 G3', 84), (L(43) + 1, 'A1 A2 G3', 90), (L(44), 'D1 D2 A2', 96)]:
        for p in ps.split():
            strike(pno, t, 0.95 if t in (L(42) + 2, L(43)) else 1.9, p, v - 8)
    swell = [(0, 26), (0.95, 92), (1, 104), (4, 100), (7, 106), (8, 90), (10, 52), (12, 46), (13, 40), (16, 42), (19, 40), (22, 30), (25, 12)]
    voices(cb, L(41) + 2, [(3, 'A1'), (1, 'B1'), (1, 'E2'), (2, 'A1'), (18, 'D2')], v=swell)
    voices(vcs, L(41) + 2, [(3, 'A2'), (1, 'B2'), (1, 'E3'), (2, 'A2'), (18, 'D3')], v=swell)
    voices(va, L(41) + 2, [(1, 'G3'), (2, 'A3'), (1, 'F#3'), (3, 'G3'), (6, 'A3'), (3, 'D4'), (3, 'E4'), (6, 'D4')], v=swell)
    voices(v2, L(41) + 2, [(1, 'C#4'), (3, 'D4'), (1, 'B3'), (2, 'C#4'), (1, 'D4'), (5, 'F#4'), (6, 'G4'), (6, 'F#4')], v=swell)
    voices(acc, L(42), [(2, 'D4 F#4 A4'), (1, 'D4 F#4 B4'), (1, 'B3 E4 G4'), (2, 'A3 C#4 G4'), (3, 'A3 D4 A4')], v=[(0, 88), (6, 90), (7, 72), (9, 30)])
    brass = [(0, 40), (0.9, 86), (1, 92), (4, 92), (7, 98), (8.2, 76), (10, 24)]
    voices(tu, L(41) + 2, [(3, 'A1'), (1, 'B1'), (1, 'E2'), (2, 'A1'), (3, 'D2')], v=brass)
    voices(tb, L(41) + 2, [(1, 'E3 G3'), (2, 'D3 A3'), (1, 'D3 F#3'), (1, 'E3 G3'), (2, 'E3 G3'), (3, 'D3 A3')], v=brass)
    for i, p in enumerate('A2 C#3 E3 G3 A3 C#4 E4 G4 A4 C#5 E5'.split()):
        strike(harp, L(42) - 0.9 + i * 0.08, 0.3, p, 50 + i * 4)
    for t, s in [(L(42), 'A2 D3 F#3 A3 D4 F#4 A4 D5'), (L(42) + 2, 'B2 F#3 B3 D4 F#4'), (L(43), 'E3 B3 E4 G4'), (L(43) + 1, 'A2 E3 G3 C#4 E4 G4'), (L(44), 'D2 A2 D3 A3 D4 A4 D5')]:
        arp(harp, t, s, step=0.09, v=[(0, 86), (1, 100)], ring=0.9)
    arp(harp, L(44) + 1, 'F#4 A4 D5 F#5 A5', step=0.25, v=[(0, 84), (1.2, 64)], ring=1.6)
    for i in range(14):
        strike(timp, L(41) + 2 + i / 14, 0.12, 'A2', 30 + 60 * (i / 14) ** 1.4)
    for t, p, v in [(L(42), 'A2', 106), (L(42) + 2, 'D2', 74), (L(43) + 1, 'A2', 96), (L(44), 'D2', 112), (L(44) + 1, 'D2', 44)]:
        strike(timp, t, 2, p, v)

    # ---------------------------------------------------------------------------------- D major. D C B Bb A, for the last time
    sing(vc, L(44) + 2, 'A3:1 F#4:1.5 E4:0.5 C4:1 B3:3 Bb3:3 A3:4', v=[(0, 62), (2, 84), (4, 72), (5, 56), (7, 52), (10, 50), (13, 44), (14, 28)], bloom=0.10, fall=0.3, vib=22)
    slide(vc, L(45), 'A3', 130)
    arp(harp, L(45), 'D3 A3 C4 F#4 A4 r', v=[(0, 58), (3, 48)], ring=1.0)
    arp(harp, L(46), 'D3 G3 B3 D4 G4 r', v=[(0, 52), (3, 44)], ring=1.0)
    sing(box, L(46), up(end), v=[(0, 116), (3, 108), (5, 102), (6, 104)])
    sing(cel, L(46), end, v=[(0, 80), (3, 74), (6, 72)])
    arp(harp, L(48), 'D3 A3 D4 F#4 A4 D5', v=[(0, 50), (3, 40)], ring=3, damp=9)
    sing(bird, L(49), call, v=[(0, 62), (1, 66), (2, 58)], fall=0.3)

    # ---------------------------------------------------------------------------------- the sewing
    P = {'thim': (0.35, 0.34), 'mach': (-0.25, 0.5), 'thump': (0, 0.9), 'snip': (0.45, 0.34), 'pat': (0.2, 0.4)}
    ev = grid({'thim': '..o.-.'}, L(19), 2, 3, P) + grid({'thim': '..o.-.', 'mach': '-.--.-', 'thump': 'o.....'}, L(21), 3, 3, P) + [(L(24), 'thump', 0.6, 0), (L(16) + 2.5, 'ting', 0.25, 0.5)]
    ev += [(L(24) + k * 0.25, 'btn', 0.12 + k * 0.03, -0.5 + k * 0.12) for k in range(8)] + [(L(32) + 1 + k * 0.25, 'btn', 0.14 + k * 0.04, 0.5 - k * 0.12) for k in range(8)]
    ev += grid({'mach': 'x-ox-o', 'thump': 'x.....', 'thim': '..o.-.', 'snip': '.....o'}, L(33), 4, 3, P) + grid({'mach': 'X-ox-o', 'thump': 'X.....', 'pat': '..o.o.', 'snip': '.....x'}, L(37), 3, 3, P)
    ev += [(L(40), 'thump', 0.9, 0)] + [(L(40) + t, 'mach', v, -0.25) for t, v in [(0, 0.45), (0.5, 0.3), (1.1, 0.3), (2.1, 0.32), (2.55, 0.24), (3.15, 0.17)]]     # the treadle coasts
    ev += [(L(42) - 0.42, 'swish', 0.6, 0), (L(42), 'deep', 1.0, 0), (L(43) + 1, 'thump', 0.6, 0), (L(44), 'deep', 1.0, 0), (L(48) + 1.6, 'snip', 0.42, -0.1), (L(50) + 0.3, 'ting', 0.5, 0.3)]
    c.perc('main', [(nom(b), a, v, p) for b, a, v, p in ev], gain=0, send=0.3)
    return c


# one entry per bar from bar 1; '+' splits a bar 2 + 1, '-' 1 + 2, ',' in three. What the game plays in.
PLAN = ('Dm/F Gm7 A7 A7 A7 A7 Gm7 A7 D5 | Dm C Bb A7 Dm/F Gm7 A7 A7 | Dm+A7/C# C+G7/B Bb+E7/G# A7 Dm/F Gm7 A7 Dm,Bb,C7 | F C/E Dm Am/C Bb F/A Gm7 A7 | '
        'Dm7+G7 C+Fmaj7 Bb+Em7b5 A7 Dm/F+Gm7 F/A+Bb/D C7+E7/B A7 | Dm+A7/C# C+G7/B Bb A7 Dm/F+Gm7 F/A+Dm Gm6+E7/G# A7 | A7 D/A+Bm Em7-A7 D D7 G/D C#o/D D D D').replace('|', '').split()
MORE = {'D5': ('D2', 'D3 A3'), 'G7/B': ('B2', 'G3 D4 F4'), 'E7/G#': ('G#2', 'E3 B3 D4'), 'E7/B': ('B2', 'E3 G#3 D4'), 'Dm7': ('D2', 'F3 A3 C4'), 'D/A': ('A2', 'D3 F#3 A3'), 'Bm': ('B2', 'D3 F#3 B3'), 'Em7': ('E2', 'G3 B3 D4'),
        'G/D': ('D2', 'G3 B3 D4'), 'C#o/D': ('D2', 'E3 G3 Bb3 C#4')}


def _chords():
    _, nom = conduct(Cue('ending', 78, BEATS, loop=False), TEMPO)
    out = []
    for k, bar in enumerate(PLAN):
        cut = [(0, 1), (1, 2)] if '-' in bar else [(0, 1), (1, 1), (2, 1)] if ',' in bar else [(0, 2), (2, 1)]
        for (at, _), q in zip(cut, bar.replace('-', '+').replace(',', '+').split('+')):
            bass, tones = MORE[q] if q in MORE else CHORDS[q]
            tones = tones.split() if isinstance(tones, str) else tones
            if B(k + 1) + at < BEATS:
                out.append([round(nom(B(k + 1) + at), 3), sorted({n(p) % 12 for p in [*tones, bass]}), n(bass) % 12])
    out[0][0] = 0
    return out


CHORD_MAP = _chords()
CLOCK = [('stops on the C sharp', B(4)), ('silence', B(4) + 2), ('the bird', B(6) + 1), ('the missing bars', B(7)), ('A: piano', L(1)), ("A': cello", L(9)), ('B: flute', L(17)), ('A": both tunes', L(25)), ("A''': tutti", L(33)),
         ('stops again', L(40)), ('silence', L(40) + 2), ('the bird', L(41) + 1), ('F sharp', L(42)), ('final cadence, D major', L(44)), ('the box finishes', L(48)), ('snip', L(48) + 1.6), ('last bird', L(49)), ('ting', L(50) + 0.3), ('end', BEATS)]

if __name__ == '__main__':
    c = build()
    sec, _ = conduct(c, TEMPO)
    for name, b in CLOCK:
        print(f'{sec(b):7.2f} s  {name}')
