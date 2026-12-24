#!/usr/bin/env python3
"""Gera o ícone do RetroBox: sol retrô listrado sobre grade neon + controle escuro com brilho.

Saídas:
  mipmap-*/ic_launcher.png            ícone clássico (quadrado arredondado)
  mipmap-*/ic_launcher_bg.png / _fg   camadas do ícone adaptável (Android 8+)
  mipmap-anydpi-v26/ic_launcher.xml   definição do ícone adaptável
  www/img/icon.png, www/img/logo-mark.png, build/icon-512.png
"""
import os, sys, math
from PIL import Image, ImageDraw, ImageFilter, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "build", "res")
SIZES = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
ADAPT = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}

PINK, CYAN, YELLOW = (255, 61, 127), (34, 225, 255), (255, 214, 102)


def vgrad(w, h, stops):
    """Gradiente vertical com várias paradas [(t, (r,g,b)), ...]."""
    col = Image.new("RGB", (1, h))
    px = col.load()
    for y in range(h):
        t = y / max(1, h - 1)
        for i in range(len(stops) - 1):
            t0, c0 = stops[i]; t1, c1 = stops[i + 1]
            if t0 <= t <= t1:
                k = (t - t0) / max(1e-6, t1 - t0)
                px[0, y] = tuple(int(c0[j] + (c1[j] - c0[j]) * k) for j in range(3))
                break
    return col.resize((w, h))


def glow(layer, radius, strength=1.0):
    g = layer.filter(ImageFilter.GaussianBlur(radius))
    if strength != 1.0:
        a = g.getchannel("A").point(lambda v: min(255, int(v * strength)))
        g.putalpha(a)
    return g


