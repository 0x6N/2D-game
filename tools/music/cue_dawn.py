"""Dawn: the mornings after. An enormous careful hand unpicks the night's work.

The music box plays the first phrase of the lullaby four times. Each time more of its notes are missing - and every note it has lost
turns up, at the very moment it should have sounded, in the cello. Nothing is destroyed; it is wound onto a card. By the last phrase
the box has one stitch left (the pickup A) and the cello, which is Nell, is singing the whole tune, as far as she ever sings it.

    phrase 1   box: A F E G E D F D C E C#    cello: -
    phrase 2   box: A F . G E . F D . . C#    cello:      E     D      C E
    phrase 3   box: A F . . E . . D . . C#    cello:      E G   D F    C E
    (bar 12    a small brown bird, outside the window. Bar 13: she stops. For one bar it is D major and she might leave it alone.)
    phrase 4   box: A                         cello:  A F E G E D F D C E C#

Under it the piano is the hand: the lament (D C Bb A) in phrase 1, and then a bass that climbs an octave as the sun comes up."""
from lib import *
from themes import *

BPM = 60
BARS = 17
KEY = 'Dm'
METER = 3
LUFS = -22.0  # it should make the room quieter

# beat, chord tones, bass. Bar 8 turns on its last beat.
CH = [(0, 'D F A', 'D'), (3, 'C E G', 'C'), (6, 'Bb D F A', 'Bb'), (9, 'A C# E G', 'A'),
      (12, 'Bb D F A', 'Bb'), (15, 'C E G', 'C'), (18, 'D F A', 'D'), (21, 'A C# E G', 'E'), (23, 'D F# A C', 'F#'),
      (24, 'G Bb D F', 'G'), (27, 'C F G Bb', 'C'), (30, 'F A C', 'F'), (33, 'A C# E G', 'E'), (36, 'D F# A', 'F#'),
      (39, 'G Bb D F', 'G'), (42, 'F A C', 'A'), (45, 'Bb D F A', 'Bb'), (48, 'A C# E G', 'A')]

# how the time breathes: (beat, relative speed). Held back before every pickup; nearly stopped in bar 13.
TIME = [(0, 0.96), (2, 1.04), (8, 1.04), (10, 0.92), (11.5, 0.84), (12.5, 1.0), (16, 1.05), (20, 1.02), (22, 0.92), (23.5, 0.86), (24.5, 1.0),
        (28, 1.05), (32, 0.98), (35, 0.84), (36.5, 0.74), (38.5, 0.70), (39.5, 0.98), (42, 1.06), (45, 1.02), (47.5, 0.94), (49, 0.80), (50.9, 0.74)]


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
TURN = 1.75  # the file starts this long before bar 1, so that whatever it follows, it comes in on its upbeat (see cue_box.wind)
_turn = lambda b: (_clock(b) + TURN) % (BARS * METER)
CHORD_MAP = sorted([round(_turn(t), 3), c, b] for t, c, b in CHORDS_WRITTEN)
CHORD_MAP = [[0, *CHORD_MAP[-1][1:]]] + CHORD_MAP


