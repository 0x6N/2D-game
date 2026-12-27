"""Title: Nell's Lullaby, as much of it as she will sing. Music box, harp, solo violin, strings."""
from lib import *
from themes import *

BPM = 92


METER = 3
KEY = 'Dm'


def harp_waltz(tr, bar, ch, vel=58, high=False):
    b, v = CHORDS[ch]
    up = [n(x) for x in v]
    seq = [n(b), up[0], up[1], up[2], up[2] + (up[1] - up[2] + 12), up[2]] if high else [n(b), up[0], up[1], up[2], up[1], up[0]]
    t = bar * 3
    for i, p in enumerate(seq):
        tr.note(t + i * 0.5, 1.6 if i else 2.8, p, vel + (8 if i == 0 else 0) - (3 if i % 2 else 0))


def build():
    c = Cue('title', BPM, 96, space='hall')
    ch = CH_A1 + ["Dm/F", "Gm7", "A7", "A7"] + CH_A1 + CH_A2 + CH_B + CH_A1 + ["Dm/F", "Gm7", "Asus", "A7"]
    assert len(ch) == 32
    box = c.track('main', 'musicbox', gain=-1, pan=0.06, send=0.5, human=0.006)
    cel = c.track('main', 'celesta', gain=-7, pan=0.12, send=0.5)
    harp = c.track('main', 'harp', gain=-6.5, pan=-0.28, send=0.4)
    vln = c.track('main', 'violin', gain=0, pan=0.14, send=0.5, human=0.018)
    clar = c.track('main', 'clarinet', gain=-0.5, pan=-0.12, send=0.45, human=0.018)
    vc = c.track('main', 'cello', gain=-6.5, pan=0.3, send=0.45, human=0.018)
    st = c.track('main', 'slowstrings', gain=-13, pan=0, send=0.55, width=1.2)
    hn = c.track('main', 'horns', gain=-12, pan=-0.25, send=0.6)
    bs = c.track('main', 'bpizz', gain=-6, pan=0.05, send=0.3)
    up = lambda s, k: transpose(s, k)
    soft = lambda x: 0.88 + 0.2 * np.sin(np.pi * min(1, x * 1.05))
    # the pickup of each phrase falls on beat 3 of the bar before
    box.line(-1 + 96, "A5:1", 72) if False else None
    box.line(0, up(LULLABY_A1, 12).split(' ', 1)[1], 84, shape=soft)
    box.line(11, up(LULLABY_A2_OPEN, 12), 84, shape=soft)
    vln.line(23, LULLABY_A1, 82, legato=1.0, shape=soft)
    vln.line(35, LULLABY_A2, 86, legato=1.0, shape=soft)
    clar.line(48, LULLABY_B, 78, legato=1.0, shape=soft)
    vln.line(48 + 12, "F5:2 D5:1 C5:2 F5:1 Bb4:2 D5:1 C#5:2 A4:1", 58, legato=1.0)
    box.line(71, up(LULLABY_A1, 12), 78, shape=soft)
    box.line(83, up(LULLABY_A2_OPEN, 12), 74, shape=soft)
    vln.line(72, "D5:3 C5:3 Bb4:3 A4:3", 50, legato=1.02)
    vln.line(83, LULLABY_A2_OPEN, 62, legato=1.0, shape=soft)
    box.note(95, 1, "A5", 66)
    # tiny answers in the celesta where the melody breathes
    for t, s in [(11 - 0.5, None), (21.5, "E6:0.5 A6:1"), (45.5, "F6:0.5 D6:0.5 A5:1"), (69, "E6:0.5 G6:0.5 C#6:1"), (93.5, "E6:0.5 A6:1")]:
        if s:
            cel.line(t, s, 52)
    for i, q in enumerate(ch):
        harp_waltz(harp, i, q, 56 if i < 8 else 60, high=8 <= i < 24)
        b, v = CHORDS[q]
        if i >= 4:
            lv = 46 if i < 8 else 58 if i < 16 else 66 if i < 24 else 50
            for p in v:
                st.note(i * 3, 3.04, p, lv)
            st.note(i * 3, 3.04, n(v[0]) - 12 if n(v[0]) - 12 > n(b) + 4 else n(v[0]), lv - 6)
        if 16 <= i < 24:
            hn.note(i * 3, 3.0, n(v[1]) - 12, 56)
            hn.note(i * 3, 3.0, n(v[2]) - 12, 54)
        if i >= 8:
            bs.note(i * 3, 1.0, b, 74 if i < 24 else 60)
    # cello: the lament bass sung slowly, then a real countermelody under the violin
    vc.line(24, "D3:3 C3:3 Bb2:3 A2:2 C#3:1 F3:2 A3:1 Bb3:2 G3:1 A3:1.5 G3:0.5 E3:1 F3:3", 72, legato=1.02)
    vc.line(48, "A3:2 C4:1 G3:3 A3:2 F3:1 E3:3 F3:2 G3:1 A3:3 Bb3:2 G3:1 A3:3", 68, legato=1.02)
    vc.line(72, "D3:3 C3:3 Bb2:3 A2:3 F3:3 G3:3 A3:3 A2:3", 56, legato=1.02)
    st.breathe(12, 96, 12, 62, 104)
    vln.breathe(23, 96, 6, 74, 112)
    clar.breathe(47, 72, 6, 78, 110)
    vc.breathe(24, 96, 6, 72, 108)
    hn.breathe(48, 72, 12, 60, 96)
    return c


if __name__ == '__main__':
    c = build()
    x = c.crop(c.render()['main'])
    print('LUFS', round(lufs(x), 1), 'sec', round(len(x) / SR, 1), spectrum(x))
    balance(c)
