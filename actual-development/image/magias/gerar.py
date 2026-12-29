"""Transforma as gravuras do Wikimedia Commons em tinta sobre fundo transparente (mesmo truque de image/arcano/gerar.py).

Uso: python -I gerar.py PASTA [nome ...]   (precisa de pillow, numpy e scipy)
PASTA guarda os originais com os nomes curtos de LICENCA.txt. O cartão pinta a tinta com a cor dele, por mask-image.
O centro de cada gravura (onde fica o custo) sai no terminal, em %, e vai para DEUSAS em carta.js.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ORIGEM, SAIDA = Path(sys.argv[1]), Path(__file__).parent


def cinza(nome):
    return np.asarray(Image.open(ORIGEM / f'{nome}.img').convert('L'), float) / 255


def tinta(c, preto, branco, papel=61):
    """Cartão claro: a tinta é o traço escuro, medido contra o papel em volta."""
    fundo = nd.gaussian_filter(nd.maximum_filter(nd.gaussian_filter(c, 1), papel), papel / 2)
    return np.clip((branco - c / np.maximum(fundo, .05)) / (branco - preto), 0, 1)


def luz(c, preto, branco):
    """Cartão escuro: a tinta é a parte clara da gravura."""
    return np.clip((c - preto) / (branco - preto), 0, 1)


def poligono(forma, *listas, borra=6):
    m = Image.new('L', forma[::-1])
    for pts in listas:
        ImageDraw.Draw(m).polygon(pts, fill=255)
    return nd.gaussian_filter(np.asarray(m, float) / 255, borra)


def disco(forma, cx, cy, r, borra):
    y, x = np.mgrid[:forma[0], :forma[1]]
    return np.clip((r - np.hypot(x - cx, y - cy)) / borra, 0, 1)


def some_na_beira(forma, faixa):
    y, x = np.mgrid[:forma[0], :forma[1]]
    return np.clip(np.minimum(np.minimum(x, forma[1] - 1 - x), np.minimum(y, forma[0] - 1 - y)) / faixa, 0, 1)


def salva(a, nome, cx, cy, caixa, largura=960):
    x0, y0, x1, y1 = caixa
    a = a[y0:y1, x0:x1]
    m = Image.fromarray((a * 255).astype('uint8'))
    if m.width > largura:
        m = m.resize((largura, round(m.height * largura / m.width)), Image.LANCZOS)
    im = Image.new('RGBA', m.size)
    im.putalpha(m)
    im.save(SAIDA / f'{nome}.webp', quality=1, alpha_quality=55, method=6)
    print(nome, m.size, f'centro {100 * (cx - x0) / (x1 - x0):.1f}% {100 * (cy - y0) / (y1 - y0):.1f}%', (SAIDA / f'{nome}.webp').stat().st_size // 1024, 'KB')


def agni():
    a = luz(cinza('agni'), .28, .9)
    cx, cy, r = 824, 690, 660
    titulo = poligono(a.shape, [(560, 0), (1090, 0), (1090, 215), (960, 232), (700, 232), (560, 215)], borra=14)
    salva(a * (1 - titulo) * disco(a.shape, cx, cy, r, 200), 'agni', cx, cy, (cx - r, cy - r, cx + r, cy + r))


def thalasya():
    c = cinza('medusa43')
    a = tinta(c, .35, .93, 91)
    dentro = poligono(a.shape, [(960, 60), (1500, 20), (1920, 260), (1920, 960), (1640, 1180), (1290, 1130), (1080, 1330), (840, 1600), (600, 1760), (520, 2080), (560, 2380), (860, 2520), (1300, 2560), (1300, 2720), (0, 2755), (0, 1190), (330, 980), (640, 860), (900, 700)], borra=16)
    numero = poligono(a.shape, [(1590, 60), (1700, 60), (1700, 205), (1590, 205)], borra=2)
    salva(a * dentro * (1 - numero), 'thalasya', 1495, 290, (0, 0, 1920, 2755), 1000)


def gaya():
    c = cinza('amonite')
    rot, _ = nd.label(nd.binary_opening(c > .2, iterations=3))
    so = nd.binary_fill_holes(nd.binary_closing(rot == rot[1370:1420, 1360:1440].max(), iterations=8))
    ys, xs = np.where(so)
    a = luz(c, .16, .92) * nd.gaussian_filter(nd.binary_dilation(so, iterations=2).astype(float), 1.5)
    salva(a, 'gaya', 1392, 1372, (xs.min() - 6, ys.min() - 6, xs.max() + 6, ys.max() + 6))


def zephyra():
    c = cinza('asa')
    a = np.maximum(tinta(c, .25, .93, 81), .55 * tinta(c, .1, .9, 401))
    a *= 1 - poligono(a.shape, [(560, 0), (1080, 0), (1080, 215), (560, 215)], [(720, 1450), (980, 1450), (980, 1859), (720, 1859)])
    salva(a * (a > .06), 'zephyra', 1640, 420, (0, 180, 1900, 1759))


def nixya():
    c = cinza('noite26')
    cx, cy, r = 1006, 945, 868
    salva(luz(c, .3, .7) * disco(c.shape, cx, cy, r, 40), 'nixya', cx, cy, (cx - r, cy - r, cx + r, cy + r))


def aurorya():
    c = cinza('rosa')
    cx, cy, r = 930, 1036, 900
    salva(tinta(c, .2, .95, 301) * disco(c.shape, cx, cy, r, 420), 'aurorya', cx, cy, (cx - r, cy - r, cx + r, cy + r))


def teurgia():
    c = cinza('flammarion')
    x0, y0, x1, y1 = 118, 112, 1808, 1484
    a = tinta(c, .3, .75)[y0:y1, x0:x1]
    a = a * some_na_beira(a.shape, 50)
    salva(a, 'teurgia', 1262 - x0, 284 - y0, (0, 0, a.shape[1], a.shape[0]))


for nome in sys.argv[2:] or ['agni', 'thalasya', 'gaya', 'zephyra', 'nixya', 'aurorya', 'teurgia']:
    globals()[nome]()