def sing(tr, marks, lean=1.8, vib=0):
    """Bow pressure. marks: (beat, dB) for the phrase. Long notes lean in and let go, higher notes cost a little more, and the quaver after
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
            g += say[on[-1]]
            if d >= 0.9:
                w = vib * min(1, max(0, (t - a - 0.35) / 0.6))
                g += lean * (np.sin(np.pi * min(1, max(0, (t - a) / d) * 0.95 + 0.05)) - 0.7)
        if vib:
            tr.cc.append((max(0, t), 1, int(w)))
        tr.cc.append((max(0, t), 11, int(np.clip(96 * 10 ** (g / 33.3), 4, 124))))


def fine(tr, t, **gens):
    """Adjust the instrument itself from beat t (SoundFont generators by NRPN)."""
    for g, val in gens.items():
        d = 8192 + val
        tr.cc += [(t, 99, 120), (t, 98, dict(skip=0, attack=34)[g]), (t, 38, d & 127), (t, 6, d >> 7)]


def bow(tr, t, skip, attack):
    """From beat t the bow starts a little way into the sound (samples) and catches quicker (timecents): singing, not swelling. 0, 0 to undo."""
    fine(tr, max(0, t), skip=skip, attack=attack)


def written():
    c = Cue('dawn', BPM, BARS * METER, space='hall', seed=4)

    box = c.track('main', 'musicbox', gain=2.5, pan=0.22, send=0.62, human=0.004, vel_human=3)
    vc = c.track('main', 'cello', gain=-1.0, pan=0.16, send=0.42, human=0.010, delay=-0.06)
    lo = c.track('main', 'piano', gain=6.5, pan=-0.10, send=0.34, human=0.008, vel_human=3)
    hi = c.track('main', 'piano', gain=3.5, pan=-0.20, send=0.46, human=0.010, vel_human=3)
    bird = c.track('main', 'flute', gain=-16, pan=0.62, send=1.3, human=0.006)

    # ------------------------------------------------------------ the box, and what is left of it
    TUNE = [(-1, 'A5'), (0, 'F6'), (1.5, 'E6'), (2, 'G5'), (3, 'E6'), (4.5, 'D6'), (5, 'F5'), (6, 'D6'), (7.5, 'C6'), (8, 'E5'), (9, 'C#6')]
    LEFT = [(0, 'A5 F6 E6 G5 E6 D6 F5 D6 C6 E5 C#6', 78), (12, 'A5 F6 -- G5 E6 -- F5 D6 -- -- C#6', 74), (24, 'A5 F6 -- -- E6 -- -- D6 -- -- C#6', 70), (39, 'A5 -- -- -- -- -- -- -- -- -- --', 66)]
    for at, row, v in LEFT:
        for (b, p), q in zip(TUNE, row.split()):
            if q != '--':
                box.note((at + b) % c.beats, 2.5, q, v + (6 if p in ('F6',) else 0) - (6 if b in (1.5, 4.5, 7.5) else 0))

    # ------------------------------------------------------------ the cello: exactly those notes, in order, and no others
    bow(vc, 0, 0, 0)  # at first the notes come up out of nothing; by the last phrase she is singing
    bow(vc, 25, 1500, -1200)
    bow(vc, 38.5, 2500, -2400)
    vc.line(13.5, "E3:3 D3:3 C3:0.5 E3:3.3", legato=1.02)
    vc.line(25.5, "E3:0.5 G3:2.5 D3:0.5 F3:2.5 C3:0.5 E3:4", legato=1.05)
    vc.line(36, "A3:3 F4:1.5 E4:0.5 G3:1 E4:1.5 D4:0.5 F3:1 D4:1.5 C4:0.5 E3:1 C#4:2.6", legato=1.05)
    sing(vc, [(13, -16), (15, -9), (18, -8), (20, -7.5), (22, -9), (23.4, -17), (25.4, -10), (26.5, -7), (29, -6), (32.5, -5), (35, -8), (36.5, -8), (38.8, -3), (39.1, -4.5), (40.5, -2), (42, -3), (43, -3), (45, -1), (47, -2), (48.3, -2.5), (50, -9), (50.8, -20)], vib=12)

    # ------------------------------------------------------------ the hand
    # 1: two dyads, in and out like breathing, over the lament
    for i, b in enumerate(['D', 'C', 'Bb', 'A']):
        t = i * 3
        o = 3 if b in 'DC' else 2
        lo.note(t, 3.1, f'{b}{o - 1}', 52)
        lo.note(t, 3.1, f'{b}{o}', 40)
        for p in (['A3', 'D4'] if i % 2 == 0 else ['G3', 'E4']):
            hi.note(t + 1, 2.1 if i != 1 else 0.95, p, 46)  # the second breath is let go when the box touches its F
    # 2: first light. The bass turns round and climbs: Bb C D E F# G, the lament walked backwards
    for t, b, f, v in [(12, 'Bb1', 'Bb2', ['A3', 'D4']), (15, 'C2', 'G2', ['G3', 'C4']), (18, 'D2', 'A2', ['A3', 'D4'])]:
        lo.note(t, 3.1, b, 56)
        lo.note(t + 1, 2.1, f, 42)
        for p in v:
            hi.note(t + 2, 1.6, p, 46)
    lo.note(21, 2.0, 'E2', 56)
    lo.note(23, 1.05, 'F#2', 50)
    hi.chord(22, 1.0, ['G3', 'A3', 'C#4'], 45)
    hi.chord(23, 1.1, ['A3', 'C4', 'D4'], 44)
    # 3: whole chords lifted slowly, one voice moving at a time
    for t, b, v in [(24, 'G2', ['Bb3', 'D4', 'A4']), (27, 'C2', ['Bb3', 'D4', 'G4']), (30, 'F2', ['A3', 'C4', 'G4']), (33, 'E2', ['A3', 'C#4', 'G4'])]:
        lo.note(t, 3.05, b, 58)
        if b == 'C2':  # a short-winded string; give it some company
            lo.note(t, 3.05, 'C3', 40)
        hi.chord(t + 0.14, 2.9, v, 50, strum=0.14)
    # outside, where it has no business being
    bird.line(34, LINNET, 74)
    # she hesitates
    lo.note(36, 3.05, 'F#2', 54)
    hi.chord(36.3, 2.8, ['D4', 'F#4', 'A4', 'E5'], 48, strum=0.3)
    # 4: sunlight on the table
    for t, seq, d in [(39, 'G2 D3 Bb3 D5 A5 Bb5', 0), (42, 'A2 F3 C4 C5 G5 A5', 1), (45, 'Bb2 F3 A3 D5 A5 C6', 0), (48, 'A2 E3 G3 E5 G5', -4)]:
        for k, p in enumerate(seq.split()):
            (lo if k < 2 else hi).note(t + k * 0.5, 3.05 - k * 0.5, p, (58 if k == 0 else 44 if k < 3 else 47) + d)
    return c


def build():
    """Bend the written beats to the played ones, note by note. (A tempo map would do it too, but the synthesizer rounds every change of
    tempo to a millisecond, and by the second time round the band is a thirtieth of a second ahead of the spoons.)"""
    c = written()
    for tr in sum(c.stems.values(), []):
        tr.notes = [(_turn(t), _clock(t + d) - _clock(t), p, v) for t, d, p, v in tr.notes]
        tr.cc = sorted(((_turn(t), k, v) for t, k, v in tr.cc), key=lambda e: e[0])
    return c


if __name__ == '__main__':
    c = build()
    x = c.crop(c.render(workers=2)['main'])
    print('LUFS', round(lufs(x), 1), 'sec', round(c.seconds, 1), spectrum(x))
    balance(c)
