"""The music and the sounds of the trailer, made from nothing but sums. python3 music.py out.wav  (needs numpy and scipy)"""
import sys
import wave

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR, LEN = 44100, 50.5
rng = np.random.default_rng(7)
dry, wet, duck = (np.zeros((int(SR * (LEN + 4)), 2)) for _ in range(3))      # straight, into the room, and pumped by the kick


def tone(f, d, kind="sine", glide=None):
    t = np.arange(int(SR * d)) / SR
    p = 2 * np.pi * np.cumsum(np.full(len(t), f) if glide is None else f * (glide / f) ** (t / d)) / SR
    return {"sine": np.sin(p), "saw": 2 * ((p / (2 * np.pi)) % 1) - 1, "tri": 2 / np.pi * np.arcsin(np.sin(p)), "sq": np.tanh(4 * np.sin(p))}[kind]


def env(n, a=.003, d=.3, hold=0):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a - hold) / d)


def filt(x, kind, f):
    return sosfilt(butter(2, f, kind, fs=SR, output="sos"), x)


def noise(d):
    return rng.standard_normal(int(SR * d))


def put(t, x, g=1., pan=0., room=0., bus=None):
    i = int(t * SR)
    s = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * g * 1.3
    n = min(len(s), len(dry) - i)
    (dry if bus is None else bus)[i:i + n] += s[:n]
    if room:
        wet[i:i + n] += s[:n] * room


hz = lambda m: 440 * 2 ** ((m - 69) / 12)
fade = lambda x, a, b: x * np.minimum(1, np.arange(len(x)) / max(1, a * SR)) * np.minimum(1, np.arange(len(x))[::-1] / max(1, b * SR))


def key(t, g=1.):
    put(t, filt(noise(.03), "highpass", 1800 + rng.random() * 1500) * env(int(SR * .03), .0005, .005), .16 * g, rng.random() * .5 - .25, .15)
    put(t + .001, tone(170 + rng.random() * 60, .04) * env(int(SR * .04), .001, .012), .2 * g, 0, .1)


def ping(t, a=76, g=1., pan=0.):
    for k, m in enumerate((a, a + 7)):
        x = tone(hz(m), .7) + .3 * tone(hz(m) * 2, .7)
        put(t + k * .075, x * env(len(x), .002, .13), .15 * g, pan, .5)


def kick(t, g=1.):
    x = tone(165, .42, glide=44) * env(int(SR * .42), .001, .12)
    put(t, np.tanh(x * 2.2), .62 * g)
    kicks.append(t)


def clap(t, g=1.):
    x = filt(filt(noise(.3), "highpass", 900), "lowpass", 6500)
    put(t, x * (env(len(x), .001, .06) + .6 * np.roll(env(len(x), .001, .01), int(.012 * SR))), .22 * g, 0, .35)


def hat(t, g=1., d=.03):
    put(t, filt(noise(.12), "highpass", 7500) * env(int(SR * .12), .001, d), .1 * g, .25, .05)


def whoosh(t, d=.5, g=1.):
    n = noise(d)
    k = np.linspace(0, 1, len(n))
    put(t - d * .6, (filt(n, "bandpass", [500, 2600]) * np.sin(np.pi * k ** 1.6) ** 2), .26 * g, 0, .35)


def boom(t, g=1.):
    x = tone(82, 2.6, glide=30) * env(int(SR * 2.6), .002, .75)
    put(t, np.tanh(1.8 * x), .75 * g, 0, .15)
    y = filt(noise(1.6), "lowpass", 900) * env(int(SR * 1.6), .002, .28)
    put(t, y, .4 * g, 0, .9)


def riser(t, d, g=1.):
    n = noise(d)
    k = np.linspace(0, 1, len(n))
    lo, hi = filt(n, "bandpass", [300, 1200]), filt(n, "highpass", 3000)
    put(t, (lo * (1 - k) + hi * k) * k ** 2.4, .3 * g, 0, .3)
    s = tone(110, d, "saw", 440) * k ** 3
    put(t, filt(s, "lowpass", 2500), .12 * g, 0, .4)


def pad(t, d, notes, g=1., bright=900):
    x = sum(tone(hz(m) * q, d, "saw") for m in notes for q in (.996, 1, 1.004)) / len(notes)
    x = fade(filt(filt(x, "lowpass", bright), "highpass", 120), .25, .35)
    put(t, x, .15 * g, -.35, .5, duck)
    put(t, np.roll(x, 900), .15 * g, .35, 0, duck)


