"""Score + sound design for the retouch film: 96 BPM, D minor (Dm–Bb–F–C), 25.0 s, 48 kHz stereo.
Everything sits on one grid counted from frame 0. UI sounds are quantised to 1/32 notes and
pitched into the key; they are mixed under the music."""
import sys, numpy as np
sys.path.insert(0, "/home/claude/film/scripts")
import film

SR = 48000
DUR = 25.0
N = int(SR * DUR)
BEAT = 60 / 96
G32 = BEAT / 8
rng = np.random.default_rng(11)
L = np.zeros(N); R = np.zeros(N)


def q(t, g=G32):
    return round(t / g) * g


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def place(sig, t, gain=1.0, pan=0.0):
    i = int(round(t * SR))
    if i >= N:
        return
    sig = sig[: N - i]
    gl = gain * np.cos((pan + 1) * np.pi / 4)
    gr = gain * np.sin((pan + 1) * np.pi / 4)
    L[i:i + len(sig)] += sig * gl
    R[i:i + len(sig)] += sig * gr


def env(n, a=0.005, d=0.2, s=0.0, r=0.05, hold=None):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4))
    if hold is None:
        e *= np.exp(-np.maximum(0, t - a) / max(d, 1e-4)) * (1 - s) + s
    else:
        e *= np.where(t < hold, 1.0, np.exp(-(t - hold) / max(r, 1e-4)))
    return e


from scipy.signal import lfilter
def lp(x, cutoff):
    # one-pole lowpass
    a = np.exp(-2 * np.pi * cutoff / SR)
    return lfilter([1 - a], [1, -a], x)


def hp(x, cutoff):
    return x - lp(x, cutoff)


# ---------------------------------------------------------------- chords (one per bar)
CH = [[50, 53, 57], [46, 50, 53], [41, 45, 48], [48, 52, 55]]  # Dm, Bb, F, C (bass octave roots below)
BARS = 10
def chord(bar):
    return CH[bar % 4] if bar < 9 else CH[0]

# kick sidechain envelope
side = np.ones(N)
kick_times = []
for b in range(BARS):
    for beat in range(4):
        t = (b * 4 + beat) * BEAT
        if b == 0 and beat < 2:
            continue
        if b == 9 and beat > 1:
            continue
        if beat in (0, 2) or b >= 1:
            if beat in (0, 2) or (beat == 1 and b in (3, 7)):
                kick_times.append(t)
    if b in (2, 5, 8):
        kick_times.append((b * 4 + 3.5) * BEAT)
kick_times.append(37 * BEAT)  # end-card hit

def kick():
    n = int(0.45 * SR); t = np.arange(n) / SR
    f = 48 + 90 * np.exp(-t / 0.035)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t / 0.16) * 0.9 + np.sin(ph * 2) * np.exp(-t / 0.02) * 0.15

K = kick()
for t in kick_times:
    place(K, t, 0.85)
    i = int(t * SR); n = int(0.28 * SR)
    side[i:i + n] = np.minimum(side[i:i + n], 0.45 + 0.55 * (np.arange(min(n, N - i)) / n) ** 0.7)

# snare/clap on 2 and 4 from bar 2
def clap():
    n = int(0.25 * SR); t = np.arange(n) / SR
    nz = hp(rng.normal(0, 1, n), 900)
    e = np.exp(-t / 0.06) * (1 + 0.6 * ((t > 0.008) & (t < 0.02)))
    tone = np.sin(2 * np.pi * 196 * t) * np.exp(-t / 0.04) * 0.3
    return (nz * 0.5 + tone) * e

C = clap()
for b in range(1, BARS):
    for beat in (1, 3):
        if b == 9 and beat == 3:
            continue
        place(C, (b * 4 + beat) * BEAT, 0.32, pan=0.05)

# hats: 8ths, offbeats louder; bar 1 filtered/quiet
def hat(open_=False):
    n = int((0.14 if open_ else 0.045) * SR); t = np.arange(n) / SR
    return hp(rng.normal(0, 1, n), 7000) * np.exp(-t / (0.05 if open_ else 0.012))

for b in range(BARS):
    for e8 in range(8):
        t = (b * 4 + e8 / 2) * BEAT
        if b == 9 and e8 >= 4:
            continue
        g = (0.10 if e8 % 2 else 0.05) * (0.55 if b == 0 else 1.0)
        place(hat(open_=(e8 % 4 == 3 and b > 0)), t, g, pan=0.25)

