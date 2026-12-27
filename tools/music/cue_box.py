"""The Sewing Box (hub, evening, lamplight). A waltz in F major, forever leaning on D minor's shoulder. Two stems: main, lift.

The joke, and the secret. The box is having an argument. The clarinet states a thing (the Stitch: C | A. G F | G' G').
The bassoon states the opposite (the same tune upside down: D | F. G A | G' G'), and they end up stamping on the very same
note. In the corner the music box keeps starting Nell's lullaby and losing its place, always around its C sharp.
   1- 4  the music box, alone, loses its place; the bassoon supplies the missing note, three octaves too low
   5-12  the argument: two bars each, one bar each, then both at once, which embarrasses everybody
  13-16  "and another thing": in D minor, which is how the lullaby starts. The music box recognises it
  17-21  so it tries again, and they hold their breath: one clarinet A over D C Bb A, the lament bass. It sticks on the C sharp
  22-33  so the box moves house to where the wrong note is right: C sharp is D flat, and home. Here the lament climbs back UP
         the stairs (bass F Gb G Ab A Bb) and for once they sing together
  34-41  the argument again, both sides at the same time, and they fit (it is a voice exchange); and the lullaby fits on top.
         They have been humming the other half of it all along. Nobody notices. The music box takes a wrong turning, and starts again.
Lift is whoever in the box is nodding along: a viola that agrees with each speaker in turn, a third away; bellows; a harp."""
from lib import *
from themes import *

BPM = 102
BARS = 41
KEY = 'F'
METER = 3
LUFS = -21.8  # evening

# name: (bass, chord tones). One chord per bar; '+' splits a bar 2 + 1.
V = {
    'F': ('F3', 'F A C'), 'C/E': ('E3', 'E G C'), 'Dm': ('D3', 'D F A'), 'Cm7': ('C3', 'C Eb G Bb'), 'F7/B': ('B2', 'F A Eb'), 'Bb': ('Bb2', 'Bb D F'), 'F/A': ('A2', 'F A C'), 'Fm/Ab': ('Ab2', 'F Ab C'),
    'Gm7': ('G2', 'G Bb D F'), 'C7': ('C3', 'C E G Bb'), 'C': ('C3', 'C E G'), 'F6': ('F2', 'F A C D'), 'A7/C#': ('C#3', 'A C# E G'), 'A7': ('A2', 'A C# E G'), 'Bbmaj7': ('Bb2', 'Bb D F A'), 'Bb/D': ('D3', 'Bb D F'),
    'Db': ('Db3', 'Db F Ab'), 'Ebm7/Db': ('Db3', 'Eb Gb Bb Db'), 'Ab7/C': ('C3', 'Ab C Eb Gb'), 'Db/F': ('F2', 'Db F Ab'), 'Gb': ('Gb2', 'Gb Bb Db'), 'Gdim7': ('G2', 'G Bb Db E'), 'Db/Ab': ('Ab2', 'Db F Ab'),
    'F7/A': ('A2', 'F A C Eb'), 'Bbm': ('Bb2', 'Bb Db F'), 'Gm7b5': ('G2', 'G Bb Db F'), 'C7sus': ('C3', 'C F G Bb'),
}
FORM = ('Dm C F6 C7 | F C/E Dm Cm7+F7/B Bb F/A+Fm/Ab Gm7+C7 F | Dm A7/C#+C7 Bb A7 | Dm C Bbmaj7 A7 A7 | '
        'Db Db Ebm7/Db Ab7/C Db+Db/F Gb Gdim7 Db/Ab F7/A Bbm+Gm7b5 C7sus C7 | F C/E Dm A7/C# Bb/D F Gm7+C7 F').replace('|', '').split()


def chord_map(form, chords, turn=0):
    """[[beat, pitch classes, bass], ...] with the file starting `turn` beats before bar 1 (see `wind`)."""
    m = [[(i * METER + 2 * k + turn) % (len(form) * METER), sorted(n(p + '4') % 12 for p in chords[q][1].split()), n(chords[q][0]) % 12] for i, bar in enumerate(form) for k, q in enumerate(bar.split('+'))]
    m.sort(key=lambda e: e[0])
    return m if m[0][0] == 0 else [[0, *m[-1][1:]]] + m


