# Trilha original do jogo, sintetizada nota por nota. Uso: python3 tools/musica.py  ->  assets/musica/*.ogg
import numpy as np, soundfile as sf, os
SR = 44100; rng = np.random.default_rng(5)
F = lambda n: 440 * 2 ** ((n - 69) / 12)

def lp(x, fc):  # passa-baixa suave por FFT
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / (1 + (f / fc) ** 4) ** .5, len(x))
def hp(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X * ((f / fc) ** 2 / (1 + (f / fc) ** 4) ** .5), len(x))
def saw(f, n, det=0, ph=0): t = np.arange(n) / SR; return 2 * ((f * (1 + det) * t + ph) % 1) - 1
def env(n, a, d, s=0., r=.02, hold=None):
    t = np.arange(n) / SR; e = np.minimum(1, t / a) * (s + (1 - s) * np.exp(-t / d)); k = int(r * SR); e[-k:] *= np.linspace(1, 0, k); return e

class Mix:
    def __init__(s, bpm, bars): s.b = 60 / bpm; s.n = int(round(bars * 4 * s.b * SR)); s.L = np.zeros(s.n); s.R = np.zeros(s.n); s.send = np.zeros(s.n); s.duck = np.ones(s.n)
    def put(s, beat, x, g=1, pan=0, rev=0):  # circular: a cauda do fim cai no começo, e a repetição não tem emenda
        i = (int(beat * s.b * SR) + np.arange(len(x))) % s.n; np.add.at(s.L, i, x * g * min(1, 1 - pan)); np.add.at(s.R, i, x * g * min(1, 1 + pan))
        if rev: np.add.at(s.send, i, x * g * rev)
    def out(s, name):
        k = int(1.3 * SR); wet = []
        for c in (0, 1):
            ir = rng.standard_normal(k) * np.exp(-np.arange(k) / SR / .32); ir = lp(hp(ir, 300), 5200); H = np.zeros(s.n); H[:k] = ir; wet.append(np.fft.irfft(np.fft.rfft(s.send) * np.fft.rfft(H), s.n) * .05)
        y = np.stack([s.L + wet[0], s.R + wet[1]], 1); y = y - y.mean(0); y = np.stack([c - .55 * lp(c, 130) + .35 * hp(c, 1800) for c in y.T], 1); y /= np.sqrt((y ** 2).mean()); y = np.tanh(y * .3) ; y *= .89 / np.abs(y).max(); os.makedirs('assets/musica', exist_ok=True); w = sf.SoundFile(f'assets/musica/{name}.ogg', 'w', SR, 2, format='OGG', subtype='VORBIS')
        for i in range(0, len(y), 8192): w.write(y[i:i + 8192])
        w.close(); print(name, f'{s.n / SR:.1f}s', os.path.getsize(f'assets/musica/{name}.ogg') // 1024, 'KB rms %.2f' % np.sqrt((y ** 2).mean()))

# ---- bateria e percussão
def kick(): n = int(.32 * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * (48 * t + 90 * .035 * (1 - np.exp(-t / .035)))) * np.exp(-t / .11) + hp(rng.standard_normal(n), 2500) * np.exp(-t / .004) * .3
def snare(): n = int(.26 * SR); t = np.arange(n) / SR; return hp(rng.standard_normal(n), 1300) * np.exp(-t / .065) * .62 + np.sin(2 * np.pi * (188 * t + 3 * (1 - np.exp(-t / .02)))) * np.exp(-t / .06) * .8
def hat(o=0): n = int((.26 if o else .06) * SR); t = np.arange(n) / SR; return hp(rng.standard_normal(n), 7500) * np.exp(-t / (.09 if o else .016))
def crash(): n = int(1.7 * SR); t = np.arange(n) / SR; return hp(rng.standard_normal(n), 4200) * np.exp(-t / .5)
def tom(f): n = int(.35 * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * (f * t + f * .02 * (1 - np.exp(-t / .03)))) * np.exp(-t / .13)
def agogo(hi): n = int(.2 * SR); t = np.arange(n) / SR; f = 1180 if hi else 885; return (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.71 * t)) * np.exp(-t / .055)
def tambor(a=1): n = int(.09 * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * 640 * t) * np.exp(-t / .014) + hp(rng.standard_normal(n), 3000) * np.exp(-t / .008) * .6) * a
def shaker(): n = int(.07 * SR); t = np.arange(n) / SR; return hp(rng.standard_normal(n), 5500) * np.sin(np.pi * t / t[-1]) ** 2
# ---- notas
def bass(m, d): n = int(d * SR) + 900; f = F(m); x = saw(f, n) * .7 + np.sign(saw(f, n, .003)) * .3; t = np.arange(n) / SR; return np.tanh(1.7 * (lp(x, 420) + (lp(x, 2100) - lp(x, 420)) * np.exp(-t / .07) * .8)) * env(n, .003, .5, .45) + np.sin(2 * np.pi * f * t) * env(n, .003, .6, .5) * .4
def gtr(m, d, mute=False):  # guitarra com distorção: quinta e oitava
    n = int(d * SR) + 1300; x = sum(saw(F(m + k), n, det, ph) for k, det, ph in ((0, 0, .1), (0, .004, .5), (7, .001, .3), (12, -.003, .7))); t = np.arange(n) / SR; x = x * (np.exp(-t / .055) if mute else 1); x = np.tanh(x * 2.6); return hp(lp(lp(x, 3400), 4600), 110) * env(n, .003, 2, .6)