def background(S):
    """Céu noturno, sol listrado e grade neon (camada de fundo, quadrado inteiro)."""
    img = vgrad(S, S, [(0, (40, 12, 86)), (0.55, (24, 8, 58)), (0.62, (12, 6, 34)), (1, (6, 4, 20))]).convert("RGBA")
    hz = int(S * 0.62)                      # horizonte
    # brilho atrás do sol
    halo = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(halo).ellipse([S * .14, S * .12, S * .86, S * .84], fill=PINK + (150,))
    img.alpha_composite(glow(halo, S // 9))
    # sol com gradiente e listras na metade de baixo
    cx, cy, r = S * .5, S * .44, S * .27
    sun = vgrad(S, S, [(0, YELLOW), (0.30, YELLOW), (0.52, (255, 120, 90)), (0.66, PINK), (1, PINK)]).convert("RGBA")
    m = Image.new("L", (S, S), 0)
    md = ImageDraw.Draw(m)
    md.ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
    y, gap, k = cy + r * 0.05, S * 0.010, 0
    while y < cy + r:
        md.rectangle([0, y, S, y + gap], fill=0)
        k += 1
        y += S * 0.032 - k * S * 0.0012
        gap += S * 0.0045
    md.rectangle([0, hz, S, S], fill=0)
    sun.putalpha(m)
    img.alpha_composite(sun)
    # chão: grade em perspectiva
    floor = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    fd = ImageDraw.Draw(floor)
    lw = max(2, S // 170)
    for i in range(1, 12):
        t = (i / 11) ** 2.1
        yy = hz + t * (S - hz)
        fd.line([(0, yy), (S, yy)], fill=PINK + (230,), width=lw)
    vx = S * .5
    for i in range(-9, 10):
        xb = vx + i * S * 0.16
        fd.line([(vx + i * S * 0.012, hz), (xb, S)], fill=PINK + (200,), width=lw)
    fade = vgrad(1, S, [(0, (0, 0, 0)), (0.62, (0, 0, 0)), (0.66, (90, 90, 90)), (1, (255, 255, 255))]).convert("L").resize((S, S))
    floor.putalpha(ImageChops.multiply(floor.getchannel("A"), fade))
    img.alpha_composite(glow(floor, S // 120, 1.6))
    img.alpha_composite(floor)
    # linha do horizonte
    hl = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(hl).line([(0, hz), (S, hz)], fill=(255, 170, 220, 255), width=max(2, S // 110))
    img.alpha_composite(glow(hl, S // 60, 2.0))
    img.alpha_composite(hl)
    return img


def controller(S, scale=1.0, cy_frac=0.68):
    """Controle escuro com contorno neon, centralizado (camada da frente, fundo transparente)."""
    lay = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    W, H = S * 0.66 * scale, S * 0.30 * scale
    cx, cy = S * 0.5, S * cy_frac
    x0, y0, x1, y1 = cx - W / 2, cy - H / 2, cx + W / 2, cy + H / 2
    rad = H * 0.5
    # sombra
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([x0, y0 + H * .12, x1, y1 + H * .12], radius=rad, fill=(0, 0, 0, 200))
    lay.alpha_composite(glow(sh, S // 30))
    # brilho neon em volta
    ring = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(ring).rounded_rectangle([x0, y0, x1, y1], radius=rad, outline=CYAN + (255,), width=max(3, int(S * .018 * scale)))
    lay.alpha_composite(glow(ring, S // 45, 1.8))
    # corpo
    body = vgrad(S, S, [(0, (52, 44, 92)), (0.5, (26, 21, 52)), (1, (14, 11, 30))]).convert("RGBA")
    bm = Image.new("L", (S, S), 0)
    ImageDraw.Draw(bm).rounded_rectangle([x0, y0, x1, y1], radius=rad, fill=255)
    body.putalpha(bm)
    lay.alpha_composite(body)
    d = ImageDraw.Draw(lay)
    # reflexo em cima
    hi = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(hi).rounded_rectangle([x0 + W * .06, y0 + H * .07, x1 - W * .06, y0 + H * .30], radius=H * .14, fill=(255, 255, 255, 34))
    lay.alpha_composite(hi.filter(ImageFilter.GaussianBlur(S // 200)))
    d.rounded_rectangle([x0, y0, x1, y1], radius=rad, outline=CYAN + (255,), width=max(2, int(S * .011 * scale)))
    # direcional
    dcx, dcy, a, b = x0 + W * .24, cy, H * .30, H * .105
    light = (236, 234, 255, 255)
    d.rounded_rectangle([dcx - b, dcy - a, dcx + b, dcy + a], radius=b * .5, fill=light)
    d.rounded_rectangle([dcx - a, dcy - b, dcx + a, dcy + b], radius=b * .5, fill=light)
    # botões com brilho
    br = H * .13
    btns = [(x0 + W * .74, cy + H * .14, PINK), (x0 + W * .86, cy - H * .10, CYAN), (x0 + W * .62, cy - H * .10, YELLOW)]
    gl = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(gl)
    for bx, by, col in btns:
        gd.ellipse([bx - br, by - br, bx + br, by + br], fill=col + (255,))
    lay.alpha_composite(glow(gl, S // 70, 1.3))
    for bx, by, col in btns:
        d.ellipse([bx - br, by - br, bx + br, by + br], fill=col + (255,))
        d.ellipse([bx - br * .55, by - br * .70, bx + br * .15, by - br * .15], fill=(255, 255, 255, 110))
    return lay


def rounded(img, S, radius=0.23):
    m = Image.new("L", (S, S), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * radius), fill=255)
    out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    out.paste(img, (0, 0), m)
    return out


def main():
    S = 1536
    bg = background(S)
    fg_full = controller(S)
    legacy = bg.copy()
    legacy.alpha_composite(fg_full)
    legacy = rounded(legacy, S)
    # camadas do ícone adaptável: 108dp com zona segura de 66dp no centro
    fg_adapt = controller(S, scale=0.80, cy_frac=0.63)
    for dens, px in SIZES.items():
        d = os.path.join(OUT, "mipmap-" + dens)
        os.makedirs(d, exist_ok=True)
        legacy.resize((px, px), Image.LANCZOS).save(os.path.join(d, "ic_launcher.png"))
        ap = ADAPT[dens]
        bg.resize((ap, ap), Image.LANCZOS).save(os.path.join(d, "ic_launcher_bg.png"))
        fg_adapt.resize((ap, ap), Image.LANCZOS).save(os.path.join(d, "ic_launcher_fg.png"))
    a = os.path.join(OUT, "mipmap-anydpi-v26")
    os.makedirs(a, exist_ok=True)
    with open(os.path.join(a, "ic_launcher.xml"), "w") as f:
        f.write('<?xml version="1.0" encoding="utf-8"?>\n'
                '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
                '    <background android:drawable="@mipmap/ic_launcher_bg" />\n'
                '    <foreground android:drawable="@mipmap/ic_launcher_fg" />\n'
                '</adaptive-icon>\n')
    web = os.path.join(ROOT, "build", "assets", "web", "img")
    os.makedirs(web, exist_ok=True)
    legacy.resize((256, 256), Image.LANCZOS).save(os.path.join(web, "icon.png"))
    legacy.resize((160, 160), Image.LANCZOS).save(os.path.join(web, "logo-mark.png"))
    legacy.resize((512, 512), Image.LANCZOS).save(os.path.join(ROOT, "build", "icon-512.png"))


if __name__ == "__main__":
    main()
