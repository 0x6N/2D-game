"""Keepsake: somebody meant to throw this away. You turn it over, idly, and it turns out to be about you.

Bars 1-7, curiosity. The piano plays the Stitch (D, up a sixth, down a step) as a small dry question, then its mirror image (down a sixth, up a
    step) as the answer: the object turned over. Then it is held to another light, and another: the top note stays B flat, the other two
    sink by semitones, D Db C Cb. Quicker and quicker, and the lid comes off.
Bar 8, caught. One D, alone. It ought to die away, and it does not. The viola was inside it.
Bars 9-14, the same small thought three times over: D | B flat - A | F - D. The viola does not change a note; the floor does, down a scale, B flat A,
    G F, E flat D, so that the notes that were home in bar 9 are aching by bar 13. From the second time the piano echoes it a bar late, in the
    register, and on the very notes, of the question it was asking so lightly in bar 1.
Bars 15-19. Echo and voice meet on one D. The answer (down a sixth, up a step: F | A - B flat) comes back as the climax, and ought to be the end,
    and the harmony is not there to catch it: G flat. After that it can only be put down.
Bars 20-22, back in the drawer: the bass goes on sinking, D Db C Cb, the semitones the question was made of, into bar 1."""
from lib import *
from themes import *

BPM = 90
BARS = 22
KEY = 'Bb'
METER = 3
UPBEAT = 0.5  # seconds before bar 1 where it comes in (see render_all.doors)
LUFS = -22.3

CH = [(1, 'Bb D F A', 'Bb'), (3, 'Bb Db F Ab', 'Bb'), (5, 'C E G Bb', 'E'), (6, 'B Eb Gb Bb', 'Eb'), (7, 'F Bb C Eb', 'F'), (8, 'Bb D F', 'Bb'),
      (9, 'Bb D F A', 'Bb'), (10, 'F A C D', 'A'), (11, 'G Bb D F', 'G'), (12, 'Bb D F', 'F'), (13, 'Eb G Bb D', 'Eb'), (14, 'Bb D F', 'D'), (15, 'C Eb G Bb', 'C'), (16, 'F A C Eb', 'F'),
      (17, 'Gb Bb Db F', 'Gb'), (18, 'Eb Gb Bb Db', 'Eb'), (19, 'Bb D F', 'D'), (20, 'Bb Db F Ab', 'Db'), (21, 'C E G Bb', 'C'), (22, 'B Eb Gb Bb', 'B')]
CH = [((bar - 1) * METER, tones, bass) for bar, tones, bass in CH]

# (beat, relative speed)
TIME = [(0, 1.05), (4, 1.07), (5.5, 0.96), (6.5, 1.05), (10, 1.05), (11.5, 0.98), (12.5, 1.12), (17, 1.14), (18.5, 0.94), (20.5, 0.82), (21.5, 0.76), (23.5, 0.76), (24.5, 0.92),
        (30, 0.98), (36, 1.03), (41, 1.04), (44, 0.98), (45.5, 0.88), (47.5, 0.80), (48.3, 0.78), (51, 0.84), (54, 0.90), (56, 0.86), (58, 0.98), (62, 0.94), (64.5, 0.88), (65.9, 0.80)]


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
CHORDS_WRITTEN = [[t, sorted({pc(q) for q in c.split()} | {pc(b)}), pc(b)] for t, c, b in CH]
CHORD_MAP = [[round(_clock(t), 3), c, b] for t, c, b in CHORDS_WRITTEN]


def sing(tr, marks, lean=1.8):
    """Bow pressure. marks: (beat, dB) for the phrase. Long notes lean in and let go, higher notes cost a little more, and the quaver after
    a dotted note is light."""
    ns = sorted((t + tr.delay, d, p) for t, d, p, _ in tr.notes)
    mid = np.mean([p for *_, p in ns])
    say = [0.12 * (p - mid) - (1.8 if d < 0.6 and i and t - ns[i - 1][0] > 1.2 else 0) for i, (t, d, p) in enumerate(ns)]
    end = max(t + d for t, d, _ in ns) + 0.3
    for t in sorted({*np.arange(ns[0][0] - 0.2, end, 0.125), *(a - 0.02 for a, *_ in ns)}):  # every note is set up just before it speaks
        g = np.interp(t, *zip(*marks))
        on = [k for k, (a, d, _) in enumerate(ns) if a - 0.025 <= t <= a + d]
        if on:
            a, d, p = ns[on[-1]]
            g += say[on[-1]]
            if d >= 0.9:
                g += lean * (np.sin(np.pi * min(1, max(0, (t - a) / d) * 0.95 + 0.05)) - 0.7)
        tr.cc.append((max(0, t), 11, int(np.clip(96 * 10 ** (g / 33.3), 3, 124))))


def bow(tr, t, skip, attack):
    """From beat t the bow starts a little way into the sound (samples) and catches quicker (timecents): singing, not swelling. 0, 0 to undo."""
    for gen, val in ((0, skip), (34, attack)):
        d = 8192 + val
        tr.cc += [(t, 99, 120), (t, 98, gen), (t, 38, d & 127), (t, 6, d >> 7)]


