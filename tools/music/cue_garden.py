"""The Garden (fight music). Linnet is small, the sun is out, the lament bass is in a major key and nobody has noticed.
6/8, two beats to the bar. Stems: base (always), tune (in a fight), drive (when it heats up)."""
from lib import *
from themes import *
from perc import grid

BPM = 156  # quarter notes; a 6/8 bar is 3 quarters
BARS = 48

# D major, walking down: D  A/C#  Bm  A | G  D/F#  Em7  A7
V = {
    'D': ('D3', ['A3', 'D4', 'F#4']), 'A/C#': ('C#3', ['A3', 'E4', 'A4']), 'Bm': ('B2', ['B3', 'D4', 'F#4']), 'A': ('A2', ['A3', 'C#4', 'E4']),
    'G': ('G2', ['B3', 'D4', 'G4']), 'D/F#': ('F#2', ['A3', 'D4', 'F#4']), 'Em7': ('E3', ['B3', 'D4', 'G4']), 'A7': ('A2', ['G3', 'C#4', 'E4']),
    'F#m': ('F#2', ['A3', 'C#4', 'F#4']), 'Gm': ('G2', ['Bb3', 'D4', 'G4']), 'E7': ('E3', ['G#3', 'D4', 'E4']), 'Bb': ('Bb2', ['Bb3', 'D4', 'F4']), 'C': ('C3', ['G3', 'C4', 'E4']),
}
A = ['D', 'A/C#', 'Bm', 'A', 'G', 'D/F#', 'Em7', 'A7'] * 2
B = ['Bm', 'F#m', 'G', 'D/F#', 'Em7', 'E7', 'A', 'A7', 'G', 'Gm', 'D/F#', 'Bm', 'Bb', 'C', 'A7', 'A7']
CH = A + B + A


KEY = 'D'
METER = 3
CHORD_MAP = [[i * 3, sorted(set(n(p) % 12 for p in V[q][1] + [V[q][0]])), n(V[q][0]) % 12] for i, q in enumerate(CH)]


