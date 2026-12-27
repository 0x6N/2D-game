"""The foley box. Every sound on docs/SFX.md, made from scratch: python3 sfx.py

Nothing here is a synthesiser patch; each recipe is a small physical event. Thread is thousands of separate tiny
clicks whose rate follows its speed. Steel, brass, wood and buttons are struck modal bodies, and how bright they are
depends on how long the two things touch. Stuffed cloth is a low mode that sags as it gives, with the air pushed out of
it on top. Ropes and seams creak by sticking and slipping. Then everything stands in the same small furnished room.

    python3 sfx.py                 writes tools/music/out/sfx.wav and assets/audio/sfx.json, reads them back and checks every sound,
                                   and then makes the file that is delivered, assets/audio/sfx.mp3
    python3 sfx.py --check         only the checks
"""
import os, sys
os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import json, re, struct, subprocess
import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt

OUT = 32000        # the file
SR = 64000         # where the work happens: cracks need headroom above the file's rate, or saturation folds back down
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))

# ------------------------------------------------------------------------------------------------ curves and envelopes


def ln(d):
    return int(round(SR * d))


def cv(spec, u, log=True):
    """A number, or breakpoints [(u, value), ...] read at u. Frequencies and rates glide in octaves."""
    if np.isscalar(spec):
        return np.full(np.shape(u), float(spec))
    a, b = zip(*spec)
    return np.exp(np.interp(u, a, np.log(b))) if log else np.interp(u, a, b)


def env(d, *pts):
    """(seconds, dB) points joined by straight lines in dB, which is how things really die away."""
    t = np.arange(ln(d)) / SR
    a, b = zip(*pts)
    y = 10 ** (np.interp(t, a, b) / 20)
    y[t > a[-1]] = 0
    return y


def db(x):
    return 10 ** (x / 20)


def db_(g):
    return 20 * np.log10(g)


