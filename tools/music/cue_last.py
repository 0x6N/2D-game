"""The last square. White linen, dark outside, and a great many very small holes.

A piano with the felt down, one finger, and mostly nothing.

Somebody tries the lullaby, very low, the way you hum when you do not want to be asked what you are humming. They stop, and start again from the
top, and each time get one stitch further:

     A  F E                                                       ...
     A  F E   G  E D                                              ...
     A  F E   G  E D   F  D C   E                                 ...

and there the needle is in the cloth and does not come up. The next note is a C sharp. Everybody who has got this far knows it is a C sharp, and
will sing it, inside, every time; so it is not here.

The low notes are left ringing, A G F E, and that is the lament, with nobody weeping over it: only the holes where it goes.
In the rests, twice, a cello touches a string without pressing it. The first time it gives back the A: from the top, then. The second time it gives
the E, which is the note the small brown bird always stops on, the one to go on from. Nobody goes on from it.

What goes on from it is the morning (cue_dawn): the same phrase, three octaves higher, on a music box, and its first long note is the F.

Heard on seven different nights, so there is nothing in it to get tired of. Seconds are beats here."""
from lib import *

BPM = 60
BARS = 20
METER = 3
KEY = 'Dm'
LUFS = -23.7

# what the letters sound like when she sews them: the harmony this phrase would have, if there were any harmony. Nothing sharp, nothing leading
# anywhere, and no two of them a semitone apart, because a word is several letters and they ring into one another.
CHORD_MAP = [[0, [0, 2, 5, 9], 9], [18, [0, 2, 4, 7], 7], [31.5, [0, 2, 5, 9], 9], [35.75, [0, 2, 4, 7], 7], [39.65, [0, 2, 5, 10], 5], [43.75, [2, 4, 7, 9], 4], [54, [0, 2, 5, 9], 9]]

# The mellow piano and the ordinary one are the same strings a tone apart; for every key, the string that goes on singing longest, and its touch.
STRING = {'E2': ('piano', 2.6), 'F2': ('piano', 2.5), 'G2': ('grand', 2.0), 'A2': ('piano', -0.2), 'C3': ('piano', 0.5), 'D3': ('grand', 0.2), 'E3': ('piano', -2.0), 'F3': ('piano', -1.9)}


def build():
    c = Cue('last', BPM, BARS * METER, space='hall', seed=7)
    seat = dict(pan=-0.08, send=0.34, human=0, vel_human=2, hi=1700, width=0.7)
    piano = {k: [c.track('main', k, gain=9 - 8 * u, **seat) for u in (0, 1)] for k in ('piano', 'grand')}
    for a, b in piano.values():         # nobody has had it tuned since: of the strings to each note, one has slipped
        v = 8192 - int(5.5 * 81.92)
        b.cc += [(0, 101, 0), (0, 100, 1), (0, 38, v & 127), (0, 6, v >> 7)]

    halo = {k: c.track('main', k, gain=9, pan=0.06, send=0.62, human=0, vel_human=0, hi=2200, width=0.7) for k in piano}

    def press(t, p, v, until):
        """One key. The felt is down, so it is all string and no hammer. The pedal is down too, so the string an octave above, which nobody has
        touched, hums along with it: that is also how the bottom of this gets out of a very small loudspeaker."""
        who, even = STRING[p]
        for tr in piano[who]:
            tr.note(t, until - t, p, v * 10 ** (even / 40))
        halo[who].note(t + 0.012, until - t, n(p) + 12, v * 0.6)

    # The tune keeps its own long-short-long, however slowly; only where they give up does the short note get to be a long one.
    # -------------------------------------------------------------- one stitch
    press(2.00, 'A2', 41, 9.7)
    press(3.60, 'F3', 47, 6.2)          # the F is still in the air when the E arrives
    press(5.62, 'E3', 36, 9.7)
    # -------------------------------------------------------------- two
    press(14.10, 'A2', 38, 18.3)
    press(15.48, 'F3', 45, 17.7)
    press(17.36, 'E3', 35, 18.7)
    press(18.18, 'G2', 40, 25.7)
    press(19.46, 'E3', 43, 21.9)
    press(21.46, 'D3', 35, 25.7)
    # -------------------------------------------------------------- three, and the needle goes in once more
    press(32.00, 'A2', 43, 36.0)
    press(33.24, 'F3', 50, 35.4)
    press(35.08, 'E3', 39, 36.4)
    press(35.86, 'G2', 42, 39.9)
    press(37.06, 'E3', 47, 39.3)
    press(38.94, 'D3', 37, 40.3)
    press(39.74, 'F2', 40, 44.0)
    press(41.00, 'D3', 42, 43.3)
    press(43.02, 'C3', 34, 45.4)
    press(43.98, 'E2', 38, 50.6)

    # -------------------------------------------------------------- a finger laid on the string, a third of the way along: all breath and no wood
    har = c.track('main', 'viola', gain=-13, pan=0.3, send=0.9, human=0, vel_human=0, hi=520)
    for p, t0, top, t1, lv in [('A4', 22.4, 25.8, 29.2, 54), ('E5', 46.0, 50.2, 54.6, 108)]:
        har.note(t0, t1 - t0, p, 80)
        har.cc.append((t0 - 0.05, 11, 1))
        for i in range(80):
            x = t0 + (t1 - t0) * i / 79
            a = np.sin(np.pi / 2 * min(1, (x - t0) / (top - t0))) ** 1.5 if x < top else np.cos(np.pi / 2 * (x - top) / (t1 - top)) ** 1.3
            har.cc.append((x, 11, int(max(1, lv * a))))
        har.cc.append((t1, 11, 1))
    return c


if __name__ == '__main__':
    c = build()
    x = c.crop(c.render(workers=2)['main'])
    print('LUFS', round(lufs(x), 1), 'sec', round(c.seconds, 1), spectrum(x))
    k = int(SR * 0.5)
    print(' '.join(f'{20 * np.log10(np.sqrt(np.mean(x[i:i + k] ** 2)) + 1e-6):.0f}' for i in range(0, int(SR * c.seconds), k)))
