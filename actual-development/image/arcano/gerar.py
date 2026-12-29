"""Gera o pergaminho e as gravuras em tinta (fundo transparente) da página arcana.

Uso: python -I gerar.py PASTA [nome ...]   (precisa de pillow, numpy e scipy; sem nomes, gera tudo)
PASTA guarda os originais do Wikimedia Commons, com os nomes curtos listados em LICENCA.txt.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ORIGEM, SAIDA = Path(sys.argv[1]), Path(__file__).parent
TINTA = (38, 21, 9)


def cinza(nome):
    return np.asarray(Image.open(ORIGEM / nome).convert('L'), float) / 255


def tinta(nome, preto=.3, branco=.75, papel=41):
    """Opacidade da tinta: 0 no papel (medido em volta de cada ponto), 1 no traço."""
    c = cinza(nome)
    fundo = nd.gaussian_filter(nd.maximum_filter(nd.gaussian_filter(c, 1), papel), papel / 2)
    return np.clip((branco - c / np.maximum(fundo, .05)) / (branco - preto), 0, 1)


def recorte(a, *formas):
    """Mantém só o que cai nas formas: ('o', caixa) elipse ou ('p', pontos) polígono."""
    m = Image.new('L', a.shape[::-1])
    d = ImageDraw.Draw(m)
    for tipo, pts in formas:
        d.ellipse(pts, fill=255) if tipo == 'o' else d.polygon(pts, fill=255)
    return a * nd.gaussian_filter(np.asarray(m, float) / 255, 1.5)


def ruido(forma, grao, semente=5):
    h, w = forma
    r = nd.gaussian_filter(np.random.default_rng(semente).standard_normal((h // 4 + 2, w // 4 + 2)), grao)
    return nd.zoom(r / abs(r).max(), 4, order=1)[:h, :w]


def falha(a, falta):
    """Tira tinta onde falta > 0: o traço afina e quebra, como pena secando (não borra)."""
    f = np.clip(falta, 0, 1)
    return np.clip((a - f) / np.maximum(1 - f, .02), 0, 1) * (f < 1)


def gasta_bordas(a, faixa, semente=5):
    h, w = a.shape
    y, x = np.mgrid[:h, :w]
    borda = np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y))
    return falha(a, 1 - (borda + ruido(a.shape, 7, semente) * faixa * .9) / faixa)


def salva(a, nome, largura, qualidade=60):
    ys, xs = np.where(a > .25)
    a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    m = Image.fromarray((a * 255).astype('uint8'))
    if m.width > largura:
        m = m.resize((largura, round(m.height * largura / m.width)), Image.LANCZOS)
    im = Image.new('RGBA', m.size, TINTA + (0,))
    im.putalpha(m)
    im.save(SAIDA / f'{nome}.webp', quality=40, alpha_quality=qualidade, method=6)
    print(nome, im.size, (SAIDA / f'{nome}.webp').stat().st_size // 1024, 'KB')


def veias():
    a = tinta('veias.jpg')
    tronco = ('p', [(300, 90), (520, 90), (520, 222), (716, 222), (716, 308), (556, 308), (560, 640), (560, 918), (252, 918), (252, 308), (98, 308), (98, 222), (300, 222)])
    salva(recorte(a, tronco), 'veias', 620)


def cerebro():
    salva(tinta('cerebro.jpg', .25, .7), 'cerebro', 640, 50)


def mao():
    salva(recorte(tinta('mao.jpg', .3, .7), ('o', (32, 32, 922, 922))), 'mao', 560)


def ossos():
    """Mão da alma: os ossos da gravura e, em volta, o contorno da carne riscado à pena."""
    a = tinta('ossos.jpg', .42, .86, 31)
    h, w = a.shape
    a = np.pad(a[int(h * .112):int(h * .446), int(w * .165):int(w * .485)], ((35, 130), (45, 45)))
    rot, n = nd.label(nd.binary_closing(a > .3, iterations=3))
    osso = nd.binary_fill_holes(rot == 1 + int(np.argmax(nd.sum(a > .3, rot, range(1, n + 1)))))
    h, w = a.shape
    base = int(np.where(osso.any(1))[0].max())
    x0, x1 = np.where(osso[base - 80])[0][[0, -1]]
    extra = Image.new('L', (w, h))  # o pulso e a pele entre o mínimo e o anelar
    for pts in ([(x0 + 4, base - 100), (x1 - 4, base - 100), (x1 - 12, base + 30), (x1 + 8, h), (x0 - 8, h), (x0 + 8, base + 30)], [(124, 345), (172, 345), (172, 440), (124, 440)]):
        ImageDraw.Draw(extra).polygon(pts, fill=255)

    def perto(m, r):
        return nd.distance_transform_edt(~m) < r
    carne = nd.binary_fill_holes(~perto(~perto(osso | (np.asarray(extra) > 0), 23), 6))  # engorda e fecha: os ossos da palma se juntam, os dedos não
    y = np.mgrid[:h, :w][0]

    def risco(folga, grossura, falta, semente):
        borda = nd.gaussian_filter(nd.distance_transform_edt(carne) - nd.distance_transform_edt(~carne), 7) + ruido(a.shape, 6, semente) * 4
        some = np.clip((y - base + 20) / 105, 0, 1)
        return falha(np.clip(grossura - abs(borda - folga), 0, 1), np.clip(ruido(a.shape, 7, semente + 1) * falta, 0, 1) + some)
    pele = np.maximum(risco(0, 2.6, .8, 3), risco(-7, 1.5, 2.2, 8) * .8)
    salva(np.maximum(a * nd.gaussian_filter(nd.binary_dilation(osso, iterations=4).astype(float), 1), pele) ** .7, 'ossos', 460)


def azoth():
    salva(gasta_bordas(tinta('azoth.jpg', .3, .72), 46), 'azoth', 717)


def rebis():
    salva(recorte(tinta('rebis.jpg', .38, .72), ('o', (36, 40, 602, 772))), 'rebis', 566)


def solelua():
    a = tinta('solelua.jpg', .35, .74)[:790]
    salva(gasta_bordas(a[45:775, 38:592], 60, 9), 'solelua', 554)


def atlas():
    a = tinta('atlas.jpg', .32, .72)[:800]
    figura = ('p', [(300, 45), (330, 32), (400, 30), (440, 45), (480, 75), (505, 105), (545, 118), (572, 140), (590, 172), (640, 185), (668, 215), (680, 300), (668, 350), (640, 378), (600, 372), (540, 345), (560, 375), (622, 425), (628, 500), (590, 530), (540, 528), (500, 520), (500, 660), (560, 702), (718, 708), (718, 768), (36, 768), (36, 700), (50, 672), (100, 672), (95, 562), (130, 548), (200, 545), (212, 590), (205, 680), (320, 690), (310, 590), (300, 530), (230, 535), (150, 515), (128, 470), (130, 440), (165, 415), (190, 390), (110, 375), (60, 350), (40, 290), (45, 220), (60, 205), (130, 165), (105, 160), (105, 130), (130, 112), (175, 120), (205, 140), (225, 95), (255, 65)])
    salva(recorte(a, figura), 'atlas', 700)


def torax():
    a = tinta('torax.jpg', .3, .8)
    a[:115] = 0
    salva(a, 'torax', 460, 50)


def vasos():
    salva(gasta_bordas(tinta('vasos.jpg', .32, .74), 34, 3), 'vasos', 518)


def dragao():
    a = tinta('dragao.png', .25, .7)
    h, w = a.shape
    y, x = np.mgrid[:h, :w]
    longe = np.hypot((x - w * .47) / (w * .5), (y - h * .62) / (h * .47))
    salva(falha(a, (longe + ruido(a.shape, 12) * .16 - .74) / .3), 'dragao', 820, 50)


def esqueleto():
    a = tinta('esqueleto.jpg', .25, .74)
    a[:34] = a[:105, :264] = a[:105, 390:] = 0
    h, w = a.shape
    y, x = np.mgrid[:h, :w]
    salva(falha(a, (y + ruido(a.shape, 9) * 60 - h * .8) / (h * .17)), 'esqueleto', 620)


def alado():
    """Costas de Vesalius + asa de Dürer: a pintura vira traço pela diferença entre borrões."""
    c = np.asarray(Image.open(ORIGEM / 'asa.jpg').convert('RGB'), float) @ [.35, .5, .15] / 255
    papel = nd.gaussian_filter(nd.maximum_filter(nd.gaussian_filter(c, 2), 61), 60)
    fino, medio, largo = (nd.gaussian_filter(c, s) for s in (1.1, 7, 22))
    corpo = nd.binary_fill_holes(nd.binary_closing(nd.gaussian_filter(c / papel, 3) < .9, iterations=9))
    rot, n = nd.label(corpo)
    corpo = rot == 1 + int(np.argmax(nd.sum(corpo, rot, range(1, n + 1))))
    traco = np.clip((medio - fino) * 9, 0, 1) + np.clip((largo - medio) * 3.2, 0, .6)
    pena = traco * .95 + np.clip((.93 - c / papel) / .75, 0, 1) ** 1.4 * .42
    pena = np.clip(pena * nd.gaussian_filter(corpo.astype(float), 2.5), 0, 1)

    larg, alt, esc = 2160, 940, 1.38
    b = tinta('costas.jpg', .3, .72)
    b[:118, :290] = b[:30] = 0
    dentro = nd.binary_closing(b > .45, iterations=5)
    dentro[655:662, 205:500] = True
    dentro[662:] = False
    dentro = nd.binary_fill_holes(dentro)
    rot, n = nd.label(dentro)
    dentro = nd.binary_opening(rot == 1 + int(np.argmax(nd.sum(dentro, rot, range(1, n + 1)))), iterations=2)
    ox, oy = int(larg / 2 - 332 * esc), 20 - int(35 * esc)

    def encaixa(m):
        m = nd.zoom(m.astype('float32'), esc, order=1)
        f = np.zeros((alt, larg), 'float32')
        h = min(alt, oy + m.shape[0])
        f[0:h, ox:ox + m.shape[1]] = m[-oy:h - oy]
        return f
    figura, dentro = encaixa(b), encaixa(dentro)

    e, raiz, alvo = .39, (1960, 560), (int(ox + 262 * esc), int(oy + 235 * esc))
    i = Image.fromarray((pena * 255).astype('uint8'))
    i = i.resize((int(i.width * e), int(i.height * e)), Image.LANCZOS)
    lona = Image.new('L', (larg * 2, alt * 2))
    lona.paste(i, (int(larg - raiz[0] * e), int(alt - raiz[1] * e)))
    lona = lona.rotate(-37, center=(larg, alt), resample=Image.BICUBIC)
    asa = np.asarray(lona.crop((larg - alvo[0], alt - alvo[1], 2 * larg - alvo[0], 2 * alt - alvo[1])), float) / 255
    eixo = 2 * int(ox + 332 * esc) - np.arange(larg)
    outra = np.where((eixo >= 0) & (eixo < larg), asa[:, np.clip(eixo, 0, larg - 1)], 0)
    f = np.maximum(np.maximum(asa, outra) * (1 - nd.gaussian_filter(dentro, 1)), figura * nd.gaussian_filter(nd.maximum_filter(dentro, 7), 1))
    y = np.mgrid[:alt, :larg][0]
    salva(falha(f, (y + ruido(f.shape, 10) * 70 - 720) / 150), 'alado', 1600, 45)


def pergaminho():
    """Uma folha só, feita de quatro papéis: manchas (6), vinco (7), pintas (4) e borda escura (1).

    Sai em cinza, com média 50%: no CSS, background-blend-mode: overlay passa o relevo para qualquer cor de papel.
    """
    larg, alt = 2400, 1600

    def folha(nome, corta):
        i = Image.open(ORIGEM / nome).convert('L')
        i = i.crop((corta, corta, i.width - corta, i.height - corta)).rotate(90, expand=True)
        f = np.asarray(i.resize((larg, alt), Image.LANCZOS), float)
        return f / f.mean()
    manchas, vinco, pintas, borda = (folha(f'papel{n}.jpg', c) for n, c in ((6, 70), (7, 40), (4, 50), (1, 0)))
    m = manchas ** 1.5 * np.clip(vinco, .6, 1.3) ** 1.2 * np.clip(pintas / nd.gaussian_filter(pintas, 120), .5, 1.2) * np.clip(borda, .35, 1.25) ** .7
    m /= nd.gaussian_filter(m, 110) ** .6  # as manchas grandes pela metade: clareavam demais o papel embaixo do texto
    y, x = np.mgrid[:alt, :larg]
    ate = np.minimum(np.minimum(x, larg - 1 - x), np.minimum(y, alt - 1 - y)) + ruido((alt, larg), 9, 7) * 75
    queima = np.clip(1 - ate / 170, 0, 1) ** 2.2
    m = np.clip(.5 + (.5 * m / np.median(m) - .5) * 1.5, .04, 1) * (1 - queima * .85)
    Image.fromarray((m * 255).astype('uint8')).save(SAIDA / 'pergaminho.webp', quality=40, method=6)
    print('pergaminho', (SAIDA / 'pergaminho.webp').stat().st_size // 1024, 'KB', 'média', m.mean().round(3), 'faixa', np.percentile(m, (1, 10, 50, 90, 99)).round(2))


FORCA_LEVE = .3  # 1 = igual ao pergaminho, 0 = papel liso


def pergaminho_leve():
    """O mesmo papel com menos diferença entre claro e escuro: fica atrás do texto em todas as páginas da ficha."""
    m = np.asarray(Image.open(SAIDA / 'pergaminho.webp').convert('L'), float)
    Image.fromarray((128 + (m - 128) * FORCA_LEVE).astype('uint8')).save(SAIDA / 'pergaminho-leve.webp', quality=50, method=6)
    print('pergaminho_leve', (SAIDA / 'pergaminho-leve.webp').stat().st_size // 1024, 'KB')


TUDO = (pergaminho, pergaminho_leve, alado, veias, cerebro, mao, ossos, azoth, rebis, solelua, atlas, torax, vasos, dragao, esqueleto)
for f in TUDO:
    if len(sys.argv) < 3 or f.__name__ in sys.argv[2:]:
        f()