def lead(m, d, v=1, prev=None):
    n = int(d * SR) + 1600; t = np.arange(n) / SR; f0 = F(m); f = f0 * (1 + .006 * np.sin(2 * np.pi * 5.6 * t) * np.minimum(1, t / .22)); f = f if prev is None else f + (F(prev) - f0) * np.exp(-t / .018); ph = np.cumsum(f) / SR; x = (2 * (ph % 1) - 1) + .8 * (2 * ((ph * 1.004 + .3) % 1) - 1) + .5 * np.sign(np.sin(2 * np.pi * ph)); return np.tanh(lp(x, 3800) * 1.2) * env(n, .006, .7, .55, .035) * v
def brass(ms, d): n = int(d * SR) + 1600; x = sum(saw(F(m), n, q, h) for m in ms for q, h in ((0, 0), (.005, .4), (-.005, .8))); t = np.arange(n) / SR; b = lp(x, 900); return (b + (lp(x, 4200) - b) * np.exp(-t / .12)) * env(n, .012, .35, .4, .03) / len(ms)
def pad(ms, d): n = int(d * SR) + 9000; x = sum(saw(F(m), n, q, h) for m in ms for q, h in ((0, .1), (.006, .5), (-.006, .9))); return lp(x, 1100) * np.minimum(1, np.arange(n) / SR / .35) * np.minimum(1, np.arange(n)[::-1] / 9000) / len(ms)
def organ(m, d): n = int(d * SR) + 1200; t = np.arange(n) / SR; return sum(a * np.sin(2 * np.pi * F(m) * k * t) for k, a in ((1, 1), (2, .6), (3, .35), (4, .2))) * env(n, .004, .25, .35)

STEP = lambda p: [i for i, c in enumerate(p) if c != '.' and c != ' ']
def drums(M, bar, k, s, h, o='', gk=1, gs=.8):
    for i in STEP(k): M.put(bar * 4 + i / 4, kick(), 1.15 * gk)
    for i in STEP(s): M.put(bar * 4 + i / 4, snare(), gs, .04, .18)
    for i in STEP(h): M.put(bar * 4 + i / 4, hat(), .34 if i % 4 == 0 else .2, .25)
    for i in STEP(o): M.put(bar * 4 + i / 4, hat(1), .24, .25)
def samba(M, bar, g=1):
    for i in STEP('x.x.xx.x.x.xx.x.'): M.put(bar * 4 + i / 4, tambor(), .26 * g, -.45, .1)
    for i, h in ((0, 1), (3, 1), (4, 0), (6, 1), (8, 0), (10, 0), (12, 1), (14, 0)): M.put(bar * 4 + i / 4, agogo(h), .15 * g, .5, .25)
    for i in range(16): M.put(bar * 4 + i / 4, shaker(), (.17 if i % 4 in (0, 3) else .09) * g, -.25)
def fill(M, bar):
    for i, f in enumerate((190, 190, 150, 150, 118, 118, 90, 90)): M.put(bar * 4 + 2 + i / 4, tom(f), .8, .5 - i * .14, .15)
def tune(M, bar, notes, g, f=lead, tr=0, pan=0, rev=.35):
    prev = None
    for b, m, d in notes: M.put(bar * 4 + b, f(m + tr, d * M.b * .94, 1, prev) if f is lead else f(m + tr, d * M.b * .9), g, pan, rev); prev = m + tr