def written():
    c = Cue('keepsake', BPM, BARS * METER, space='chamber', seed=6)

    rh = c.track('main', 'piano', gain=3.5, pan=-0.16, send=0.40, human=0.008, vel_human=3)
    lh = c.track('main', 'piano', gain=6.5, pan=-0.06, send=0.30, human=0.008, vel_human=3)
    va = c.track('main', 'viola', gain=0.3, pan=0.20, send=0.45, human=0.010, delay=-0.07, hi=5200)

    def cell(t, notes, v, last=1.1):
        for k, p in enumerate(notes.split()):
            rh.note(t + k * 0.5, last if k == 2 else 0.24, p, v + (6 if k == 2 else 0))

    # ------------------------------------------------------------ curiosity
    lh.note(0, 0.5, 'Bb1', 56)
    cell(0.5, 'D5 Bb5 A5', 62)
    cell(3.5, 'A4 C4 D4', 54)          # turned over
    lh.note(6, 0.5, 'Bb1', 54)
    cell(6.5, 'Db5 Bb5 Ab5', 60)       # in another light
    cell(9.5, 'Ab4 C4 Db4', 52)
    lh.note(12, 0.6, 'E2', 56)         # quicker now, question and answer treading on each other
    cell(12.5, 'C5 Bb5 G5', 62, 0.5)
    cell(14, 'G4 Bb3 B3', 54, 0.5)
    lh.note(15, 0.6, 'Eb2', 60)
    cell(15.5, 'B4 Bb5 Gb5', 66, 0.5)
    cell(17, 'Gb4 Bb3 Ab3', 58, 0.4)
    lh.note(18, 2.4, 'F2', 60)         # the lid
    rh.chord(18.1, 2.3, ['Eb4', 'G4', 'C5', 'F5', 'Bb5'], 58, strum=0.1)
    rh.note(21, 3.4, 'D4', 66)         # one note
    # ------------------------------------------------------------ the feeling
    bow(va, 0, 0, 0)
    bow(va, 23.5, 2500, -2400)
    va.line(21.6, "D4:2.4 Bb4:2 A4:1 F4:2 D4:1 Bb4:2 A4:1 F4:2 D4:1 Bb4:1.5 C5:0.5 A4:1 F4:2 D4:1 Bb4:1 C5:1 D5:1 G5:1 F5:1 A4:1 Bb4:4 Ab4:1 Gb4:1 F4:2 D4:0.9", legato=1.05)
    # it swells into each leap and lands on it softly: that is the part that catches you out
    sing(va, [(21.5, -34), (22.4, -19), (23.7, -4), (24.05, -6), (25.5, -2.5), (28, -3), (29.8, -1.5), (30.05, -4), (31.5, -1.5), (34, -2), (35.8, 0), (36.05, -2.5), (37.5, 0.5), (40, 0),
              (41.8, 1), (43, 1), (45, 2), (46.5, 1.5), (47.6, -1), (48.1, -6.5), (49.5, -3.5), (52, -5), (54, -6), (56, -10), (57, -25)])
    # surprised hands: a bass note and one chord. Then they remember how to do this
    for t, b, v in [(24, 'Bb2', ['F3', 'D4']), (27, 'A2', ['F3', 'C4'])]:
        lh.note(t, 3.0, b, 58)
        rh.chord(t + 1, 1.9, v, 46, strum=0.03)
    for t, seq in [(30, 'G2 D3 F3 Bb3 F3 D3'), (33, 'F2 D3 F3 Bb3 F3 D3'), (36, 'Eb2 Bb2 G3 Bb3 G3 Bb2'), (39, 'D2 Bb2 F3 Bb3 F3 Bb2'), (42, 'C2 G2 Eb3 G3 Bb3 G3'), (45, 'F2 C3 Eb3 G3 Eb3 C3')]:
        for k, p in enumerate(seq.split()):
            lh.note(t + k * 0.5, [3.0, 1.45, 0.95, 1.4, 0.95, 0.5][k], p, (55 if k == 0 else 39) + (t - 30) // 3)
    # the echo, a bar behind: this is where the question was coming from
    rh.line(32, "D5:1 Bb5:2 A5:1 F5:2 D5:1 Bb5:1.5 C6:0.5 A5:1 F5:2 D5:1", 58, legato=1.04, shape=lambda x: 0.92 + 0.16 * x)
    # and the floor is not there
    for t, b, v, w in [(48, 'Gb2', ['Db3', 'Bb3', 'F4'], 50), (51, 'Eb2', ['Bb2', 'Gb3', 'Db4'], 46), (54, 'D2', ['Bb2', 'F3', 'Bb3'], 44)]:
        lh.note(t, 3.0, b, w + 6)
        rh.chord(t + 0.1, 2.9, v, w, strum=0.1)
    # ------------------------------------------------------------ and put away again
    for t, b, f, v in [(57, 'Db2', 'Ab2', ['F4', 'Ab4', 'Bb4']), (60, 'C2', 'G2', ['E4', 'G4', 'Bb4']), (63, 'B1', 'Gb2', ['Eb4', 'Gb4', 'Bb4'])]:
        lh.note(t, 3.0, b, 52)
        lh.note(t + 0.5, 2.4, f, 40)
        rh.chord(t + 1, 1.9, v, 44)
    # under somebody's fingers, by accident
    rh.line(61, LINNET, 50, legato=1.6)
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
    x = c.crop(c.render(workers=2)['main'])
    print('LUFS', round(lufs(x), 1), 'sec', round(c.seconds, 1), spectrum(x))
    balance(c)
