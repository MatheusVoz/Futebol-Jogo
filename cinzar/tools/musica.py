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

def bip(m, d, w=.25): n = int(d * SR) + 600; t = np.arange(n) / SR; return np.where((F(m) * t) % 1 < w, 1., -1.) * env(n, .002, .18, .35) * .5
def sino(m, d): n = int((d + .5) * SR); t = np.arange(n) / SR; f = F(m); return np.sin(2 * np.pi * f * t + 1.6 * np.exp(-t / .12) * np.sin(2 * np.pi * f * 3.5 * t)) * np.exp(-t / .32) * env(n, .002, 9, 1)
def corda(m, d):  # corda puxada (Karplus-Strong)
    n = int((d + .35) * SR); N = int(SR / F(m)); r = np.random.default_rng(m); y = np.zeros(n); y[:N] = lp(r.uniform(-1, 1, N), 6000)
    for i in range(N, n, N - 1): k = min(N - 1, n - i); y[i:i + k] = .496 * (y[i - N:i - N + k] + y[i - N + 1:i - N + 1 + k])
    return y / np.abs(y).max() * env(n, .001, 9, 1, .05)
def assobio(m, d): n = int(d * SR) + 900; t = np.arange(n) / SR; return np.sin(2 * np.pi * np.cumsum(F(m) * (1 + .008 * np.sin(2 * np.pi * 5.2 * t))) / SR) * env(n, .03, 2, .8, .05) + hp(rng.standard_normal(n), 2500) * .012
def palma(): n = int(.16 * SR); t = np.arange(n) / SR; return hp(rng.standard_normal(n), 900) * (np.exp(-t / .03) + (t < .024) * (np.sin(t * 700) ** 2) * .8) * .7

def menu():  # tela inicial: calma e aberta, violão, sinos e quase sem bateria
    M = Mix(84, 16); C = [(45, (57, 60, 64, 67)), (41, (57, 60, 65, 69)), (48, (55, 60, 64, 67)), (43, (55, 59, 62, 67))]
    T = [(0, 76, 1.5), (1.5, 79, .5), (2, 81, 2), (4, 77, 1.5), (5.5, 76, .5), (6, 72, 2), (8, 76, 1.5), (9.5, 74, .5), (10, 72, 1), (11, 67, 1), (12, 71, 1.5), (13.5, 72, .5), (14, 74, 2)]
    for b in range(16):
        r, ch = C[b % 4]; M.put(b * 4, pad(ch, M.b * 4), .75, 0, .5); M.put(b * 4, bass(r - 12, M.b * 2.6), .42); M.put(b * 4 + 3, bass(r - 5, M.b * .9), .3)
        for i, k in enumerate((0, 2, 1, 3, 2, 1, 3, 2)): M.put(b * 4 + i / 2, corda(ch[k], M.b * .5), .42, -.35 if i % 2 else .35, .35)
        if b >= 4: M.put(b * 4, kick(), .55); M.put(b * 4 + 2.5, kick(), .4); M.put(b * 4 + 2, palma(), .28, .1, .5)
        if b >= 4:
            for i in range(8): M.put(b * 4 + i / 2, shaker(), .1, .3)
    tune(M, 4, T, .4, sino); tune(M, 8, T, .4, sino); tune(M, 12, T, .4, sino); tune(M, 12, T, .16, sino, tr=12, pan=.4); M.out('menu')

