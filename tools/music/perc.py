"""The haberdashery kit: percussion made of sewing. Synthesised, mono in / stereo out, with round-robin
variations so repeats never machine-gun (except the sewing machine, which should)."""
import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100


def _bp(x, lo, hi, o=2):
    return sosfilt(butter(o, [lo / (SR / 2), min(hi, SR * 0.49) / (SR / 2)], 'band', output='sos'), x)


def _lp(x, f, o=2):
    return sosfilt(butter(o, f / (SR / 2), 'low', output='sos'), x)


def _hp(x, f, o=2):
    return sosfilt(butter(o, f / (SR / 2), 'high', output='sos'), x)


def _t(d):
    return np.arange(int(SR * d)) / SR


def _env(t, a, d):
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d)


def _modes(t, fs, ds, gs, rng, det=0.004):
    y = np.zeros_like(t)
    for f, d, g in zip(fs, ds, gs):
        y += g * np.sin(2 * np.pi * f * (1 + rng.normal(0, det)) * t + rng.uniform(0, 6.28)) * np.exp(-t / d)
    return y


def snip(rng, close=True):
    """Scissors: a slide of steel, then the shut."""
    t = _t(0.16)
    slide = _bp(rng.standard_normal(len(t)), 3800, 10500) * np.exp(-((t - 0.026) / 0.017) ** 2) * 0.5
    slide *= 1 + 0.6 * np.sin(2 * np.pi * (900 + 9000 * t) * t)
    y = slide
    if close:
        k = np.maximum(0, t - 0.044)
        on = (t >= 0.044)
        y = y + on * (_modes(k, [2950, 4630, 6890, 9240], [0.022, 0.016, 0.012, 0.008], [0.55, 0.5, 0.35, 0.22], rng, 0.012) + _bp(rng.standard_normal(len(t)), 2000, 12000) * np.exp(-k / 0.0035) * 0.9)
    return y * 0.8


def snip_open(rng):
    t = _t(0.12)
    return _bp(rng.standard_normal(len(t)), 4200, 11000) * _env(t, 0.02, 0.022) * (1 + 0.5 * np.sin(2 * np.pi * 2300 * t)) * 0.55


def machine(rng, heavy=False):
    """One cycle of a treadle machine: needle bar down, bobbin case answering."""
    t = _t(0.11)
    y = np.sin(2 * np.pi * (150 * np.exp(-t * 18) + 62) * t) * np.exp(-t / 0.024) * (0.95 if heavy else 0.6)
    y += _modes(t, [780, 1460, 2570, 3890], [0.014, 0.012, 0.009, 0.007], [0.35, 0.3, 0.26, 0.2], rng, 0.01)
    y += _bp(rng.standard_normal(len(t)), 1400, 7000) * np.exp(-t / 0.0045) * 0.55
    k = np.maximum(0, t - 0.036)
    y += (t >= 0.036) * _bp(rng.standard_normal(len(t)), 2600, 8000) * np.exp(-k / 0.004) * 0.22
    return y * 0.75


def thimble(rng):
    """Thimble tapped on a tabletop."""
    t = _t(0.14)
    y = _modes(t, [1880, 3620, 5710, 8130], [0.030, 0.021, 0.013, 0.008], [0.55, 0.42, 0.25, 0.14], rng, 0.01)
    y += _modes(t, [410, 690], [0.022, 0.016], [0.5, 0.35], rng, 0.02)
    y += _bp(rng.standard_normal(len(t)), 1500, 9000) * np.exp(-t / 0.002) * 0.7
    return y * 0.62


def thump(rng, deep=1.0):
    """A bolt of cloth dropped flat: the kick drum."""
    t = _t(0.42)
    f = 47 * deep + 78 * np.exp(-t / 0.030)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(t, 0.003, 0.105)
    y += _lp(rng.standard_normal(len(t)), 420) * _env(t, 0.004, 0.045) * 1.6
    y += _bp(rng.standard_normal(len(t)), 500, 2600) * _env(t, 0.002, 0.018) * 0.22
    return np.tanh(y * 1.25) * 0.85


def pat(rng):
    """Hand patting folded linen: the soft backbeat."""
    t = _t(0.22)
    y = _bp(rng.standard_normal(len(t)), 260, 1900) * _env(t, 0.002, 0.034) * 1.5
    y += np.sin(2 * np.pi * (165 + 60 * np.exp(-t / 0.012)) * t) * np.exp(-t / 0.035) * 0.55
    y += _bp(rng.standard_normal(len(t)), 2500, 7000) * _env(t, 0.004, 0.05) * 0.12
    return y * 0.8


def buttons(rng, n=9, spread=0.05):
    """A shaken button tin."""
    t = _t(0.2)
    y = np.zeros_like(t)
    for _ in range(n):
        s = int(abs(rng.normal(0.018, spread / 2)) * SR)
        k = _t(0.05)
        c = _modes(k, [rng.uniform(2300, 4200), rng.uniform(4300, 7600)], [0.007, 0.005], [0.6, 0.45], rng) + _bp(rng.standard_normal(len(k)), 3000, 11000) * np.exp(-k / 0.0016) * 0.6
        e = min(len(y), s + len(k))
        if s < len(y):
            y[s:e] += c[:e - s] * rng.uniform(0.25, 1)
    return y * 0.4