# The game drops the needle a quarter of a second into the file. Let it land on a breath: the file starts two beats early, so that the first thing anybody hears is the music box's upbeat.
TURN = 2
CHORD_MAP = chord_map(FORM, V, TURN)

# The sampled players are uneven: dB against their own median, measured (attack/sustain for the blown and bowed), each figure holding until
# the next. A good player would hear it and make up for it.
UNEVEN = dict(
    bassoon='C2:0/0 F3:-3/-2 Ab3:3/3 B3:1/2 D4:-6/-1 F4:-2/0 Ab4:1/3', clarinet='D3:-2/-1 A3:0/0 Eb4:-1/-1 B4:1/2 C#5:0/0 F5:1/1 A5:0/0', viola='C3:-2/0 Eb3:-3/-1 A3:-1/0 C4:-4/-1 F#4:-3/0 A4:-1/1',
    violin='G3:-2/1 F4:-2/0 Ab4:-1/-1 C5:-2/0 Eb5:0/1 F#5:-1/-1 A5:0/1 C6:-1/0 Eb6:-1/1',
    flute='C5:-1/-2 G5:0/0 C#6:2/2 F#6:3/2', harp='A1:2 Eb2:1 E2:0 B2:4 C#3:3 F#3:2 Ab3:1 C4:4 Eb4:0 A4:3 C5:-1 E5:-5 Bb5:-8', mandolin='G3:3 C#4:2 Eb4:1 F#4:0 Ab4:2 B4:0 Eb5:-1 E5:-3',
    cslow='C2:-4 D2:0 F#2:2 A2:4 C#3:0 E3:-2 G3:1 A3:2 Bb3:0', bslow='E1:-1 A1:0 F2:6 A2:5 B2:-1 F#3:4',
    cpizz='C2:2 D2:1 E2:0 F#2:1 Ab2:3 A2:4 B2:0 C#3:2 D3:-2 Eb3:1 E3:-1 F3:-2 F#3:-1 A3:3 B3:-4 C4:1', bpizz='E1:3 F1:2 G1:1 A1:0 C#2:-1 F2:6 A2:3 B2:0', vapizz='D3:-1 F3:0 F#3:3 G3:1 A3:4 B3:8 C#4:0 Eb4:1 E4:2 F4:1 F#4:-1 A4:0 B4:1 C#5:-1 D5:-2 E5:-3')


def wind(c, k):
    """Turn the loop so that the file starts k beats before bar 1."""
    for ts in c.stems.values():
        for tr in ts:
            tr.notes = [((t + k) % c.beats, d, p, v) for t, d, p, v in tr.notes]
            tr.cc = sorted((((t + k) % c.beats, q, v) for t, q, v in tr.cc), key=lambda e: e[0])
    c.percs = [(stem, [((e[0] + k) % c.beats, *e[1:]) for e in ev], *rest) for stem, ev, *rest in getattr(c, 'percs', [])]
    return c


def even(inst, p):
    """What to multiply breath (attack, sustain) or velocity by, so that this note is as loud as its neighbours."""
    x = '0'
    for q in UNEVEN.get(inst, '').split():
        if n(q.split(':')[0]) <= n(p):
            x = q.split(':')[1]
    return [10 ** (-float(v) / 33) for v in (x.split('/') * 2)[:2]]


def at(bar, beat=1.0):
    """Bars and beats counted from 1, as musicians do."""
    return (bar - 1) * METER + beat - 1


def sing(tr, t, seq, lv=74, arch=0.12, legato=0.97, lag=0.0):
    """Winds, bows and bellows in this orchestra ignore velocity: their dynamics are breath. So: a small swell on every held note
    inside one larger arch per phrase (lv may be a pair, from and to). '!' leans on a note, '.' lifts off it. `lag`: how late, in beats,
    a singer arrives at the top of a leap; the band does not wait."""
    lv0, lv1 = lv if isinstance(lv, tuple) else (lv, lv)
    items = []
    for q in seq.split():
        p, d = q.split(':')
        items.append((p, float(d.rstrip('!.')), d[len(d.rstrip('!.')):]))
    total = sum(d for _, d, _ in items)
    late = [lag if k and p != 'r' and items[k - 1][0] != 'r' and n(p) - n(items[k - 1][0]) >= 5 else 0.0 for k, (p, _, _) in enumerate(items)] + [0.0]
    a = 0.0
    for k, (p, dur, flags) in enumerate(items):
        s = t + a
        if p != 'r':
            tr.note(s + late[k], dur * 0.45 if '.' in flags else dur * legato - late[k] + late[k + 1], p, 94 if '!' in flags else 80)
            L = (lv0 + (lv1 - lv0) * a / total) * (1 - arch / 2 + arch * np.sin(np.pi * min(1, (a + dur / 2) / total))) * (1.1 if '!' in flags else 1)
            on, hold = (L * q for q in even(tr.inst, p))
            if '.' in flags:
                tr.swell(s, s + dur * 0.4, on * 1.03, on * 0.88)
            elif dur >= 1:
                mid, end = max(0.8, dur * 0.35), on if dur <= 1 else hold
                tr.swell(s, s + mid, on * 0.94, end * 1.03).swell(s + mid, s + dur * 0.96, end * 1.03, end * 0.84)
            else:
                tr.swell(s, s + dur * 0.9, on * 0.97, on * 0.93, steps=2)
        a += dur
    return tr