def bass(t, m, d=.23, g=1.):
    x = tone(hz(m), d, "saw") * .7 + tone(hz(m), d)
    put(t, fade(filt(np.tanh(x * 1.4), "lowpass", 620), .004, .05), .34 * g, 0, 0, duck)


def pluck(t, m, g=1., pan=0., d=.16):
    x = filt(tone(hz(m), .6, "saw") + tone(hz(m) * 1.005, .6, "sq") * .5, "lowpass", 3200) * env(int(SR * .6), .002, d)
    for k, e in enumerate((1, .42, .2, .1)):                      # its echo jumps from left to right
        put(t + k * .375, x, .13 * g * e, pan if k == 0 else (.7 if k % 2 else -.7), .25)


kicks = []
CH = [[57, 60, 64], [53, 57, 60], [48, 55, 64], [55, 59, 62]]                # Am F C G, two seconds each
ROOT = [33, 29, 36, 31]
ARP = [0, 1, 2, 1, 3, 2, 1, 2]
chord = lambda t: int(t // 2) % 4


def groove(a, b, g=1., drums=True, arp=True, low=True, octave=12):
    for n in range(int(round((b - a) * 8))):
        t = a + n / 8
        c = CH[chord(t)]
        if drums and n % 4 == 0:
            kick(t, g)
        if drums and n % 8 == 4:
            clap(t, g)
        if drums and n % 4 == 2:
            hat(t, g * 1.4, .05)
        if drums and n % 2:
            hat(t, g * .5)
        if low and n % 2 == 0 and n % 16 != 14:
            bass(t, ROOT[chord(t)] + (12 if n % 8 == 6 else 0), g=g)
        if arp:
            m = ARP[n % 8]
            pluck(t, (c + [c[0] + 12])[m] + octave, g * (.9 if n % 4 == 0 else .6), .4 * np.sin(n))
    t = a
    while t < b:
        pad(t, min(2, b - t) + .2, CH[chord(t)], g, 1400)
        t += 2


# 0-8: a dark room, a keyboard, and something low
x = tone(55, 8.4) + .5 * tone(55.4, 8.4) + .25 * tone(82.4, 8.4)
put(0, fade(x, 1.5, .5), .13, 0, .3)
for a, b, n in ((.35, 1.3, 25), (1.45, 2.75, 45)):
    for k in range(n):
        key(a + (b - a) * (k + rng.random() * .5) / n)
key(2.86, 1.8)
ping(2.97, 69, 1.3)
whoosh(4, .9, 1.2)
boom(4.75, .75)
for t, m in ((4.75, 57), (5.75, 60), (6.25, 59), (7, 52)):
    pluck(t, m + 12, 1.1, 0, .5)
pad(4.6, 3.6, [45, 52, 57], .9, 500)
# 8-12: the inbox
whoosh(8, .5)
for k, (t, m) in enumerate(zip((8.3, 9, 9.5, 10, 10.5, 10.75, 11, 11.25), (76, 72, 79, 76, 81, 72, 79, 84))):
    ping(t, m, 1.2, (-.5, .5)[k % 2])
groove(8, 11.5, .55, drums=False, octave=0)
for t in np.arange(8, 11.5, .5):
    kick(t, .6)
for t in np.arange(9, 11.5, .25):
    hat(t, .6)
riser(9.8, 2.2, 1.1)
# 12-18: the first query
boom(12, .8)
groove(12, 18)
for k in range(70):
    key(12.35 + 2.2 * (k + rng.random() * .5) / 70, .8)
key(15.03, 3)
whoosh(15.1, .35, .9)
for k, m in enumerate((69, 72, 76, 81)):
    pluck(15.1 + k * .13, m + 12, 1.3, .3 * (k - 1.5))
for k, m in enumerate((76, 81, 88)):
    ping(16.5 + k * .06, m, .8)
# 18-21: parcels
whoosh(18, .4)
groove(18, 21, 1.05, octave=12)
for k in range(6):
    t = 18.02 + k * .5
    whoosh(t + .3, .24, .9)
    put(t + .5, filt(noise(.12), "lowpass", 700) * env(int(SR * .12), .001, .03), .8, (.5, -.2, -.6, .1, .5, -.6)[k], .2)
    ping(t + .5, 84 + (k % 3) * 2, .55, .3)
# 21-24: the phone
whoosh(21, .4)
for t in np.arange(21, 24, .5):
    kick(t, 1.1)
    bass(t, 33, .2)
    bass(t + .25, 34 if t > 22.5 else 33, .2)
for r in (21, 22, 23):
    n = int(SR * .6)
    trem = .5 + .5 * np.sign(np.sin(2 * np.pi * 21 * np.arange(n) / SR))
    x = (tone(1180, .6) * trem + tone(1480, .6) * (1 - trem)) * fade(np.ones(n), .01, .03)
    put(r, filt(x, "highpass", 500), .11, .3, .3)
for k in range(24):
    put(21 + k / 8, tone(2400 if k % 4 == 0 else 1900, .03) * env(int(SR * .03), .001, .006), .13, -.3, .1)
riser(21.6, 2.4, 1.2)
# 24-28: a life
boom(24, .8)
groove(24, 28, 1.1)
for t, m in ((24, 81), (24.75, 79), (25.5, 76), (26, 77), (26.75, 76), (27.25, 72)):
    x = (tone(hz(m), .8, "tri") + .4 * tone(hz(m) * 2.003, .8)) * env(int(SR * .8), .01, .3, .15)
    put(t, x, .15, 0, .7)
whoosh(28, .5)
# 28-32: up
groove(28, 30, .8, octave=0)
groove(30, 32, 1.1)
ping(29.5, 72, 1.1)
for k in range(16):
    pluck(30 + k / 8, 69 + [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27, 29, 31, 34, 36][k] * .75 // 1, .7 + k * .03, .5 * np.sin(k), .08)
riser(29.8, 2.2, 1.2)
# 32-36: through the game
boom(32, .7)
groove(32, 36, 1.1)
for t in np.arange(32.6, 36, .66):
    whoosh(t + .2, .5, .5)
# 36-40: a new badge, and another one
whoosh(36, .5)
groove(36, 40, 1.15)
for t, m in zip((36.1, 37, 37.5, 38, 38.25, 38.5, 38.75, 39, 39.25), (57, 60, 62, 64, 67, 69, 72, 76, 81)):
    pluck(t, m + 12, 1.5, 0, .3)
    put(t, filt(noise(.05), "highpass", 3000) * env(int(SR * .05), .001, .01), .3, 0, .2)
riser(38.4, 1.55, 1.1)
# 40-45: nobody answers
for k in range(23):
    key(40.5 + .95 * (k + rng.random() * .4) / 23, 1.1)
key(41.55, 1.6)
ping(41.62, 64, .8)
x = tone(41.2, 5) + .4 * tone(61.7, 5)
put(40.2, fade(x, 1.6, .15), .11, 0, .2)
# 45: the two circles
whoosh(45.35, .7, 1.4)
boom(45.42, 1.1)
for m in (33, 45, 52, 57, 60, 64, 71):
    x = sum(tone(hz(m) * q, 5, "saw") for q in (.997, 1, 1.003))
    put(45.42, fade(filt(x, "lowpass", 1500) * env(int(SR * 5), .004, 1.7), .004, .8), .055, .5 * np.sin(m), .6)
for k, m in enumerate((69, 76, 72, 81)):
    pluck(45.75 + k * .25, m + 12, 1, .4 * (-1) ** k, .3)
ping(47.5, 76, .9)

# ---------- together
t = np.arange(len(dry)) / SR
pump = np.ones(len(dry))
for k in kicks:
    i = int(k * SR)
    n = min(int(.3 * SR), len(pump) - i)
    pump[i:i + n] = np.minimum(pump[i:i + n], 1 - .72 * np.exp(-np.arange(n) / SR / .085))
ir = np.stack([filt(noise(2.6), "bandpass", [250, 6500]) * np.exp(-np.arange(int(2.6 * SR)) / SR / .55) for _ in range(2)], 1) * .02
room = np.stack([fftconvolve(wet[:, k], ir[:, k])[:len(wet)] for k in (0, 1)], 1)
mix = dry + duck * pump[:, None] + room
stop = np.where((t > 40) & (t < 40.5), 1 - (t - 40) * 1.9, 1)                 # the music stops, the room doesn't quite
mix = np.tanh(mix * stop[:, None] * 1.15)[:int(LEN * SR)]
mix *= np.minimum(1, (LEN - t[:len(mix)]) / 1.2)[:, None]
mix *= .92 / np.abs(mix).max()
with wave.open(sys.argv[1], "wb") as f:
    f.setnchannels(2)
    f.setsampwidth(2)
    f.setframerate(SR)
    f.writeframes((mix * 32767).astype("<i2").tobytes())
for a, b in ((0, 4), (4, 8), (8, 12), (12, 18), (18, 21), (21, 24), (24, 28), (28, 32), (32, 36), (36, 40), (40, 45), (45, 50)):
    s = mix[int(a * SR):int(b * SR)]
    print(f"{a:>2}-{b:<2} loudness {20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9):6.1f} dB, peak {np.abs(s).max():.2f}")
