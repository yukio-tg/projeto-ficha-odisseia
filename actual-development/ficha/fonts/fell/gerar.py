"""Refaz os algarismos da IM Fell English na altura das maiúsculas (a original só tem os de estilo antigo).

Uso: python -I gerar.py IMFeENrm28P.ttf IMFeENit28P.ttf   (github.com/google/fonts, ofl/imfellenglish, OFL)
Saída nesta pasta: numeros.woff2 e numeros-italico.woff2, só com 0-9. O CSS (css/palette.css) os põe na
família 'IM Fell English' com unicode-range; as letras continuam vindo do Google Fonts.
"""
import math
import sys
from pathlib import Path

import pathops
from fontTools.fontBuilder import FontBuilder
from fontTools.misc.transform import Transform
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.reverseContourPen import ReverseContourPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ALTURA = 1395           # altura das maiúsculas (H = 1384, I = 1406)
SOBRA = 14              # as curvas passam um pouco da linha, como no O
INCLINACAO = 11         # graus, no itálico
NOMES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']

# algarismo: (largura do desenho, quanto afinar o traço, sobra embaixo, sobra em cima, respiro de cada lado)
MEDIDAS = {
    '0': (830, 0, SOBRA, SOBRA, 75),
    '1': (590, 0, 0, 0, 105),
    '2': (840, 34, 0, SOBRA, 60),
    '3': (690, 6, SOBRA, SOBRA, 80),
    '4': (930, 6, 0, 0, 45),
    '5': (760, 8, SOBRA, 0, 95),
    '6': (850, 12, SOBRA, SOBRA, 75),
    '7': (790, 0, 0, 0, 70),
    '8': (730, 8, SOBRA, SOBRA, 85),
    '9': (850, 14, SOBRA, SOBRA, 75),
}


def ler(fonte, letra, inclinacao=0):
    p = pathops.Path()
    gs = fonte.getGlyphSet()
    gs[fonte.getBestCmap()[ord(letra)]].draw(TransformPen(p.getPen(glyphSet=gs), Transform().skew(-math.radians(inclinacao))))
    p.simplify(fix_winding=True)
    return p


def encaixar(p, largura, embaixo, em_cima):
    """Estica o desenho para a caixa pedida, com a borda esquerda em x = 0."""
    x0, y0, x1, y1 = p.bounds
    return p.transform(*Transform().translate(0, -embaixo).scale(largura / (x1 - x0), (ALTURA + embaixo + em_cima) / (y1 - y0)).translate(-x0, -y0))


def afinar(p, quanto):
    """Tira `quanto` de cada borda: esticar engrossa o traço."""
    if not quanto:
        return p
    borda = pathops.Path(p)
    borda.stroke(quanto * 2, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4)
    borda.convertConicsToQuads()
    return pathops.op(p, borda, pathops.PathOp.DIFFERENCE)


def um(normal):
    """O 1 antigo é um I pequeno. O novo usa a haste e o pé do I maiúsculo, com a bandeira no lugar da serifa de cima."""
    haste = ler(normal, 'I')
    x0, _, x1, _ = haste.bounds
    meio = (x0 + x1) / 2
    corte = pathops.Path()
    pen = corte.getPen()
    pen.moveTo((x0 - 50, -50)); pen.lineTo((x0 - 50, 700)); pen.lineTo((meio - 112, 700)); pen.lineTo((meio - 112, 1500))
    pen.lineTo((meio + 104, 1500)); pen.lineTo((meio + 104, 700)); pen.lineTo((x1 + 50, 700)); pen.lineTo((x1 + 50, -50)); pen.closePath()
    haste = pathops.op(haste, corte, pathops.PathOp.INTERSECTION)
    bandeira = pathops.Path()
    pen = bandeira.getPen()
    pen.moveTo((meio + 100, 1406))
    pen.curveTo((meio + 20, 1385), (meio - 180, 1262), (meio - 330, 1205))
    pen.curveTo((meio - 352, 1190), (meio - 345, 1140), (meio - 312, 1142))
    pen.curveTo((meio - 235, 1165), (meio - 165, 1185), (meio - 90, 1190))
    pen.lineTo((meio + 60, 1190))
    pen.closePath()
    return pathops.op(haste, bandeira, pathops.PathOp.UNION)


def desenhar(normal, italica, n):
    largura, fino, embaixo, em_cima, _ = MEDIDAS[n]
    if n == '0':
        p = ler(italica, 'O', 14)       # o O itálico, endireitado: oval estreita com grosso e fino
    elif n == '1':
        p = um(normal)
    else:
        p = ler(normal, n)
    p = afinar(encaixar(p, largura, embaixo, em_cima), fino)
    return encaixar(p, largura, embaixo, em_cima)


def gerar(normal, italica, inclinacao, estilo, saida):
    fb = FontBuilder(2048, isTTF=True)
    fb.setupGlyphOrder(['.notdef'] + NOMES)
    fb.setupCharacterMap({ord('0') + i: nome for i, nome in enumerate(NOMES)})
    glifos, medidas = {'.notdef': TTGlyphPen(None).glyph()}, {'.notdef': (500, 0)}
    for i, nome in enumerate(NOMES):
        n = str(i)
        largura, *_, respiro = MEDIDAS[n]
        meia = math.tan(math.radians(inclinacao)) * ALTURA / 2      # inclina em volta do meio, sem invadir o vizinho
        p = desenhar(normal, italica, n).transform(*Transform().translate(respiro - meia, 0).skew(math.radians(inclinacao)))
        p.simplify(fix_winding=True)
        tt = TTGlyphPen(None)
        p.draw(Cu2QuPen(ReverseContourPen(tt), 1.5))
        glifos[nome] = tt.glyph()
        medidas[nome] = (largura + 2 * respiro, 0)
    fb.setupGlyf(glifos)
    fb.setupHorizontalMetrics({k: (w, getattr(glifos[k], 'xMin', 0) or 0) for k, (w, _) in medidas.items()})
    fb.setupHorizontalHeader(ascent=1854, descent=-744)     # as mesmas da IM Fell, para não mexer na altura da linha
    fb.setupOS2(sTypoAscender=1854, sTypoDescender=-744, usWinAscent=1854, usWinDescent=744, sCapHeight=ALTURA)
    fb.setupNameTable({'familyName': 'Odisseia Fell Numeros', 'styleName': estilo,
                       'copyright': 'Based on IM Fell English, Copyright (c) 2010, Igino Marini. SIL Open Font License 1.1.'})
    fb.setupPost()
    fb.font.flavor = 'woff2'
    fb.save(saida)


if __name__ == '__main__':
    normal, italica = TTFont(sys.argv[1]), TTFont(sys.argv[2])
    pasta = Path(__file__).parent
    gerar(normal, italica, 0, 'Regular', pasta / 'numeros.woff2')
    gerar(normal, italica, INCLINACAO, 'Italic', pasta / 'numeros-italico.woff2')
