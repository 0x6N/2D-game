"""Tea: half an hour off, and Mr. Pomfret's stall. A shop tune with a wink. 26 bars of waltz: 8 + 8 and one for the kettle + 9.

A  (1-8)    The tune is the Stitch with a waddle: the low note has slipped onto the downbeat. Low - up a sixth - step down, four times, and the
            low notes smile: D  D#  E  Eb  D. Clarinet, plucked strings.
B  (9-16)   He hums while he counts, and does not know where he picked it up. The accordion's tune is the bridge of Nell's Lullaby (its second half
            note for note, the first half gone minor); the clarinet turning over underneath is the lullaby's opening, cell by cell, across the
            beat, on the lament bass E D C B.
   (17)     Nobody can remember how it ends. The kettle has an opinion (the Linnet call, on a tin whistle).
A' (18-26)  Teaspoons have the tune, the clarinet answers, and the bass mirrors the smile: G F# E F G. The last cadence goes round by E flat and A flat,
            because he has never once given anybody the right change without a flourish.

Stems: main (rest), lift (the stall is open: bassoon, mandolin, fiddle, spoons)."""
from lib import *
from themes import *
from perc import grid

BPM = 96
LILT = 0.05  # the first 'pah' of oom-pah-pah is always a little too keen
BARS = 26
KEY = 'G'
METER = 3
UPBEAT = 0.5  # seconds before bar 1 where it comes in (see render_all.doors): the tune begins on the downbeat, so somebody has to say 'and'
LUFS = -21.8

CH = ['G', 'B7', 'C', 'Cm', 'G/B', 'Bbo', 'Am7', 'D7',  'Em', 'D', 'C', 'B7', 'C', 'G', 'Am7', 'D7', 'D9',  'G', 'B7/F#', 'C/E', 'F7', 'G', 'A7', 'D7/D', 'Eb', 'Ab7']
V = {  # bass, chord for the plucked strings (beat 2, beat 3)
    'G': ('G2', 'B3 D4', 'D4 G4', 'G B D'), 'B7': ('B2', 'A3 D#4', 'D#4 F#4', 'B D# F# A'), 'C': ('C3', 'G3 E4', 'E4 G4', 'C E G'), 'Cm': ('C3', 'G3 Eb4', 'Eb4 G4', 'C Eb G'),
    'G/B': ('B2', 'G3 D4', 'D4 G4', 'G B D'), 'Bbo': ('Bb2', 'G3 C#4', 'E4 G4', 'Bb C# E G'), 'Am7': ('A2', 'G3 C4', 'C4 E4', 'A C E G'), 'D7': ('D3', 'F#3 C4', 'A3 C4', 'D F# A C'),
    'Em': ('E3', 'G3 B3', 'B3 E4', 'E G B'), 'D': ('D3', 'A3 D4', 'D4 F#4', 'D F# A'), 'D9': ('D2', 'G3 C4', 'C4 E4', 'D G A C E'), 'B7/F#': ('F#2', 'A3 D#4', 'D#4 F#4', 'B D# F# A'),
    'C/E': ('E2', 'G3 C4', 'C4 G4', 'C E G'), 'F7': ('F2', 'A3 Eb4', 'Eb4 A4', 'F A C Eb'), 'A7': ('A2', 'G3 C#4', 'E4 G4', 'A C# E G'), 'D7/D': ('D3', 'F#3 C4', 'C4 F#4', 'D F# A C'),
    'Eb': ('Eb3', 'G3 Bb3', 'Bb3 Eb4', 'Eb G Bb'), 'Ab7': ('Ab2', 'Gb3 C4', 'C4 Eb4', 'Ab C Eb Gb'),
}
# Nobody pours tea to a metronome: (beat, relative speed). It leans back before the hummed tune, and waits for the kettle.
TIME = [(0, 1.0), (8, 1.02), (11, 0.96), (12.5, 1.0), (21, 1.0), (23.5, 0.92), (24.5, 0.97), (34, 1.0), (40, 0.97), (45, 0.95), (48, 0.88), (50.5, 0.82),
        (51.3, 1.02), (60, 1.03), (70, 1.0), (73, 0.95), (76, 0.90), (77.9, 0.86)]


def _pace():
    ts = np.arange(0, BARS * METER, 0.5)
    r = np.interp(ts, *zip(*TIME))
    return ts, r * np.mean(1 / r)  # scaled so that the loop still lasts exactly beats * 60 / bpm


def _clock(beat):
    """Where a written beat really falls, in beats of the steady tempo (what the game counts in)."""
    ts, r = _pace()
    turn, beat = divmod(beat, BARS * METER)
    return float(np.interp(beat, np.append(ts, BARS * METER), np.append(0, np.cumsum(0.5 / r)))) + turn * BARS * METER


