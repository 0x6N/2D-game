"""The Quilt by Moonlight (choosing the next square). A slow sarabande on a ground, D minor. Two stems: main, lift.

A ground bass goes round and the squares pile up on top of it, so this is a chaconne, four squares of it:
   1- 8  D C Bb A, two bars to a step. Harp and celesta take turns to breathe: the Stitch, one a time, like stars coming out (low, up a sixth, down a step)
   9-16  the same floor; a solo viola walks out on it with the tune
  17-25  the lament in full, every semitone of it, D C# C B Bb A; the tune climbs a step for each one the floor sinks. Nine bars, not eight: it has to stop at the top
  26-32  the same tune in D major, for as long as nobody is looking; then B turns to Bb. Seven bars, not eight: there is one square missing.
         In the hole, once, a small brown bird
One long A hangs over most of it (it belongs to every chord here, which is why the moon never has to move). Somewhere downstairs somebody is still at the machine.

Main is one person. Lift is the other: a violin that sings the same tune a bar late, always a bar late (9-17, a strict canon
but for its last note, which has had time to think: C sharp becomes D). At the top of the stairs they arrive together, in sixths. After that there is only the bird."""
from lib import *
from themes import *
from cue_box import at, chord_map, even, pad, sing, tidy, wind

BPM = 90
BARS = 32
KEY = 'Dm'
METER = 3
LUFS = -21.8  # night

V = {
    'Dm9': ('D2', 'D F A E'), 'Dm': ('D2', 'D F A'), 'C6': ('C2', 'C E G A'), 'C9': ('C2', 'C E G D'), 'C': ('C2', 'C E G'), 'Bbmaj7': ('Bb1', 'Bb D F A'), 'Bb9': ('Bb1', 'Bb D F C'), 'Bb': ('Bb1', 'Bb D F'), 'Asus': ('A1', 'A D E G'), 'A7': ('A1', 'A C# E G'),
    'A7/C#': ('C#2', 'A C# E G'), 'F/C': ('C2', 'F A C'), 'G7/B': ('B1', 'G B D F'), 'Dm/A': ('A1', 'D F A'), 'Gm6': ('G2', 'G Bb D E'), 'D': ('D3', 'D F# A'), 'A/C#': ('C#3', 'A C# E'), 'Bm7': ('B2', 'B D F# A'), 'D/A': ('A2', 'D F# A'), 'G': ('G2', 'G B D'),
}
FORM = 'Dm Dm9 C6 C9 Bbmaj7 Bb9 Asus A7 | Dm Dm9 C C6 Bb Bbmaj7 Asus A7 | Dm A7/C# F/C G7/B Bb Dm/A Gm6 Asus A7 | D A/C# Bm7 D/A G Gm6 Asus'.replace('|', '').split()
TURN = 1  # the file starts on the breath before bar 1 (see cue_box.wind)
DOORS = [1, 9, 17, 26]  # it is opened a dozen times a night, for ten seconds each: one square of the chaconne at a time (see render_all.doors)
CHORD_MAP = chord_map(FORM, V, TURN)


def seam(t, beats, vel, pan=-0.7):
    """Somebody downstairs sewing one seam: a foot finds the treadle, runs, and lifts."""
    ev, k, a = [], 0, 0.0
    while a < beats:
        x = a / beats
        ev.append((t + a, 'mach', vel * (0.55 + 0.45 * np.sin(np.pi * min(1, x * 1.15 + 0.08))) * (1 if k % 2 == 0 else 0.7), pan))
        a += 0.25 * (1.6 if k < 2 else 1.25 if k < 4 else 1.35 if x > 0.86 else 1)
        k += 1
    return ev