def crush(tr, t, p):
    """A crushed note, a cat's whisker before the beat."""
    tr.note(t - 0.11, 0.1, p, 70)


def pad(tr, chords, vel=72):
    """chords: {bar: 'F3 Ab3 Db4', ...}. Notes that two neighbouring bars have in common are tied over, not struck again."""
    for bar, s in chords.items():
        for p in s.split():
            if p not in chords.get(bar - 1, '').split():
                k = 1
                while p in chords.get(bar + k, '').split():
                    k += 1
                tr.note(at(bar), k * METER + 0.04, p, vel)


def tidy(tr, beats, gap=0.07):
    """This sampler has one vice: a key still down when it is struck again is silenced by its own release. So lift every key in time (the loop included)."""
    nxt = {}
    for t, d, p, v in sorted(tr.notes, reverse=True):
        nxt[p] = t + beats
    out = []
    for t, d, p, v in sorted(tr.notes, reverse=True):
        out.append((t, min(d, max(0.05, nxt[p] - gap - t)), p, v))
        nxt[p] = t
    tr.notes = out[::-1]


def build(turn=TURN):
    c = Cue('box', BPM, BARS * METER, space='chamber', seed=4)
    assert len(FORM) == BARS
    # ================================================================ main
    box = c.track('main', 'musicbox', gain=-2, pan=0.42, send=0.45, human=0.004, vel_human=3)
    cl = c.track('main', 'clarinet', gain=4, pan=-0.28, send=0.26, human=0.012)
    bn = c.track('main', 'bassoon', gain=3.5, pan=0.3, send=0.24, human=0.014)
    mn = c.track('main', 'mandolin', gain=-6.5, pan=-0.45, send=0.24, human=0.012)
    vp = c.track('main', 'vapizz', gain=-4, pan=-0.28, send=0.3)
    vc = c.track('main', 'cpizz', gain=-3, pan=0.28, send=0.25)
    bs = c.track('main', 'bpizz', gain=0, pan=0.08, send=0.18)
    fl = c.track('main', 'flute', gain=-6, pan=0.62, send=0.7)

    # ---- the music box: three attempts
    box.line(at(41, 3), "A5:1", 74)
    box.line(at(1), "F6:1.5 E6:0.5 G5:1 E6:1.5 D6:0.5 F5:1", 80)
    box.line(at(3), "E6:1.6 D6:0.5", 66)   # ...or was it
    box.line(at(16, 3), "A5:1 F6:1.5 E6:0.5 G5:1 E6:1.5 D6:0.5 F5:1 D6:1.5 C6:0.5 E5:1", 80)
    for k, v in enumerate([84, 72, 62, 70]):   # stuck: every two beats, until the fourth is a downbeat and the harmony has moved to meet it
        box.note(at(20) + 2 * k, 1.8, 'C#6', v)
    box.line(at(33, 3), "A5:1 F6:1.5 E6:0.5 G5:1 E6:1.5 D6:0.5 F5:1 D6:1.5 C6:0.5 E5:1 C#6:2 A5:1 F6:1.5 E6:0.5 G5:1", 86)
    box.line(at(39), "E6:1.6 D6:0.5", 70)
    box.note(at(41), 0.9, 'F5', 82)   # the note it was looking for in bar 3 turns out to be the last note of everybody else's tune

    # ---- the argument
    sing(bn, at(3, 3.06), "F2:1.", 74)   # the bassoon helps
    sing(cl, at(4, 3), "C4:1 A4:1.5 G4:0.5 F4:1. G4:1!. G4:1.", 72)
    sing(bn, at(6, 3), "D4:1 F3:1.5 G3:0.5 A3:1. G3:1!. G3:1.", 74)
    sing(cl, at(8, 3), "F4:1 D5:1.5 C5:0.5 Bb4:1.", 76)
    sing(bn, at(9, 3), "F4:1! A3:1.5 Bb3:0.5 C4:1", 78)
    sing(cl, at(10, 3), "C5:1 Bb4:1 A4:0.5 Ab4:0.5 G4:0.5 E4:0.5 F4:1.", 75)
    sing(bn, at(11), "G3:1 F3:1 E3:0.5 C3:0.5 F3:1.", 74)
    sing(bn, at(12, 3), "A2:1 F3:1.5 E3:0.5 D3:1. E3:1!. E3:1.", 77)   # and another thing
    sing(cl, at(14, 3), "Bb4:1 D4:1.5 E4:0.5 F4:1. E4:1!. E4:1.", 72)
    for t, tr, p in [(at(6), cl, 'F#4'), (at(8), bn, 'F#3'), (at(14), bn, 'D#3'), (at(16), cl, 'D#4'), (at(35), cl, 'F#4'), (at(37), cl, 'F#4')]:
        crush(tr, t, p)

    # ---- everyone holds their breath: one long A from nothing, while the floor goes D C Bb A underneath it
    cl.note(at(17), 14.9, 'A4', 80)
    for k in range(180):   # lungs are not a machine: the level wavers a little
        x = k / 180
        cl.cc.append((at(17) + 14.9 * x, 11, int(18 + 44 * min(1, x / 0.42) ** 0.8 - 28 * max(0, (x - 0.62) / 0.38) + 1.6 * np.sin(k * 1.13) + 1.3 * np.sin(k * 0.41 + 1))))
    sing(bn, at(17), "D3:3 C3:3 Bb2:3 A2:4", 52, legato=1.0)

    # ---- the house moves: D flat
    sing(cl, at(22), "Ab4:3 F5:2 Eb5:0.5 Db5:0.5 Eb5:1.6 r:0.4 Bb4:1 Gb5:2 F5:0.5 Eb5:0.5 F5:1.6 r:0.4 C5:1", 70, legato=1.0, lag=0.05)
    sing(cl, at(27), "Ab5:1.5 Gb5:0.5 Db5:1 Bb5:3 Ab5:2 F5:0.7 r:0.3", 86, legato=1.0, lag=0.05)
    sing(cl, at(30), "Eb5:2 C5:1 Db5:2 Bb4:1 C5:2.6 r:0.4 Bb4:1 G4:1 C4:1", 72, legato=1.0, lag=0.05)
    sing(bn, at(23), "Ab3:2 Bb3:1 Gb4:2 Eb4:1 Eb4:2 C4:1 Ab4:1.5 Gb4:0.5 F4:1", 56, legato=1.0, lag=0.05)
    sing(bn, at(27), "Bb3:1 Db4:2 Db4:1 G4:1 E4:1 F4:2 Db4:1", 66, legato=1.0, lag=0.05)
    sing(bn, at(30), "C4:2 Eb4:1 F4:2 Db4:1 F4:1 G4:1 F4:1 E4:1 C4:1", 58, legato=1.0, lag=0.05)
    # a mandolin hangs five quavers from every bass note; at the top of the stairs the violas lend a thumb; then it all thins out, to listen
    ARP = ['Ab3 Db4 F4 Db4 F4', 'Ab3 F4 Db4 F4 Db4', 'Bb3 Eb4 Gb4 Eb4 Bb3', 'Ab3 Gb4 Eb4 Gb4 Eb4', 'Ab3 Db4 Ab3 Db4 F4', 'Bb3 Gb4 Db4 Gb4 Db4', 'Bb3 Db4 E4 Db4 E4', 'Ab3 F4 Db4 F4 Db4', 'C4 Eb4 F4 Eb4 F4', 'Bb3 F4 Db4 F4 Db4', 'Bb3 C4 F4 C4 -', 'Bb3 - E4 - -']
    for i, s in enumerate(ARP):
        for k, p in enumerate(s.split()):
            if p != '-':
                mn.note(at(22 + i, 1.5 + k * 0.5), 0.9, p, 74 if k in (1, 3) else 64)
    for bar, s in [(27, 'Gb4 Bb4'), (28, 'G4 Bb4'), (29, 'F4 Ab4'), (30, 'F4 A4'), (31, 'F4 Bb4')]:
        vp.chord(at(bar, 2), 0.4, s.split(), 70)
        vp.chord(at(bar, 3), 0.4, s.split(), 58)
    for i, (b, o) in enumerate(zip('Db3 Db3 Db3 C3 Db3 Gb2 G2 Ab2 A2 Bb2 C3 C3'.split(), 'Ab2 - Bb2 - F2 - - - - G2 - C2'.split())):
        bs.note(at(22 + i), 1.6, b, 84)
        if 27 <= 22 + i <= 31:
            vc.note(at(22 + i), 1.2, n(b) + 12, 72)
        if o != '-':
            bs.note(at(22 + i, 3), 0.9, o, 70)

    # ---- the bird, where it has no business being
    fl.line(at(33), "D6:0.5 G6:0.5 A6:0.12 E6:1.3", 74)
    fl.swell(at(33), at(33, 2), 56, 70).swell(at(33, 2), at(34), 70, 28)

    # ---- both sides at once
    sing(cl, at(34), "A4:1.5 G4:0.5 F4:1. G4:1!. G4:1. D5:1 F4:1.5 G4:0.5 A4:1. G4:1!. G4:1. F4:1", 74)
    sing(bn, at(34), "F3:1.5 G3:0.5 A3:1. G3:1!. G3:1. C3:1 A3:1.5 G3:0.5 F3:1. E3:1!. E3:1.", 73)
    sing(cl, at(38), "D5:1.5 C5:0.5 Bb4:1. A4:1.5 Bb4:0.5 C5:1 Bb4:1 A4:0.5 G4:0.5 E4:1 F4:1.", 76)
    sing(bn, at(38), "Bb3:1.5 C4:0.5 D4:1. C4:1.5 Bb3:0.5 A3:1 G3:1 F3:0.5 E3:0.5 C3:1 F2:1.", 74)

    # ---- pizzicato: the lament in its Sunday clothes, F E D C B Bb A Ab G, and as few chords as will stand up
    for bar, p, v in [(1, 'D3', 70), (2, 'C3', 66), (5, 'F3', 84), (6, 'E3', 86), (7, 'D3', 82), (8, 'C3', 86), (9, 'Bb2', 84), (10, 'A2', 84), (11, 'G2', 84), (13, 'D3', 84), (14, 'C#3', 86), (15, 'Bb2', 82), (16, 'A2', 86),
                      (34, 'F3', 82), (35, 'E3', 84), (36, 'D3', 82), (37, 'C#3', 84), (38, 'D3', 84), (39, 'F3', 82), (40, 'G2', 82)]:
        vc.note(at(bar), 0.9, p, v)
    for bar, p in [(8, 'B2'), (10, 'Ab2'), (11, 'C3'), (14, 'C3'), (40, 'C3')]:
        vc.note(at(bar, 3), 0.6, p, 68)
    for bar, p in [(17, 'D3'), (18, 'C3'), (19, 'Bb2'), (20, 'A2')]:
        vc.note(at(bar), 2.2, p, 58)
    for bar, p in [(12, 'F2'), (34, 'F2'), (35, 'E2'), (36, 'D2'), (37, 'C#2'), (38, 'D2'), (39, 'F2'), (41, 'F2')]:
        bs.note(at(bar), 0.9, p, 80)
    for bar, ps, beats in [(5, 'A3 C4', (2, 3)), (6, 'G3 C4', (1, 2)), (7, 'F4 A4', (2, 3)), (8, 'Eb4 Bb4', (1, 2)), (9, 'D4 F4', (2,)), (10, 'F4 A4', (2,)), (12, 'A3 C4', (1,))]:
        for b in beats:
            vp.chord(at(bar, b), 0.4, ps.split(), 72 if b < 3 else 58)
    for bar, ps, beats in [(13, 'A4 F5', (2, 3)), (14, 'G4 E5', (1, 2)), (15, 'F4 D5', (2, 3)), (16, 'G4 C#5', (1, 2)), (34, 'C5 F5', (2,)), (35, 'C5 E5', (1, 2)), (36, 'D5 F5', (2,)), (37, 'A4 E5', (1, 2)), (38, 'D5 F5', (2,)), (39, 'C5 F5', (2,)), (41, 'A4 C5 F5', (1,))]:
        for b in beats:
            mn.chord(at(bar, b), 0.5, ps.split(), 80 if b < 3 else 66, strum=0.03)

    # ---- knuckles on the table: Dame Agnes (thimble) takes the clarinet's side, Reel (spool) the bassoon's; at the end they knock together
    kn = [(at(6, b), 'thim', 0.62 - 0.1 * b, -0.35) for b in (1, 2)] + [(at(8, b), 'spool', 0.72 - 0.12 * b, 0.4) for b in (1, 2)]
    kn += [(at(12, 2), 'thim', 0.5, -0.35)]
    kn += [(at(14, b), 'spooll', 0.72 - 0.12 * b, 0.4) for b in (1, 2)] + [(at(16, b), 'thim', 0.54 - 0.1 * b, -0.35) for b in (1, 2)]
    kn += [(at(bar, b), nm, 0.54 - 0.1 * b, pan) for bar in (35, 37) for b in (1, 2) for nm, pan in (('thim', -0.35), ('spool', 0.4))]
    kn += [(at(41, 2), 'btn', 0.5, 0.55)]
    c.perc('main', kn, gain=0, send=0.25)

    # ================================================================ lift: whoever is nodding along
    va = c.track('lift', 'viola', gain=0, pan=-0.05, send=0.4, human=0.016, delay=-0.05)
    bd = c.track('lift', 'bandoneon', gain=-5, pan=-0.32, send=0.35, human=0.014)
    st = c.track('lift', 'slowstrings', gain=-10.5, pan=0.05, send=0.5, width=1.2, delay=-0.12)
    hi = c.track('lift', 'vslow', gain=-9, pan=-0.3, send=0.55, delay=-0.12)
    ce = c.track('lift', 'cslow', gain=-7, pan=0.3, send=0.4, delay=-0.12)
    hp = c.track('lift', 'harp', gain=-5, pan=-0.55, send=0.4)

    # the viola agrees with the clarinet, a third below, and then with the bassoon, a third above
    sing(va, at(5), "F4:1.5 E4:0.5 D4:1 E4:2", 66, legato=1.0)
    sing(va, at(7), "A3:1.5 Bb3:0.5 C4:1 Bb3:2", 66, legato=1.0)
    sing(va, at(9), "Bb4:1.5 A4:0.5 G4:1 C4:1.5 Bb3:0.5 Ab3:1 Bb3:3 A3:1.", 70, legato=1.0)
    sing(va, at(13), "A3:1.5 G3:0.5 F3:1 G3:2", 66, legato=1.0)
    sing(va, at(15), "Bb3:1.5 C4:0.5 D4:1 C#4:2", 66, legato=1.0)
    sing(va, at(20, 3), "F4:1 E4:2", 50, legato=1.0)   # somebody at the back is sorry about something, and does not say what
    sing(va, at(34), "C4:3 C4:2 r:1 A3:3 A3:2 r:1 Bb3:3 C4:3 Bb3:3 A3:1.", 62, legato=1.0)
    # bellows: open intervals, breathed in twos; they let go for the stamps and for the silence after the last word
    for start, chords in [(5, 'A3+C4 G3+C4 D4+F4 C4+Eb4 D4+F4 C4+F4 D4/C4 A3+C4 D4+A4 A3+E4 F3+Bb3 E3+G3'), (34, 'A3+C4 G3+C4 D4+F4 A3+E4 D4+F4 C4+F4 D4/C4 A3+C4')]:
        for i, s in enumerate(chords.split()):
            t = at(start + i)
            if '/' in s:
                bd.note(t, 2.0, s.split('/')[0], 70).note(t + 2, 0.98, s.split('/')[1], 70)
            else:
                bd.chord(t, 0.9 if i == 7 else 1.9 if i % 2 else 3.0, s.split('+'), 70)
            if i % 2 == 0:
                bd.swell(t, t + 2.4, 60, 86).swell(t + 2.4, t + 5.8, 86, 54)

    pad(st, {1: 'F4 A4', 2: 'C4 G4', 3: 'F4 A4', 4: 'E4 Bb4', 17: 'D4 F4', 18: 'C4 G4', 19: 'Bb3 F4', 20: 'A3 G4', 21: 'A3 G4', 22: 'F3 Ab3 Db4', 23: 'F3 Ab3 Db4', 24: 'Gb3 Bb3 Eb4', 25: 'Gb3 Ab3 Eb4', 26: 'Ab3 Db4',
             27: 'Bb3 Db4', 28: 'Bb3 E4', 29: 'Ab3 F4', 30: 'C4 Eb4', 31: 'Db4 F4', 32: 'C4 F4', 33: 'Bb3 E4'})
    for a, b, v0, v1 in [(1, 3, 40, 66), (3, 5, 66, 40), (17, 20, 46, 72), (20, 21.6, 72, 14), (22, 28, 54, 96), (28, 29, 96, 90), (29, 34, 90, 54)]:
        st.swell(at(a), at(b) - 0.05, v0, v1)
    # the floor, bowed: D C Bb A going down, and in D flat the same stairs coming back up
    ce.line(at(17), "D3:3 C3:3 Bb2:3 A2:4", 74, legato=1.01).swell(at(17), at(20), 44, 74).swell(at(20), at(21, 2), 74, 30)
    ce.line(at(22), "Db3:9 C3:3 Db3:2 F2:1 Gb2:3 G2:3 Ab2:3 A2:3 Bb2:2 G2:1 C3:5.6", 78, legato=1.01).swell(at(22), at(28), 54, 92).swell(at(28), at(34) - 0.4, 92, 40)
    # and the note it stuck on, worn as a crown
    hi.line(at(27), "Db6:9 C6:3 Bb5:3", 80, legato=1.01).swell(at(27), at(29), 40, 96).swell(at(29), at(32), 96, 36)

    for bar, s in [(1, 'D3 A3 D4 F4'), (2, 'C3 G3 C4 G4'), (17, 'D2 A2 D3 F3'), (18, 'C2 G2 C3 G3'), (19, 'Bb1 F2 Bb2 D3'), (20, 'A1 E2 A2 C#3')]:
        for k, p in enumerate(s.split()):
            hp.note(at(bar) + k * 0.5, 2.0, p, 70 - 4 * k)
    for bar, s in [(22, 'Db3 Ab3 Db4 F4 Ab4 Db5'), (24, 'Db3 Gb3 Bb3 Eb4 Gb4 Bb4'), (26, 'Db3 Ab3 Db4 Ab4 F3 Ab3'), (28, 'G2 Db3 Bb3 E4 Bb3 Db4'), (30, 'A2 F3 C4 Eb4 F4 Eb4'), (32, 'C3 G3 Bb3 F4 G4 C5')]:
        for k, p in enumerate(s.split()):
            hp.note(at(bar) + k * 0.5, 2.9 - k * 0.5, p, 68)
    # by the end the harp has guessed: this is the accompaniment from the title page
    for bar, s in [(34, 'F2 A3 C4 F4 C4 A3'), (35, 'E2 G3 C4 G4 C4 G3'), (36, 'D2 A3 D4 F4 D4 A3'), (37, 'C#3 A3 E4 A3 G3 -'), (38, 'D3 F3 Bb3 D4 Bb3 F3'), (39, 'F2 A3 C4 F4 C4 F4'), (40, 'G2 D3 G3 Bb3 C3 G3')]:
        for k, p in enumerate(s.split()):
            if p != '-':
                hp.note(at(bar) + k * 0.5, 0.8 if bar == 37 else 1.4, p, 68 if k == 0 else 58)
    hp.chord(at(41), 2.0, ['F2', 'C3', 'A3', 'F4'], 64, strum=0.05)

    for tr in (mn, vp, vc, bs, hp):
        tr.notes = [(t, d, p, int(max(1, min(127, v * even(tr.inst, p)[0])))) for t, d, p, v in tr.notes]
    for ts in c.stems.values():
        for tr in ts:
            tidy(tr, c.beats)
    return wind(c, turn)


if __name__ == '__main__':
    c = build()
    r = c.render(workers=2)
    for k, x in r.items():
        y = c.crop(x)
        print(k, 'LUFS', round(lufs(y), 1), 'peak', round(float(np.abs(y).max()), 2), {a: float(b) for a, b in spectrum(y).items()})
    print(round(c.seconds, 1), 's')
    balance(c)