def luta():  # samba-rock acelerado em mi menor
    M = Mix(152, 32); R = [40, 40, 36, 38, 40, 40, 43, 38]; rif = (0, 0, 12, 0, None, 10, 12, None, 0, 0, 7, None, 10, 7, 3, 5)
    A = [(0, 76, .75), (.75, 79, .75), (1.5, 81, .5), (2, 83, 1.5), (3.5, 81, .5), (4, 79, .75), (4.75, 76, .75), (5.5, 74, .5), (6, 76, 2), (8, 72, .75), (8.75, 76, .75), (9.5, 79, .5), (10, 81, 1.5), (11.5, 79, .5), (12, 78, .75), (12.75, 74, .75), (13.5, 78, .5), (14, 81, 2)]
    B = [(0, 83, 1), (1, 83, .5), (1.5, 86, 1), (2.5, 83, .5), (3, 81, 1), (4, 79, 1), (5, 81, .5), (5.5, 83, 1.5), (7, 76, 1), (8, 79, .75), (8.75, 81, .75), (9.5, 83, .5), (10, 86, 1), (11, 88, 1), (12, 86, .75), (12.75, 83, .75), (13.5, 81, .5), (14, 78, 1), (15, 79, 1)]
    for b in range(32):
        r = R[b % 8]; sec = b // 8; last = b % 8 == 7
        if sec == 2: drums(M, b, 'x...x...x...x.x.', '....x.......x..x' if last else '', 'x.x.x.x.x.x.x.x.'); samba(M, b, 1.35)
        else: drums(M, b, 'x..x..x.x.x..x..', '....x.......x...', 'xxxxxxxxxxxxxxxx', '..............x.'); samba(M, b, .8)
        if b % 8 == 0: M.put(b * 4, crash(), .42, -.2, .2)
        if last: fill(M, b)
        for i, q in enumerate(rif):
            if q is not None: M.put(b * 4 + i / 4, bass(r - 12 + q + (12 if r < 38 else 0), M.b * .23), .62)
        if sec != 2:
            for i, m in ((0, 0), (.75, 1), (1, 1), (1.5, 0), (2.25, 1), (2.5, 1), (3, 0), (3.5, 1)):
                for pn, dd in ((-.7, 0), (.7, .012)): M.put(b * 4 + i + dd, gtr(r + (12 if r < 38 else 0), M.b * (.45 if not m else .2), bool(m)), .2, pn)
        else:
            for i in (0, .75, 1.5, 2.5, 3.25): M.put(b * 4 + i, brass([r + 24, r + 31, r + (39 if r in (40,) else 40)], M.b * .4), .5, .15, .35)
        if sec in (1, 3) and b % 2 == 1: M.put(b * 4 + 3.5, brass([r + 24, r + 31, r + 36], M.b * .4), .45, .2, .4)
    tune(M, 0, A, .3); tune(M, 4, A[:13] + [(12, 79, .75), (12.75, 78, .75), (13.5, 74, .5), (14, 76, 2)], .3)
    tune(M, 8, B, .32); tune(M, 12, B, .32); tune(M, 12, B, .15, tr=-5, pan=-.4)
    tune(M, 20, [(0, 76, .5), (.5, 79, .5), (1, 83, .5), (1.5, 88, 1), (2.5, 86, .5), (3, 83, 1), (4, 81, .5), (4.5, 79, .5), (5, 76, 1.5), (6.5, 74, .5), (7, 76, 1), (8, 79, .5), (8.5, 81, .5), (9, 83, 1), (10, 86, 1), (11, 83, 1), (12, 81, 1), (13, 78, 1), (14, 81, 1), (15, 83, 1)], .28)
    tune(M, 24, A, .3); tune(M, 24, A, .15, tr=12, pan=.4); tune(M, 28, B, .32); tune(M, 28, B, .15, tr=-5, pan=-.4); M.out('luta')