pc = lambda s: n(s + '4') % 12
CHORDS_WRITTEN = [[i * 3, sorted({pc(q) for q in V[k][3].split()} | {n(V[k][0]) % 12}), n(V[k][0]) % 12] for i, k in enumerate(CH)]
CHORD_MAP = [[round(_clock(t), 3), q, b] for t, q, b in CHORDS_WRITTEN]


# Some strings and reeds of the sampled instruments speak louder than their neighbours (dB, measured). Good players hide that.
UNEVEN = dict(bpizz='F2 Ab2 6 A2 Bb2 3', vapizz='F#3 F#3 3 A3 Bb3 4 B3 C4 7', vpizz='C5 C#5 2', accordion='C#4 F#5 -2 G5 E6 3', bassoon='F3 G3 -3 Ab3 Bb3 3 D4 E4 -5', mandolin='C4 D4 2 E5 E5 -2 F5 B5 -3 C6 D6 -4', fiddle='')


def uneven(inst, p):
    w = UNEVEN.get(inst, '').split()
    return next((float(g) for a, b, g in zip(w[::3], w[1::3], w[2::3]) if n(a) <= p <= n(b)), 0.0)


def level(tr, per=36):
    """Hide the difference with the touch (plucked instruments: about `per` dB for ten times the velocity)."""
    tr.notes = [(t, d, p, int(np.clip(v * 10 ** (-uneven(tr.inst, p) / per), 1, 127))) for t, d, p, v in tr.notes]


def sing(tr, marks, lean=1.5, vib=0):
    """Breath and bellows. marks: (beat, dB) for the phrase. Long notes lean in and let go, higher notes cost a little more, and the quaver after
    a dotted note is light. vib: how much vibrato a held note is allowed, once it has settled."""
    ns = sorted((t + tr.delay, d, p) for t, d, p, _ in tr.notes)
    mid = np.mean([p for *_, p in ns])
    say = [0.12 * (p - mid) - (1.8 if d < 0.6 and i and t - ns[i - 1][0] > 1.2 else 0) for i, (t, d, p) in enumerate(ns)]
    end = max(t + d for t, d, _ in ns) + 0.3
    for t in sorted({*np.arange(ns[0][0] - 0.2, end, 0.125), *(a - 0.02 for a, *_ in ns)}):  # every note is set up just before it speaks
        g, w = np.interp(t, *zip(*marks)), 0
        on = [k for k, (a, d, _) in enumerate(ns) if a - 0.025 <= t <= a + d]
        if on:
            a, d, p = ns[on[-1]]
            g += say[on[-1]] - np.mean([uneven(tr.inst, ns[k][2]) for k in on if ns[k][0] > a - 0.05])
            if d >= 0.9:
                w = vib * min(1, max(0, (t - a - 0.35) / 0.6))
                g += lean * (np.sin(np.pi * min(1, max(0, (t - a) / d) * 0.9 + 0.1)) - 0.7)
        if vib:
            tr.cc.append((max(0, t), 1, int(w)))
        tr.cc.append((max(0, t), 11, int(np.clip(96 * 10 ** (g / 33.3), 3, 124))))


def bow(tr, t, skip, attack):
    """From beat t the bow starts a little way into the sound (samples) and catches quicker (timecents): singing, not swelling. 0, 0 to undo."""
    for gen, val in ((0, skip), (34, attack)):
        d = 8192 + val
        tr.cc += [(t, 99, 120), (t, 98, gen), (t, 38, d & 127), (t, 6, d >> 7)]


def spoons(ev):
    """Thimbles, held like spoons: two of them, and never quite together. Returned in played time."""
    ev = ev + [(b + 0.055, a, v * 0.5, p + 0.06) for b, a, v, p in ev if a == 'thim' and v > 0.25]
    return [(_clock(b), a, v, p) for b, a, v, p in ev]