def escolha():  # escolher lutador, mapa e nível: funk de baixo estalado, curioso
    M = Mix(112, 16); R = [38, 38, 43, 45, 46, 48, 38, 45]
    for b in range(16):
        r = R[b % 4 + 4 * (b // 8)]; drums(M, b, 'x.....x...x.....', '', 'x.xxx.xxx.xxx.xx', '......x.......x.', gk=.95); M.put(b * 4 + 1, palma(), .6, 0, .3); M.put(b * 4 + 3, palma(), .6, 0, .3)
        for i, q in ((0, 0), (.75, 12), (1.25, 0), (1.75, 10), (2.5, 12), (3, 7), (3.5, 5)): M.put(b * 4 + i, bass(r - 12 + q + 12 * (r < 40), M.b * .3), .7)
        for i in (.5, 1.5, 2.25, 3.5):
            for m in (r + 24, r + 27 + (r in (43, 46, 48)), r + 31, r + 34 - (r == 46)): M.put(b * 4 + i, organ(m, M.b * .14), .13, .4, .2)
    for o in (0, 4):
        for p, m in ((0, 74), (.5, 77), (1, 79), (1.75, 77), (4, 74), (4.5, 72), (5, 69), (8, 74), (8.5, 77), (9, 81), (9.75, 79), (10.5, 77), (12, 76), (12.5, 77), (13, 76), (13.75, 73)): M.put(o * 4 + p, bip(m, M.b * .4), .26, -.3, .3)
    for p, m in ((0, 77), (1, 74), (1.5, 77), (2, 82), (4, 79), (5, 76), (5.5, 79), (6, 84), (8, 81), (9, 77), (9.5, 74), (10, 69), (12, 73), (12.5, 76), (13, 79), (14, 81)): M.put(32 + p, sino(m, M.b), .34, .2, .4); M.put(48 + p, sino(m, M.b), .3, .2, .4); M.put(48 + p, bip(m - 12, M.b * .5), .22, -.3, .3)
    M.out('escolha')

def luta2():  # combate eletrônico: teclado em oitavas, bumbo reto, si menor
    M = Mix(138, 32); R = [47, 47, 43, 45, 47, 47, 50, 45]; A = [(0, 74, .75), (.75, 78, .75), (1.5, 83, 1), (2.5, 81, .5), (3, 78, 1), (4, 76, .75), (4.75, 78, .75), (5.5, 74, 1), (6.5, 73, .5), (7, 71, 1), (8, 71, .75), (8.75, 74, .75), (9.5, 79, 1), (10.5, 78, .5), (11, 74, 1), (12, 76, .75), (12.75, 81, .75), (13.5, 85, 1), (14.5, 83, .5), (15, 81, 1)]
    for b in range(32):
        r = R[b % 8]; s = b // 8; drums(M, b, 'x...x...x...x...', '....x.......x...' if s else '', 'x.x.x.x.x.x.x.x.' if s else '', '..x...x...x...x.', gk=1.1, gs=.85)
        if b % 8 == 0: M.put(b * 4, crash(), .42, .1, .3)
        if b % 8 == 7: fill(M, b)
        for i in range(16):
            if i % 4: M.put(b * 4 + i / 4, bass(r - 12 + (12 if i % 4 == 2 else 0), M.b * .2), .62)
        mn = r in (47,); ch = (r + 12, r + (15 if mn else 16), r + 19, r + 24)
        for i in range(16): M.put(b * 4 + i / 4, bip(ch[(0, 1, 2, 3, 2, 1, 3, 2)[i % 8]] + 12, M.b * .2, .15 + .2 * (s % 2)), .2, .6 * np.sin(i), .25)
        if s != 1: M.put(b * 4, pad(ch, M.b * 4), .5, 0, .3)
    tune(M, 8, A, .3); tune(M, 12, A, .3); tune(M, 16, A, .2, sino, tr=12); tune(M, 20, A, .22, sino, tr=12); tune(M, 24, A, .3); tune(M, 28, A, .3); tune(M, 24, A, .16, tr=-12, pan=.4); tune(M, 28, A, .16, tr=-12, pan=-.4); M.out('luta2')

def luta3():  # combate de faroeste com surfe: galope, corda puxada e assobio, lá menor
    M = Mix(160, 32); R = [45, 45, 41, 43, 45, 48, 43, 40]; A = [(0, 76, 1), (1, 81, 1.5), (2.5, 79, .5), (3, 76, 1), (4, 77, 1), (5, 76, .5), (5.5, 74, .5), (6, 72, 2), (8, 74, 1), (9, 76, 1), (10, 77, 1), (11, 74, 1), (12, 76, 1), (13, 74, .5), (13.5, 72, .5), (14, 71, 2)]
    for b in range(32):
        r = R[b % 8]; s = b // 8; ch = (r + 12, r + (16 if r in (41, 43, 48, 40) else 15), r + 19)
        drums(M, b, 'x.....x.x.....x.', '..xx..xx..xx..xx' if s % 2 == 0 else '....x..x....x..x', 'x...x...x...x...', gk=1.05, gs=.5 if s % 2 == 0 else .85); M.put(b * 4 + 1, palma(), .3, .3); M.put(b * 4 + 3, palma(), .3, -.3)
        if b % 8 == 0: M.put(b * 4, crash(), .4, .1, .3)
        if b % 8 == 7: fill(M, b)
        for i, q in ((0, 0), (1, 7), (2, 0), (3, 7), (3.5, 5)): M.put(b * 4 + i, bass(r - 12 + q, M.b * .45), .62)
        for i in range(8):
            if i % 2 or s: M.put(b * 4 + i / 2, corda(ch[(0, 2, 1, 2)[i % 4]], M.b * .4), .5, -.5, .2)
        for i in (.5, 1.5, 2.5, 3.5): M.put(b * 4 + i, gtr(ch[0], M.b * .15, True), .14, .6)
    for o in (4, 20): tune(M, o, A, .42, assobio, rev=.6)
    for o in (8, 12, 24, 28): tune(M, o, A, .5, corda, tr=-12, pan=-.2); tune(M, o, A, .22, brass_)
    tune(M, 28, A, .3, assobio, tr=12, rev=.6); M.out('luta3')
def brass_(m, d): return brass([m, m - 12], d)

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
class Vez(Mix):  # toca uma vez só, sem emenda
    pass
def vitoria():  # fanfarra: sobe, bate palmas e termina no alto
    M = Vez(132, 4); 
    for p, m, d in ((0, 67, .33), (.33, 67, .33), (.66, 67, .34), (1, 72, 1), (2, 70, .5), (2.5, 72, .5), (3, 74, 1), (4, 76, .66), (4.66, 74, .34), (5, 76, .5), (5.5, 79, 2.6)): M.put(p, brass([m, m - 5, m - 12, m + 12], M.b * d), .95, 0, .5); M.put(p, lead(m + 12, M.b * d), .22, .2, .4)
    for p in (0, 1, 2, 3, 4, 5, 5.5): M.put(p, kick(), 1); M.put(p, tom(110), .6)
    for p in (.33, .66, 1.5, 2.5, 3.5, 4.66): M.put(p, snare(), .6, 0, .3)
    M.put(1, crash(), .4); M.put(5.5, crash(), .7, 0, .4); M.put(5.5, bass(36, M.b * 2.5), .7); M.put(1, bass(36, M.b), .6); M.put(3, bass(43, M.b), .6)
    for i in range(10): M.put(5.5 + i / 4, sino((72, 76, 79, 84, 88)[i % 5] + 12, .2), .2 * (1 - i / 12), .5 - i / 10, .5)
    for i in range(5): M.put(5.5 + i / 2, palma(), .4, 0, .3)
    M.out('vitoria')
def derrota():  # desce devagar e apaga
    M = Vez(80, 3)
    for p, m, d in ((0, 67, .9), (1, 66, .9), (2, 65, .9), (3, 64, 1), (4, 60, 3.4)): M.put(p, brass([m, m - 3, m - 12] if m > 60 else [60, 55, 51, 48, 36], M.b * d), .9, 0, .5)
    for p in (0, 1, 2, 3): M.put(p, tom(90 - p * 8), .7, 0, .3)
    M.put(4, kick(), 1.2, 0, .5); M.put(4, tom(55), 1, 0, .5); M.put(4, bass(36, M.b * 3), .7)
    for i, m in enumerate((75, 72, 67, 63, 60)): M.put(5 + i * .55, sino(m, .5), .35, .3 - i * .15, .6)
    M.out('derrota')
import sys
for f in (menu, escolha, luta, luta2, luta3, chefe, vitoria, derrota):
    if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]: f()