def menu():  # groove calmo e confiante
    M = Mix(104, 16); R = [40, 36, 43, 38]; C = {40: (64, 67, 71, 74), 36: (64, 67, 71, 72), 43: (62, 67, 71, 74), 38: (62, 66, 69, 74)}
    T = [(0, 71, 1.5), (1.5, 74, .5), (2, 76, 2), (4, 74, .75), (4.75, 71, .75), (5.5, 67, .5), (6, 69, 2), (8, 71, 1.5), (9.5, 74, .5), (10, 79, 1.5), (11.5, 78, .5), (12, 74, 1), (13, 76, .5), (13.5, 74, .5), (14, 69, 2)]
    for b in range(16):
        r = R[b % 4]; full = b >= 4
        drums(M, b, 'x.....x.x.x.....', '....x.......x..x' if b % 4 == 3 else '....x.......x...', 'x.xxx.xxx.xxx.xx' if full else 'x...x...x...x...', gk=.95, gs=.62); samba(M, b, .9 if full else .55)
        if b % 8 == 0: M.put(b * 4, crash(), .3, .2, .3)
        for i, q in ((0, 0), (.75, 12), (1.5, 0), (2, 7), (2.75, 10), (3.25, 12), (3.5, 7)): M.put(b * 4 + i, bass(r - 12 + q + (12 if r < 38 else 0), M.b * .4), .62)
        M.put(b * 4, pad([m for m in C[r]], M.b * 4), .4, -.1, .4)
        for i in (.5, 1.25, 2, 2.75, 3.5):
            for m in C[r]: M.put(b * 4 + i, organ(m, M.b * .22), .1, .35, .3)
    tune(M, 4, T, .27); tune(M, 8, T[:11] + [(12, 78, 1), (13, 79, .5), (13.5, 78, .5), (14, 74, 2)], .27); tune(M, 12, T, .27); tune(M, 12, T, .15, tr=12, pan=.35); M.out('menu')

def chefe():  # pesada, mais rápida, com o segundo grau menor
    M = Mix(166, 32); R = [38, 38, 39, 38, 41, 39, 38, 37]; D = [(0, 74, 1.5), (1.5, 75, .5), (2, 74, 1), (3, 69, 1), (4, 70, 1.5), (5.5, 69, .5), (6, 65, 2), (8, 74, 1), (9, 77, 1), (10, 75, 1), (11, 74, 1), (12, 73, 1.5), (13.5, 74, .5), (14, 76, 2)]
    for b in range(32):
        r = R[b % 8]; sec = b // 8; last = b % 8 == 7
        drums(M, b, 'xx.xx.xxx.xxx.xx' if sec % 2 else 'x.xxx.x.x.xxx.x.', '....x.......x...' if sec != 2 else '........x.......', 'x.x.x.x.x.x.x.x.', gk=.95, gs=.95)
        if sec == 2: samba(M, b, 1.2)
        for i in (0, 3, 6, 10, 12): M.put(b * 4 + i / 4, tom(82 if i % 4 else 105), .5, -.3 if i % 2 else .3, .25)
        if b % 4 == 0: M.put(b * 4, crash(), .4, .2, .25)
        if last: fill(M, b)
        for i in range(16):
            q = (0, 0, 0, 1, 0, 0, 12, 0, 0, 0, 6, 0, 7, 6, 3, 1)[i]; M.put(b * 4 + i / 4, bass(r - 12 + (12 if r < 38 else 0) + q, M.b * .22), .55)
            if i in (0, 3, 6, 8, 11, 14):
                for pn, dd in ((-.75, 0), (.75, .012)): M.put(b * 4 + i / 4 + dd, gtr(r, M.b * (.6 if i in (0, 8) else .2), i not in (0, 8)), .23, pn)
        if sec != 0: M.put(b * 4, pad([r + 24, r + 27, r + 31], M.b * 4), .34, 0, .5)
        if b % 2: M.put(b * 4 + 3, brass([r + 12, r + 19, r + 24], M.b * .3), .6, 0, .4); M.put(b * 4 + 3.5, brass([r + 13, r + 20, r + 25], M.b * .4), .6, 0, .4)
    tune(M, 8, D, .32); tune(M, 12, D, .32); tune(M, 12, D, .16, tr=-12, pan=-.3)
    tune(M, 20, [(i / 2, (74, 77, 81, 77, 75, 79, 82, 79, 74, 77, 80, 77, 73, 76, 79, 76)[i % 16], .45) for i in range(32)], .22)
    tune(M, 24, D, .32); tune(M, 28, D, .32); tune(M, 24, D, .16, tr=12, pan=.3); tune(M, 28, D, .16, tr=12, pan=.3); M.out('chefe')
import sys
for f in (menu, luta, chefe):
    if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]: f()