def spread(v, n, semis, r, order=None):
    """Pitch factor for variant v of n: evenly spaced over `semis`, neighbours far apart, never quite regular."""
    k = order[v] if order else sorted(range(n), key=lambda i: (i * 2 + (i >= (n + 1) // 2)) % n if n > 2 else i)[v]
    return 2 ** ((k / max(1, n - 1) - 0.5) * semis / 12 + r.normal(0, 0.012))


# ------------------------------------------------------------------------------------------------ filters

_sos = {}


def _f(kind, f, o):
    key = (kind, f if np.isscalar(f) else tuple(np.round(f, 3)), o)
    if key not in _sos:
        _sos[key] = butter(o, np.minimum(np.array(f) / (SR / 2), 0.98), kind, output='sos')
    return _sos[key]


def lp(x, f, o=2):
    return sosfilt(_f('low', f, o), x)


def hp(x, f, o=2):
    return sosfilt(_f('high', f, o), x)


def bp(x, lo, hi, o=2):
    return sosfilt(_f('band', (lo, hi), o), x)


def eq(x, f, gain, q=0.9):
    """Peaking EQ."""
    a, w = 10 ** (gain / 40), 2 * np.pi * f / SR
    s, c = np.sin(w) / (2 * q), np.cos(w)
    return lfilter(np.array([1 + s * a, -2 * c, 1 - s * a]) / (1 + s / a), [1, -2 * c / (1 + s / a), (1 - s / a) / (1 + s / a)], x)


def shelf(x, f, gain, high=True):
    return x + _first(x, f, high) * (db(gain) - 1)


def _first(x, f, high):
    return sosfilt(_f('high' if high else 'low', f, 1), x)


def squash(x, drive):
    """Cloth is not linear: hit it harder and it rounds off."""
    return np.tanh(x * drive) / np.tanh(drive)


# ------------------------------------------------------------------------------------------------ mixing


def unit(x):
    """Scale to a peak of 1, ignoring the odd stray sample."""
    a = np.abs(x)
    k = max(2, len(a) // 3000)
    return x / (np.partition(a, -k)[-k] + 1e-12)


def lay(y, a, x, g):
    """Add x into y at sample a, letting go of it gently: nothing in the box stops dead unless something stops it."""
    if not 0 <= a < len(y):
        return y
    e = min(len(y), a + len(x))
    x = x[:e - a] * g
    k = min(len(x) // 4, 200)
    if k:
        x[-k:] *= np.linspace(1, 0, k) ** 2
    y[a:e] += x
    return y


def mix(d, *layers):
    """layers: (dB, start s, signal). Signals are levelled first, so the dB column reads like a mixing desk."""
    y = np.zeros(ln(d))
    for g, at, x in layers:
        lay(y, ln(at), unit(x), db(g))
    return y


def add(y, at, x, g=1.0):
    return lay(y, ln(at), x, g)


# ------------------------------------------------------------------------------------------------ the four ways things make noise


def strike(d, contact, r, scatter=1.0):
    """What a touch looks like up close: one sharp push, then a scatter of smaller ones, fifteen to twenty-five dB down, as
    two rough things settle against each other for the next ten milliseconds. Without that scatter everything beeps."""
    x = np.zeros(ln(d) + 64)
    c = max(1, int(SR * contact / 1000))
    p = np.hanning(c + 2)[1:-1]
    p /= p.sum()
    x[:len(p)] += p
    k = r.integers(9, 17)
    at = 0.00025 + r.exponential(0.0036, k)
    a = 0.26 * scatter * np.exp(-at / 0.0085) * np.exp(r.normal(0, 0.6, k)) * r.choice([-1, 1], k)
    for q, g in zip((at * SR).astype(int), a):
        if q + len(p) < len(x):
            x[q:q + len(p)] += p * g
    return x[:ln(d)]


def ring(d, modes, contact, r, jit=0.012, x=None, scatter=1.0):
    """Something struck. modes: (Hz, seconds to die 60 dB, level). contact: ms the two things touch - .04 steel on steel,
    .15 button, .3 wood, 2+ felt; the longer the touch, the fewer high modes wake up. Or drive it with any signal x."""
    n = ln(d)
    x = strike(d, contact, r, scatter) if x is None else x[:n]
    y = np.zeros(n)
    for f, t60, g in modes:
        f *= 1 + r.normal(0, jit)
        if f > SR * 0.42:
            continue
        w, q = 2 * np.pi * f / SR, 10 ** (-3 / (t60 * SR))
        y += g * lfilter([0, q * np.sin(w)], [1, -2 * q * np.cos(w), q * q], x)
    # air hears a surface accelerate, not the push that moved it: without this every little click has a thump hidden in it
    return hp(y, 0.55 * min(f for f, _, _ in modes))


def bite(d, r, f, w=0.9, tail=-17, first=0.0007, rest=0.0105):
    """The part of a click that belongs to no particular object: a millisecond of everything near f, then its dregs."""
    t = np.arange(ln(d)) / SR
    nz = bp(r.standard_normal(len(t) + 256), f * 2 ** -w, min(f * 2 ** w, 15500), 1)[256:]
    return nz * np.minimum(1, t / 0.00008) * (np.exp(-t / first) + db(tail) * np.exp(-t / rest))


def body(f, ratios, t60s, gains):
    return [(f * k, t, g) for k, t, g in zip(ratios, t60s, gains)]


ROD = (1, 2.756, 5.404, 8.933)            # a needle, free at both ends
CUP = (1, 2.83, 5.42)                     # a thimble
BLOCK = (1, 2.42, 4.05, 5.9)              # a cotton reel
BELL = (1, 2.57, 4.31, 6.34, 8.3)         # a telephone gong


def train(d, rate, r, jitter=0.3):
    """Times of events whose rate per second follows a curve over the sound. jitter 0 is a machine, 1 is rain. First one at 0."""
    u = np.linspace(0, 1, max(2, ln(d)))
    ph = np.cumsum(cv(rate, u)) / SR
    iv = (1 - jitter) + jitter * r.exponential(1, int(ph[-1] * 1.8) + 12)
    k = np.concatenate([[0], np.cumsum(iv)])
    return np.interp(k[k < ph[-1]], ph, u * d)


def grains(d, at, amp, hz, r, cycles=1.8, fray=0.5):
    """Tiny clicks: each a damped ring of about `cycles` cycles at its own pitch, with a frayed echo or two just behind it."""
    n = ln(d)
    at, amp, hz = (np.array(q, float) for q in np.broadcast_arrays(at, amp, hz))
    if fray:
        for k in (1, 2):
            at = np.concatenate([at, at[:len(at) // k] + r.exponential(0.00035, len(at) // k)])
            amp = np.concatenate([amp, -amp[:len(amp) // k] * r.uniform(0.1, 1, len(amp) // k) * fray / k])
            hz = np.concatenate([hz, hz[:len(hz) // k] * r.uniform(0.75, 1.35, len(hz) // k)])
    ok = (at >= 0) & (at < d - 2 / SR)
    at, amp, hz = at[ok], amp[ok], np.clip(hz[ok], 90, 15000)
    y = np.zeros(n)
    if not len(at):
        return y
    lo, hi = hz.min(), hz.max() * 1.001
    m = max(1, int(np.ceil(np.log2(hi / lo) * 6)))
    cs = np.geomspace(lo, hi, m + 1)
    b = np.clip(np.searchsorted(cs, hz) - 1, 0, m)
    i = at * SR
    j = i.astype(int)
    fr = i - j
    for k in np.unique(b):
        s = b == k
        x = np.zeros(n + 2)
        np.add.at(x, j[s], amp[s] * (1 - fr[s]))
        np.add.at(x, j[s] + 1, amp[s] * fr[s])
        f = min(cs[k] * (hi / lo) ** (0.5 / m), SR * 0.4)
        w, q = 2 * np.pi * f / SR, np.exp(-f / (cycles * SR) * 2.2)
        y += lfilter([0, q * np.sin(w)], [1, -2 * q * np.cos(w), q * q], x[:n])
    return hp(y, 0.45 * lo)


BANK = 2 ** np.arange(np.log2(45), np.log2(15500), 0.25)


def air(d, r, *formants, grit=0.0, gz=150):
    """Noise with moving formants: (centre Hz, width in octaves, level[, envelope]). grit makes it rustle: cloth moves in
    little collapses (gz of them a second), and the treble is where you hear them; the low part just breathes."""
    n = ln(d)
    c = np.linspace(0, 1, max(2, n // 48 + 1))
    tc, ta = c * n, np.arange(n)
    y = np.zeros(n)
    lf = np.log2(BANK)
    G = np.zeros((len(BANK), len(c)))
    for fm in formants:
        f, w, g = np.log2(cv(fm[0], c)), cv(fm[1], c, False), cv(fm[2], c, False)
        q = g * np.exp(-0.5 * ((lf[:, None] - f) / w) ** 2)
        if len(fm) > 3:
            q = q * np.interp(c * n, np.arange(len(fm[3])), fm[3])
        G += q
    top = G.max()
    L = np.log(crumple(n, r, gz)) * grit if grit else None
    for k, f in enumerate(BANK):
        if G[k].max() < top * 0.004:
            continue
        b = bp(r.standard_normal(n + 512), f * 0.917, f * 1.09)  # its own noise, or neighbours cancel and it all sounds like a vocoder
        b = b[512:] / (np.sqrt(np.mean(b ** 2)) + 1e-9) * np.interp(ta, tc, G[k])
        y += b * np.exp(L * min(1.0, 0.45 + 0.2 * max(0, lf[k] - 8.3))) if grit else b
    return y


def crumple(n, r, rate=150, fat=0.75, floor=0.22):
    """The envelope of a rustle: a crowd of small sudden slips, each with its own size and its own way of dying."""
    e = np.full(n, floor)
    m = max(3, r.poisson(rate * n / SR))
    at, a, fast = r.integers(0, n, m), np.exp(r.normal(0, fat, m)), r.uniform(size=m) < 0.6
    for sel, tau in ((fast, 0.0028), (~fast, 0.0105)):
        x = np.zeros(n)
        np.add.at(x, at[sel], a[sel])
        up, dn = np.exp(-1 / (SR * 0.0005)), np.exp(-1 / (SR * tau))
        e += lfilter([1 - up], [1, -up], lfilter([1], [1, -dn], x))
    return np.maximum(e / e.mean(), 0.05)


def creak(d, rate, modes, r, jitter=0.12, e=None, rough=0.25, contact=0.12):
    """Stick, slip. Each slip lets go of what was stored since the last, and knocks the body it is part of."""
    t = train(d, rate, r, jitter)
    a = np.diff(np.append(t, t[-1] + (t[-1] - t[-2] if len(t) > 1 else 0.01)))
    a = (a / (np.median(a) + 1e-9)) ** 0.7 * np.exp(r.normal(0, rough, len(t)))
    x = np.zeros(ln(d) + 2)
    j = (t * SR).astype(int)
    np.add.at(x, np.minimum(j, len(x) - 1), a)
    c = max(2, int(SR * contact / 1000))
    p = np.hanning(c + 2)[1:-1]
    x = np.convolve(x, p / p.sum())[:ln(d)]
    if e is not None:
        x = x * e
    return ring(d, modes, 0, r, x=x)


def rasp(d, rate, hz, e, r, jitter=0.3, wide=0.28, rough=0.5, cycles=1.7, hair=0.3):
    """Thread drawn through cloth: a click for every fibre it catches on, plus the fuzz brushing past."""
    t = train(d, rate, r, jitter)
    a = np.interp(t * SR, np.arange(len(e)), e) * np.exp(r.normal(0, rough, len(t))) * r.choice([-1, 1], len(t))
    y = unit(grains(d, t, a, cv(hz, t / d) * 2 ** r.normal(0, wide, len(t)), r, cycles))
    if hair:
        y = y + unit(air(d, r, (hz, 0.55, 1), grit=0.6, gz=260) * e) * hair
    return y


# ------------------------------------------------------------------------------------------------ things in the box


def thud(d, f, r, tau=0.04, sag=1.8, fluff=0.5, give=0.012, drive=1.3, attack=0.0016, tone=0.38):
    """Something stuffed, landing. Measured off real sacks: hardly a note at all, two cycles of a low mode that sags as the
    stuffing gives, inside a burst of moved air that is nearly level from there up to 1 kHz and loses its top first."""
    t = np.arange(ln(d)) / SR
    ph = 2 * np.pi * np.cumsum(f * (1 + (sag - 1) * np.exp(-t / give))) / SR
    up = np.minimum(1, t / attack)
    low = np.sin(ph) * up * np.exp(-t / min(tau, 2.1 / f))
    e = [up * (0.75 * np.exp(-t / (tau * k * 0.6)) + 0.25 * np.exp(-t / (tau * k * 1.3))) for k in (1.0, 0.8, 0.5, 0.32)]
    cloth = air(d, r, (f * 0.95, 0.3, 1, e[0]), (f * 1.8, 0.4, 0.9, e[1]), (f * 6, 0.75, 1.2 * fluff, e[2]), (f * 15, 0.8, 0.55 * fluff, e[3]), grit=0.3, gz=200)
    return squash(tone * unit(low) + (1 - tone) * unit(cloth), drive)


def pat(d, r, hz=1100, w=0.8, tau=0.009, grit=0.5):
    """The slap on the surface of a thud: a palm of cloth."""
    t = np.arange(ln(d)) / SR
    return air(d, r, (hz, w, 1), grit=grit, gz=300) * np.minimum(1, t / 0.0008) * np.exp(-t / tau)


def flap(d, r, f=1.0, up=0.04, snap_=0.0):
    """A width of heavy cloth filling with air and then having to stop. Dark, and it swells before it falls."""
    e = env(d, (0, -17), (up * 0.6, -5), (up, 0), (up + 0.03, -7), (d - 0.002, -40))
    y = air(d, r, ([(0, 260 * f), (min(0.9, up / d), 520 * f), (1, 240 * f)], 0.95, 1), (1500 * f, 0.9, 0.30), (4200, 0.9, 0.05), grit=0.55, gz=110) * e
    y = mix(d, (0, 0, y), (-5, max(0, up - 0.012), thud(d - up, 72 * f, r, 0.030, 1.5, 0.9, attack=0.008)))
    return add(y, up, unit(crack(0.03, r, 2.4)), snap_) if snap_ else y


def crack(d, r, size=1.0, last=True):
    """Cotton parting: under three milliseconds, everything at once. (Twigs and threads agree: ten dB gone in the first one.)"""
    n = ln(d)
    x = np.zeros(n)
    at = np.concatenate([[0], np.sort(r.uniform(0.00012, 0.0014, 4)) * size])
    for i, a in enumerate(at):
        x[ln(a)] += (1 if i == 0 else r.uniform(0.25, 0.7)) * (1 if i % 2 == 0 else -1)
    y = np.zeros(n)
    for f, c, g in ((820, 1.0, 0.5), (1650, 1.1, 0.9), (3300, 1.3, 1.0), (6100, 1.6, 0.85), (10500, 2, 0.6)):
        f = f / size ** 0.6 * r.uniform(0.88, 1.14)
        w, q = 2 * np.pi * f / SR, np.exp(-f / (c * SR) * 2.0)
        y += g * lfilter([0, np.sin(w)], [1, -2 * q * np.cos(w), q * q], x)
    t = np.arange(n) / SR
    y += hp(r.standard_normal(n), 1200) * (0.55 * np.exp(-t / (0.00055 * size)) + 0.022 * np.exp(-t / 0.007)) * np.minimum(1, t / 0.0001)
    if last:  # the last fibre always goes a moment after the rest
        k = ln(r.uniform(0.003, 0.0065))
        y[k:] += 0.16 * y[:n - k]
    return hp(y, 430 / size)


def button(d, r, f=2700, contact=0.11, dead=1.0):
    """One button touched. Horn and plastic do not ring; they clack, and never twice the same way, because it depends where
    on the edge you catch them: a handful of modes picked fresh each time, all of them gone in a few milliseconds."""
    k = np.exp(r.uniform(np.log(0.55), np.log(4.4), 7))
    k[0] = 1.0
    m = [(f * q, 0.0062 * dead * q ** -0.6 * r.uniform(0.7, 1.5), r.uniform(0.35, 1) * q ** -0.25) for q in k]
    return unit(ring(d, m, contact, r, 0.02)) + 1.1 * unit(bite(d, r, f * 1.3, 1.1, -19, rest=0.0065))


def thimble(d, r, f=3300, contact=0.06, t60=0.07, dent=0.035):
    """A steel cup. A dent splits every mode in two."""
    m = []
    for k, t, g in zip(CUP, (1, 0.55, 0.3), (1, 0.6, 0.3)):
        m += [(f * k, t60 * t, g), (f * k * (1 + dent), t60 * t * 0.8, g * 0.6)]
    return unit(ring(d, m, contact, r, 0.008)) + 0.5 * unit(bite(d, r, f * 1.4, 0.8))


def steel(d, r, f=1600, contact=0.04, t60=0.2, tilt=1.0):
    """A needle, ringing end to end."""
    y = ring(d, body(f, ROD, np.array((1, 0.8, 0.5, 0.3)) * t60, (0.5, 1, 0.8 * tilt, 0.45 * tilt)), contact, r, 0.004)
    return unit(y) + 0.45 * unit(bite(d, r, 6500, 0.9))


def wood(d, r, f=950, contact=0.22, t60=0.05):
    y = ring(d, body(f, BLOCK, np.array((1, 0.6, 0.4, 0.25)) * t60, (1, 0.6, 0.35, 0.2)), contact, r, 0.02)
    return unit(y) + 0.3 * unit(bite(d, r, f * 2.2, 0.9))


def stud(d, r, f=3700, close=True):
    """A press-stud. Closing: the spring gives, then everything arrives. Opening: a tug, then it lets go of you."""
    y = np.zeros(ln(d))
    cap = lambda q, c: both(ring(0.05, [(q, 0.013, 1), (q * 1.62, 0.010, 0.8), (q * 2.37, 0.007, 0.55), (q * 0.29, 0.012, 0.7)], c, r, 0.02), bite(0.03, r, q * 1.1), 0.9)
    gap = r.uniform(0.0042, 0.0062)
    if close:
        add(y, 0, unit(cap(f * 1.25, 0.05)), 0.32)
        add(y, gap, unit(cap(f, 0.06)), 1.0)
        add(y, gap + 0.0005, unit(thud(0.05, 168, r, 0.008, 1.5, 0.9)), 0.16)
    else:
        add(y, 0, unit(rasp(0.02, 900, 1700, env(0.02, (0, -12), (0.012, 0), (0.02, -30)), r)), 0.3)
        add(y, gap * 1.4, unit(cap(f * 0.82, 0.08)), 1.0)
        add(y, gap * 1.4, unit(thud(0.045, 220, r, 0.006, 0.8, 0.9)), 0.16)
    return y


def string(d, f, r, t60=0.3, pick=0.2, roll=0.9, damp=0.12, bend=1.0, btau=0.03, stiff=0.0002, wob=0.0, wobhz=13):
    """A line under tension, plucked. bend: how far sharp it starts, because pulling it is what tuned it."""
    t = np.arange(ln(d)) / SR
    g = f * (1 + (bend - 1) * np.exp(-t / btau)) * (1 + wob * np.sin(2 * np.pi * wobhz * t) * np.exp(-t / 0.12))
    ph = 2 * np.pi * np.cumsum(g) / SR
    y = np.zeros(len(t))
    for k in range(1, int(min(60, 14000 / (f * max(1, bend)))) + 1):
        a = np.sin(np.pi * k * pick) / k ** roll
        y += a * np.sin(ph * k * np.sqrt(1 + stiff * k * k) + r.normal(0, 0.12)) * np.exp(-6.9 * t / (t60 / (1 + (k * damp) ** 1.3)))
    return y * np.minimum(1, t / 0.0004)


def both(a, b, g=1.0):
    """Two sounds at once, whichever is longer."""
    y = np.zeros(max(len(a), len(b)))
    y[:len(a)] += unit(a)
    y[:len(b)] += unit(b) * g
    return y


def rain_of(d, times, r, make, g=1.0):
    """Drop many small things: times [(s, level)], make(r, level) -> sound."""
    y = np.zeros(ln(d))
    for t, a in times:
        add(y, t, make(r, a), a * g)
    return y


def bounces(at, first, keep, n, level=1.0, loss=0.6):
    """When a dropped thing touches down: each hop shorter than the last."""
    out, g = [(at, level)], first
    for _ in range(n):
        at += g
        level *= loss
        out.append((at, level))
        g *= keep
    return out


def room(x, r, ms=55, wet=-14, soft=4500):
    """The same small furnished room for everything: some eighty early reflections off wood and cloth, no two alike, scattered
    so that no pitch of their own creeps in, and no tail to speak of."""
    n = ln(ms / 1000)
    h = np.zeros(n + 1)
    u = np.sort(r.uniform(0, 1, 84)) ** 1.25
    at = ((0.0018 + (ms / 1000 - 0.002) * u) * SR).astype(int)
    np.add.at(h, np.minimum(at, n), db(-24 * u) * np.minimum(1, 0.35 + u * 5) * r.choice([-1, 1], 84) * np.exp(r.normal(0, 0.35, 84)))
    near, far = lp(h, soft * 1.7, 1), lp(h, soft * 0.6, 1)
    k = np.linspace(0, 1, n + 1)
    h = near * (1 - k) + far * k
    y = fftconvolve(np.pad(x, (0, n)), h / np.sqrt(np.sum(h ** 2)))[:len(x) + n]
    y = hp(y, 240, 1) * db(wet)
    y[:len(x)] += x
    return y


# ------------------------------------------------------------------------------------------------ the cue sheet

CUES = {}


def cue(name, n, d, peak, tone=None, wet=-15, ms=55, loop=False, drive=1.5):
    """tone: warm (hers), cold (theirs), note (leave it alone) or None. Everything unpitched keeps out of the band's way at
    350 Hz. drive: how hard it leans on the tape. Tiny hard sounds are all peak and no loudness, and need more of it."""
    def reg(fn):
        CUES[name] = dict(fn=fn, n=n, d=d, peak=peak, tone=tone, wet=wet, ms=ms, loop=loop, drive=drive)
        return fn
    return reg


# ---------------------------------------------------------------- the needle


@cue('lunge', 5, 0.16, -13, 'warm', -16, 45)
def lunge(v, r):
    """Off she goes. Thread leaves a reel in turns, and you can feel every one of them: frrrp. Heard ten thousand times, so
    it has more cloth in it than air."""
    p, d = spread(v, 5, 4, r), 0.142
    t = np.arange(ln(d)) / SR
    turn = np.cumsum(np.interp(t, [0, 0.03, d], [36, 60, 27]) * p) / SR + r.uniform(0, 0.15)
    e = env(d, (0, -7), (0.004, 0), (0.035, -2), (0.085, -13), (d - 0.004, -40)) * (0.42 + 0.58 * (0.5 + 0.5 * np.cos(2 * np.pi * turn)) ** 1.4)
    line = rasp(d, [(0, 800 * p), (0.18, 1650 * p), (0.6, 1000 * p), (1, 420 * p)], [(0, 1900 * p), (0.2, 3300 * p), (1, 1700 * p)], e, r, 0.2, 0.3, 0.4)
    needle = air(0.12, r, ([(0, 3400 * p), (0.25, 6000 * p), (1, 3400 * p)], 0.3, 1)) * env(0.12, (0, -24), (0.014, 0), (0.05, -9), (0.115, -40))
    return mix(0.16, (-5, 0, line), (-17, 0.001, needle), (0, 0, thud(0.09, 122 * p, r, 0.016, 1.6, 0.8)), (-8, 0, pat(0.05, r, 950 * p, 0.8, 0.007)))


@cue('lunge_end', 4, 0.12, -20, 'warm', -18, 40)
def lunge_end(v, r):
    """A small stuffed foot. Heel, then toe."""
    p, k = spread(v, 4, 5, r), r.uniform(0.014, 0.024)
    scuff = air(0.1, r, ([(0, 1500 * p), (1, 800 * p)], 0.8, 1), grit=0.7, gz=200) * env(0.1, (0, -10), (0.006, 0), (0.03, -9), (0.098, -44))
    return mix(0.12, (-2, 0, thud(0.08, 128 * p, r, 0.015, 1.6, 1.0, tone=0.2)), (-9, k, thud(0.06, 170 * p, r, 0.010, 1.4, 1.0, tone=0.2)), (0, 0, scuff))


@cue('dry', 2, 0.12, -20, None, -17, 40, drive=2.2)
def dry(v, r):
    """Nothing left to throw. The needle taps the thimble as if to ask."""
    p = (1.0, 0.89)[v]
    y = mix(0.12, (0, 0, thimble(0.09, r, 2250 * p, 0.3, 0.03)), (-3, 0, ring(0.07, [(640 * p, 0.03, 1), (1130 * p, 0.02, 0.5)], 0.5, r)))
    return add(y, 0.034 + 0.008 * v, y[:ln(0.06)].copy(), 0.3)


@cue('pin_back', 3, 0.10, -24, None, -17, 45, drive=2.0)
def pin_back(v, r):
    """A pin comes home. The game tunes it by how many are back, so these three differ in how they land, not in what they sing."""
    p, k = (1.0, 0.985, 1.014)[v], (0.0, 0.0125, 0.019)[v]
    y = mix(0.10, (0, 0, steel(0.09, r, 2350 * p, 0.05, (0.062, 0.05, 0.056)[v], (0.6, 0.9, 0.45)[v])), (-13, 0, pat(0.02, r, 1500, 0.6, 0.003)))
    return add(y, k, unit(steel(0.06, r, 2350 * p * 1.02, 0.06, 0.035, 0.5)), (0, 0.24, 0.13)[v])


@cue('pierce', 6, 0.14, -12, 'warm', -17, 45)
def pierce(v, r):
    """The tip parts the weave, the stuffing takes the punch, the thread follows through."""
    p = spread(v, 6, 5, r)
    k = r.integers(4, 7)
    tip = grains(0.02, np.sort(r.uniform(0, 0.0024, k)), db(r.uniform(-9, 0, k)), 2500 * p * 2 ** r.normal(0, 0.45, k), r, 1.5)
    z = 0.118
    e = env(z, (0, -30), (0.012, -10), (0.036, 0), (0.07, -5), (z - 0.004, -36))
    line = rasp(z, [(0, 520 * p), (1, 1700 * p)], [(0, 1900 * p), (0.8, 4400 * p), (1, 4000 * p)], e, r, 0.16, 0.24, 0.4)
    return mix(0.14, (-2, 0, thud(0.11, 116 * p, r, 0.021, 1.9, 1.0)), (0, 0, tip), (-2, 0, pat(0.06, r, 1050 * p, 0.8, 0.0095)), (-5, 0.004, line))


@cue('pierce_steel', 3, 0.22, -11, None, -15, 60)
def pierce_steel(v, r):
    """Steel says no."""
    p, k = spread(v, 3, 5, r), r.uniform(0.011, 0.019)
    y = mix(0.22, (0, 0, steel(0.2, r, 1520 * p, 0.035, 0.17)), (-4, 0, thimble(0.15, r, 3650 * p, 0.035, 0.085, 0.028)), (-7, 0, thud(0.05, 185, r, 0.010, 1.5)))
    return add(y, k, unit(steel(0.12, r, 1720 * p, 0.05, 0.07)), 0.33)


@cue('pierce_wood', 3, 0.16, -13, None, -15, 50, drive=2.0)
def pierce_wood(v, r):
    """Straight into a cotton reel, where it stays, shivering."""
    p = spread(v, 3, 6, r)
    bite = grains(0.02, np.sort(r.uniform(0, 0.002, 5)), db(r.uniform(-8, 0, 5)), 2600 * 2 ** r.normal(0, 0.5, 5), r)
    t = np.arange(ln(0.13)) / SR
    shiver = ring(0.13, body(1050 * p, (1, 2.8, 5.48), (0.11, 0.07, 0.03), (1, 0.8, 0.3)), 0.06, r) * (1 + 0.6 * np.sin(2 * np.pi * 62 * p * t))
    return mix(0.16, (0, 0, wood(0.1, r, 930 * p, 0.16, 0.055)), (-5, 0, bite), (-6, 0, thud(0.07, 165 * p, r, 0.014, 1.5)), (-17, 0.002, shiver))


@cue('pierce_button', 3, 0.14, -13, None, -15, 50, drive=2.6)
def pierce_button(v, r):
    """A big button, met edge on: click, clack."""
    p, k = spread(v, 3, 5, r), r.uniform(0.0065, 0.0105)
    y = mix(0.14, (0, 0, button(0.07, r, 1750 * p, 0.13, 2.2)), (-10, 0, thud(0.05, 205 * p, r, 0.008, 1.4, 0.9)), (-18, 0.012, rasp(0.05, 1500, 3000 * p, env(0.05, (0, -8), (0.01, 0), (0.048, -34)), r)))
    add(y, k, unit(button(0.06, r, 2050 * p, 0.12, 1.8)), 0.6)
    return add(y, 0, unit(ring(0.06, [(690 * p, 0.022, 1), (1130 * p, 0.016, 0.6)], 0.3, r)), 0.34)


@cue('stitch', 4, 0.16, -13, 'warm', -16, 50)
def stitch(v, r):
    """Through the eyelet, zip, and drawn up snug."""
    p, z = spread(v, 4, 1.6, r), r.uniform(0.080, 0.102)   # rate climbs with each eyelet laced: leave it room
    e = env(z, (0, -14), (0.01, -9), (z - 0.004, 0), (z, -40))
    zip_ = rasp(z, [(0, 480 * p), (1, 2200 * p)], [(0, 1900 * p), (1, 5000 * p)], e, r, 0.1, 0.22, 0.3)
    snug = mix(0.06, (0, 0, thud(0.055, 150 * p, r, 0.013, 1.6)), (-7, 0, crack(0.03, r, 0.7)), (-8, 0, ring(0.03, [(880 * p, 0.02, 1)], 0.6, r)))
    return mix(0.16, (-6, 0, steel(0.03, r, 1900 * p, 0.05, 0.025)), (-8, 0, ring(0.05, [(760 * p, 0.022, 1), (1240 * p, 0.015, 0.5)], 0.8, r)), (-3, 0.004, zip_), (0, z + 0.004, snug))


@cue('crossing', 4, 0.18, -14, 'warm', -15, 60)
def crossing(v, r):
    """Thread over thread: a short slide, then the under one speaks. Dry cotton, so it says one syllable and stops."""
    f = 930.0 * spread(v, 4, 2.5, r)
    slide = rasp(0.03, [(0, 1300), (1, 3000)], [(0, 2600), (1, 4800)], env(0.03, (0, -5), (0.022, 0), (0.03, -26)), r, 0.15)
    pl = string(0.14, f, r, 0.10, 0.13, 0.6, 0.12, 1.05, 0.008, 0.004)
    after = rasp(0.1, [(0, 1900), (1, 500)], [(0, 4600), (1, 2600)], env(0.1, (0, -4), (0.012, 0), (0.098, -38)), r, 0.3)
    return mix(0.18, (-7, 0, slide), (0, 0.016, pl), (-3, 0.016, crack(0.02, r, 0.55, False)), (-8, 0.016, thud(0.05, 180, r, 0.009, 1.4)), (-15, 0.02, after))


@cue('loop', 2, 0.40, -12, 'warm', -15, 60)
def loop(v, r):
    """A noose closing. The cord grips, slips, grips, quicker and quicker, until there is no slack left. Snug."""
    p, z = (1.0, 1.14)[v], (0.285, 0.262)[v]
    e = env(z, (0, -7), (0.03, -10), (z * 0.75, -3), (z - 0.006, 0), (z, -30))
    rate = [(0, 62 * p), (0.5, 118 * p), (1, 300 * p)]
    k = seed(f'loop{v}')
    lo = creak(z, rate, [(640 * p, 0.009, 1), (1180 * p, 0.009, 1), (2050 * p, 0.007, 0.7), (3300 * p, 0.005, 0.4)], np.random.default_rng(k), 0.34, e, 0.5, 0.1)
    hi = creak(z, rate, [(1050 * p, 0.009, 0.8), (1950 * p, 0.008, 1), (3500 * p, 0.005, 0.8), (5200 * p, 0.004, 0.4)], np.random.default_rng(k), 0.34, e, 0.5, 0.1)
    u = np.linspace(0, 1, len(lo))
    rub = rasp(z, [(0, 420), (1, 1700)], [(0, 1900), (1, 4300)], e, r, 0.4, 0.35, 0.6)
    return mix(0.40, (-3, 0, unit(lo) * (1 - u) + unit(hi) * u), (-7, 0, rub), (0, z, thud(0.09, 124 * p, r, 0.022, 1.7, 0.7)), (-2, z, crack(0.03, r, 1.0)), (-6, z, pat(0.05, r, 1300 * p, 0.7, 0.007)),
               (-11, z, ring(0.05, [(720 * p, 0.03, 1)], 0.8, r)), (-20, z + 0.02, rasp(0.09, 700, 2600, env(0.09, (0, -4), (0.02, 0), (0.088, -36)), r)))


@cue('snag', 4, 0.14, -15, 'warm', -16, 50, drive=2.4)
def snag(v, r):
    """Something walks into a slack line."""
    p = spread(v, 4, 6, r)
    line = string(0.13, 176 * p, r, 0.16, 0.36, 0.85, 0.10, 1.42, 0.022, 0.0004)
    return mix(0.14, (0, 0, line), (-5, 0, thud(0.06, 138, r, 0.012, 1.5)), (-10, 0, pat(0.04, r, 1500 * p, 0.8, 0.006)), (-15, 0.004, rasp(0.06, [(0, 2100), (1, 800)], [(0, 3900), (1, 2200)], env(0.06, (0, -3), (0.01, 0), (0.058, -34)), r)))


@cue('slip', 2, 0.30, -17, 'warm', -16, 50)
def slip(v, r):
    """The far end lets itself out: a dry slither, a catch, another, and the tail of it flicks as it leaves."""
    p, z = (1.0, 0.86)[v], 0.262
    e = env(z, (0, -7), (0.02, 0), (0.07, -9), (0.105 + 0.012 * v, -13), (0.135 + 0.01 * v, -4), (0.185, -11), (z - 0.012, -2), (z, -26))
    y = rasp(z, [(0, 620 * p), (0.3, 1100 * p), (0.6, 760 * p), (1, 2400 * p)], [(0, 1900 * p), (0.3, 3000 * p), (0.6, 2300 * p), (1, 5000 * p)], e, r, 0.22, 0.3, 0.45, 1.7, 0.6)
    return mix(0.30, (-4, 0, y), (0, z, crack(0.02, r, 0.7)), (-5, z, pat(0.03, r, 1400, 0.7, 0.005)), (-5, 0, thud(0.05, 150, r, 0.010, 1.5, 0.9)))


@cue('snap', 3, 0.35, -8, None, -12, 75, drive=2.6)
def snap(v, r):
    """Thread, parting: the bad sound. The strands do not wait for each other - most of them in one millisecond, the last few
    just after - and what is left is only string."""
    p = spread(v, 3, 4, r)
    y = np.zeros(ln(0.35))
    add(y, 0, unit(both(crack(0.03, r, 1.0 / p), crack(0.03, r, 1.9 / p, False), 0.8)), 1.0)
    for i in range(4):
        add(y, 0.0022 + 0.0019 * i + r.uniform(0, 0.0012), unit(crack(0.02, r, r.uniform(0.7, 1.4) / p, False)), 0.62 * 0.74 ** i)
    add(y, 0, unit(bite(0.06, r, 2600 * p, 1.4, -13, 0.0024, 0.012)), 0.7)
    add(y, 0, unit(string(0.09, 205 * p, r, 0.10, 0.07, 0.3, 0.12, 0.72, 0.02, 0.002)), 0.42)
    add(y, 0, unit(thud(0.07, 150 * p, r, 0.012, 1.8, 1.0)), 0.6)
    limp = rasp(0.27, [(0, 420), (0.5, 170), (1, 60)], [(0, 3300 * p), (1, 1300 * p)], env(0.27, (0, -4), (0.02, 0), (0.12, -8), (0.26, -26)), r, 0.7, 0.4, 0.8, 1.5, 0.35)
    add(y, 0.03, unit(limp), 0.085)
    down = r.uniform(0.17, 0.21)
    add(y, down, unit(pat(0.04, r, 900, 0.7, 0.008)), 0.055)
    return add(y, down + 0.045, unit(pat(0.04, r, 1300, 0.7, 0.006)), 0.034)


@cue('taut', 4, 0.22, -9, 'warm', -12, 80, drive=2.0)
def taut(v, r):
    """PULL. Every inch of slack gone at once: the snap is the string's, the thump is the room's."""
    p = spread(v, 4, 4, r)
    snap_ = np.zeros(ln(0.06))
    for at, z, g in ((0, 1.3, 1.0), (r.uniform(0.0016, 0.0026), 0.9, 0.8), (r.uniform(0.004, 0.006), 1.15, 0.6), (r.uniform(0.008, 0.011), 0.8, 0.35)):
        add(snap_, at, unit(crack(0.03, r, z / p, False)), g)
    snap_ = both(snap_, bite(0.06, r, 2300 * p, 1.2, -11, 0.0032, 0.014), 0.8)
    line = string(0.19, 124 * p, r, 0.21, 0.045, 0.12, 0.06, 1.5, 0.011, 0.0012)
    whip = rasp(0.12, [(0, 2600), (1, 600)], [(0, 5200), (1, 2100)], env(0.12, (0, -2), (0.01, 0), (0.118, -36)), r, 0.35)
    return mix(0.22, (0, 0, snap_), (-1.5, 0.0006, hp(line, 160)), (-5, 0.001, thud(0.2, 63 * p, r, 0.038, 2.2, 0.8, 0.013, 1.6)), (-14, 0.01, whip))


@cue('reel', 3, 0.36, -14, 'warm', -16, 50)
def reel(v, r):
    """The whole line coming home. Speed is pitch: it only ever goes up."""
    p = spread(v, 3, 5, r)
    e = env(0.35, (0, -13), (0.02, -15), (0.2, -7), (0.315, 0), (0.335, -4), (0.349, -40))
    t = np.arange(ln(0.35)) / SR
    turn = np.cumsum(np.interp(t, [0, 0.35], [16, 74]) * p) / SR
    e = e * (0.45 + 0.55 * (0.5 + 0.5 * np.cos(2 * np.pi * turn)) ** 1.3)
    line = rasp(0.35, [(0, 230 * p), (0.3, 800 * p), (1, 2600 * p)], [(0, 1300 * p), (0.3, 2500 * p), (1, 5600 * p)], e, r, 0.12, 0.22, 0.35)
    whistle = air(0.35, r, ([(0, 760 * p), (0.3, 1500 * p), (1, 3600 * p)], 0.16, 1)) * e
    spin = creak(0.35, [(0, 16 * p), (1, 74 * p)], body(1180 * p, BLOCK, (0.022, 0.014, 0.01, 0.008), (1, 0.6, 0.3, 0.2)), r, 0.05, e, 0.3, 0.25)
    return mix(0.36, (0, 0, line), (-13, 0, whistle), (-9, 0, spin))


@cue('land', 6, 0.14, -11, 'warm', -17, 45, drive=1.8)
def land(v, r):
    """One stuffed body arriving at another."""
    p = spread(v, 6, 3.5, r)
    m = r.integers(9, 16)
    crunch = grains(0.08, np.sort(r.exponential(0.018, m)) + 0.002, db(r.uniform(-12, 0, m)), 2300 * p * 2 ** r.normal(0, 0.5, m), r, 1.5)
    y = mix(0.14, (-2, 0, thud(0.13, 98 * p, r, 0.028, 2.0, 1.2, 0.011, 1.5, tone=0.25)), (0, 0, pat(0.06, r, 1200 * p, 0.95, 0.0105)), (-10, 0, crunch))
    return add(y, r.uniform(0.012, 0.03), unit(button(0.05, r, 2700 * p)), 0.13) if v % 3 == 1 else y


def settle(d, r, hz=1500, g0=-6):
    """Cloth finding its shape again."""
    return air(d, r, ([(0, hz * 1.4), (1, hz * 0.6)], 0.8, 1), grit=0.8, gz=70) * env(d, (0, -16), (d * 0.12, g0), (d * 0.5, g0 - 10), (d * 0.98, -52))


def scatter(r, n, t0, t1, lo=-16, hi=-3, bias=1.7, hz=(2000, 3900), wooden=0.35, hop=0.6):
    """Buttons let go of together: most of them early, some of them bouncing, a few on the table and not the cloth."""
    ev = []
    for _ in range(n):
        t, a = t0 + (t1 - t0) * r.uniform() ** bias, db(r.uniform(lo, hi))
        ev += [(q, a * k) for q, k in (bounces(0, r.uniform(0.045, 0.085), 0.62, r.integers(1, 4), 1, 0.5) if r.uniform() < hop else [(0, 1)]) for q in [q + t] if q < t1 + 0.1]

    def one(q, a):
        f = np.exp(q.uniform(np.log(hz[0]), np.log(hz[1])))
        y = button(0.06, q, f, q.uniform(0.09, 0.16))
        return both(y, wood(0.06, q, q.uniform(520, 900), 0.2, 0.035), 0.5) if q.uniform() < wooden else unit(y)
    return ev, one


@cue('knot_s', 3, 0.35, -9, 'warm', -15, 60, drive=1.8)
def knot_s(v, r):
    """A small knot: a thump and a few buttons complaining."""
    p = spread(v, 3, 5, r)
    ev, one = scatter(r, 4, 0.03, 0.2)
    return mix(0.35, (0, 0, thud(0.24, 80 * p, r, 0.05, 2.0, 0.5, 0.013, 1.6)), (-5, 0, pat(0.06, r, 1100 * p, 0.9, 0.009)), (-8, 0, crack(0.03, r, 1.2)), (-13, 0, rain_of(0.33, ev, r, one)), (-19, 0.03, settle(0.24, r)))


@cue('knot_m', 3, 0.55, -7, 'warm', -13, 75, drive=2.0)
def knot_m(v, r):
    """Four or five things at once, and the table notices."""
    p = spread(v, 3, 4, r)
    ev, one = scatter(r, 11, 0.025, 0.36, -15, -2)
    table = ring(0.3, [(118 * p, 0.16, 1), (187 * p, 0.12, 0.7), (612 * p, 0.05, 0.3), (1090 * p, 0.035, 0.2)], 1.4, r)
    return mix(0.55, (0, 0, thud(0.36, 66 * p, r, 0.068, 2.1, 0.7, 0.016, 1.8)), (-6, 0.004, table), (-4, 0, pat(0.08, r, 950 * p, 1.0, 0.012)), (-7, 0, crack(0.03, r, 1.4)),
               (-10, 0.055, thud(0.16, 96 * p, r, 0.032, 1.5)), (-11, 0, rain_of(0.52, ev, r, one)), (-17, 0.05, settle(0.42, r, 1100)))


@cue('knot_l', 3, 0.90, -5, 'warm', -11, 90, drive=2.4)
def knot_l(v, r):
    """A bolt of cloth off the top shelf, onto the table, into the button drawer."""
    p = spread(v, 3, 3, r)
    ev, one = scatter(r, 30, 0.03, 0.70, -15, 0, 1.6)
    table = ring(0.5, [(88 * p, 0.30, 0.8), (139 * p, 0.26, 1), (204 * p, 0.20, 0.8), (590 * p, 0.08, 0.5), (1020 * p, 0.055, 0.45), (1730 * p, 0.035, 0.3)], 0.9, r)
    flop = r.uniform(0.105, 0.135)
    return mix(0.90, (0, 0, thud(0.6, 50 * p, r, 0.115, 2.3, 0.9, 0.02, 2.0, tone=0.5)), (-2, 0.002, table), (-1, 0, pat(0.12, r, 900 * p, 1.2, 0.020)), (-4, 0, crack(0.04, r, 1.7)),
               (-5, flop, thud(0.3, 76 * p, r, 0.055, 1.7, 1.0)), (-9, flop, pat(0.1, r, 700, 1.0, 0.02)), (-5, 0, rain_of(0.88, ev, r, one)), (-13, 0.06, settle(0.75, r, 1000)))


@cue('star', 1, 0.80, -8, 'warm', -14, 80, drive=1.0)
def star(v, r):
    """The whole quilt snatched off the bed and shaken: once to lift it, three times to be sure."""
    y = np.zeros(ln(0.8))
    add(y, 0, unit(flap(0.2, r, 1.25, 0.022)), 0.8)
    for i, (at, g, f) in enumerate(((0.135, 1.0, 1.0), (0.285, 0.92, 1.08), (0.425, 0.74, 1.18), (0.55, 0.45, 1.26))):
        add(y, at, unit(flap(0.24, r, f, 0.045, 0.16)), g)
    add(y, 0, unit(air(0.72, r, ([(0, 900), (0.5, 1500), (1, 800)], 0.9, 1), grit=0.75, gz=70) * env(0.72, (0, -7), (0.2, 0), (0.45, -5), (0.715, -40))), 0.16)
    return y


@cue('cross_burst', 4, 0.16, -13, 'warm', -15, 50)
def cross_burst(v, r):
    """A stitch pops, and the cloth it was holding goes tup, like a drum."""
    p = spread(v, 4, 8, r)
    t = np.arange(ln(0.08)) / SR
    drum = np.sin(2 * np.pi * np.cumsum(690 * p * (1 + 0.35 * np.exp(-t / 0.006))) / SR) * np.minimum(1, t / 0.0006) * np.exp(-t / 0.0085)
    flick = rasp(0.09, [(0, 1400), (1, 300)], [(0, 4200 * p), (1, 2000 * p)], env(0.09, (0, -6), (0.012, 0), (0.088, -34)), r, 0.4)
    return mix(0.16, (0, 0, drum), (-2, 0, crack(0.03, r, 0.8)), (-5, 0, thud(0.06, 172 * p, r, 0.010, 1.6)), (-19, 0.018, flick))


# ---------------------------------------------------------------- the seams


def unravel(d, r, p, r0=120, r1=640, drive=1.0, big=0.0):
    """Pull the right end of a chain stitch and it runs: every loop popping out of the next, faster and faster."""
    e = env(d, (0, 0), (d * 0.2, -5), (d * 0.85, 0), (d, -22))
    t = train(d, [(0, r0), (0.55, r0 * 2.3), (1, r1)], r, 0.17)
    a = np.interp(t * SR, np.arange(len(e)), e) * np.exp(r.normal(0, 0.25, len(t)))
    f = cv([(0, 1800 * p), (1, 3100 * p)], t / d) * 2 ** r.normal(0, 0.26, len(t))
    pops, x = np.zeros(ln(d)), np.zeros(ln(d))
    for q, g, h in zip(t, a, f):
        add(pops, q, unit(bite(0.014, r, h, 0.9, -14, rest=0.004)), g)
    np.add.at(x, np.minimum((t * SR).astype(int), len(x) - 1), a)
    cloth = unit(ring(d, [(610 * p, 0.009, 1), (1130 * p, 0.007, 0.8), (190 * p, 0.018, big)], 0, r, x=np.convolve(x, np.hanning(18))[:len(x)]))
    fuzz = unit(rasp(d, [(0, 900 * p), (1, 2600 * p)], [(0, 2400 * p), (1, 4800 * p)], e, r, 0.4))
    return unit(pops) + cloth * 0.5 * drive + fuzz * 0.42


def puff_of(d, r, f=900, g=1.3, fall=0.4):
    """Air leaving stuffing."""
    return air(d, r, ([(0, f * 1.25), (1, f * fall)], g * 0.75, 1), grit=0.25, gz=110) * env(d, (0, -16), (0.009, 0), (d * 0.35, -9), (d * 0.98, -46))


@cue('die', 6, 0.32, -13, None, -16, 55)
def die(v, r):
    """Somebody comes undone: one long seam run out, and the stuffing sighs."""
    p, z = spread(v, 6, 8, r), r.uniform(0.150, 0.195)
    return mix(0.32, (0, 0, unravel(z, r, p)), (-5, z - 0.004, puff_of(0.13, r, 880 * p)), (-6, z - 0.002, thud(0.07, 128 * p, r, 0.016, 1.5, 0.8)))


@cue('die_big', 3, 0.60, -9, None, -14, 75)
def die_big(v, r):
    """The same, but there was more of it. Seam, seam, seam."""
    p = spread(v, 3, 4, r)
    y, at = np.zeros(ln(0.6)), 0.0
    for i, g in enumerate((1.0, 0.85, 0.9, 0.75)):
        z = 0.12 - 0.012 * i + r.uniform(-0.012, 0.012)
        add(y, at, unit(unravel(z, r, p * (0.66, 0.78, 0.7, 0.9)[i], 92, 470, 1.2, 0.8)), 0.72 * g)
        add(y, at, unit(crack(0.03, r, 1.5)), 0.6 * g)
        add(y, at, unit(thud(0.08, 104 * p, r, 0.018, 1.6)), 0.55 * g)
        at += z * (0.82 - 0.06 * i)
    add(y, at + 0.02, unit(thud(0.24, 64 * p, r, 0.062, 1.8, 0.8)), 1.0)
    return add(y, at + 0.012, unit(puff_of(0.22, r, 800 * p, 1.4)), 0.55)


@cue('sewn', 3, 0.40, -10, 'warm', -16, 55, drive=1.0)
def sewn(v, r):
    """The tear shuts on it. Gulp. Cloth has no throat, so it swallows with everything it has: a mouthful of air going down
    the wrong way and a lump of stuffing after it."""
    p = spread(v, 3, 4, r)
    d = 0.135
    t = np.arange(ln(d)) / SR
    f = np.interp(t, [0, 0.03, 0.055, 0.095, d], [215, 128, 122, 300, 345]) * p
    a = np.interp(t, [0, 0.008, 0.04, 0.056, 0.078, 0.098, d], [0, 1, 0.6, 0.35, 1, 0.55, 0])
    wob = 1 + 0.05 * lp(r.standard_normal(len(t)), 60, 1) * 14
    lump = np.sin(2 * np.pi * np.cumsum(f * wob) / SR) * a
    throat = air(d, r, ([(0, 430 * p), (0.4, 260 * p), (0.72, 640 * p), (1, 720 * p)], 0.28, 1), ([(0, 1050 * p), (0.4, 720 * p), (0.72, 1500 * p), (1, 1700 * p)], 0.3, 0.4), grit=0.5, gz=170) * a
    mouth = air(0.13, r, ([(0, 1500 * p), (1, 420 * p)], 0.85, 1), grit=0.5, gz=130) * env(0.13, (0, -6), (0.010, 0), (0.06, -8), (0.128, -34))
    return mix(0.40, (-3, 0, mouth), (0, 0, thud(0.1, 112 * p, r, 0.020, 1.7, 1.0)), (-6, 0.082, throat), (-13, 0.082, lp(lump, 900)), (-11, 0.207, unravel(0.075, r, p * 0.95, 130, 330)),
               (0, 0.290, thud(0.08, 138 * p, r, 0.015, 1.5, 1.0)), (-7, 0.290, pat(0.05, r, 850, 0.8, 0.010)))


def rip(d, r, p=1.0, r0=600, r1=1500, f0=2300, f1=4800, e=None, chunk=0.5):
    """Cloth torn: yarns going one at a time, too fast to count, in little rushes as the hands catch up."""
    e = env(d, (0, -7), (0.012, -2), (d * 0.6, 0), (d - 0.006, -1), (d, -40)) if e is None else e
    t = train(d, [(0, r0), (1, r1)], r, 0.38)
    c = crumple(ln(d), r, 65, 0.6, 1.7 * (1 - chunk) + 0.08)
    a = np.interp(t * SR, np.arange(len(e)), e * np.minimum(3, c)) * np.exp(r.normal(0, 0.38, len(t))) * r.choice([-1, 1], len(t))
    y = unit(grains(d, t, a, cv([(0, f0 * p), (1, f1 * p)], t / d) * 2 ** r.normal(0, 0.62, len(t)), r, 1.3, 0.8))
    sheet = unit(lp(hp(r.standard_normal(ln(d)), 70), 330) * e * c)
    return y + 0.42 * sheet


@cue('tear_open', 3, 0.70, -8, None, -14, 75)
def tear_open(v, r):
    """It holds, thread by thread by thread. Then it does not."""
    p, z = spread(v, 3, 4, r), (0.40, 0.36, 0.43)[v]
    e = env(z, (0, -7), (z * 0.5, -9), (z, 0))
    t = train(z, [(0, 24), (0.5, 38), (1, 120)], r, 0.65)
    pops = np.zeros(ln(0.7))
    for q in t:
        add(pops, q, unit(crack(0.02, r, r.uniform(0.7, 1.3) / p)), np.interp(q * SR, np.arange(len(e)), e) * db(r.uniform(-9, 0)))
    groan = creak(z, [(0, 48), (1, 105)], [(540 * p, 0.018, 1), (960 * p, 0.014, 0.8), (1720 * p, 0.01, 0.5), (150, 0.03, 0.6)], r, 0.3, e, 0.5, 0.5)
    w = r.uniform(0.15, 0.18)
    return mix(0.70, (-3, 0, pops), (-11, 0, groan), (0, z, rip(w, r, p, 650, 1500)), (-4, z + 0.005, thud(0.14, 84, r, 0.03, 1.8, 0.9)), (-8, z + w - 0.01, thud(0.1, 118 * p, r, 0.02, 1.6, 0.9)), (-14, z + w - 0.01, puff_of(0.12, r, 900)))


@cue('tear_hit', 3, 0.30, -11, None, -15, 60)
def tear_hit(v, r):
    """A strained seam, asked again: a tug, then the long complaint of thread under load, and one or two that have had enough."""
    p, k = spread(v, 3, 5, r), r.uniform(0.095, 0.12)
    m = [(640 * p, 0.010, 1), (1150 * p, 0.009, 1), (2050 * p, 0.006, 0.8), (3300 * p, 0.004, 0.5)]
    ea, eb = env(0.10, (0, -6), (0.03, 0), (0.099, -26)), env(0.14, (0, -12), (0.045, 0), (0.138, -30))
    a = creak(0.10, [(0, 80 * p), (1, 180 * p)], m, r, 0.26, ea, 0.5, 0.12)
    b = creak(0.14, [(0, 150 * p), (0.5, 210 * p), (1, 95 * p)], m, r, 0.28, eb, 0.5, 0.12)
    y = mix(0.30, (-3, 0, thud(0.12, 102 * p, r, 0.022, 1.8, 1.0)), (-6, 0, pat(0.05, r, 1150, 0.9, 0.008)), (-1, 0.010, a), (-10, 0.010, rasp(0.10, 700, [(0, 1900), (1, 3000)], ea, r, 0.5, 0.4, 0.7)), (-2, k, b), (-11, k, rasp(0.14, 700, [(0, 2900), (1, 1900)], eb, r, 0.5, 0.4, 0.7)))
    for q in r.uniform(0.03, 0.2, 3):
        add(y, q, unit(crack(0.02, r, 0.8)), db(r.uniform(-14, -7)))
    return y


@cue('mend', 3, 0.90, -8, 'warm', -14, 80)
def mend(v, r):
    """The lacing draws tight, hand over hand; one long zip; and then the cloth remembers how to lie flat."""
    p = spread(v, 3, 4, r)
    y, at = np.zeros(ln(0.9)), 0.0
    for i in range(5):
        z, q = 0.056 - 0.004 * i, p * 2 ** ((0, 2, 4, 7, 9)[i] / 12)
        add(y, at, unit(rasp(z, [(0, 480 * q), (1, 1500 * q)], [(0, 1600 * q), (1, 3200 * q)], env(z, (0, -10), (z - 0.004, 0), (z, -30)), r, 0.2, 0.34, 0.4)), 0.36 + 0.05 * i)
        add(y, at + z, unit(thud(0.05, 128 * q ** 0.5, r, 0.012, 1.5)), 0.42 + 0.05 * i)
        at += z + 0.013 - 0.002 * i
    z = 0.10
    add(y, at, unit(rasp(z, [(0, 900 * p), (1, 2600 * p)], [(0, 2500 * p), (1, 4700 * p)], env(z, (0, -9), (z - 0.004, 0), (z, -30)), r, 0.2, 0.34, 0.4)), 0.5)
    at += z
    add(y, at, unit(thud(0.3, 82 * p, r, 0.066, 1.8, 0.7)), 1.0)
    add(y, at, unit(pat(0.08, r, 900 * p, 0.9, 0.012)), 0.45)
    add(y, at, unit(crack(0.03, r, 1.1)), 0.3)
    add(y, at + 0.02, unit(settle(0.9 - at - 0.03, r, 1050, 0)), 0.17)
    warm = air(0.9 - at - 0.02, r, ([(0, 210), (1, 130)], 0.5, 1)) * env(0.9 - at - 0.02, (0, -20), (0.09, 0), (0.25, -8), (0.9 - at - 0.03, -46))
    return add(y, at + 0.02, unit(warm), 0.16)


@cue('bloom', 2, 1.40, -14, 'warm', -13, 85, drive=0.9)
def bloom(v, r):
    """Fifty small leaves of cloth, opening: each a soft fold letting go. A few of them happen to be in tune."""
    y = np.zeros(ln(1.4))
    n = 54
    q = np.sort(np.concatenate([[0, 0.04, 0.09], r.beta(1.7, 2.6, n) * 1.2]))
    notes = [587.3, 880.0, 1174.7, 1318.5, 1760.0, 2349.3]
    for i, at in enumerate(q):
        u = at / 1.3
        f = 520 * 2 ** (1.9 * u ** 0.8 + r.normal(0, 0.4))
        z = r.uniform(0.06, 0.13)
        leaf = air(z, r, ([(0, f * 0.85), (1, f * 1.2)], 0.8, 1), (f * 3.5, 0.9, 0.14), grit=0.45, gz=110) * env(z, (0, -15), (z * 0.18, -4), (z * 0.32, 0), (z * 0.6, -11), (z - 0.001, -44))
        g = db(r.uniform(-9, 0)) * np.interp(u, [0, 0.25, 0.5, 1], [0.6, 1, 0.9, 0.35])
        add(y, at, unit(leaf), g)
        if i % 4 == 1:
            k = notes[min(5, int(u * 6 + r.uniform(0, 1.2)))]
            add(y, at + 0.01, unit(ring(0.16, [(k, 0.13, 1), (k * 2.01, 0.05, 0.12)], 2.4, r, 0.001, scatter=0.2)), 0.22 * g)
    under = air(1.32, r, ([(0, 330), (0.45, 620), (1, 420)], 0.95, 1), grit=0.4, gz=40) * env(1.32, (0, -12), (0.32, 0), (0.7, -5), (1.31, -44))
    return add(y, 0, unit(under), 0.5)


# ---------------------------------------------------------------- her


@cue('hurt', 3, 0.40, -6, None, -14, 70)
def hurt(v, r):
    """Padded, so it does not break anything; but a seam goes, and all the breath."""
    p = spread(v, 3, 4, r)
    k = r.uniform(0.007, 0.013)
    gone = rip(0.07, r, 0.9 * p, 380, 700, 2000, 2600, chunk=0.7)
    e = env(0.26, (0, -22), (0.022, 0), (0.09, -7), (0.18, -20), (0.255, -46))
    breath = air(0.26, r, ([(0, 1050 * p), (1, 720 * p)], 0.2, 1), ([(0, 1900 * p), (1, 1500 * p)], 0.18, 0.7), (3600 * p, 0.25, 0.35), (7000, 0.6, 0.12)) * e
    return mix(0.40, (0, 0, thud(0.24, 86 * p, r, 0.05, 2.0, 0.6, 0.012, 1.8)), (-4, 0, pat(0.07, r, 980 * p, 0.9, 0.011)), (-3, k, crack(0.04, r, 1.3)), (-11, k + 0.004, gone), (-12, 0.055, breath))


@cue('low', 1, 0.60, -16, None, -18, 70, drive=2.4)
def low(v, r):
    """One stuffing left. A heart, if she had one, would sound like this through a coat: lub, and then the other one. The cloth
    on the front of each beat is what a small speaker will play."""
    a = mix(0.26, (0, 0, thud(0.24, 66, r, 0.050, 1.6, 0.9, 0.02, 2.0, 0.005, 0.6)), (-5, 0, air(0.12, r, (165, 0.35, 1), (640, 0.6, 0.8), grit=0.3, gz=120) * env(0.12, (0, -12), (0.008, 0), (0.05, -11), (0.118, -40))))
    b = mix(0.26, (0, 0, thud(0.24, 82, r, 0.040, 1.5, 0.9, 0.018, 2.0, 0.004, 0.6)), (-5, 0, air(0.10, r, (195, 0.35, 1), (760, 0.6, 0.8), grit=0.3, gz=120) * env(0.10, (0, -12), (0.007, 0), (0.04, -11), (0.098, -40))))
    return lp(mix(0.60, (0, 0, a), (-3.5, 0.205, b)), 2200)


def roll(d, r, f, f0=11, f1=44, hop=1.0):
    """A button on its rim, going round and round, lower and faster, until it is lying down."""
    n = ln(d)
    t = np.arange(n) / SR
    ph = np.cumsum(f0 * (f1 / f0) ** ((t / d) ** 1.6)) / SR
    y = np.zeros(n)
    k = np.arange(int(ph[-1] * 2))
    at = np.interp(k / 2, ph, t)
    for i, q in enumerate(at):
        w = 1 - q / d
        add(y, q, unit(button(0.04, r, f * (1.0, 1.07)[i % 2] * r.uniform(0.98, 1.02), 0.16)), (0.25 + 0.75 * w) * (1, 0.6)[i % 2] * r.uniform(0.7, 1))
    grind = bp(r.standard_normal(n), 700, 3200) * (0.4 + 0.6 * np.cos(2 * np.pi * ph) ** 2)
    return y + unit(grind) * 0.10 * (1 - t / d)


@cue('fall', 1, 1.60, -8, None, -13, 90)
def fall(v, r):
    """She comes apart. Seams, then stuffing, then one button that keeps going after everybody else has stopped."""
    y = np.zeros(ln(1.6))
    for i, at in enumerate((0, 0.098, 0.176, 0.24, 0.292, 0.335)):
        q = 2 ** (-i * 1.6 / 12)
        add(y, at, unit(crack(0.03, r, 1.0 + 0.1 * i)), (1, 0.6, 0.7, 0.55, 0.65, 0.6)[i])
        add(y, at, unit(unravel(0.07, r, 1.05 * q, 150, 480)), 0.42)
        add(y, at, unit(thud(0.08, 120 * q, r, 0.016, 1.6)), 0.5)
    add(y, 0.40, unit(thud(0.34, 60, r, 0.082, 1.8, 0.8)), 1.0)
    add(y, 0.395, unit(puff_of(0.32, r, 780, 1.4)), 0.42)
    add(y, 0.47, unit(settle(0.35, r, 1100)), 0.10)

    def tap(q, a):
        return both(button(0.06, q, 2050, 0.15, 1.3), wood(0.07, q, 640, 0.25, 0.05), 0.6)
    add(y, 0, rain_of(1.6, bounces(0.625, 0.148, 0.62, 4, 0.55, 0.62), r, tap))
    add(y, 1.0, unit(roll(0.46, r, 2050)), 0.24)
    return add(y, 1.475, tap(r, 1), 0.085)


@cue('guard', 2, 0.25, -12, 'warm', -18, 50)
def guard(v, r):
    """Padding does what padding is for."""
    p = (1.0, 0.86)[v]
    y = mix(0.25, (0, 0, thud(0.2, 80 * p, r, 0.044, 1.6, 1.0, 0.02, 1.5, 0.003)), (-4, 0, puff_of(0.16, r, 560 * p, 1.2)), (-14, 0.012, settle(0.18, r, 800, 0)))
    return lp(y, 2600)


@cue('heal', 2, 0.45, -14, 'warm', -16, 55)
def heal(v, r):
    """Stuffing pushed back in with a thumb: scrunch, scrunch. Then a pat, and a smaller pat. There, there."""
    p = (1.0, 1.12)[v]
    y = np.zeros(ln(0.45))
    for at, z, g in ((0, 0.125, 0.6), (0.128 + 0.01 * v, 0.13, 0.7)):
        e = env(z, (0, -9), (z * 0.4, 0), (z * 0.6, -4), (z - 0.002, -34))
        add(y, at, unit(air(z, r, ([(0, 520 * p), (0.5, 900 * p), (1, 480 * p)], 0.75, 1), (2400 * p, 0.8, 0.3), grit=0.8, gz=130) * e), g)
        add(y, at, unit(air(z, r, (150 * p, 0.4, 1)) * e), g * 0.42)
    for at, g in ((0.282, 1.0), (0.366, 0.62)):
        add(y, at, unit(thud(0.09, 134 * p, r, 0.019, 1.5, 1.0)), g)
        add(y, at, unit(pat(0.05, r, 800 * p, 0.8, 0.010)), g * 0.5)
    return y


# ---------------------------------------------------------------- buttons


@cue('button', 5, 0.10, -20, None, -17, 45, drive=2.3)
def button_(v, r):
    """Dropped among friends."""
    p = spread(v, 5, 6, r)
    y = mix(0.10, (0, 0, button(0.06, r, 2650 * p, 0.1, 1.4)), (-12, 0, wood(0.04, r, 1000, 0.2, 0.018)))
    at = 0
    for _ in range(r.integers(3, 6)):
        at += r.uniform(0.006, 0.017)
        add(y, at, unit(button(0.04, r, 2650 * p * r.uniform(0.8, 1.5), 0.08, 1.2)), db(-6 - at * 230) * r.uniform(0.7, 1.2))
    return y


@cue('button5', 3, 0.18, -17, None, -16, 55, drive=2.4)
def button5(v, r):
    """The big red one. It takes its time about lying down."""
    p = spread(v, 3, 5, r)
    y = mix(0.18, (0, 0, button(0.08, r, 1450 * p, 0.17, 2.4)), (-7, 0, wood(0.06, r, 610 * p, 0.3, 0.03)), (-11, 0, thud(0.05, 190, r, 0.008, 1.4, 0.9)))
    for t, a in bounces(0.036, 0.034, 0.66, 5, 0.42, 0.66):
        add(y, t, unit(button(0.05, r, 1500 * p * r.uniform(0.92, 1.2), 0.15, 1.8)), a)
    return y


# ---------------------------------------------------------------- them


@cue('spawn', 4, 0.22, -20, 'cold', -16, 55)
def spawn(v, r):
    """Something small, squeezing: cloth against cloth, a squeak it did not mean to make, and out."""
    p, z = spread(v, 4, 7, r), r.uniform(0.145, 0.165)
    e = env(z, (0, -9), (z * 0.3, -3), (z * 0.6, -8), (z * 0.92, 0), (z, -26))
    sq = creak(z, [(0, 250 * p), (0.4, 390 * p), (0.65, 310 * p), (1, 640 * p)], [(1350 * p, 0.007, 1), (2400 * p, 0.006, 0.9), (4100 * p, 0.004, 0.4)], r, 0.12, e, 0.4, 0.08)
    rub = air(z, r, ([(0, 1300 * p), (1, 2600 * p)], 0.8, 1), grit=0.7, gz=150) * e
    out = mix(0.05, (0, 0, pat(0.05, r, 1400 * p, 0.7, 0.007)), (-6, 0, ring(0.05, [(980 * p, 0.022, 1)], 0.7, r)), (-8, 0, crack(0.02, r, 0.7)))
    return mix(0.22, (0, 0, sq), (-5, 0, rub), (0, z, out))


@cue('chalk', 4, 0.25, -19, 'cold', -17, 55)
def chalk(v, r):
    """Tailor's chalk: a tap where it lands, then dry, dry, dry across the weave, with the ghost of a squeak in it. Most of
    it sits above the whole band, so it can be quiet and still be heard."""
    p, z = spread(v, 4, 4, r), r.uniform(0.215, 0.232)
    e = env(z, (0, -12), (0.022, -8), (0.06, 0), (0.105, -3), (0.14, 0), (z - 0.045, -5), (z - 0.012, -11), (z - 0.001, -44))
    drag = air(z, r, (6300 * p, 0.6, 1), (2700 * p, 0.6, 0.5), (1150 * p, 0.6, 0.26), grit=0.45, gz=240) * e
    t = train(z, [(0, 170 * p), (0.4, 290 * p), (1, 190 * p)], r, 0.35)
    skip = grains(z, t, np.interp(t * SR, np.arange(len(e)), e) * np.exp(r.normal(0, 0.5, len(t))), 4200 * p * 2 ** r.normal(0, 0.5, len(t)), r, 1.4, 0.9)
    eek = creak(z, [(0, 1030 * p), (0.4, 1290 * p), (1, 1100 * p)], [(2600 * p, 0.006, 1), (3900 * p, 0.005, 0.9), (5600 * p, 0.004, 0.5)], r, 0.05, e * crumple(ln(z), r, 30, 0.7, 0.15), 0.3, 0.05)
    tap = both(ring(0.05, [(430 * p, 0.018, 0.8), (980 * p, 0.015, 1), (2100 * p, 0.011, 0.8), (4300 * p, 0.007, 0.5)], 0.13, r), bite(0.03, r, 3200 * p, 1.4), 0.9)
    return mix(0.25, (-4, 0, drag), (-4, 0, skip), (-9, 0, eek), (0, 0, tap))


@cue('shot', 4, 0.12, -18, 'cold', -17, 50)
def shot(v, r):
    """A flick of something thin."""
    p = spread(v, 4, 6, r)
    t = np.arange(ln(0.07)) / SR
    thin = np.sin(2 * np.pi * np.cumsum(5300 * p * (1 - 0.16 * t / 0.07)) / SR) * np.exp(-t / 0.011) + 0.5 * np.sin(2 * np.pi * np.cumsum(7900 * p * (1 - 0.1 * t / 0.07)) / SR) * np.exp(-t / 0.006)
    whiz = air(0.1, r, ([(0, 7400 * p), (1, 3400 * p)], 0.32, 1)) * env(0.1, (0, -8), (0.008, 0), (0.04, -12), (0.098, -40))
    return hp(mix(0.12, (-4, 0, thin), (0, 0, whiz), (-4, 0, crack(0.015, r, 0.45, False))), 1500)


@cue('shot_end', 3, 0.08, -26, 'cold', -18, 40, drive=2.6)
def shot_end(v, r):
    p = spread(v, 3, 6, r)
    return mix(0.08, (0, 0, grains(0.03, [0, 0.0008, 0.0021], [1, 0.6, 0.3], np.array([2900, 4600, 3500]) * p, r)), (-6, 0, thud(0.04, 235 * p, r, 0.006, 1.3)), (-9, 0, steel(0.04, r, 2100 * p, 0.06, 0.018)))


@cue('slam', 3, 0.45, -7, None, -14, 75, drive=2.0)
def slam(v, r):
    """Something heavy, landing on purpose. No warmth in it."""
    p = spread(v, 3, 4, r)
    floor = ring(0.35, [(101 * p, 0.19, 1), (163 * p, 0.15, 0.8), (238 * p, 0.09, 0.4), (830 * p, 0.035, 0.25), (1460 * p, 0.022, 0.2)], 1.1, r)
    m = 22
    grit = grains(0.36, 0.02 + np.sort(r.exponential(0.085, m)), db(r.uniform(-16, 0, m)), 3200 * 2 ** r.normal(0, 0.5, m), r, 2.5)
    return mix(0.45, (0, 0, thud(0.4, 50 * p, r, 0.092, 2.5, 0.35, 0.015, 2.2)), (-3, 0.001, floor), (-3, 0, pat(0.08, r, 760 * p, 1.1, 0.011, 0.3)), (-6, 0, crack(0.04, r, 2.2)), (-19, 0, grit), (-20, 0.03, settle(0.35, r, 2300)))


@cue('swipe', 3, 0.30, -11, None, -17, 55, drive=1.0)
def swipe(v, r):
    """A great empty sleeve going past your ear: heavy cloth, so most of it is below the wind."""
    p, z = spread(v, 3, 5, r), 0.27
    t = np.arange(ln(z)) / SR
    e = env(z, (0, -16), (0.02, -10), (0.095, 0), (0.14, -4), (0.205, -17), (z - 0.004, -46))
    fl = np.cumsum(np.interp(t, [0, 0.1, z], [19, 33, 17]) * p) / SR + r.uniform()
    flp = 0.4 + 0.6 * (0.5 + 0.5 * np.cos(2 * np.pi * fl)) ** 1.5
    y = air(z, r, ([(0, 330 * p), (0.36, 900 * p), (1, 340 * p)], 0.85, 1), ([(0, 1300), (0.36, 3400 * p), (1, 1300)], 0.6, 0.16), grit=0.4, gz=130) * e * flp
    push = air(z, r, ([(0, 90 * p), (0.36, 150 * p), (1, 85 * p)], 0.4, 1)) * e
    return mix(0.30, (0, 0, y), (-6, 0, push), (-9, 0.112 + 0.012 * v, flap(0.12, r, 1.7 * p)))


@cue('snip', 5, 0.16, -10, 'cold', -15, 60)
def snip(v, r):
    """Two blades and one intention. What says scissors is not the steel but the timing: they touch, there is almost nothing,
    a whisper climbs for the last twenty milliseconds, and they shut."""
    p = spread(v, 5, 4, r)
    z = 0.077 * r.uniform(0.92, 1.08)

    def shut(q):
        m = ring(0.08, [(4250 * p, 0.030, 1), (6700 * p, 0.026, 1), (9400 * p, 0.020, 0.8), (11800 * p, 0.015, 0.6), (2350 * p, 0.022, 0.5)], 0.03, r)
        return unit(both(bite(0.08, r, 7400 * p * q, 0.9, -15), m, 0.7))
    whisper = air(z, r, ([(0, 4600 * p), (1, 8600 * p)], 0.5, 1), (2600 * p, 0.5, 0.3), grit=0.8, gz=300) * env(z, (0, -24), (0.018, -26), (z * 0.72, -9), (z - 0.012, -3), (z - 0.002, 0), (z, -12))
    y = mix(0.16, (-11, 0, whisper), (0, z, shut(1)), (-13, z, ring(0.04, [(1250 * p, 0.014, 1), (720 * p, 0.018, 0.7)], 0.12, r)))
    add(y, 0, shut(0.85), 0.5)
    return add(y, z + r.uniform(0.0045, 0.008), shut(1.05), 0.45)


@cue('pins', 3, 0.25, -13, 'cold', -16, 55)
def pins(v, r):
    """The cushion lets go of all of them."""
    p = spread(v, 3, 5, r)
    y = mix(0.25, (-5, 0, thud(0.08, 142, r, 0.016, 1.6)), (-7, 0, pat(0.05, r, 1500 * p, 0.8, 0.008)))
    at = 0.0
    for i in range(9):
        q = p * 2 ** r.uniform(-0.25, 0.35)
        one = mix(0.09, (0, 0, steel(0.08, r, 2050 * q, 0.04, r.uniform(0.03, 0.06))), (-6, 0, crack(0.01, r, 0.5, False)))
        add(y, at, unit(one), db(-2 - r.uniform(0, 7)))
        at += r.uniform(0.004, 0.012)
    whiz = air(0.2, r, ([(0, 6800 * p), (1, 3900 * p)], 0.35, 1)) * env(0.2, (0, -14), (0.03, 0), (0.09, -11), (0.198, -42))
    return add(y, 0.012, unit(whiz), 0.34)


@cue('caw', 4, 0.30, -12, 'cold', -15, 70, drive=1.05)
def caw(v, r):
    """A seam rasped at exactly the wrong speed: every tooth of it a click, and the clicks a crow."""
    p, z = spread(v, 4, 4, r), (0.268, 0.24, 0.276, 0.252)[v]
    t = np.arange(ln(z)) / SR
    f = np.interp(t / z, [0, 0.1, 0.4, 0.8, 1], [505, 585, 560, 470, 395]) * p
    wob = lp(r.standard_normal(len(t)), 45, 1)
    f = f * (1 + 0.012 * wob / wob.std())
    ph = np.cumsum(f) / SR
    k = np.arange(1, int(ph[-1]))
    at = np.interp(k, ph, t)
    e = env(z, (0, -11), (0.016, 0), (z * 0.6, -2), (z * 0.82, -8), (z - 0.002, -40))
    rasped = crumple(ln(z), r, 85, 0.45, 1.1)
    x = np.zeros(ln(z) + 2)
    a = np.interp(at, t, e * np.minimum(rasped, 2.0)) * np.exp(r.normal(0, 0.16, len(at))) * np.where(k % 2, 1, 0.8)
    np.add.at(x, (at * SR).astype(int), a)
    x = np.convolve(x, np.hanning(13))[:ln(z)]
    x = unit(x) + 0.34 * unit(r.standard_normal(ln(z)) * e * rasped * (0.45 + 0.55 * np.clip(np.cos(2 * np.pi * ph), 0, 1)))
    u = np.linspace(0, 1, ln(z))
    q = p ** 0.35
    M = lambda s: ring(z, [(1420 * s * q, 0.0100, 1.0), (1960 * s * q, 0.0085, 0.9), (3150 * s * q, 0.0045, 0.32), (4700 * s, 0.003, 0.10)], 0, r, x=x, jit=0)
    y = hp(M(1.12) * (1 - u) + M(0.88) * u, 950)
    seam = rasp(z, 620, [(0, 2700), (1, 1900)], e, r, 0.4, 0.3, 0.6)
    return mix(0.30, (0, 0, y), (-13, 0, seam), (-15, 0, pat(0.02, r, 1800, 0.8, 0.003)))


@cue('flutter', 4, 0.20, -22, 'cold', -18, 45)
def flutter(v, r):
    """Felt wings: soft, dry and slightly too many. Down-beat, up-beat, thirty-odd times a second."""
    p = spread(v, 4, 5, r)
    y, at, i = np.zeros(ln(0.2)), 0.0, 0
    while at < 0.165:
        z = r.uniform(0.026, 0.034)
        w = np.sin(np.pi * np.linspace(0, 1, ln(z)) ** 0.7) ** 2
        beat = air(z, r, (190 * p, 0.4, 0.9), (780 * p * (1, 1.35)[i % 2], 0.8, 1), (3000 * p, 0.9, 0.3), grit=0.4, gz=260) * w
        add(y, at, unit(beat), (1, 0.5)[i % 2] * np.interp(at, [0, 0.03, 0.17], [0.7, 1, 0.28]) * r.uniform(0.7, 1.15))
        at += r.uniform(0.0118, 0.0166) / p ** 0.5
        i += 1
    return y


@cue('puff', 3, 0.30, -16, 'cold', -17, 55, drive=0.9)
def puff(v, r):
    """Dust. Old dust: it leaves with a small cough and hangs about."""
    p = spread(v, 3, 6, r)
    d = 0.285
    e = env(d, (0, -17), (0.012, -8), (0.034, 0), (0.065, -3), (0.13, -13), (d - 0.004, -46))
    y = air(d, r, ([(0, 1500 * p), (0.25, 1150 * p), (1, 560 * p)], 1.0, 1), ([(0, 4600 * p), (1, 3000 * p)], 0.8, 0.22), grit=0.25, gz=90) * e
    low_ = air(0.13, r, (170 * p, 0.5, 1)) * env(0.13, (0, -16), (0.034, 0), (0.065, -9), (0.128, -40))
    return mix(0.30, (0, 0, y), (-8, 0, low_))


@cue('blast', 3, 0.70, -6, None, -13, 85)
def blast(v, r):
    """A cushion, all at once, and everything it was stuffed with."""
    p = spread(v, 3, 4, r)
    ev, one = scatter(r, 17, 0.05, 0.56, -18, -4, 1.3)
    burst = air(0.34, r, ([(0, 1500 * p), (0.2, 800 * p), (1, 420 * p)], 1.3, 1), (3800, 0.8, 0.25), grit=0.4, gz=150) * env(0.34, (0, -8), (0.006, 0), (0.06, -9), (0.33, -44))
    shreds = settle(0.5, r, 2600)
    return mix(0.70, (0, 0, thud(0.5, 45 * p, r, 0.11, 2.8, 0.5, 0.016, 2.4)), (-2, 0, crack(0.05, r, 2.6)), (-1, 0.001, burst), (-13, 0, rip(0.1, r, p, 900, 500)), (-13, 0, rain_of(0.68, ev, r, one)), (-19, 0.08, shreds))


@cue('burn', 3, 0.40, -18, None, -17, 55)
def burn(v, r):
    """A thread catches: a small intake of breath, a flare, and then it starts to enjoy itself."""
    p = spread(v, 3, 5, r)
    d = 0.385
    t = np.arange(ln(d)) / SR
    lick = 1 + 0.35 * np.sin(2 * np.pi * np.cumsum(17 + 9 * lp(r.standard_normal(len(t)), 8, 1) * 60) / SR)
    e = env(d, (0, -12), (0.02, -4), (0.05, 0), (0.12, -7), (0.26, -15), (d - 0.004, -42)) * lick
    flare = air(d, r, ([(0, 1200 * p), (0.14, 2500 * p), (1, 1500 * p)], 1.0, 1), ([(0, 5000 * p), (0.14, 8000 * p), (1, 5600 * p)], 0.7, 0.45), grit=0.35, gz=90) * e
    foomp = air(d, r, ([(0, 130 * p), (0.2, 230 * p), (1, 150 * p)], 0.5, 1)) * env(d, (0, -18), (0.045, 0), (0.12, -9), (d - 0.004, -40))
    y = mix(0.40, (-4, 0, flare), (-9, 0, foomp))
    for q in np.concatenate([[0], np.sort(r.beta(1.5, 1.4, 34)) * 0.355]):
        s = r.uniform(0.4, 1.5) / p
        add(y, q, unit(both(crack(0.014, r, s, False), bite(0.014, r, 4200 * p / s ** 0.5, 1.0, -18), 0.8)), 0.28 if q == 0 else 0.95 * np.interp(q, [0, 0.1], [0.35, 1]) * db(-r.exponential(8)))
    return y


@cue('arc', 4, 0.14, -14, 'cold', -16, 50, drive=2.6)
def arc(v, r):
    """Pulling a jumper off in the dark."""
    p, y = spread(v, 4, 6, r), np.zeros(ln(0.14))
    at = np.concatenate([[0], np.sort(r.beta(1.1, 1.8, 21)) * 0.118])
    big = r.choice(np.arange(1, 22), 3, replace=False)
    for i, q in enumerate(at):
        g = 1.0 if i == 0 else r.uniform(0.45, 0.8) if i in big else 0.35 * db(-r.exponential(7))
        add(y, q, unit(hp(both(crack(0.006, r, r.uniform(0.28, 0.5) / p, False), bite(0.006, r, 7000 * p, 0.8, -22), 0.8), 1700)), g)
    return mix(0.14, (0, 0, y), (-23, 0, air(0.12, r, (4200, 0.9, 1), grit=0.8, gz=200) * env(0.12, (0, -4), (0.03, 0), (0.118, -36))))


@cue('ice', 3, 0.35, -13, None, -14, 70, drive=2.2)
def ice(v, r):
    """Frozen wool. It goes in a hurry: a crack, all the little cracks that crack makes, and the crunch between."""
    p = spread(v, 3, 6, r)

    def one(size, m):
        glass = ring(0.09, [(1450 * p / size, 0.016, 0.8), (2650 * p / size, 0.014, 1), (4300 * p / size, 0.012, 0.9), (7100 * p / size, 0.009, 0.7)], 0.04, r, 0.05)
        y = mix(0.09, (0, 0, crack(0.02, r, 0.75 * size, False)), (-1, 0, bite(0.04, r, 4600 * p / size, 1.2, -13)), (-9, 0, glass), (-8, 0, thud(0.05, 190 / size, r, 0.007, 1.6, 1.0)))
        for q in np.sort(r.exponential(0.011, m)):
            add(y, q + 0.0015, unit(both(crack(0.006, r, r.uniform(0.3, 0.7) * size, False), bite(0.006, r, 5000 * p, 1.0), 0.8)), db(-r.uniform(4, 16)))
        return y
    y = np.zeros(ln(0.35))
    add(y, 0, unit(one(1.0, 14)), 1.0)
    for at, s, g, m in ((r.uniform(0.05, 0.07), 0.8, 0.45, 8), (r.uniform(0.11, 0.14), 1.3, 0.75, 12), (r.uniform(0.18, 0.21), 0.75, 0.3, 6)):
        add(y, at, unit(one(s, m)), g)
    return add(y, 0.003, unit(air(0.29, r, (1700 * p, 1.1, 1), (6000 * p, 0.8, 0.4), grit=1.0, gz=100) * env(0.29, (0, -4), (0.02, 0), (0.13, -6), (0.286, -36))), 0.26)


@cue('twang', 2, 0.45, -11, None, -15, 60)
def twang(v, r):
    """Knicker elastic."""
    p = (1.0, 1.26)[v]
    line = string(0.42, 128 * p, r, 0.42, 0.29, 0.75, 0.10, 1.62, 0.045, 0.0001, 0.05, 15 + 3 * v)
    t = np.arange(len(line)) / SR
    slap = np.clip(unit(line) * 3, -1, 1) * np.exp(-t / 0.045)
    return mix(0.45, (0, 0, line), (-9, 0, bp(slap, 700, 5000)), (-5, 0, crack(0.03, r, 1.0)), (-6, 0, thud(0.08, 122, r, 0.018, 1.6)))


@cue('notion', 2, 0.35, -12, 'warm', -15, 60)
def notion(v, r):
    """A pocket popped open, and a rummage."""
    p = (1.0, 1.12)[v]
    d = 0.30
    rum = air(d, r, ([(0, 650 * p), (0.3, 1300 * p), (0.55, 700 * p), (0.75, 1250 * p), (1, 650 * p)], 0.9, 1), (4000, 0.8, 0.12), grit=0.75, gz=70) * env(d, (0, -10), (0.035, -1), (0.085, -8), (0.15, 0), (0.2, -7), (d - 0.004, -42))
    return mix(0.35, (0, 0, stud(0.08, r, 3000 * p, False)), (-9, 0.006, puff_of(0.09, r, 520 * p, 1.2)), (-7, 0.015, rum), (-20, 0.17, button(0.05, r, 2300 * p)))


GROAN = [(92, 0.10, 1), (147, 0.09, 0.9), (229, 0.07, 0.55), (560, 0.035, 0.45), (905, 0.028, 0.5), (1420, 0.018, 0.35), (2300, 0.010, 0.2)]


@cue('phase', 2, 1.20, -7, None, -13, 90)
def phase(v, r):
    """One long rip, and under it something wooden that has been holding this up for years."""
    p = (1.0, 0.9)[v]
    z = 0.74
    e = env(z, (0, -3), (0.05, -8), (0.3, -5), (0.6, 0), (z - 0.008, -1), (z, -40))
    g = env(1.0, (0, -26), (0.12, -8), (0.35, 0), (0.6, -4), (0.8, -2), (0.99, -40))
    groan = creak(1.0, [(0, 34 * p), (0.3, 52 * p), (0.55, 41 * p), (0.75, 57 * p), (1, 27 * p)], [(f * p, t, a) for f, t, a in GROAN], r, 0.10, g, 0.35, 0.5)
    return mix(1.20, (0, 0, rip(z, r, p, 130, 1450, 1700, 4200, e, 0.8)), (-3, 0.10, groan), (-4, 0, crack(0.04, r, 1.8)), (-3, 0, thud(0.2, 78, r, 0.04, 1.9)),
               (-2, 0.735, thud(0.4, 52 * p, r, 0.09, 1.9, 0.7)), (-8, 0.735, pat(0.1, r, 800, 1.0, 0.014)), (-18, 0.76, settle(0.42, r, 1300)))


@cue('boss_die', 1, 2.40, -5, None, -12, 90)
def boss_die(v, r):
    """Every seam at once. Then nothing at all. Then, because buttons are like that, a few more buttons."""
    y = np.zeros(ln(2.4))
    for i in range(9):
        at = 0 if i == 0 else r.uniform(0, 0.055)
        add(y, at, unit(crack(0.04, r, r.uniform(1.2, 2.6))), (1, 0.5)[i > 0])
    add(y, 0, unit(thud(0.8, 42, r, 0.16, 2.6, 0.5, 0.02, 2.4)), 1.15)
    add(y, 0, unit(rip(0.5, r, 0.85, 1500, 500, 3600, 1700, env(0.5, (0, 0), (0.2, -5), (0.49, -36)), 0.7)), 0.75)
    for at, q, z in ((0.02, 0.62, 0.30), (0.09, 0.82, 0.24), (0.17, 0.55, 0.30), (0.29, 0.74, 0.22), (0.41, 0.5, 0.26)):
        add(y, at, unit(unravel(z, r, q, 95, 500, 1.2, 0.8)), 0.42)
        add(y, at + z, unit(thud(0.2, 92 * q ** 0.5, r, 0.035, 1.6, 0.8)), 0.36)
    add(y, 0.03, unit(air(0.7, r, ([(0, 1500), (0.3, 700), (1, 380)], 1.2, 1), grit=0.5, gz=110) * env(0.7, (0, -10), (0.03, 0), (0.2, -7), (0.69, -46))), 0.55)
    add(y, 0.62, unit(thud(0.4, 58, r, 0.085, 1.7, 0.9)), 0.42)
    add(y, 0.6, unit(settle(0.5, r, 1200)), 0.10)
    ev, one = scatter(r, 16, 0.22, 0.86, -20, -6, 1.2)
    add(y, 0, rain_of(2.4, ev, r, one), 0.55)

    def tap(f, w):
        return lambda q, a: both(button(0.06, q, f, 0.14, 1.3), wood(0.07, q, w, 0.25, 0.05), 0.6)
    add(y, 0, rain_of(2.4, bounces(1.27, 0.13, 0.6, 3, 0.15, 0.55), r, tap(2250, 700)))
    add(y, 0, rain_of(2.4, bounces(1.70, 0.10, 0.58, 2, 0.10, 0.5), r, tap(2700, 760)))
    return add(y, 0, rain_of(2.4, [(2.09, 0.085)] + bounces(2.165, 0.042, 0.7, 3, 0.032, 0.6), r, tap(1800, 610)))


# ---------------------------------------------------------------- everybody else: the harbour, the theatre, the kitchen


def throat(d, r, f0, mouth, e, breath=0.1, shake=0.01, open_=0.62, then=None):
    """A voice, of a sort. Puffs of air that open slowly and shut fast, f0 of them a second (an array of Hz), sent round a mouth:
    [(Hz, bandwidth, level)], sliding into the mouth `then` by the end. The shutting is where all the brightness comes from."""
    n = ln(d)
    f = np.interp(np.linspace(0, len(f0) - 1, n), np.arange(len(f0)), f0)
    w = lp(r.standard_normal(n + 4000), 28, 1)[4000:]
    q = np.cumsum(f * (1 + shake * w / w.std())) / SR
    q = q % 1
    flow = np.where(q < open_, np.sin(np.pi * np.minimum(1, q / open_) ** 1.7) ** 1.25, 0)
    src = np.diff(flow, prepend=0) * SR / f / 6
    src = (src + breath * r.standard_normal(n) * (0.25 + flow)) * e

    def round_(m):
        y = np.zeros(n)
        for i, (hz, bw, g) in enumerate(m):
            w_, k = 2 * np.pi * hz / SR, np.exp(-np.pi * bw / SR)
            y += (-1) ** i * g * lfilter([(1 - k) * 2], [1, -2 * k * np.cos(w_), k * k], src) * np.sin(w_)
        return y
    if then is None:
        return round_(mouth)
    u = np.linspace(0, 1, n)
    return round_(mouth) * (1 - u) + round_(then) * u


VOWELS = dict(ah=(680, 1100, 2600), uh=(560, 1180, 2550), aw=(520, 860, 2500), eh=(560, 1800, 2600), ih=(400, 2000, 2650), oo=(340, 950, 2350), oh=(470, 960, 2450))


@cue('applause', 1, 1.85, -13, None, None, drive=1.0)
def applause(v, r):
    """A small house, on its feet. Forty people never clap at random: half of them have fallen into step without noticing, four
    to the second, and there are half a dozen near the front that you could pick out by their hands."""
    d = 1.80
    y = np.zeros(ln(1.85))
    for i in range(42):
        near, step_ = i < 6, i % 2 == 0
        f, z = 1250 * 2 ** r.normal(0, 0.36), 0.045
        hand = unit(air(z, r, (f, 0.8, 1), (f * 2.8, 0.8, 0.45), (f * 0.4, 0.5, 0.5), grit=0.2, gz=200) * env(z, (0, -9), (0.0009, 0), (0.004, -5), (0.010, -14), (0.022, -26), (z - 0.001, -44)))
        rate, t = 4.05 if step_ else r.uniform(3.5, 5.3), (0.0 if i == 0 else abs(r.normal(0, 0.030)) if step_ else r.uniform(0, 0.25))
        lag, k = r.normal(0, 0.012), 0
        g, stop = db(r.uniform(-7, 0) if near else r.uniform(-20, -10)), r.uniform(1.45, d - 0.04)
        while t < stop:
            add(y, t, hand, g * r.uniform(0.6, 1.15) * np.interp(t, [0, 0.15, 1.45, d], [0.8, 1, 0.9, 0.25]))
            k += 1
            t = max(0, k / rate + lag + r.normal(0, 0.017)) if step_ else t + max(0.5, r.normal(1, 0.10)) / rate
    n = ln(1.2)                                                # the house itself: plush, plaster, a low ceiling under the circle
    t = np.arange(n) / SR
    h = sum(unit(bp(r.standard_normal(n), lo, hi)) * np.exp(-6.9 * t / q) * g for lo, hi, q, g in ((200, 700, 1.3, 0.6), (700, 2200, 1.2, 1), (2200, 7000, 0.72, 0.8)))
    return (unit(y) + 1.2 * unit(fftconvolve(y, h * (1 - np.exp(-t / 0.006)))[:len(y)])) * env(1.85, (0, 0), (1.6, 0), (1.849, -30))


@cue('bell', 2, 1.05, -11, None, -13, 85, drive=1.2)
def bell(v, r):
    """A buoy, struck. Iron, sea-water, forty years of gulls: nothing about it is in tune, including itself. The clapper swings
    back and has another go."""
    p, d = (1.0, 1.09)[v], 1.0
    f = 452 * p
    m = []
    for k, t60, g in zip((0.5, 1, 1.187, 1.51, 2.0, 2.61, 3.07, 4.13, 5.42), (1.9, 1.8, 1.6, 1.2, 1.1, 0.7, 0.55, 0.35, 0.22), (0.4, 0.7, 0.85, 0.5, 1, 0.55, 0.5, 0.4, 0.3)):
        m += [(f * k, t60, g), (f * k * (1 + r.uniform(0.004, 0.009)), t60 * 0.9, g * 0.7)]
    x = strike(d, 0.16, r)
    for at, g in ((r.uniform(0.17, 0.21), 0.42), (r.uniform(0.40, 0.47), 0.2)):
        x[ln(at):] += strike(d, 0.2, r)[:len(x) - ln(at)] * g
    t = np.arange(ln(d)) / SR
    sway = 1 + 0.16 * np.sin(2 * np.pi * 2.6 * t + 1)
    return mix(1.05, (0, 0, ring(d, m, 0, r, 0.002, x=x) * sway), (-8, 0, bite(0.06, r, 3100 * p, 1.1)), (-9, 0, thud(0.16, 118 * p, r, 0.03, 1.5, 0.9)), (-12, 0, ring(0.2, [(205 * p, 0.12, 1), (337 * p, 0.09, 0.7)], 0.8, r)))


@cue('tide', 1, 2.20, -15, None, None, drive=1.0)
def tide(v, r):
    """A sea made of dress lining, coming in: it laps the hem once, and again, and then it has made up its mind."""
    d = 2.2
    t = np.arange(ln(d)) / SR
    lap1 = env(d, (0, -17), (0.10, -6), (0.24, -4), (0.5, -13), (0.75, -30), (d - 0.01, -60))
    lap2 = env(d, (0, -60), (0.62, -40), (0.86, -7), (1.0, -3), (1.25, -11), (1.5, -26), (d - 0.01, -60))
    big = env(d, (0, -40), (1.05, -24), (1.50, -11), (1.80, -1), (1.90, 0), (2.02, -7), (d - 0.004, -30))
    e = lap1 + lap2 + big
    wash = air(d, r, ([(0, 480), (0.12, 900), (0.4, 480), (0.45, 1000), (0.62, 480), (1, 1150)], 1.05, 1), grit=0.15, gz=30) * e
    foam = air(d, r, ([(0, 3600), (1, 4800)], 0.9, 1), grit=0.35, gz=320) * np.roll(e, ln(0.06)) * (0.55 + 0.45 * e)
    deep = air(d, r, ([(0, 95), (1, 150)], 0.5, 1)) * (0.4 * lap1 + 0.5 * lap2 + big)
    return mix(d, (0, 0, wash), (-5, 0, foam), (-5, 0, deep))


@cue('drum', 4, 0.18, -15, None, -14, 65, drive=1.6)
def drum(v, r):
    """Four fingers of a white glove on the boards, little one first. He is waiting."""
    p, y, at = spread(v, 4, 3, r), np.zeros(ln(0.18)), 0.0
    for i in range(4):
        q = p * (1.13, 1.06, 1.0, 0.93)[i] * r.uniform(0.97, 1.03)
        tap = mix(0.07, (0, 0, thud(0.065, 158 * q, r, 0.009, 1.5, 1.2, tone=0.2)), (-1, 0, bite(0.05, r, 1150 * q, 1.5, -15, 0.0011, 0.009)), (-7, 0, ring(0.06, [(305 * q, 0.020, 1), (690 * q, 0.015, 0.9), (1240 * q, 0.010, 0.5)], 0.7, r, 0.05)))
        add(y, at, unit(tap), (0.8, 0.72, 0.86, 1.0)[i] * r.uniform(0.92, 1.08))
        at += r.uniform(0.034, 0.041)
    return y


@cue('hoof', 4, 0.10, -13, None, -15, 60, drive=1.5)
def hoof(v, r):
    """A wooden horse in a hurry: half a coconut on the boards. Clip, clop, whichever comes first."""
    p = (1.0, 0.84, 1.06, 0.90)[v] * r.uniform(0.985, 1.015)
    y = mix(0.10, (0, 0, ring(0.1, [(805 * p, 0.034, 1), (604 * p, 0.028, 0.38), (1850 * p, 0.012, 0.12)], 0.32, r, 0.01)), (-11, 0, thud(0.07, 120 * p, r, 0.011, 1.6, 0.9)), (-22, 0, bite(0.03, r, 1500 * p, 1.0, -20)))
    return add(y, r.uniform(0.008, 0.013), y[:ln(0.05)].copy(), 0.24)


@cue('neigh', 2, 0.73, -17, None, -13, 80, drive=1.2)
def neigh(v, r):
    """The front half of a pantomime horse, committing to it. Measured off a real one, a whinny is not a scream but a whistle, up
    around 1.8 kHz, swung a whole tone either way nine times a second, with a small gruff voice keeping it company below."""
    p, z = (1.0, 1.08)[v], 0.58
    t = np.arange(ln(z)) / SR
    u = t / z
    swing = np.sin(2 * np.pi * np.cumsum(np.interp(u, [0, 0.15, 1], [6, 9.3, 9.8])) / SR)
    swing = np.sign(swing) * np.abs(swing) ** 0.75
    f0 = np.exp(np.interp(u, [0, 0.14, 0.4, 0.75, 1], np.log(np.array([1350, 1900, 1820, 1560, 1150]) * p))) * (1 + np.interp(u, [0, 0.12, 0.28, 1], [0, 0.03, 0.105, 0.115]) * swing)
    e = env(z, (0, -8), (0.02, 0), (z * 0.65, -2), (z - 0.004, -22)) * (1 - np.interp(u, [0, 0.2, 1], [0, 0.2, 0.45]) * (0.5 - 0.5 * swing))
    w = lp(r.standard_normal(len(t)), 90, 1)
    ph = 2 * np.pi * np.cumsum(f0 * (1 + 0.007 * w / w.std())) / SR
    whistle_ = (np.sin(ph) + 0.45 * np.sin(2 * ph + 0.5) + 0.12 * np.sin(3 * ph + 1.2)) * e
    gruff = throat(z, r, f0 * 0.31, [(620 * p, 160, 1), (1750 * p, 300, 0.8), (3100 * p, 420, 0.5)], e, 0.25, 0.02, 0.66)
    wind = air(z, r, (1800 * p, 0.5, 1), (4200, 0.6, 0.5), grit=0.3, gz=90) * e
    lips = creak(0.14, [(0, 24), (1, 31)], [(260, 0.02, 0.8), (520, 0.016, 1), (1150, 0.010, 0.6), (2300, 0.006, 0.3)], r, 0.15, env(0.14, (0, -8), (0.03, 0), (0.138, -26)), 0.3, 0.6)
    blow = air(0.14, r, ([(0, 1700), (1, 800)], 0.9, 1), grit=0.6, gz=30) * env(0.14, (0, -10), (0.03, 0), (0.138, -30))
    return mix(0.73, (0, 0, whistle_), (-6, 0, gruff), (-11, 0, wind), (-11, 0.575, lips), (-10, 0.575, blow))


@cue('tenor', 2, 1.00, -16, None, -9, 90, drive=1.0)
def tenor(v, r):
    """He was only ever here for the season. Seven notes, an eighth of a second each, because that is how many he throws: the
    opening of Nell's lullaby, which somebody must have taught her."""
    notes = ((57, 65, 64, 55, 64, 62, 53), (57, 69, 67, 65, 65, 64, 62))[v]
    d, step = 0.98, 0.12
    t = np.arange(ln(d)) / SR
    m = np.array(notes, float)[np.minimum(6, (t / step).astype(int))]
    k = np.hanning(ln(0.040))
    m = np.convolve(np.pad(m, len(k), 'edge'), k / k.sum(), 'same')[len(k):-len(k)]
    vib = 0.55 * np.sin(2 * np.pi * 5.6 * t) * np.interp(t, [0, 0.12, 0.72, 0.8, d], [0.3, 0.6, 0.6, 1, 1])
    f0 = 440 * 2 ** ((m + vib - 69) / 12)
    e = env(d, (0, -9), (0.03, 0), (0.86, -1), (d - 0.004, -30))
    e = e * (1 - 0.30 * np.exp(-((t[:, None] - np.arange(1, 7) * step) / 0.012) ** 2).sum(1)) * (1 + 0.10 * np.sin(2 * np.pi * 5.6 * t + 0.6))
    ah = [(690, 80, 1), (1130, 90, 0.75), (2560, 130, 0.55), (2880, 140, 0.6), (3250, 170, 0.42), (4300, 300, 0.12)]
    return mix(1.0, (0, 0, hp(throat(d, r, f0, ah, e, 0.03, 0.005, 0.56), 110)))


@cue('whistle', 1, 1.20, -17, 'cold', -15, 70, drive=1.0)
def whistle(v, r):
    """The kettle that sang in B flat. It takes a second and a bit to get there and nobody enjoys it."""
    d = 1.18
    t = np.arange(ln(d)) / SR
    u = t / d
    top_ = 1864.66
    f = top_ * 2 ** np.interp(u, [0, 0.18, 0.45, 0.72, 0.9, 1], [-1.15, -0.95, -0.42, -0.06, 0, 0])
    w = lp(r.standard_normal(len(t)), 26, 1)
    f = f * (1 + np.interp(u, [0, 0.5, 1], [0.03, 0.012, 0.004]) * w / w.std())
    ph = 2 * np.pi * np.cumsum(f) / SR
    e = env(d, (0, -30), (0.12, -22), (0.4, -9), (0.8, -1), (1.1, 0), (d - 0.004, -16))
    flut = 1 + 0.18 * np.sin(2 * np.pi * np.cumsum(np.interp(u, [0, 1], [17, 27])) / SR)
    pipe = (np.sin(ph) + 0.30 * np.sin(2 * ph + 1) + 0.12 * np.sin(3 * ph) + 0.35 * np.sin(1.4983 * ph + 2) * np.interp(u, [0, 0.6, 0.9], [0, 0, 1])) * e * flut
    narrow = air(d, r, ([(q, float(z)) for q, z in zip(np.linspace(0, 1, 24), np.interp(np.linspace(0, 1, 24), u, f))], 0.10, 1)) * e
    steam = air(d, r, ([(0, 2600), (0.5, 4800), (1, 6200)], 0.9, 1), grit=0.25, gz=70) * env(d, (0, -9), (0.05, -5), (0.6, -3), (1.1, 0), (d - 0.004, -20))
    lid = rain_of(d, [(q, db(r.uniform(-8, 0)) * (0.3 + 0.7 * q / d)) for q in np.cumsum(r.uniform(0.035, 0.085, 17)) if q < d - 0.05], r, lambda k, a: unit(ring(0.05, [(1330, 0.03, 1), (2870, 0.022, 0.8), (4600, 0.014, 0.5)], 0.12, k, 0.03)))
    return mix(1.2, (0, 0, pipe), (-9, 0, narrow), (-10, 0, steam), (-17, 0, lid), (-9, 0, unit(bite(0.03, r, 3000)) * 0.5))


SAID = (   # what she said, and how it fell: (start, end, vowel, stress, semitones)
    ((0.00, 0.085, 'ih', 0.55, 1.0), (0.10, 0.255, 'aw', 1.0, 3.0), (0.275, 0.385, 'ah', 0.6, 1.0), (0.405, 0.545, 'eh', 1.0, 2.0), (0.565, 0.755, 'oh', 0.95, -4.0)),
    ((0.00, 0.13, 'oo', 0.7, 0.0), (0.155, 0.31, 'ah', 1.0, 4.0), (0.345, 0.425, 'uh', 0.5, 0.0), (0.45, 0.735, 'eh', 1.0, -4.0)),
    ((0.00, 0.115, 'ah', 0.95, 3.0), (0.125, 0.18, 'uh', 0.45, 1.0), (0.195, 0.315, 'aw', 0.95, 2.0), (0.325, 0.41, 'ah', 0.55, 0.0), (0.425, 0.56, 'uh', 1.0, 1.0), (0.57, 0.62, 'aw', 0.4, -2.0), (0.635, 0.76, 'oo', 0.8, -4.0)),
    ((0.00, 0.235, 'eh', 0.9, 2.0), (0.365, 0.755, 'oh', 1.0, -3.0)),
)


@cue('mutter', 4, 0.80, -16, 'cold', -14, 70, drive=1.0)
def mutter(v, r):
    """Something said through a wall, a long time ago. You cannot make out the words. Each of the four has the rhythm of one of
    hers: because I said so; you'll catch your death; after all I've done for you; then go."""
    d = 0.78
    t = np.arange(ln(d)) / SR
    st = np.zeros(len(t))
    for a, b, w, g, semi in SAID[v]:
        k = (t >= a) & (t < b)
        st[k] = semi - 1.5 * (t[k] - a) / (b - a)
    k = np.hanning(ln(0.03))
    st = np.convolve(np.pad(st, len(k), 'edge'), k / k.sum(), 'same')[len(k):-len(k)]
    f0 = 192 * 2 ** ((st - 2.5 * t / d) / 12)
    low_, whisper, lips = np.zeros(ln(d)), np.zeros(ln(d)), np.zeros(ln(d))
    for a, b, w, g, semi in SAID[v]:
        z = b - a + 0.03
        i = ln(a)
        q = np.linspace(0, 1, ln(z))
        e = g * np.minimum(1, q / (0.14 if i else 0.05)) ** 1.5 * np.clip((1 - q) / 0.32, 0, 1) ** 1.2
        F1, F2, F3 = VOWELS[w]
        end = 0.84 if w in ('oh', 'oo') else 1.0
        said = throat(z, r, f0[i:i + ln(z)], [(F1, 90, 1), (F2, 110, 0.6), (F3, 160, 0.3)], e, 0.05, 0.012, 0.66, [(F1 * end, 90, 1), (F2 * end, 110, 0.6), (F3, 160, 0.3)])
        add(low_, a, said)
        add(whisper, a, air(z, r, (F1, 0.2, 0.5), ([(0, F2), (1, F2 * end)], 0.17, 1), (F3, 0.17, 1), (4200, 0.35, 0.45), grit=0.3, gz=70) * e)
        add(lips, max(0, a - 0.012), unit(air(0.05, r, (r.choice([3600, 5200, 2600]), 0.5, 1), grit=0.4) * env(0.05, (0, -10), (0.012, 0), (0.049, -34))), g * r.uniform(0.5, 1))
    return mix(0.8, (0, 0, lp(low_, 1300, 2)), (-3, 0, whisper), (-11, 0, lips), (-19, 0, settle(d, r, 1500, 0)))


@cue('hush', 2, 0.68, -16, 'cold', -15, 70, drive=1.0)
def hush(v, r):
    """The quiet has eaten something. Felt closes over it, and then, quite gently: shh."""
    p = (1.0, 0.88)[v]
    d = 0.60
    close_ = air(0.10, r, (700 * p, 0.9, 1), grit=0.5, gz=160) * env(0.10, (0, -5), (0.012, 0), (0.05, -8), (0.098, -30))
    shh = air(d, r, (2600 * p, 0.30, 1), (3700 * p, 0.34, 0.8), (6200 * p, 0.5, 0.35), grit=0.12, gz=50) * env(d, (0, -40), (0.03, -14), (0.10, -1), (0.17, 0), (0.32, -8), (d - 0.004, -48))
    return mix(0.68, (-2, 0, close_), (0, 0, thud(0.18, 88 * p, r, 0.036, 1.6, 1.0, attack=0.003)), (-2, 0.06, shh))


@cue('bone', 2, 0.24, -11, None, -13, 65, drive=2.0)
def bone(v, r):
    """A wishbone, and one of you got the big half."""
    p = (1.0, 1.13)[v]
    y = mix(0.24, (0, 0, crack(0.03, r, 0.95 / p)), (-3, 0, ring(0.06, [(1180 * p, 0.022, 1), (2140 * p, 0.018, 0.9), (3650 * p, 0.013, 0.7), (5900 * p, 0.008, 0.4)], 0.07, r, 0.03)), (-4, 0, bite(0.05, r, 3400 * p, 1.1, -14)), (-9, 0, thud(0.06, 168, r, 0.010, 1.5, 0.9)))
    add(y, r.uniform(0.014, 0.022), unit(both(crack(0.02, r, 1.3 / p, False), ring(0.05, [(860 * p, 0.02, 1), (1720 * p, 0.014, 0.8)], 0.1, r, 0.04), 0.8)), 0.5)
    for q in 0.045 + r.uniform(0, 0.11, 5):
        add(y, q, unit(ring(0.03, [(2500 * p * r.uniform(0.8, 1.5), 0.010, 1), (4700 * p, 0.007, 0.6)], 0.08, r, 0.05)), db(-r.uniform(14, 24)))
    return y


@cue('crockery', 3, 0.68, -10, None, -13, 80, drive=1.7)
def crockery(v, r):
    """The best china, thrown at last. It goes everywhere and one piece takes its time."""
    p = spread(v, 3, 3, r)
    y = mix(0.68, (0, 0, crack(0.04, r, 1.7)), (0, 0, bite(0.09, r, 5200 * p, 1.2, -11, 0.0016, 0.016)), (-3, 0, ring(0.12, [(640 * p, 0.05, 0.8), (1130 * p, 0.045, 1), (1890 * p, 0.035, 0.8)], 0.12, r, 0.04)), (-7, 0, thud(0.12, 118, r, 0.022, 1.6, 0.9)))

    def shard(a, small):
        f = r.uniform(1900, 3600) * p * small
        t60 = r.uniform(0.03, 0.10)
        return unit(both(ring(0.12, [(f, t60, 1), (f * r.uniform(1.5, 1.75), t60 * 0.8, 0.8), (f * r.uniform(2.3, 2.8), t60 * 0.55, 0.5)], 0.05, r, 0.03), bite(0.03, r, f * 1.8, 0.9), 0.5)) * a
    for i in range(34):
        at = r.uniform(0, 0.012) if i < 11 else 0.02 + 0.50 * r.beta(1.0, 2.6)
        a = db(r.uniform(-12, -3) if i < 11 else -4 - 26 * at - r.uniform(0, 9))
        add(y, at, shard(a, r.uniform(0.8, 1.9)))
        if i % 3 == 0:
            for q, g in bounces(at + r.uniform(0.03, 0.07), r.uniform(0.03, 0.05), 0.65, 3, a * 0.5, 0.6):
                add(y, q, shard(g, r.uniform(0.9, 1.7)))
    f = 2300 * p
    for i, q in enumerate(0.34 + 0.30 * (1 - 0.86 ** np.arange(17)) / (1 - 0.86 ** 17)):
        add(y, q, unit(ring(0.05, [(f * (1, 1.05)[i % 2], 0.035, 1), (f * 1.62, 0.025, 0.7)], 0.08, r, 0.01)), 0.085 * (1 - i / 20))
    return y


# ---------------------------------------------------------------- the box, the map, the menus


@cue('ui.move', 4, 0.05, -26, None, -20, 30, drive=2.0)
def ui_move(v, r):
    p = spread(v, 4, 3, r)
    return mix(0.05, (0, 0, thimble(0.045, r, 2950 * p, 0.09, 0.022, 0.03)), (-7, 0, wood(0.03, r, 980 * p, 0.25, 0.015)))


@cue('ui.ok', 3, 0.12, -18, None, -17, 45, drive=2.4)
def ui_ok(v, r):
    return stud(0.12, r, 3700 * spread(v, 3, 3, r), True)


@cue('ui.back', 2, 0.12, -21, None, -17, 45, drive=2.4)
def ui_back(v, r):
    return stud(0.12, r, 3500 * (1.0, 0.92)[v], False)


@cue('ui.page', 3, 0.25, -20, 'warm', -17, 50)
def ui_page(v, r):
    """One leaf of cloth, turned."""
    p, k = spread(v, 3, 4, r), r.uniform(0.150, 0.172)
    y = air(0.21, r, ([(0, 700 * p), (0.45, 1700 * p), (1, 700 * p)], 0.9, 1), (4200, 0.8, 0.14), grit=0.85, gz=60) * env(0.21, (0, -8), (0.025, -2), (0.07, -5), (0.115, 0), (0.207, -30))
    return mix(0.25, (0, 0, y), (-6, k, thud(0.07, 146 * p, r, 0.013, 1.5, 1.0, attack=0.004)), (-8, k, pat(0.05, r, 800, 0.8, 0.010)))


@cue('ui.buy', 2, 0.45, -14, None, -15, 55, drive=2.8)
def ui_buy(v, r):
    """Counted out onto the counter: slid across and let go, slid across and let go, and then the big one."""
    p, y = (1.0, 1.1)[v], np.zeros(ln(0.45))
    at = 0.0
    for i in range(4):
        f = 2350 * p * 2 ** r.uniform(-0.3, 0.3)
        add(y, at, both(button(0.06, r, f, 0.11, 1.3), wood(0.05, r, 880 * r.uniform(0.88, 1.12), 0.2, 0.022), 0.45), r.uniform(0.5, 0.72))
        for k in range(r.integers(1, 3)):
            add(y, at + 0.008 + 0.011 * k + r.uniform(0, 0.006), unit(button(0.04, r, f * r.uniform(0.9, 1.5), 0.09)), r.uniform(0.08, 0.2))
        z = 0.034
        add(y, at + 0.030, unit(air(z, r, ([(0, 1500 * p), (1, 2600 * p)], 0.7, 1), grit=0.6, gz=260) * env(z, (0, -14), (0.02, 0), (z - 0.001, -9))), 0.12)
        at += r.uniform(0.066, 0.084)
    add(y, at, both(button(0.08, r, 1500 * p, 0.16, 2.2), wood(0.08, r, 560, 0.3, 0.045), 0.8), 1.0)
    for t, a in bounces(at + 0.034, 0.029, 0.66, 3, 0.27, 0.6):
        add(y, t, unit(button(0.05, r, 1650 * p * r.uniform(0.9, 1.15), 0.15, 1.6)), a)
    return y


@cue('ui.no', 2, 0.18, -19, 'warm', -20, 40)
def ui_no(v, r):
    """Felt, unimpressed."""
    p = (1.0, 0.9)[v]
    return lp(mix(0.18, (0, 0, thud(0.12, 108 * p, r, 0.024, 1.4, 0.8, attack=0.003)), (-7, 0, pat(0.05, r, 560 * p, 0.6, 0.012)), (-7, 0.072, thud(0.1, 92 * p, r, 0.02, 1.4, 0.8, attack=0.003))), 1500)


@cue('map_go', 2, 0.60, -14, 'warm', -14, 75)
def map_go(v, r):
    """Dropped onto a square of the quilt, from a kind height: a fall into eiderdown, and the eiderdown getting over it."""
    p = (1.0, 1.1)[v]
    d = 0.56
    sigh = air(d, r, ([(0, 620 * p), (0.2, 480 * p), (1, 330 * p)], 0.95, 1), (2000, 0.9, 0.12), grit=0.45, gz=60) * env(d, (0, -18), (0.035, 0), (0.09, -5), (0.17, -10), (0.225, -6), (0.33, -17), (d - 0.004, -46))
    return mix(0.60, (0, 0, thud(0.3, 82 * p, r, 0.046, 1.7, 1.2, 0.016, attack=0.003, tone=0.25)), (-3, 0, sigh), (-10, 0.18 + 0.02 * v, thud(0.16, 104 * p, r, 0.028, 1.4, 1.0, attack=0.010)))


@cue('fray', 2, 0.70, -16, 'cold', -14, 80, drive=2.4)
def fray(v, r):
    """A square of the map giving up, a thread here and a thread there."""
    p, y = (1.0, 0.88)[v], np.zeros(ln(0.7))
    t = np.concatenate([[0], train(0.6, [(0, 16), (0.45, 62), (1, 14)], r, 0.8)[1:]])
    for q in t:
        add(y, q, unit(crack(0.015, r, r.uniform(0.5, 1.1) / p, False)), db(-r.exponential(6.5)) * np.interp(q, [0, 0.3, 0.6], [0.8, 1, 0.45]))
    m = 90
    dust = grains(0.62, np.sort(r.beta(1.8, 2.2, m)) * 0.62, db(r.uniform(-24, 0, m)), 4300 * p * 2 ** r.normal(0, 0.5, m), r, 1.4)
    sag = creak(0.4, [(0, 62), (1, 24)], [(330 * p, 0.03, 0.4), (610 * p, 0.022, 1), (1040 * p, 0.016, 0.7)], r, 0.3, env(0.4, (0, -16), (0.12, 0), (0.39, -36)), 0.5, 0.6)
    return mix(0.70, (0, 0, y), (-13, 0, dust), (-13, 0.12, sag), (-9, 0.41, thud(0.2, 98 * p, r, 0.04, 1.6, 0.9, attack=0.004)))


@cue('inhale', 2, 0.96, -7, 'cold', -14, 80)
def inhale(v, r):
    """A torn edge drawing breath. Everything in it climbs, and it stops dead at the top, which is your cue to be somewhere else."""
    p, d = (1.0, 0.92)[v], 0.95
    e = env(d, (0, -24), (0.05, -13), (0.42, -8.5), (0.72, -3.5), (0.915, 0), (0.948, -36))
    pops = np.zeros(ln(0.96))
    for q in train(d - 0.02, [(0, 14), (0.5, 46), (1, 210)], r, 0.55):
        add(pops, q, unit(crack(0.02, r, r.uniform(0.7, 1.3) / p)), np.interp(q * SR, np.arange(len(e)), e) * db(r.uniform(-8, 0)))
    lungs = air(d, r, ([(0, 260 * p), (0.5, 620 * p), (1, 1650 * p)], 0.5, 1), ([(0, 1500 * p), (1, 5200 * p)], 0.8, 0.34), grit=0.5, gz=120) * e
    groan = creak(d, [(0, 38), (0.6, 84), (1, 190)], [(420 * p, 0.02, 1), (760 * p, 0.016, 0.9), (1380 * p, 0.011, 0.7), (2400 * p, 0.007, 0.4)], r, 0.25, e, 0.45, 0.4)
    return mix(0.96, (0, 0, lungs), (-3, 0, pops), (-5, 0, groan))


@cue('refuse', 2, 0.42, -11, None, -15, 60)
def refuse(v, r):
    """It was not enough. The seam gives, thinks better of it, and takes its thread back: up, a stop, and all the way down again."""
    p = (1.0, 0.9)[v]
    m = [(600 * p, 0.010, 1), (1080 * p, 0.009, 1), (1950 * p, 0.006, 0.8), (3100 * p, 0.004, 0.5)]
    up = creak(0.12, [(0, 70), (1, 200)], m, r, 0.26, env(0.12, (0, -9), (0.11, 0), (0.119, -20)), 0.5, 0.12)
    down = creak(0.24, [(0, 170), (1, 38)], m, r, 0.3, env(0.24, (0, -2), (0.05, -3), (0.238, -34)), 0.5, 0.12)
    line = string(0.27, 148 * p, r, 0.30, 0.2, 0.7, 0.10, 1.62, 0.085, 0.0002)
    return mix(0.42, (-4, 0, up), (0, 0.118, line), (-3, 0.118, thud(0.18, 76 * p, r, 0.032, 1.8, 0.8)), (-6, 0.13, down))


@cue('whip', 2, 0.84, -6, 'warm', -12, 85, drive=2.0)
def whip(v, r):
    """The stitch the whole thing is named after. Over and over the two edges, five times, each higher and quicker than the last; then one good pull."""
    p = (1.0, 1.08)[v]
    y, at = np.zeros(ln(0.84)), 0.0
    for i in range(5):
        z, q = (0.080, 0.070, 0.062, 0.055, 0.049)[i], p * 2 ** ((0, 4, 7, 12, 16)[i] / 12)
        e = env(z, (0, -12), (z * 0.6, -4), (z - 0.004, 0), (z, -34))
        add(y, at, unit(rasp(z, [(0, 520 * q), (1, 1900 * q)], [(0, 1700 * q), (1, 3400 * q)], e, r, 0.14, 0.26, 0.35)), 0.46 + 0.06 * i)
        add(y, at + z * 0.25, unit(string(0.13, 262 * q, r, 0.17, 0.2, 0.5, 0.08)), 0.36 + 0.05 * i)
        add(y, at + z, unit(thud(0.05, 140 * q ** 0.5, r, 0.012, 1.5)), 0.4 + 0.05 * i)
        at += z + 0.012
    add(y, at, unit(both(crack(0.03, r, 1.3 / p, False), crack(0.03, r, 0.9 / p, False), 0.8)), 0.85)
    add(y, at, unit(string(0.36, 131 * p, r, 0.42, 0.05, 0.3, 0.08, 1.35, 0.012, 0.0008)), 0.72)
    add(y, at, unit(thud(0.3, 66 * p, r, 0.06, 2.0, 0.8, 0.013, 1.6)), 0.95)
    return add(y, at + 0.03, unit(settle(0.3, r, 1050, 0)), 0.14)


# ---------------------------------------------------------------- voices


def voice(who, d, wet=-22):
    def reg(fn):
        cue(f'talk.{who}', 6, d, -22, None, wet, 30, drive=2.0)(lambda v, r: fn(2 ** ((-4, 1, -2, 3, 0, 5)[v] / 12) * r.uniform(0.985, 1.015), r, v))
        return fn
    return reg


@voice('pocket', 0.062)
def t_pocket(p, r, v):
    """Soft felt taps, with a fingertip on the front of each: she says little, and it has to be heard."""
    return mix(0.062, (0, 0, ring(0.058, [(610 * p, 0.042, 1), (1235 * p, 0.027, 0.6), (1980 * p, 0.018, 0.5)], 1.0, r)), (-10, 0, thud(0.05, 185 * p, r, 0.009, 1.3, 0.8)), (-5, 0, pat(0.03, r, 2300 * p, 0.7, 0.0042)))


@voice('pomfret', 0.086)
def t_pomfret(p, r, v):
    """Plump, low, squashy: a thumb in a tomato."""
    t = np.arange(ln(0.082)) / SR
    f = 215 * p * (1 + 0.5 * np.exp(-t / 0.007) + (0.32 if v % 2 else -0.16) * np.sin(np.pi * np.minimum(1, t / 0.06)))
    y = squash(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / 0.004) * np.exp(-t / 0.020), 3.2)
    sq = air(0.082, r, ([(0, 1050 * p), (0.4, 620 * p), (1, 1200 * p)], 0.35, 1), (2100 * p, 0.4, 0.25), grit=0.5) * env(0.082, (0, -8), (0.01, 0), (0.04, -12), (0.08, -40))
    return mix(0.086, (0, 0, y), (-4, 0, sq))


@voice('agnes', 0.055)
def t_agnes(p, r, v):
    """Dented metal."""
    return mix(0.055, (0, 0, thimble(0.05, r, 2150 * p, 0.09, 0.036, 0.055)), (-5, 0, ring(0.04, [(780 * p, 0.022, 1), (1290 * p, 0.016, 0.6)], 0.3, r)), (-10, 0.009, thimble(0.03, r, 2500 * p, 0.12, 0.02, 0.05)))


@voice('reel', 0.072)
def t_reel(p, r, v):
    """Hollow wood, taking its time."""
    knock_ = ring(0.068, body(655 * p, BLOCK, (0.030, 0.020, 0.013, 0.009), (1, 0.9, 0.6, 0.35)), 0.26, r, 0.03)
    bore = air(0.068, r, (1650 * p, 0.16, 1)) * np.exp(-np.arange(ln(0.068)) / SR / 0.010)
    return mix(0.072, (0, 0, knock_), (-2, 0, bite(0.04, r, 1500 * p, 1.1, -15)), (-7, 0, bore), (-10, 0, thud(0.04, 170, r, 0.008, 1.3, 0.9)))


@voice('inch', 0.070)
def t_inch(p, r, v):
    """Spring steel, flicked off the edge of a table: it overstates everything."""
    t = np.arange(ln(0.066)) / SR
    slap = 0.45 + 0.55 * np.clip(np.sin(2 * np.pi * 232 * p * t + 0.6), 0, 1)
    blade = ring(0.066, [(1470 * p, 0.050, 0.9), (1470 * p * 2.80, 0.036, 1), (1470 * p * 5.48, 0.020, 0.6)], 0.05, r, 0.006)
    return mix(0.070, (0, 0, blade * slap), (-3, 0, bite(0.03, r, 4600 * p, 0.9)), (-9, 0, ring(0.05, [(232 * p, 0.04, 1), (700 * p, 0.02, 0.6)], 0.5, r)))


@voice('tin', 0.084)
def t_tin(p, r, v):
    """All of them at once, as usual."""
    y, at = np.zeros(ln(0.084)), 0.0
    for i in range(5):
        add(y, at, unit(button(0.045, r, 2100 * p * r.uniform(0.7, 1.6), 0.1, 1.3)), (1, 0.65, 0.85, 0.5, 0.3)[i])
        at += r.uniform(0.005, 0.014)
    return y + 0.35 * unit(ring(0.084, [(1080 * p, 0.035, 1), (1890 * p, 0.028, 0.8), (3140 * p, 0.02, 0.6)], 0, r, x=y))


@voice('unwin', 0.056)
def t_unwin(p, r, v):
    """A very small, very polite piece of steel."""
    return mix(0.056, (0, 0, ring(0.054, body(3350 * p, (1, 2.756), (0.045, 0.022), (1, 0.28)), 0.14, r, 0.002)), (-15, 0, ring(0.03, [(1220 * p, 0.018, 1)], 0.4, r)))


@voice('wick', 0.064)
def t_wick(p, r, v):
    """Paper, breathless."""
    d = 0.062
    e = env(d, (0, -5), (0.004, 0), (0.016 + 0.003 * (v % 3), -7), (0.028 + 0.004 * (v % 2), -1), (0.046, -12), (d - 0.001, -40))
    crisp = air(d, r, (4300 * p, 0.8, 1), (1800 * p, 0.7, 0.8), grit=0.95, gz=420) * e
    return mix(0.064, (0, 0, crisp), (-8, 0, bite(0.03, r, 3000 * p, 1.2, -12)))


# ---------------------------------------------------------------- the house


def wrap(d, x):
    """Fold whatever runs past the end back onto the beginning: a loop with no seam in it."""
    n = ln(d)
    y = x[:n].copy()
    for a in range(n, len(x), n):
        q = x[a:a + n]
        y[:len(q)] += q
    return y


@cue('purr', 1, 2.50, -20, None, None, loop=True)
def purr(v, r):
    """Herringbone. In for a second and a bit, out for a second and a bit, from a chest the size of a sofa. Each throb is the
    throat closing and opening, twenty-odd times a second: a soft knock at 110-240 Hz with a five-millisecond puff on the
    front of it. The breath in between never stops, and that is what makes it a cat and not a motor."""
    d, x = CUES['purr']['d'] - 0.04, np.zeros(ln(3.0))
    for at, z, f0, f1, g, op in ((0.050, 1.10, 23.5, 25.5, 1.0, 1.0), (1.225, 1.13, 21.0, 19.6, 0.84, 0.82)):
        n = ln(z + 0.12)
        k, puffs = np.zeros(n), np.zeros(n)
        for i, q in enumerate(train(z, [(0, f0), (0.5, f1), (1, f0 * 0.96)], r, 0.04)):
            a = np.sin(np.pi * min(1, max(0, q / z * 0.93 + 0.035))) ** 0.6 * r.uniform(0.82, 1.1) * (1, 0.86)[i % 2]
            add(k, q, np.hanning(ln(0.0032)), a)
            add(k, q + r.uniform(0.0075, 0.0105), np.hanning(ln(0.004)), -0.42 * a)
            add(puffs, q, np.exp(-np.arange(ln(0.02)) / SR / 0.0042) * np.minimum(1, np.arange(ln(0.02)) / SR / 0.0012), a * r.uniform(0.6, 1.2))
        chest = ring(z + 0.12, [(74, 0.075, 0.5), (112, 0.080, 0.9), (172, 0.075, 1.0), (238, 0.055, 0.7), (385 * op, 0.025, 0.25)], 0, r, 0.0, x=k)
        puffy = air(z + 0.12, r, (430 * op, 0.6, 1), (1000 * op, 0.6, 0.35), (2300 * op, 0.6, 0.12)) * puffs
        slow = np.sin(np.pi * np.linspace(0, 1, n)) ** 0.7
        breath = air(z + 0.12, r, (520 * op, 0.8, 1), (1700 * op, 0.8, 0.8), (4200 * op, 0.8, 0.45), grit=0.15, gz=60) * slow
        add(x, at, unit(chest) + 0.20 * unit(puffy) + 0.055 * unit(breath), g)
    return wrap(d, squash(unit(x), 1.1))


@cue('rain', 1, 6.00, -26, None, None, loop=True)
def rain(v, r):
    """Rain on somebody else's window: a soft roar out in the street, a patter on the sill, and now and then a drop that
    finds the glass."""
    d = CUES['rain']['d'] - 0.04
    k = ln(0.6)
    w = np.linspace(0, 1, k)
    far = air(d + 0.6, r, (330, 0.8, 1), (1100, 0.8, 0.8), (3000, 0.8, 0.42), grit=0.2, gz=7)
    far = np.concatenate([far[:k] * np.sin(w * np.pi / 2) + far[ln(d):ln(d) + k] * np.cos(w * np.pi / 2), far[k:ln(d)]])
    n = 1100
    patter = wrap(d, grains(d + 0.1, r.uniform(0, d, n), db(-r.exponential(7, n)), 2100 * 2 ** r.normal(0, 0.6, n), r, 2.2))
    glass = np.zeros(ln(d + 0.2))
    gust = np.sort(r.uniform(0, d, 9))
    for _ in range(120):
        at = r.uniform(0, d) if r.uniform() < 0.5 else (r.choice(gust) + r.normal(0, 0.10)) % d
        f = 1500 * 2 ** r.normal(0, 0.45)
        drop = both(ring(0.07, [(f, 0.018, 1), (f * 1.9, 0.012, 0.7), (f * 3.1, 0.008, 0.4), (290, 0.03, 0.5)], 0.3, r, 0.03), bite(0.03, r, f * 1.6, 1.0, -16), 0.6)
        add(glass, at, unit(drop), db(-r.exponential(5.5)))
    y = unit(far) * 0.42 + unit(patter) * 0.40 + unit(wrap(d, glass)) * 0.62
    return lp(np.tile(y, 2), 5200, 1)[ln(d):]


@cue('clock', 2, 0.10, -28, None, -14, 60)
def clock(v, r):
    """Tick. Tock. An escapement is three little sounds in a wooden box."""
    p = (1.0, 0.79)[v]
    y = np.zeros(ln(0.1))
    for at, g in ((0, 1.0), (0.0052, 0.45), (0.0135, 0.7)):
        add(y, at, unit(ring(0.05, [(2050 * p, 0.016, 1), (3350 * p, 0.012, 0.7), (5600 * p, 0.007, 0.4)], 0.09, r, 0.02)), g)
    x = np.zeros(ln(0.1))
    x[0], x[ln(0.0135)] = 1, 0.7
    return y + 0.8 * unit(ring(0.1, [(420 * p, 0.045, 0.6), (640 * p, 0.04, 1), (1130 * p, 0.025, 0.5)], 0, r, x=np.convolve(x, np.hanning(40))[:len(x)]))


@cue('phone', 1, 2.20, -14, 'note', None)
def phone(v, r):
    """Ring-ring, at the end of a hallway. Two brass gongs, F sharp and A, so that when it finally comes it is already in the
    key of the lullaby's last bar. A clapper, a wooden box round it, and somebody's coats on the wall."""
    d = 2.2
    beats = []
    for a, b in ((0, 0.42), (0.61, 1.03)):
        t = np.arange(a, b, 0.0202)
        beats += [(max(0, q + r.normal(0, 0.0006)), (2.1, 1.9)[i] if i < 2 else 1.0) for i, q in enumerate(t)]
    y, clap = np.zeros(ln(d)), np.zeros(ln(d))
    for g, f in enumerate((1479.98, 1760.0)):
        x = np.zeros(ln(d))
        for i, (q, a) in enumerate(beats):
            if i % 2 == g:
                x[ln(q)] += a * r.uniform(0.85, 1.12)
                add(clap, q, unit(bite(0.03, r, 2600, 1.3, -16)), a * r.uniform(0.7, 1.1))
        c = np.hanning(8)
        x = np.convolve(x, c / c.sum())[:len(x)]
        m = []
        for k, t60, lv in zip(BELL, (1.35, 1.25, 1.0, 0.6, 0.35), (1, 1.0, 0.8, 0.5, 0.3)):
            m += [(f * k, t60, lv), (f * k * 1.0023, t60 * 0.9, lv * 0.6)]
        y += ring(d, m, 0, r, 0.0003, x=x) * (1, 0.9)[g]
        y += ring(d, [(330, 0.045, 0.8), (545, 0.04, 0.9), (820, 0.03, 0.5), (1180, 0.02, 0.4)], 0, r, x=x) * 0.7
    y = unit(y) + 0.10 * unit(clap)
    n = ln(0.95)
    t = np.arange(n) / SR
    h = sum(unit(bp(r.standard_normal(n), lo, hi)) * np.exp(-6.9 * t / q) * g for lo, hi, q, g in ((180, 500, 0.75, 0.5), (500, 1600, 0.8, 0.8), (1600, 4200, 0.62, 0.8), (4200, 9000, 0.36, 0.45)))
    h *= 1 - np.exp(-t / 0.012)
    for q, g in ((0.0061, 1), (0.0098, -0.8), (0.0152, 0.75), (0.0213, 0.6), (0.0304, -0.5), (0.0411, 0.42)):
        h[ln(q)] += g * 9
    wet = fftconvolve(y, h / np.sqrt(np.sum(h ** 2)))[:len(y)]
    return lp(unit(y) * 0.66 + unit(wet) * 0.42, 8200, 1) * env(d, (0, 0), (1.5, 0), (2.19, -30))


def pawl(r, a=1.0):
    """One tooth of the dial going past its catch."""
    return unit(both(ring(0.02, [(1500, 0.008, 1), (2700, 0.007, 1), (4400, 0.005, 0.6)], 0.09, r, 0.04), bite(0.012, r, 3000, 0.9), 0.8)) * a


def pulse(r):
    """The contact opening and closing again: the part of a telephone that counts. A dry double tick, never quite the same one."""
    q = r.uniform(0.93, 1.07)
    y = np.zeros(ln(0.07))
    add(y, 0, unit(both(ring(0.04, [(760 * q, 0.011, 0.9), (1290 * q, 0.010, 1), (2210 * q, 0.008, 0.9), (3700 * q, 0.005, 0.5)], 0.09, r, 0.05), bite(0.03, r, 2400 * q, 1.2, -17), 1.0)))
    return add(y, 0.031 + r.uniform(-0.002, 0.002), unit(both(ring(0.03, [(1650 * q, 0.008, 1), (2900 * q, 0.006, 0.8)], 0.07, r, 0.05), bite(0.02, r, 3300 * q, 1.0, -18), 1.1)), 0.42)


def backstop(r):
    """The wheel fetching up against its stop, inside a heavy black case."""
    return unit(mix(0.09, (0, 0, ring(0.08, [(740, 0.028, 1), (1480, 0.022, 0.9), (2600, 0.016, 0.7), (3900, 0.010, 0.4)], 0.14, r)), (-3, 0, bite(0.03, r, 2600, 1.0)), (-5, 0, thud(0.06, 170, r, 0.010, 1.4, 0.8))))


def governor(d, r):
    """The little spinning brake that holds the wheel to its speed on the way home."""
    t = np.arange(ln(d)) / SR
    return unit(air(d, r, (980, 0.5, 1), (2300, 0.6, 0.5), (240, 0.4, 0.4), grit=0.35, gz=126) * (0.6 + 0.4 * np.sin(2 * np.pi * 63 * t) ** 2) * env(d, (0, -14), (0.025, 0), (d - 0.03, -1), (d - 0.002, -30)))


@cue('dial', 1, 1.40, -18, None, -15, 70, drive=2.0)
def dial(v, r):
    """A finger all the way round to the stop, and the long clicking journey back. It is a nought, or possibly a nine."""
    y = np.zeros(ln(1.4))
    z = 0.38
    u = np.linspace(0, 1, 27)
    for i, q in enumerate(z * (u ** 0.85) * 0.97):
        add(y, q, pawl(r, 0.17 * np.interp(u[i], [0, 0.15, 0.8, 1], [0.35, 0.8, 1, 0.8]) * r.uniform(0.75, 1.1)))
    add(y, 0, unit(air(z, r, ([(0, 700), (1, 1200)], 0.8, 1), grit=0.5, gz=90) * env(z, (0, -8), (0.06, 0), (z - 0.03, -2), (z - 0.002, -30))), 0.07)
    add(y, z, backstop(r), 0.62)
    a, w, n = 0.44, 0.835, 9
    add(y, a, governor(w, r), 0.095)
    for i in range(n):
        add(y, a + 0.022 + i * (w - 0.055) / n, pulse(r), 0.58 * r.uniform(0.9, 1.08))
    add(y, a + w, backstop(r))
    return add(y, a + w + 0.034, backstop(r), 0.18)


@cue('dial.wind', 2, 0.34, -21, None, -16, 60, drive=2.0)
def dial_wind(v, r):
    """The finger taking the wheel round. Slower means lower, so the game can play it at the speed of the hand."""
    y, z = np.zeros(ln(0.34)), 0.31
    u = np.linspace(0, 1, 19 + v)
    for i, q in enumerate(z * (0.12 * u + 0.88 * u ** 0.9)):
        add(y, q, pawl(r, np.interp(u[i], [0, 0.12, 0.8, 1], [1.0, 0.75, 0.85, 0.5]) * r.uniform(0.75, 1.1)))
    return add(y, 0, unit(air(z, r, ([(0, 750), (1, 1350)], 0.8, 1), grit=0.5, gz=90) * env(z, (0, -6), (0.05, 0), (z - 0.05, -3), (z - 0.002, -30))), 0.4)


def back(n, r):
    """And let go. It counts out loud on the way home - n clicks for n, ten for a nought - and in ending.ts the wheel takes
    0.361 s for a one and 0.0705 s more for every number after it."""
    w = 0.361 + 0.0705 * (n - 1)
    y = np.zeros(ln(w + 0.075))
    add(y, 0, backstop(r), 0.62)
    add(y, 0.02, governor(w - 0.02, r), 0.095)
    for i in range(n):
        add(y, 0.085 + 0.0705 * i, pulse(r), 0.6 * r.uniform(0.9, 1.08))
    add(y, w, backstop(r))
    return add(y, w + 0.034, backstop(r), 0.16)


for _n in (1, 2, 3, 4, 6, 7, 9, 10):   # the figures in Linnet's number; there is no five and no eight in it
    cue(f'dial.{_n % 10}', 1, round(0.361 + 0.0705 * (_n - 1) + 0.07, 3), -18, None, -15, 70, drive=2.0)(lambda v, r, n=_n: back(n, r))


@cue('cradle', 2, 0.32, -17, None, -14, 75, drive=1.4)
def cradle(v, r):
    """The receiver leaving its rest: heavier than it was. A soft knock of the case, the two prongs coming up, and, if the house
    is quiet, the bells inside just remembering what they are for."""
    p = (1.0, 0.94)[v]
    y = mix(0.32, (0, 0, thud(0.10, 132 * p, r, 0.016, 1.5, 1.0, tone=0.25)), (0, 0, ring(0.09, [(335 * p, 0.022, 0.9), (610 * p, 0.020, 1), (1090 * p, 0.014, 0.8), (1930 * p, 0.009, 0.5)], 0.6, r, 0.03)), (-6, 0, bite(0.04, r, 1500 * p, 1.2, -16)),
            (-10, 0.006, air(0.16, r, ([(0, 800), (1, 1500)], 0.8, 1), grit=0.8, gz=110) * env(0.16, (0, -8), (0.04, 0), (0.158, -34))))
    for at, f, g in ((0.055 + 0.01 * v, 1.0, 0.5), (0.077 + 0.006 * v, 1.1, 0.34)):
        add(y, at, unit(both(ring(0.05, [(1180 * p * f, 0.011, 1), (2300 * p * f, 0.009, 0.8), (3900 * p * f, 0.006, 0.4)], 0.16, r, 0.05), bite(0.03, r, 2100 * p, 1.1), 0.9)), g)
    return add(y, 0.055, unit(ring(0.26, [(1479.98, 0.8, 1), (1760.0, 0.8, 0.8), (3803, 0.5, 0.4)], 0.3, r, 0.0003, scatter=0.3)), 0.012)


# ---------------------------------------------------------------- notes, played by the band


def band(notes, seconds, inst, gain=0.0, cc=None):
    """A few notes from the sampled orchestra (lib.py), dry, mono, at our rate. notes: (beat, beats, pitch, velocity) at 60 bpm."""
    sys.path.insert(0, HERE)
    import lib
    t = lib.Track(inst, human=0, vel_human=0)
    for a, dur, p, vel in notes:
        t.note(a, dur, p, vel)
    if cc:
        for a, val in cc:
            t.cc.append((a, 11, int(val)))
    x = lib._render(lib._midi(t, [(0, 60)], 1, seconds)).astype(float).mean(axis=1) * db(gain + min(20, lib.REF - lib.CALIB.get(inst, lib.REF)))
    return resample_poly(x, 640, 441)[:ln(seconds)]


def tune(x, want):
    """Samples are a few cents out; a note the game is going to transpose has no business being. A section is several players a
    little apart, so what gets tuned is the middle of them, not whoever is loudest. Twice, because the first go moves the window."""
    for _ in range(3):
        a = x[ln(0.01):ln(0.01) + ln(0.40)]
        P = np.abs(np.fft.rfft(a * np.hanning(len(a)), 1 << 20)) ** 2
        f = np.fft.rfftfreq(1 << 20, 1 / SR)
        m = (f > want * 0.975) & (f < want * 1.025)
        k = np.sum(f[m] * P[m]) / np.sum(P[m]) / want
        x = np.interp(np.arange(0, len(x) - 2, 1 / k), np.arange(len(x)), x)
    return x


def trim(x, th=0.03, lead=0.0008):
    return x[max(0, int(np.argmax(np.abs(x) > th * np.abs(x).max())) - ln(lead)):]


def note(midi, r, box=0.13, d=1.2, finger=-9):
    """One plucked note, exactly in tune. The sampled cellos give it a body; a section never lands together, so the first thirty
    milliseconds are pulled up to meet the finger, which is one modelled string underneath; the music box agrees, softly."""
    want = 440 * 2 ** ((midi - 69) / 12)
    s = tune(trim(band([(0.2, 1.5, midi, 100)], 3.0, 'cpizz')), want)[:ln(d)]
    k = np.hanning(ln(0.010))
    had = np.sqrt(np.convolve(s ** 2, k / k.sum(), 'same'))
    t = np.arange(len(s)) / SR
    s = s * (1 + (np.clip(had.max() / (had + 0.05 * had.max()), 1, 4) - 1) * np.exp(-(t / 0.026) ** 2)) * np.minimum(1, t / 0.0012)
    up = midi + (24 if midi < 55 else 12 if midi < 70 else 0)
    m = tune(trim(band([(0.2, 1.5, up, 80)], 3.0, 'musicbox')), want * 2 ** ((up - midi) / 12))[:ln(d)]
    f = string(min(d, 0.9), want, r, 0.62, 0.14, 0.85, 0.24, 1.004, 0.012, 0.00004)
    y = mix(d, (0, 0, s), (finger, 0, f), (db_(box), 0, m * env(len(m) / SR, (0, 0), (0.25, -5), (len(m) / SR - 0.001, -24))), (-15, 0, pat(0.02, r, 2600, 0.8, 0.0022)))
    return y * env(d, (0, 0), (d * 0.6, 0), (d - 0.001, -28))


for _k, _m, _box, _finger in (('c3', 48, 0.12, -9), ('c4', 60, 0.12, -8), ('c5', 72, 0.12, -10), ('c6', 84, 0.10, -20)):
    cue(f'pluck.{_k}', 1, 1.20, -10, 'note', -20, 70)(lambda v, r, m=_m, b=_box, f=_finger: lp(note(m, r, b, 1.2, f), 9000))


@cue('matched', 2, 0.60, -14, 'note', -16, 80)
def matched(v, r):
    """Two squares of the same cloth meeting. They knew each other at once."""
    a, b, k = ((62, 69, 0.118), (57, 62, 0.128))[v]
    y = np.zeros(ln(0.6))
    for m, at, g in ((a, 0, 0.8), (b, k, 1.0)):
        add(y, at, unit(note(m, r, 0.10, 0.5)), g)
        add(y, at, unit(thud(0.08, 130, r, 0.018, 1.5, 0.8)), 0.26 * g)
        add(y, at, unit(pat(0.05, r, 1300, 0.7, 0.006)), 0.12 * g)
    return y * env(0.6, (0, 0), (0.35, 0), (0.6, -22))


@cue('swell', 1, 1.60, -14, 'note', -20, 80)
def swell(v, r):
    """Strings, from nowhere, in C, and away again."""
    y = np.zeros(ln(1.6))
    cc = [(0.1 + 0.02 * i, 34 + 86 * np.sin(np.pi / 2 * min(1, i / 46)) ** 1.5) for i in range(60)]
    for inst, ps, g in (('cslow', (48, 55), 1.0), ('vaslow', (64, 67), 0.8), ('vslow', (72, 76), 0.6)):
        x = band([(0.1, 1.9, m, 84) for m in ps], 3.0, inst, cc=cc)
        x = x[int(np.argmax(np.abs(x) > 0.012 * np.abs(x).max())):]
        add(y, 0, unit(x[:ln(1.6)]), g)
    return y * env(1.6, (0, -9), (0.25, -6), (0.6, -3), (0.95, 0), (1.2, -5), (1.59, -44))


# ------------------------------------------------------------------------------------------------ mastering


def seed(s):
    h = 2166136261
    for c in s.encode():
        h = ((h ^ c) * 16777619) & 0xFFFFFFFF
    return h


def loud(x, sr=OUT):
    """How loud a short thing seems: K-weighted, over the loudest eighth of a second."""
    f = lambda q, k, o: sosfilt(butter(o, q / (sr / 2), k, output='sos'), x)
    y = f(70, 'high', 2)
    y = y + 0.58 * sosfilt(butter(1, 1500 / (sr / 2), 'high', output='sos'), y)
    w = max(1, int(sr * 0.125))
    e = np.convolve(np.pad(y ** 2, (0, w)), np.ones(w) / w)[:len(y) + w]
    return 10 * np.log10(e.max() + 1e-12)


def make(name, v):
    """One variant, dressed and at the file's rate, but not yet at its level."""
    c = CUES[name]
    r = np.random.default_rng(seed(f'{name}/{v}'))
    x = c['fn'](v, r)
    if c['wet'] is not None:
        x = room(x, r, c['ms'], c['wet'])
    n = int(round(c['d'] * OUT))
    if c['loop']:
        # audio.ts loops from start + 20 ms to end - 20 ms. So: one period of that length, begun where it is quietest, with
        # 20 ms of itself rolled over at either end, and the fades out there where the loop never goes.
        y = resample_poly(np.tile(hp(np.tile(x, 2), 32)[len(x):], 3), 1, 2)
        k, roll_ = n - 1280, 640
        y = y[k:2 * k]
        q = np.convolve(np.tile(np.abs(y), 2), np.ones(960) / 960, 'same')[:k]
        y = np.roll(y, -int(np.argmin(q)))
        y = np.concatenate([y[-roll_:], y, y[:roll_]])
        y[:160] *= np.sin(np.linspace(0, np.pi / 2, 160)) ** 2
        y[-160:] *= np.cos(np.linspace(0, np.pi / 2, 160)) ** 2
        return y
    if c['tone'] == 'warm':
        x = shelf(shelf(eq(x, 350, -4.5), 170, 1.5, False), 7000, -3)
    elif c['tone'] == 'cold':
        x = shelf(shelf(hp(eq(x, 330, -5), 260, 1), 420, -5, False), 6500, 1.5)
    elif c['tone'] is None and not name.startswith('talk') and name not in ('phone', 'dial', 'low'):
        x = eq(x, 350, -3.5)
    x = hp(x, 32)
    if c['tone'] != 'note':
        x = hp(squash(x / np.abs(x).max(), c['drive']), 24)
    x = np.concatenate([np.zeros(ln(0.004)), x, np.zeros(ln(0.05))])
    y = resample_poly(x, 1, 2)
    # start one millisecond before it is audible, never more
    on = int(np.argmax(np.abs(y) > np.abs(y).max() * db(-26 if name != 'swell' else -40)))
    a = max(0, on - 32)
    y = y[a:a + n]
    y = np.pad(y, (0, n - len(y)))
    i, o = 24, 160 if c['d'] > 0.09 else 96
    y[:i] *= np.sin(np.linspace(0, np.pi / 2, i)) ** 2
    y[-o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2
    return y


def ear(x):
    """How loud it seems next to its peak: A-weighted energy of the loudest eighth of a second, in dB."""
    F = np.fft.rfft(x, 1 << 16) if len(x) < 1 << 16 else np.fft.rfft(x)
    f = np.maximum(np.fft.rfftfreq(max(len(x), 1 << 16), 1 / OUT), 1)
    a = 12194 ** 2 * f ** 4 / ((f ** 2 + 20.6 ** 2) * np.sqrt((f ** 2 + 107.7 ** 2) * (f ** 2 + 737.9 ** 2)) * (f ** 2 + 12194 ** 2)) * 1.26
    y = np.fft.irfft(F * a)[:len(x)]
    w = OUT // 8
    return 10 * np.log10(np.convolve(np.pad(y ** 2, (0, w)), np.ones(w) / w).max() + 1e-12) - 20 * np.log10(np.abs(x).max())


TYPICAL = -16.3   # the median of ear() over the whole sheet


def level(xs, peak, stray=2.0):
    """Variants should be equally loud, not equally tall: even them out and tame the spikes. Then set the group on its mark.
    The sheet gives peaks, but a hiss and a click with the same peak are worlds apart, so a cue may stray up to two dB from its
    mark if that is what it takes for the louder thing on the sheet to be the louder thing in the ear."""
    l = np.array([loud(x) for x in xs])
    xs = [x * db(np.median(l) - q) for x, q in zip(xs, l)]
    top = np.median([np.abs(x).max() for x in xs]) * db(1.0)
    xs = [x if np.abs(x).max() <= top else np.where(np.abs(x) > top * 0.7, np.sign(x) * top * (0.7 + 0.3 * np.tanh((np.abs(x) / top - 0.7) / 0.3)), x) for x in xs]
    fix = np.clip(0.5 * (TYPICAL - np.median([ear(x) for x in xs])), -stray, stray) if stray else 0
    g = db(peak + fix) / max(np.abs(x).max() for x in xs)
    return [x * g for x in xs]


# ------------------------------------------------------------------------------------------------ packing


def wav(path, x):
    data = (np.clip(x, -1, 1) * 32767).round().astype('<i2').tobytes()
    with open(path, 'wb') as f:
        f.write(b'RIFF' + struct.pack('<I', 36 + len(data)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, OUT, OUT * 2, 2, 16) + b'data' + struct.pack('<I', len(data)) + data)


def sheet():
    """The cue sheet is the authority: id -> (variants, seconds, peak)."""
    out = {}
    for line in open(os.path.join(ROOT, 'docs', 'SFX.md')):
        c = [q.strip() for q in line.strip().strip('|').split('|')]
        if len(c) >= 5 and c[1].isdigit() and int(c[1]):
            for i in c[0].split():
                ids = [f'talk.{w}' for w in re.findall(r'(\w+) \(', c[4])] if i.startswith('talk') else [] if i.startswith('<') else [i]
                for q in ids:
                    out[q] = (int(c[1]), None if q.startswith('talk') else float(c[2]), float(c[3]))
    return out


def build(names=None):
    """Sheet order first, then whatever the game has asked for since. One at a time; it takes about half a minute."""
    out = {}
    for k in names or dict.fromkeys(list(sheet()) + list(CUES)):
        c = CUES[k]
        out[k] = level([make(k, v) for v in range(c['n'])], c['peak'], 0 if c['tone'] == 'note' or c['loop'] else 2.0)
    return out


MARK = 0.1   # one tick here, and nothing else for a quarter of a second: audio.ts finds it again and so knows what the encoder added in front


def pack(sounds):
    """One long strip, 40 ms of nothing between things."""
    gap = np.zeros(int(0.04 * OUT))
    head = np.zeros(int(0.3 * OUT))
    head[int(MARK * OUT)] = 0.9
    parts, idx, at = [head], {}, len(head)
    for k, xs in sounds.items():
        for x in xs:
            idx.setdefault(k, []).append([round(at / OUT, 6), round(len(x) / OUT, 6)])
            parts += [x, gap]
            at += len(x) + len(gap)
    return np.concatenate(parts), idx


def check(wavfile, index):
    """Read the delivered files back and hold every sound to the sheet: present, counted, on time, clean at both ends, at its
    level, with silence either side, and loops that really loop where audio.ts loops them."""
    raw = open(wavfile, 'rb').read()
    fmt, ch, sr, _, _, bits = struct.unpack('<HHIIHH', raw[20:36])
    x = np.frombuffer(raw[44:], '<i2').astype(float) / 32767
    idx, want, bad = json.load(open(index)), sheet(), []
    say = lambda k, m: bad.append(f'{k}: {m}')
    if (fmt, ch, sr, bits) != (1, 1, OUT, 16):
        say('file', f'format {fmt} {ch}ch {sr}Hz {bits}bit')
    if len(raw) >= 9_000_000:
        say('file', f'{len(raw)} bytes')
    for k, (n, d, _) in want.items():
        if len(idx.get(k, [])) != n:
            say(k, f'{len(idx.get(k, []))} variants, sheet says {n}')
        elif d and abs(idx[k][0][1] - d) > 0.002:
            say(k, f'{idx[k][0][1]} s, sheet says {d}')
    end = 0.0
    for k, vs in idx.items():
        pk = []
        for v, (a, d) in enumerate(vs):
            if a - end < 0.0399:
                say(k, f'only {1000 * (a - end):.0f} ms after the sound before it')
            if end > 0 and np.abs(x[int(round(end * OUT)):int(round(a * OUT))]).max() > 0:
                say(k, 'gap before it is not silent')
            end = a + d
            y = x[int(round(a * OUT)):int(round((a + d) * OUT))]
            top = np.abs(y).max()
            pk.append(20 * np.log10(top))
            on = np.argmax(np.abs(y) > top * db(-26 if k != 'swell' else -40)) / OUT * 1000
            if on > 2 and not CUES[k]['loop']:
                say(k, f'variant {v} starts {on:.1f} ms late')
            if abs(y.mean()) > 2e-4:
                say(k, f'DC {y.mean():.1e}')
            if max(abs(y[0]), abs(y[-1])) > 1e-4 or np.abs(np.diff(y[-6:])).max() > 0.002:
                say(k, f'variant {v} does not close cleanly')
            if CUES[k]['loop']:
                r_ = int(0.02 * OUT)
                a_, b_ = y[r_ - 160:r_ + 160], y[len(y) - r_ - 160:len(y) - r_ + 160]
                if np.abs(a_ - b_).max() > 2e-3 * max(1, top * 20):
                    say(k, f'loop seam differs by {np.abs(a_ - b_).max():.4f}')
        p = want[k][2] if k in want else CUES[k]['peak']
        if not p - 2.3 <= max(pk) <= p + 2.3:
            say(k, f'peak {max(pk):.1f} dB, sheet says {p}')
    print(f'{len(idx)} ids, {sum(map(len, idx.values()))} sounds, {len(x) / OUT:.1f} s, {len(raw) / 1e6:.2f} MB, peak {20 * np.log10(np.abs(x).max()):.1f} dB')
    print('\n'.join('  FAIL ' + b for b in bad) or '  every sound is present, on time, clean and at its level')
    return not bad


def deliver(wavfile, index, mp3):
    """A quarter of the size, so that the first lunge anybody makes can be heard. Reads it back the way audio.ts will: finds the tick, and
    then every sound has to be where it should be and close to what it was."""
    if not os.path.exists(mp3) or os.path.getmtime(mp3) < os.path.getmtime(wavfile):
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wavfile, '-c:a', 'libmp3lame', '-b:a', '128k', '-ac', '1', '-ar', str(OUT), '-cutoff', '15500', mp3], check=True)
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', mp3, '-f', 's16le', '-ac', '1', '-ar', str(OUT), '-'], check=True, capture_output=True).stdout
    x, w = np.frombuffer(raw, '<i2').astype(float), np.frombuffer(open(wavfile, 'rb').read()[44:], '<i2').astype(float)
    off = int(np.argmax(np.abs(x[:int(0.28 * OUT)]))) - int(MARK * OUT)
    bad = []
    for k, vs in json.load(open(index)).items():
        s = n = 0.0
        for a, d in vs:
            i, j = round(a * OUT), round((a + d) * OUT)
            s, n = s + np.sum(w[i:j] ** 2), n + np.sum((x[i + off:j + off] - w[i:j]) ** 2)
        if 10 * np.log10(s / (n + 1e-9)) < 9:
            bad.append(f'{k}: {10 * np.log10(s / (n + 1e-9)):.1f} dB of it left')
    print(f'{os.path.basename(mp3)}: {os.path.getsize(mp3) / 1e6:.2f} MB, begins {off} samples late')
    print('\n'.join('  FAIL ' + b for b in bad) or '  everything survived the packing')
    return not bad


if __name__ == '__main__':
    WAV, IDX, MP3 = (os.path.join(ROOT, *f) for f in (('tools', 'music', 'out', 'sfx.wav'), ('assets', 'audio', 'sfx.json'), ('assets', 'audio', 'sfx.mp3')))
    if '--check' not in sys.argv:
        x, idx = pack(build())
        os.makedirs(os.path.dirname(WAV), exist_ok=True)
        wav(WAV, x)
        with open(IDX, 'w') as f:
            f.write('{\n' + ',\n'.join(f'{json.dumps(k)}: {json.dumps(q)}' for k, q in idx.items()) + '\n}\n')
    sys.exit(0 if check(WAV, IDX) and deliver(WAV, IDX, MP3) else 1)