def build():
    c = Cue('garden', BPM, BARS * 3, space='room', seed=2)
    assert len(CH) == BARS
    # ---------------------------------------------------------------- base
    bs = c.track('base', 'bpizz', gain=-1, pan=0.08, send=0.2)
    vc = c.track('base', 'cpizz', gain=-5, pan=0.3, send=0.25)
    pz = c.track('base', 'vpizz', gain=-6, pan=-0.3, send=0.28)
    hp = c.track('base', 'harp', gain=-10, pan=-0.5, send=0.35)
    pad = c.track('base', 'vaslow', gain=-15, pan=0.1, send=0.5)
    for i, q in enumerate(CH):
        t, (b, v) = i * 3, V[q]
        bs.note(t, 0.9, b, 88)
        bs.note(t + 1.5, 0.7, v[0] if i % 2 else n(b) + 7 if n(b) + 7 < 57 else b, 70)
        if i % 4 == 3:
            bs.note(t + 2.5, 0.45, n(b) + 2, 64)
        for k, e in enumerate([0.5, 1.0, 2.0, 2.5]):
            pz.chord(t + e, 0.3, v[1:] if k % 2 else v[:2], 66 if k in (0, 2) else 56)
        vc.note(t, 0.5, v[0], 62)
        vc.note(t + 1.5, 0.5, v[1], 54)
        if i % 2 == 0:
            for k, p in enumerate(v + [n(v[0]) + 12]):
                hp.note(t + k * 0.5, 1.4, n(p) + 12, 46)
        for p in v:
            pad.note(t, 3.02, p, 58)
    pad.breathe(0, BARS * 3, 12, 60, 96)
    c.perc('base', grid({'thim': 'x..o-.', 'snipo': '..-..-'}, 0, BARS, 3, {'thim': (0.35, 0.34), 'snipo': (-0.4, 0.30)}) + [(b * 12 + 11.5, 'ting', 0.2, 0.6) for b in range(BARS // 4)], gain=-3)
    # ---------------------------------------------------------------- tune: the Stitch, skipping
    cl = c.track('tune', 'clarinet', gain=0.5, pan=-0.12, send=0.32, human=0.010)
    fd = c.track('tune', 'fiddle', gain=1.5, pan=0.18, send=0.32, human=0.012)
    wh = c.track('tune', 'flute', gain=-7, pan=0.34, send=0.4)
    fr = "F#5:1.5 E5:0.5 A4:1"
    a1 = "A4:0.5 F#5:1! E5:0.5 G4:0.5 E5:1! D5:0.5 F#4:0.5 D5:1! C#5:0.5 E4:0.5 C#5:1! E5:0.5 " \
         "D5:0.5 B4:0.5 G4:0.5 B4:0.5. D5:0.5. G5:0.5. F#5:1 D5:0.5 A4:0.5. D5:0.5. F#5:0.5. E5:1.5 D5:0.5 C#5:0.5 B4:0.5 A4:1.5 r:1.5 "
    a2 = "A4:0.5 F#5:1! E5:0.5 G4:0.5 E5:1! D5:0.5 F#4:0.5 D5:1! C#5:0.5 E4:0.5 C#5:1! E5:0.5 " \
         "B5:0.5! A5:0.5 G5:0.5 D5:0.5. G5:0.5. B5:0.5. A5:1 F#5:0.5 D5:0.5. F#5:0.5. A5:0.5. G5:0.5 F#5:0.5 E5:0.5 F#5:0.5 E5:0.5 D5:0.5 C#5:1.5 A4:1.5 "
    b1 = "D5:1.5 F#5:1.5 E5:1 D5:0.5 C#5:1.5 B4:1.5 D5:1.5 G5:1 F#5:0.5 A5:1.5 " \
         "G5:1 F#5:0.5 E5:1.5 G#5:1 F#5:0.5 E5:1.5 A5:1.5 E5:1 F#5:0.5 G5:1.5 E5:1.5 "
    b2 = "B5:1.5 A5:1 G5:0.5 Bb5:1.5 A5:1 G5:0.5 A5:1.5 F#5:1.5 D5:1.5 B4:1.5 " \
         "D5:1 F5:0.5 Bb5:1.5 C6:1 Bb5:0.5 G5:1.5 A5:3 r:3 "
    del fr
    up = lambda x: 0.92 + 0.16 * x
    cl.line(0, a1, 84, legato=0.9, shape=up)
    cl.line(24, a2, 88, legato=0.9, shape=up)
    fd.line(48, b1, 84, legato=1.0, shape=up)
    fd.line(72, b2, 90, legato=1.0, shape=up)
    cl.line(96, a1, 84, legato=0.9)
    fd.line(96, a1, 78, legato=0.86)
    cl.line(120, transpose(a2, 0), 86, legato=0.9)
    fd.line(120, a2, 84, legato=0.86)
    cl.line(48, "F#4:3 A4:3 B4:3 A4:3 G4:3 B4:3 C#5:3 E5:3 D5:3 D5:3 A4:3 F#4:3 F4:3 G4:3 E4:3 C#5:3", 54, legato=1.0)
    # the bird, where it has no business being
    wh.line(94, "D6:0.5 G6:0.5 A6:0.12 E6:1.2", 74)
    cl.breathe(0, BARS * 3, 6, 78, 112)
    fd.breathe(48, BARS * 3, 6, 78, 114)
    # ---------------------------------------------------------------- drive: the Machine
    ma = c.track('drive', 'mandolin', gain=-5.5, pan=-0.42, send=0.18, human=0.005)
    va = c.track('drive', 'vafast', gain=-9, pan=0.42, send=0.25, human=0.006)
    ce = c.track('drive', 'cfast', gain=-6, pan=0.12, send=0.22)
    MJ = ['A4', 'F#5', 'E5', 'G4', 'E5', 'D5', 'F#4', 'D5', 'C#5', 'E4', 'C#5', 'E5']
    for i in range(BARS):
        q = CH[i]
        t, (b, v) = i * 3, V[q]
        if CH is not None and (i % 16 < 4 or (32 <= i and i % 8 < 4)) and not 16 <= i < 32:
            seq = MJ[(i % 4) * 3:(i % 4) * 3 + 3] * 2
        else:
            w = [n(x) + 12 for x in v]
            seq = [w[0], w[2], w[1], w[0] + 12 if w[0] + 12 < 86 else w[0], w[2], w[1]]
        for k, p in enumerate(seq):
            ma.note(t + k * 0.5, 0.42, p, 88 if k % 3 == 0 else 66)
        for k in range(6):
            va.note(t + k * 0.5, 0.34, v[1] if k % 3 else v[2], 84 if k % 3 == 0 else 58)
        ce.note(t, 0.8, b, 92)
        ce.note(t + 1.0, 0.4, b, 70)
        ce.note(t + 1.5, 0.8, n(b) + 12 if n(b) < 45 else b, 84)
        ce.note(t + 2.5, 0.4, n(b) + 7 if n(b) + 7 < 60 else b, 70)
    pat = grid({'mach': 'x-ox-o', 'thump': 'X..x..', 'pat': '...x..', 'snip': '.....o'}, 0, BARS, 3, {'mach': (-0.25, 0.5), 'thump': (0, 0.95), 'pat': (0.2, 0.6), 'snip': (0.45, 0.4)})
    pat += [(b * 12 + 10.5 + k * 0.25, 'btn', 0.35 + k * 0.08, -0.5 + k * 0.15) for b in range(BARS // 4) for k in range(6)]
    pat += [(b * 24 + 22.5 + k * 0.5, 'spool', 0.6, 0.5 - k * 0.3) for b in range(BARS // 8) for k in range(3)]
    c.perc('drive', pat, gain=1.5, send=0.08)
    return c


if __name__ == '__main__':
    c = build()
    r = c.render()
    for k, x in r.items():
        y = c.crop(x)
        print(k, 'LUFS', round(lufs(y), 1), 'peak', round(float(np.abs(y).max()), 2), {a: float(b) for a, b in spectrum(y).items()})
    y = c.crop(sum(r.values()))
    print('all', round(lufs(y), 1), round(c.seconds, 1), 's')
    balance(c)