# bass: root 8ths with octave pops
for b in range(BARS):
    root = chord(b)[0] - 12
    for e8 in range(8):
        if b == 0 and e8 < 4:
            continue
        if b == 9 and e8 >= 3:
            continue
        t = (b * 4 + e8 / 2) * BEAT
        m = root + (12 if e8 in (3, 7) else 0)
        n = int(BEAT / 2 * SR * 0.92); tt = np.arange(n) / SR
        f = midi(m)
        sig = np.sin(2 * np.pi * f * tt) * 0.8 + 0.25 * np.sign(np.sin(2 * np.pi * f * tt)) * 0.3
        place(sig * env(n, 0.004, 0.18, 0.35), t, 0.33)
# final bass note rings out
n = int(2.0 * SR); tt = np.arange(n) / SR
place(np.sin(2 * np.pi * midi(38) * tt) * env(n, 0.005, 0.9), 37 * BEAT, 0.38)

# pad: detuned saws, low-passed, sidechained
pad = np.zeros(N)
for b in range(BARS):
    t0 = b * 4 * BEAT
    n = int(4 * BEAT * SR) + int(0.3 * SR)
    tt = np.arange(n) / SR
    s = np.zeros(n)
    for m in chord(b):
        for det in (-0.08, 0.0, 0.08):
            f = midi(m + 12) * (1 + det / 100)
            s += ((tt * f) % 1.0 * 2 - 1)
    e = np.minimum(1, tt / 0.25) * np.where(tt > 4 * BEAT, np.exp(-(tt - 4 * BEAT) / 0.12), 1)
    if b == 9:
        e = np.minimum(1, tt / 0.25) * np.exp(-np.maximum(0, tt - 1.0) / 0.8)
    i = int(t0 * SR); k = min(n, N - i)
    pad[i:i + k] += (s * e)[:k]
pad = lp(pad, 1400) * 0.05
place(pad * side, 0, 1.0, pan=-0.1)
place(np.roll(pad * side, int(0.011 * SR)), 0, 0.8, pan=0.3)

# pluck arpeggio 16ths, bars 3–8 (soft)
for b in range(2, 9):
    notes = [m + 24 for m in chord(b)] + [chord(b)[1] + 36]
    for s16 in range(16):
        if s16 % 4 == 3:
            continue
        t = (b * 4 + s16 / 4) * BEAT
        m = notes[(s16 * 3) % 4]
        n = int(0.22 * SR); tt = np.arange(n) / SR
        f = midi(m)
        sig = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt)) * np.exp(-tt / 0.07)
        place(sig, t, 0.045, pan=0.35 if s16 % 2 else -0.35)

# ---------------------------------------------------------------- sound design on the grid
def tick(m=81):
    n = int(0.06 * SR); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * midi(m) * tt) * np.exp(-tt / 0.012) + hp(rng.normal(0, 1, n), 3000) * np.exp(-tt / 0.004) * 0.3)

for (t, x, y) in film.CLICKS:
    place(tick(81 if x < 1500 else 86), q(t), 0.07, pan=(x / 1920 - 0.5) * 0.6)

def swish(dur):
    n = int(dur * SR); tt = np.arange(n) / SR
    nz = lp(hp(rng.normal(0, 1, n), 1500), 5000)
    e = np.minimum(1, tt / 0.08) * np.minimum(1, (dur - tt) / 0.12)
    return nz * e

for (a, b) in film.STROKES:
    place(swish(q(b, BEAT / 4) - q(a, BEAT / 4)), q(a, BEAT / 4), 0.045, pan=0.1)

def pop(m=74, dur=0.35):
    n = int(dur * SR); tt = np.arange(n) / SR
    f = midi(m) * (1 + 0.5 * np.exp(-tt / 0.01))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.09)

place(pop(74), q(4 * 0 + 7 * BEAT), 0.20)            # Magic Eraser click (beat 7)
for t in film.RELEASES:
    place(pop(77), q(t), 0.17)                       # stroke commits
# export complete: D–F–A
for k, m in enumerate([74, 77, 81]):
    place(pop(m, 0.6), q(film.EXPORT_DONE) + k * BEAT / 4, 0.14, pan=-0.2 + 0.2 * k)
# end card: soft noise swell into the hit
n = int(BEAT * 2 * SR); tt = np.arange(n) / SR
sw = lp(hp(rng.normal(0, 1, n), 800), 6000) * (tt / tt[-1]) ** 2
place(sw, 37 * BEAT - BEAT * 2, 0.07)
place(pop(62, 1.2) * 0.8 + pop(69, 1.2) * 0.5, 37 * BEAT, 0.22)

mix = np.stack([L, R], 1)
mix *= 0.9 / max(1e-6, np.abs(mix).max())
# short fade at the very end
fo = int(0.25 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None]
import wave
pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print("wrote", sys.argv[1], len(kick_times), "kicks")