def spool(rng, f=540):
    """Wooden cotton reel, knocked."""
    t = _t(0.18)
    y = _modes(t, [f, f * 2.41, f * 4.1], [0.040, 0.020, 0.010], [0.8, 0.4, 0.18], rng, 0.006)
    y += _bp(rng.standard_normal(len(t)), 700, 5000) * np.exp(-t / 0.002) * 0.5
    return y * 0.7


def ting(rng, f=4100):
    """A needle set down on glass."""
    t = _t(1.1)
    y = _modes(t, [f, f * 1.63, f * 2.27, f * 2.9], [0.32, 0.20, 0.11, 0.06], [0.5, 0.28, 0.16, 0.08], rng, 0.003)
    y += _hp(rng.standard_normal(len(t)), 6000) * np.exp(-t / 0.0015) * 0.2
    return y * 0.4


def zip_(rng, up=True, d=0.34):
    t = _t(d)
    r = np.linspace(70, 210, len(t)) if up else np.linspace(210, 70, len(t))
    ph = np.cumsum(r) / SR
    teeth = (np.mod(ph, 1) < 0.13).astype(float)
    y = _bp(teeth * rng.standard_normal(len(t)), 1500, 9000) * 1.6
    y += _bp(rng.standard_normal(len(t)), 2500, 7000) * 0.18
    y *= np.minimum(1, t / 0.02) * np.minimum(1, (d - t) / 0.03) * (0.5 + 0.7 * (t / d if up else 1 - t / d))
    return y * 0.8


def swish(rng, d=0.3):
    """Cloth whipped through air."""
    t = _t(d)
    y = np.zeros_like(t)
    n = rng.standard_normal(len(t))
    for lo, hi, c, w in [(300, 900, 0.32, 0.11), (900, 2400, 0.42, 0.09), (2400, 6500, 0.52, 0.07)]:
        y += _bp(n, lo, hi) * np.exp(-((t / d - c) / (w / d * 0.5)) ** 2)
    return y * 0.75


def tape(rng):
    """Tape measure snapping back into its case."""
    t = _t(0.3)
    y = _bp(rng.standard_normal(len(t)), 2200, 8000) * (t / 0.24) ** 2 * (t < 0.24) * 0.5
    k = np.maximum(0, t - 0.24)
    y += (t >= 0.24) * (_modes(k, [1250, 2900, 4700], [0.02, 0.014, 0.01], [0.7, 0.4, 0.25], rng) + _bp(rng.standard_normal(len(t)), 1000, 9000) * np.exp(-k / 0.003))
    return y * 0.6


KIT = dict(snip=snip, snipo=snip_open, mach=machine, machh=lambda r: machine(r, True), thim=thimble, thump=thump, deep=lambda r: thump(r, 0.8), pat=pat, btn=buttons, btnl=lambda r: buttons(r, 16, 0.12),
           spool=spool, spoolh=lambda r: spool(r, 760), spooll=lambda r: spool(r, 380), ting=ting, zipu=lambda r: zip_(r, True), zipd=lambda r: zip_(r, False), swish=swish, tape=tape)
_rr = {}


def hit(name, k):
    key = (name, k % 6)
    if key not in _rr:
        _rr[key] = KIT[name](np.random.default_rng(abs(hash_(name)) + 17 * (k % 6))).astype(np.float64)
    return _rr[key]


def hash_(s):
    h = 2166136261
    for c in s.encode():
        h = ((h ^ c) * 16777619) & 0x7FFFFFFF
    return h


def render(events, total, spb):
    """events: (beat, name, vel 0..1, pan -1..1[, index]). Returns stereo float array."""
    out = np.zeros((total, 2))
    count = {}
    for ev in sorted(events, key=lambda e: e[0]):
        beat, name, vel, pan = ev[:4]
        i = ev[4] if len(ev) > 4 else count.get(name, 0)
        count[name] = i + 1
        s = hit(name, i)
        a = int(max(0, round(beat * spb * SR)))
        if a >= total:
            continue
        e = min(total, a + len(s))
        out[a:e, 0] += s[:e - a] * vel * np.cos((pan + 1) * np.pi / 4) * 1.2
        out[a:e, 1] += s[:e - a] * vel * np.sin((pan + 1) * np.pi / 4) * 1.2
    return out


def grid(pattern, start, bars, bar_beats, table):
    """Step sequencer. pattern: {'mach': 'x.x.x.'} spread evenly over one bar; X loud, x normal, o soft, - ghost."""
    LV = {'X': 1.0, 'x': 0.72, 'o': 0.46, '-': 0.26}
    ev = []
    for b in range(bars):
        for name, steps in pattern.items():
            pan, gain = table.get(name, (0, 1))
            for i, ch in enumerate(steps):
                if ch in LV:
                    ev.append((start + b * bar_beats + i * bar_beats / len(steps), name, LV[ch] * gain, pan))
    return ev