def written():
    c = Cue('tea', BPM, BARS * METER, space='room', seed=11)
    B = lambda bar, beat=1: (bar - 1) * 3 + beat - 1  # as a player would say it: bar 4, beat 3
    # ================================================================ main
    cl = c.track('main', 'clarinet', gain=3.5, pan=-0.14, send=0.30, human=0.010, hi=2600, delay=-0.03)  # (delay: how early they have to play to sound on time)
    ac = c.track('main', 'accordion', gain=0, pan=0.24, send=0.34, human=0.010, hi=3000, delay=-0.03)
    pz = c.track('main', 'vapizz', gain=-1.5, pan=-0.34, send=0.26, delay=-0.03)
    bs = c.track('main', 'bpizz', gain=2.5, pan=0.06, send=0.18, delay=-0.05)
    vp = c.track('main', 'vpizz', gain=2.5, pan=-0.24, send=0.30, human=0.008, delay=-0.05)
    ce = c.track('main', 'celesta', gain=-1.5, pan=-0.05, send=0.40, human=0.008)
    wh = c.track('main', 'whistle', gain=-12, pan=0.55, send=0.8, human=0.006)

    half = "D4:1. B4:0.5~ C5:0.5~ D5:1 E5:1.5~ D5:0.5~ C#5:1 C5:1.5~ B4:0.5~ A4:1 "
    cl.line(B(1), "D4:1. B4:1.5~ A4:0.5 D#4:1. B4:1.5~ A4:0.5 E4:1. C5:1.5~ B4:0.5 Eb4:1. C5:1. r:1 " + half + "F#4:2", legato=0.94)
    # the lullaby's first phrase turning over across the beat, on E D C B
    for i, w in enumerate(['B3 G4 F#4 B3 G4 F#4', 'A3 F#4 E4 A3 F#4 E4', 'G3 E4 D4 G3 E4 D4', 'F#3 D#4 F#4 A3 D#4 B3', 'G3 E4 D4 G3 G4 E4', 'B3 G4 F#4 D4 G4 B3', 'C4 A4 G4 E4 C4 A3', 'F#3 C4 E4 D4 r r']):
        cl.line(B(9 + i), ' '.join(f'{p}:0.5' for p in w.split()), legato=1.12)
    cl.line(B(18), "r:1.5 D5:0.5~ C5:0.5~ B4:0.5~ A4:1 r:0.5 C5:0.5~ B4:0.5~ A4:0.5~ G4:1 r:0.5 E4:0.5~ F#4:0.5~ G4:0.5~ A4:1 C5:0.5~ A4:0.5~ F4:0.5~ Eb4:0.5 " + half.replace('D5:1 E5', 'D5:0.5~ D#5:0.5~ E5') + "G4:3.4", legato=0.96)
    for b, g in ((23, 'F#5'), (24, 'D5')):  # second time round he decorates it
        cl.note(B(b) - 0.09, 0.1, g)
    sing(cl, [(0, -1), (6, 0), (10, 0.5), (12, -1), (15, 1), (18, 0.5), (22, -2), (24, -6), (33, -5.5), (38, -5), (45, -6.5), (47, -10), (51, -4), (60, -3), (63, -1), (66, 1), (71, 0), (73, -1), (75, -6), (76, -16)], lean=2.4, vib=20)

    # accordion: a wink, then the song, then a cushion, then the shop bell of it
    ac.note(B(4, 3) - 0.09, 0.1, 'F#4').chord(B(4, 3), 0.28, ['G4', 'C5'])
    for b, v in [(5, 'B3 D4 G4'), (6, 'Bb3 C#4 G4'), (7, 'A3 C4 G4')]:
        ac.chord(B(b, 2) - LILT, 0.4, v.split())
        ac.chord(B(b, 3), 0.4, v.split())
    ac.line(B(9), "B4:1 E5:1 G5:1 F#5:2 D5:1 E5:1.5 D5:0.5 C5:1 B4:2 D#5:1 E5:1 G5:1 C6:1 B5:2 G5:1 A5:1.5 G5:0.5 F#5:1 F#5:2.4", legato=1.03)
    for i, v in enumerate(['D4 G4', 'D#4 F#4', 'E4 G4']):
        ac.chord(B(18 + i), 2.9, v.split())
    ac.note(B(21, 3) - 0.09, 0.1, 'G#4').chord(B(21, 3), 0.28, ['A4', 'Eb5'])
    for b, v in [(22, 'B3 D4 G4'), (23, 'C#4 E4 G4'), (24, 'C4 F#4')]:
        ac.chord(B(b, 2) - LILT, 0.4, v.split())
        ac.chord(B(b, 3), 0.4, v.split())
    ac.chord(B(25), 2.95, ['Bb3', 'Eb4']).chord(B(26), 2.4, ['C4', 'Eb4', 'Gb4'])
    sing(ac, [(0, -6), (12, -6), (21, -9), (23, -3), (24, -2), (27, -1), (32, -3), (35, -2.5), (38, 1), (41, 0), (45, -2), (47.5, -9), (50, -13), (59, -12), (62, -5), (63, -9), (72, -9), (75, -10), (77, -16)])

    # plucked strings: the pah-pah, but never the same way for more than a phrase
    for i, k in enumerate(CH):
        b, lo, hi, _ = V[k]
        t = i * 3
        if i < 8 or 21 <= i < 24:
            pz.chord(t + 1 - LILT, 0.4, lo.split(), 66)
            if i not in (3, 7):
                pz.chord(t + 2, 0.4, hi.split(), 58)
        elif 8 <= i < 16:
            pz.chord(t + 2, 0.4, lo.split(), 52)
        elif 17 <= i < 21:
            pz.chord(t + 1 - LILT, 0.4, lo.split(), 60)
            pz.chord(t + 1.5, 0.3, hi.split(), 48)
        bs.note(t, 1.2 if i != 16 else 2.8, b, 84 if i != 16 else 70)
    for b, p in [(3, 'G2'), (5, 'G2'), (7, 'E2'), (8, 'B2'), (10, 'A2'), (12, 'F#2'), (14, 'D3'), (15, 'E3'), (18, 'D3'), (22, 'D3'), (23, 'E2'), (24, 'A2')]:
        bs.note(B(b, 3), 0.8, p, 68)
    # teaspoons
    for tr, v in ((vp, 78), (ce, 62)):
        tr.line(B(18), "D5:1. B5:1.5 A5:0.5 D#5:1. B5:1.5 A5:0.5 E5:1. C6:1.5 B5:0.5 Eb5:1. C6:1.", v, legato=1.0)
    ce.line(B(26, 2), "Eb6:0.5 C6:0.5 Gb5:1", 46)
    # the kettle
    wh.line(B(17, 1.5), LINNET, 80)
    ev = []
    for i in range(BARS):
        t = i * 3
        if i in (3, 20):
            ev += [(t + 2, 'thim', 0.42, 0.4), (t + 2.5, 'thim', 0.30, 0.46)]
        elif i == 16:
            ev += [(t, 'ting', 0.30, 0.5)]
        elif 8 <= i < 16:
            ev += [(t + 1, 'thim', 0.16, 0.4)] if i % 2 else []
        elif i == 25:
            ev += [(t + 1, 'thim', 0.34, 0.4), (t + 1.5, 'thim', 0.26, 0.46), (t + 2, 'ting', 0.28, 0.55)]
        else:
            ev += [(t + 1, 'thim', 0.30, 0.4), (t + 2, 'thim', 0.20, 0.4)] + ([(t + 2.5, 'thim', 0.14, 0.46)] if i % 2 else [])
    c.perc('main', spoons(ev), gain=4)
    level(bs, 26), level(pz), level(vp)

    # ================================================================ lift: the stall is open
    bn = c.track('lift', 'bassoon', gain=0.5, pan=0.30, send=0.28, human=0.010, delay=-0.02)
    md = c.track('lift', 'mandolin', gain=0, pan=-0.45, send=0.26, human=0.006)
    fd = c.track('lift', 'fiddle', gain=-1, pan=0.10, send=0.38, human=0.012, delay=-0.05)

    # Mr. Pomfret (bassoon) repeats your order back to you, clears his throat in the gaps, and hums the bass of a tune he cannot place
    bn.line(B(1), "r:1 D3:0.5. G3:0.5. B3:0.5. G3:0.5. r:1 D#3:0.5. F#3:0.5. B3:0.5. A3:0.5. r:1 E3:0.5. G3:0.5. C4:0.5. G3:0.5. r:2 Eb3:0.5. C3:0.5. "
                  "D3:1. G3:1.5 A3:0.5 G3:1.5 F3:0.5 E3:1 E3:1.5 D3:0.5 C3:1 D3:1. A3:0.5 F#3:0.5 D3:0.5 D#3:0.5", legato=0.95)
    bn.line(B(9), "E3:3 D3:3 C3:3 B2:2 D#3:1 E3:2 C3:1 B2:3 C3:2 E3:1 D3:1. F#3:0.5. A3:0.5. C4:0.5. A3:0.5.", legato=1.0)
    bn.line(B(18), "G3:0.5. r:1.5 B2:0.5. D3:0.5. F#3:0.5. r:1.5 A3:0.5. F#3:0.5. E3:0.5. r:1.5 G3:0.5. E3:0.5. F3:0.5. r:1.5 Eb3:0.5. F3:0.5. "
                   "G3:1. D3:1. B2:1. C#3:1. E3:1. A3:1. F#3:1.5 E3:0.5 D3:1 r:1 Bb3:0.5. G3:0.5. Eb3:0.5. G3:0.5. Ab3:0.5 Bb3:0.5 Ab3:0.5 Gb3:0.5 Eb3:0.5 C3:0.5", legato=0.95)
    sing(bn, [(0, -1), (9, 0), (12, 0), (21, 0), (24, -4), (30, -3), (36, -1.5), (39, -2), (45, -1.5), (47.5, 0), (51, 2), (62, 2), (66, 0), (72, -1), (74, -2), (77, -3)])

    # mandolin: chops, then a run, then the hummed tune itself in tremolo
    for i in (0, 1, 2, 17, 18, 19):
        hi = [n(p) + 12 for p in V[CH[i]][2].split()]
        for e, v in ((0.5, 44), (1.5, 58), (2.5, 52)):
            md.chord(i * 3 + e, 0.3, hi, v, strum=0.02)
    for b, w in [(5, 'D5 G5 B5 D5 G5 B5'), (6, 'C#5 E5 Bb5 G5 E5 C#5'), (7, 'C5 E5 A5 G5 E5 C5'), (22, 'D5 G5 B5 D5 G5 B5'), (23, 'C#5 E5 A5 G5 E5 C#5'), (24, 'C5 D5 F#5 A5 F#5 D5')]:
        for k, p in enumerate(w.split()):
            md.note(B(b) + k * 0.5, 0.45, p, 66 if k % 3 == 0 else 54)
    at = B(9)
    for q in "B4:1 E5:1 G5:1 F#5:2 D5:1 E5:1.5 D5:0.5 C5:1 B4:2 D#5:1 E5:1 G5:1 C6:1 B5:2 G5:1 A5:1.5 G5:0.5 F#5:1 F#5:2".split():
        p, d = q.split(':')
        m = int(round(float(d) * 6))
        for k in range(m):
            md.note(at + k / 6, 0.16, p, (62 if k == 0 else 50) + 7 * np.sin(np.pi * k / m) + (4 if B(13) <= at < B(15) else 0))
        at += float(d)
    level(md)

    # fiddle: moves when the hummed tune holds still; later, a descant that goes up while the clarinet comes home
    bow(fd, 0, 2500, -2400)
    fd.line(B(10), "A4:1 B4:1 A4:1 G4:2 A4:1 F#4:1 A4:1 F#4:1 G4:1 C5:2 D5:1 E5:1 D5:1 C5:2 E5:1 D5:1 C5:1 A4:0.9", legato=1.06)
    fd.line(B(22), "B5:2 A5:1 G5:1.5 A5:0.5 E5:1 F#5:2 A5:1 Bb5:2.5 G5:0.5 Gb5:2.6", legato=1.05)
    sing(fd, [(26.5, -8), (28, -4), (34, -5), (38, -1), (43, -2), (47, -9), (62.5, -8), (64, -3), (69, -1), (73, -2), (77.5, -10)])

    ev = []
    for i in range(BARS):
        t = i * 3
        if i in (3, 20):
            ev += [(t + 1, 'thim', 0.5, -0.3), (t + 2, 'btn', 0.5, -0.5), (t + 2.5, 'ting', 0.22, -0.5)]
        elif i == 16:
            continue
        elif 8 <= i < 16:
            ev += [(t + 2, 'thim', 0.30, -0.3), (t + 2.5, 'thim', 0.20, -0.36)]
        elif i == 25:
            ev += [(t + k * 0.25, 'btn', 0.22 + 0.05 * k, -0.6 + 0.08 * k) for k in range(8)] + [(t + 2, 'spool', 0.4, -0.2)]
        else:
            ev += [(t + a, 'thim', v, p) for a, v, p in ((0, 0.42, -0.3), (1, 0.55, -0.3), (1.5, 0.28, -0.36), (1.75, 0.22, -0.36), (2, 0.48, -0.3))] + ([(t + 2.5, 'spoolh', 0.24, -0.1)] if i % 2 else [])
    c.perc('lift', spoons(ev), gain=3)
    return c


def build():
    """Bend the written beats to the played ones, note by note. (A tempo map would do it too, but the synthesizer rounds every change of
    tempo to a millisecond, and by the second time round the band is a thirtieth of a second ahead of the spoons.)"""
    c = written()
    for tr in sum(c.stems.values(), []):
        tr.notes = [(_clock(t), _clock(t + d) - _clock(t), p, v) for t, d, p, v in tr.notes]
        tr.cc = [(_clock(t), k, v) for t, k, v in tr.cc]
    return c


if __name__ == '__main__':
    c = build()
    r = c.render(workers=2)
    for k, x in r.items():
        print(k, 'LUFS', round(lufs(c.crop(x)), 1), 'sec', round(c.seconds, 1), spectrum(c.crop(x)))
    balance(c)