def build(turn=TURN):
    c = Cue('map', BPM, BARS * METER, space='hall', seed=7)
    assert len(FORM) == BARS
    # ================================================================ main: one person
    hp = c.track('main', 'harp', gain=-3.5, pan=-0.45, send=0.5, human=0.014)
    ce = c.track('main', 'celesta', gain=-1.5, pan=0.22, send=0.6, human=0.012)
    va = c.track('main', 'viola', gain=0, pan=0.08, send=0.5, human=0.018, delay=-0.07)
    vs = c.track('main', 'vaslow', gain=-10, pan=0.12, send=0.6, delay=-0.12)      # three desks breathing with the soloist, barely
    lo = c.track('main', 'cslow', gain=-4, pan=0.25, send=0.45, delay=-0.12)
    db_ = c.track('main', 'bslow', gain=-9, pan=0.1, send=0.35, delay=-0.12)
    st = c.track('main', 'slowstrings', gain=-13, pan=-0.05, send=0.6, width=1.2, delay=-0.12)
    mo = c.track('main', 'vslow', gain=-21, pan=-0.2, send=0.8, width=1.3)
    fl = c.track('main', 'flute', gain=-6, pan=0.6, send=1.0)

    # ---- I. stars
    ce.line(at(1), "A5:1 F6:2! E6:3 G5:1 E6:2! D6:3 F5:1 D6:2! C6:3 E5:1 D6:2! C#6:2.5", 64)   # the weight is on the second beat, as in any sarabande
    for bar, s in [(1, 'D2 - F3 - A3 D4'), (3, 'C2 - E3 - G3 A3'), (5, 'Bb1 - D3 - F3 A3'), (7, 'A1 - D3 - E3 G3')]:
        for k, p in enumerate(s.split()):
            if p != '-':
                hp.note(at(bar) + k, 2.6 if k else 5.0, p, (72, 0, 56, 0, 58, 64)[k])
    # ---- II. the tune
    TUNE = "A3:1 F4:2 E4:1.5 F4:0.5 D4:1 G3:1 E4:2 D4:1.5 E4:0.5 C4:1 D4:1 Bb4:2 A4:1.5 G4:0.5 F4:1 E4:1 G4:2 F4:0.5 E4:0.5 C#4:2"
    phrases = [(9, "A3:1 F4:2 E4:1.5 F4:0.5 D4:1", 62), (11, "G3:1 E4:2 D4:1.5 E4:0.5 C4:1", 60), (13, "D4:1 Bb4:2 A4:1.5 G4:0.5 F4:1", 72), (15, "E4:1 G4:2 F4:0.5 E4:0.5 C#4:2", 66)]
    assert ' '.join(p for _, p, _ in phrases) == TUNE
    for bar, s, lv in phrases:
        sing(va, at(bar), s, lv, arch=0.2, legato=0.99, lag=0.06)
    vs.breathe(at(9), at(17), 6, 46, 84)
    for bar, s in [(9, 'D2 A2 F3 A3'), (11, 'C2 E3 G3 A3'), (13, 'Bb1 F2 D3 A3'), (15, 'A1 E2 D3 G3')]:
        for k, p in enumerate(s.split()):
            hp.note(at(bar) + k, 3.0 if k else 5.0, p, (70, 54, 56, 60)[k])
    # the stars answer, further off, and each time they land on the note the viola has just got to
    for t, s in [(at(9, 3), "A5:0.5 F6:0.5 E6:1"), (at(11, 3), "G5:0.5 E6:0.5 D6:1"), (at(13, 3), "D6:0.5 Bb6:0.5 A6:1")]:
        ce.line(t, s, 50)
    # the floor sings too: each step of the lament reaches up a third before it goes down
    for bar, s in [(9, "D3:4 F3:1 E3:1"), (11, "C3:4 E3:1 D3:1"), (13, "Bb2:4 D3:1 C3:1"), (15, "A2:6")]:
        sing(lo, at(bar), s, 64, arch=0.2, legato=1.0)
    sing(db_, at(9), "D2:6 C2:6 Bb1:6 A1:6", 62, legato=0.99)

    # ---- III. the lament in full
    for bar, s, lv in [(17, "A3:1 F4:2 A3:1 G4:2 C4:1 A4:2 D4:1 B4:2", (62, 82)), (21, "F4:1 D5:2 F5:2 E5:0.5 D5:0.5", (86, 92)), (23, "E5:1.5 D5:0.5 Bb4:1 D5:3 C#5:3", (84, 58))]:
        sing(va, at(bar), s, lv, arch=0.1, legato=1.0, lag=0.06)
    vs.swell(at(17), at(22), 50, 104).swell(at(22), at(26), 104, 36)
    for tr, o in ((lo, 0), (db_, -12)):
        sing(tr, at(17), transpose("D3:3 C#3:3 C3:3 B2:3 Bb2:3 A2:3", o), (60, 86), arch=0.06, legato=1.0)
        sing(tr, at(23), transpose("G2:3 A2:6", o), (78, 54), arch=0.06, legato=1.0)
    pad(st, {17: 'F3 A3', 18: 'E3 A3', 19: 'F3 A3', 20: 'G3 D4', 21: 'F3 D4', 22: 'F3 D4', 23: 'Bb3 E4', 24: 'A3 D4', 25: 'G3 E4'})
    st.swell(at(17), at(22), 50, 98).swell(at(22), at(26) - 0.1, 98, 34)
    for bar, s in [(17, 'D2 A2 D3 F3 A3 -'), (18, 'C#2 A2 E3 G3 A3 -'), (19, 'C2 A2 C3 F3 A3 -'), (20, 'B1 G2 D3 F3 G3 D4'), (21, 'Bb1 F2 D3 F3 D4 F4'), (22, 'A1 A2 F3 A3 D4 F3'), (23, 'G2 D3 G3 Bb3 D4 E4'), (24, 'A1 - E3 - A3 -'), (25, '- E3 G3 C#4 E4 A4')]:
        for k, p in enumerate(s.split()):
            if p != '-':
                hp.note(at(bar) + k * 0.5, 2.6 - k * 0.4, p, (74 if k == 0 else 54) + (bar - 17) * (2 if bar < 23 else 0) - (4 if bar > 23 else 0))

    # ---- IV. D major, while nobody is looking
    ce.line(at(26), "A5:1 F#6:2! E6:1.5 F#6:0.5 D6:1 D6:1 B6:2! A6:1.5 G6:0.5 F#6:1", 64)
    for bar, s in [(26, 'D3 A3 D4 F#4 A4 F#4'), (27, 'C#3 A3 C#4 E4 A4 E4'), (28, 'B2 F#3 A3 D4 F#4 A4'), (29, 'A2 F#3 A3 D4 F#4 D4'), (30, 'G2 - D3 - D4 -'), (31, 'G2 - D3 - E4 -'), (32, 'A1 - - - - -')]:
        for k, p in enumerate(s.split()):
            if p != '-':
                hp.note(at(bar) + k * 0.5, 2.4 - k * 0.3, p, 64 if k == 0 else 54)
    pad(st, {26: 'F#3 A3 D4', 27: 'E3 A3 E4', 28: 'F#3 A3 D4', 29: 'F#3 A3 D4', 30: 'D3 B3', 31: 'D3 Bb3', 32: 'D3 A3'})
    st.swell(at(26), at(28), 34, 76).swell(at(28), at(33) - 0.2, 76, 22)
    sing(va, at(30), "B3:1 G4:2 Bb3:1 G4:1.8", 54, legato=1.0, lag=0.06)
    vs.notes = [(t, d + 0.03, p, 70) for t, d, p, _ in va.notes]
    vs.swell(at(30), at(31), 40, 66).swell(at(31), at(32), 66, 30)
    # the bird, in the missing square
    fl.line(at(32), "D6:0.5 G6:0.5 A6:0.12 E6:1.1", 74)
    fl.swell(at(32), at(32, 2), 50, 64).swell(at(32, 2), at(32, 3.2), 64, 24)

    # ---- the moon, and somebody downstairs
    mo.note(at(1), 23.5, 'A5', 74).swell(at(1), at(4), 20, 84).swell(at(4), at(9) - 0.5, 84, 16)
    mo.note(at(24), 26.5, 'A5', 74).swell(at(24), at(28), 16, 92).swell(at(28), at(33) - 0.5, 92, 20)
    c.perc('main', seam(at(2, 2.5), 5.5, 0.16) + seam(at(6, 2), 4, 0.13) + seam(at(12, 2), 5, 0.13) + seam(at(16, 2.5), 2.5, 0.10) + seam(at(24, 2), 4.5, 0.12) + seam(at(31, 3), 3.5, 0.15) + [(at(1), 'ting', 0.16, 0.5), (at(26), 'ting', 0.14, -0.4)], gain=-6, send=2.4)

    # ================================================================ lift: the other one
    vn = c.track('lift', 'violin', gain=1.5, pan=-0.3, send=0.55, human=0.018, delay=-0.07)
    pd = c.track('lift', 'slowstrings', gain=-8, pan=0.1, send=0.6, width=1.2, delay=-0.12)
    hn = c.track('lift', 'horns', gain=-6, pan=-0.2, send=0.7, delay=-0.05)

    # the same tune, an octave up and a bar late
    for bar, s, lv in [(10, "A4:1 F5:2 E5:1.5 F5:0.5 D5:1", 60), (12, "G4:1 E5:2 D5:1.5 E5:0.5 C5:1", 58), (14, "D5:1 Bb5:2 A5:1.5 G5:0.5 F5:1", 68), (16, "E5:1 G5:2 F5:0.5 E5:0.5 D5:2", 64)]:
        sing(vn, at(bar), s, lv, arch=0.2, legato=0.99, lag=0.06)
    # and here they arrive together
    for bar, s, lv in [(18, "A4:1 E5:2 A4:1 F5:2 D5:1 G5:2", 72), (21, "F5:1 Bb5:2 D6:2 C6:0.5 Bb5:0.5", 86), (23, "Bb5:3 A5:1.5 G5:0.5 F5:1 E5:3", 70)]:
        sing(vn, at(bar), s, lv, arch=0.16, legato=1.0, lag=0.06)
    pad(pd, {1: 'F3 A3 D4', 2: 'F3 A3 D4', 3: 'E3 A3 D4', 4: 'E3 G3 D4', 5: 'D3 A3 D4', 6: 'D3 F3 C4', 7: 'D3 G3 D4', 8: 'E3 G3', 9: 'A3 D4', 10: 'A3 D4', 11: 'G3 C4', 12: 'G3 C4', 13: 'F3 D4', 14: 'F3 D4', 15: 'G3 A3 D4', 16: 'G3 A3',
             17: 'A3 D4', 18: 'A3 E4', 19: 'A3 F4', 20: 'G3 F4', 21: 'D4 F4', 22: 'D4 F4', 23: 'D4 G4', 24: 'D4 G4', 25: 'A3 G4', 26: 'A3 D4 F#4', 27: 'A3 E4', 28: 'A3 D4 F#4', 29: 'A3 D4 F#4', 30: 'B3 D4', 31: 'Bb3 D4', 32: 'A3 D4'})
    pd.breathe(at(1), at(9), 12, 34, 72).breathe(at(9), at(17), 12, 44, 80)
    pd.swell(at(17), at(22), 54, 104).swell(at(22), at(26), 104, 50).swell(at(26), at(28), 50, 78).swell(at(28), at(33) - 0.2, 78, 26)
    hn.line(at(20), "D4:3 D4:2.9 F4:3 E4:3 D4:3", 70, legato=0.98).swell(at(20), at(22), 40, 88).swell(at(22), at(25), 88, 30)

    for tr in (hp,):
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
