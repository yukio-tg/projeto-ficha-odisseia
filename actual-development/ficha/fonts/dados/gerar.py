"""Gera a fonte "Odisseia Dados": d4, d6, d8, d10, d12 e d20 com o número vazado.

Uso: python -I gerar.py caminho/para/Cinzel[wght].ttf
Os números vêm da Cinzel Bold (OFL). Saída: odisseia-dados.ttf e .woff2 nesta pasta.

Digitar "d4", "d6", "d8", "d10", "d12" ou "d20" com a fonte vira o ícone (ligadura).
Também há um código para cada dado: U+E004, U+E006, U+E008, U+E010, U+E012, U+E020.
"""
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.ttLib.removeOverlaps import removeOverlaps
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen, RecordingPen
from fontTools.pens.areaPen import AreaPen
from fontTools.pens.reverseContourPen import ReverseContourPen
from fontTools.pens.transformPen import TransformPen
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
import pathops

# Mesmos desenhos de FORMAS_DADO em js/ui/skills.js (caixa 24x24, y para baixo).
# Formas: lista de pontos; ('r', x, y, w, h, rx) é retângulo arredondado.
DADOS = {
    4:  ([(12, 2.5), (22, 20.5), (2, 20.5)], 17.5, 8.5),
    6:  (('r', 3, 3, 18, 18, 2.5), 16, 10),
    8:  ([(12, 1.5), (22.5, 12), (12, 22.5), (1.5, 12)], 15.5, 9.5),
    10: ([(12, 1.5), (22, 10), (12, 22.5), (2, 10)], 14, 7.5),
    12: ([(12, 1.8), (22, 9.2), (18.2, 21), (5.8, 21), (2, 9.2)], 16, 7.5),
    20: ([(12, 1.2), (21.6, 6.6), (21.6, 17.4), (12, 22.8), (2.4, 17.4), (2.4, 6.6)], 14.6, 7),
}
ESCALA = 46          # unidades da fonte por unidade da caixa: o ícone tem 1104 de altura (1,1 em)
NUMERO = 1.35        # números maiores que no SVG, centrados no mesmo ponto
BASE_Y = -230        # quanto o ícone desce abaixo da linha de base
MARGEM = 30          # espaço de cada lado do ícone
VAO = 90             # entre o multiplicador e o dado: 1,5 px num campo de 17 px
NOMES_DIGITOS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']


def ponto(x, y):
    return (round(MARGEM + x * ESCALA), round(BASE_Y + (24 - y) * ESCALA))


def desenhar_forma(pen, forma):
    if forma[0] == 'r':
        _, x, y, w, h, r = forma
        pen.moveTo(ponto(x + r, y))
        pen.lineTo(ponto(x + w - r, y)); pen.qCurveTo(ponto(x + w, y), ponto(x + w, y + r))
        pen.lineTo(ponto(x + w, y + h - r)); pen.qCurveTo(ponto(x + w, y + h), ponto(x + w - r, y + h))
        pen.lineTo(ponto(x + r, y + h)); pen.qCurveTo(ponto(x, y + h), ponto(x, y + h - r))
        pen.lineTo(ponto(x, y + r)); pen.qCurveTo(ponto(x, y), ponto(x + r, y))
    else:
        pts = [ponto(*p) for p in forma]
        pen.moveTo(pts[0])
        for p in pts[1:]:
            pen.lineTo(p)
    pen.closePath()


def area(rec):
    a = AreaPen()
    rec.replay(a)
    return a.value


def com_sentido(rec, horario):
    """Repassa o contorno no sentido pedido (horário = cheio no TrueType; anti-horário = vazado)."""
    out = RecordingPen()
    (rec.replay(ReverseContourPen(out)) if (area(rec) < 0) != horario else rec.replay(out))
    return out


def vaos(fonte, escala=1, subida=0):
    """Menor distância, linha a linha, entre cada algarismo e cada dado à direita dele: {(algarismo, lados): vão}."""
    gs = fonte.getGlyphSet()

    def faixas(nome, k=1, dy=0):
        p = pathops.Path()
        gs[nome].draw(TransformPen(p.getPen(glyphSet=gs), (k, 0, 0, k, 0, dy)))
        out = {}
        for y in range(-20, 760, 20):
            faixa = pathops.Path()
            pen = faixa.getPen()
            pen.moveTo((-500, y)); pen.lineTo((-500, y + 20)); pen.lineTo((3000, y + 20)); pen.lineTo((3000, y)); pen.closePath()
            corte = pathops.op(p, faixa, pathops.PathOp.INTERSECTION)
            if list(corte.segments):
                out[y] = corte.bounds
        return out

    dados = {lados: faixas(f'dado{lados}') for lados in DADOS}
    out = {}
    for n in NOMES_DIGITOS:
        num = faixas(n, escala, subida)
        for lados, dado in dados.items():
            out[n, lados] = min(gs[n].width * escala - num[y][2] + dado[y][0] for y in num if y in dado)
    return out


def encostar_multiplicador(fonte):
    """Kerning do número com o dado ("2d6"): sobra sempre VAO, qualquer que seja o formato do dado."""
    pares = '\n'.join(f'  pos {n} dado{lados} {round(VAO - v)};' for (n, lados), v in vaos(fonte).items())
    addOpenTypeFeaturesFromString(fonte, f'feature kern {{\n{pares}\n}} kern;', tables=['GPOS'])


def main(cinzel_path):
    cinzel = instantiateVariableFont(TTFont(cinzel_path), {'wght': 700})
    # traços que se cruzam (o 4 da Cinzel) virariam ilha cheia dentro do vazado
    removeOverlaps(cinzel, ['d', 'D'] + NOMES_DIGITOS)
    upm = cinzel['head'].unitsPerEm
    gs = cinzel.getGlyphSet()
    larguras = cinzel['hmtx'].metrics

    def contorno(nome):
        rec = DecomposingRecordingPen(gs)
        gs[nome].draw(rec)
        return rec

    glifos, metricas, cmap = {}, {}, {}
    vazio = TTGlyphPen(None)
    glifos['.notdef'] = vazio.glyph(); metricas['.notdef'] = (500, 0)
    glifos['space'] = TTGlyphPen(None).glyph(); metricas['space'] = (larguras['space'][0], 0); cmap[32] = 'space'

    # 'd', 'D' e os dígitos da Cinzel: entrada das ligaduras e o que aparece se não formar dado
    for car, nome in [('d', 'd'), ('D', 'D')] + [(str(i), n) for i, n in enumerate(NOMES_DIGITOS)]:
        pen = TTGlyphPen(None)
        contorno(nome).replay(pen)
        glifos[nome] = pen.glyph()
        metricas[nome] = (larguras[nome][0], glifos[nome].xMin if hasattr(glifos[nome], 'xMin') else 0)
        cmap[ord(car)] = nome

    largura_icone = round(24 * ESCALA + 2 * MARGEM)
    for lados, (forma, y_base, tam) in DADOS.items():
        nome = f'dado{lados}'
        pen = TTGlyphPen(None)
        forma_rec = RecordingPen()
        desenhar_forma(forma_rec, forma)
        com_sentido(forma_rec, horario=True).replay(pen)
        # número: Cinzel Bold no mesmo tamanho e posição do SVG, contorno invertido = vazado
        texto = [NOMES_DIGITOS[int(c)] for c in str(lados)]
        tam_novo = tam * NUMERO
        y_base += 0.35 * (tam_novo - tam)  # o centro do número (altura ~0,7 do tamanho) não sai do lugar
        tam = tam_novo
        k = tam * ESCALA / upm
        largura_txt = sum(larguras[n][0] for n in texto) * k
        x = MARGEM + 12 * ESCALA - largura_txt / 2
        y = BASE_Y + (24 - y_base) * ESCALA
        for n in texto:
            com_sentido(contorno(n), horario=False).replay(TransformPen(pen, (k, 0, 0, k, x, y)))
            x += larguras[n][0] * k
        glifos[nome] = pen.glyph()
        metricas[nome] = (largura_icone, MARGEM)
        cmap[int(f'E0{lados:02d}', 16)] = nome

    ordem = list(glifos)
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(ordem)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glifos)
    for n, g in glifos.items():  # lsb real de cada glifo
        g.recalcBounds(fb.font['glyf'])
        metricas[n] = (metricas[n][0], getattr(g, 'xMin', 0))
    fb.setupHorizontalMetrics(metricas)
    fb.setupHorizontalHeader(ascent=976, descent=-372)
    fb.setupNameTable({
        'familyName': 'Odisseia Dados', 'styleName': 'Regular',
        'copyright': 'Números: Copyright 2020 The Cinzel Project Authors (https://github.com/NDISCOVER/Cinzel)',
        'licenseDescription': 'SIL Open Font License 1.1', 'licenseInfoURL': 'https://openfontlicense.org',
    })
    fb.setupOS2(sTypoAscender=976, sTypoDescender=-372, usWinAscent=976, usWinDescent=372, sCapHeight=700, sxHeight=700)
    fb.setupPost()
    ligas = '\n'.join(
        f'  sub {d} {" ".join(NOMES_DIGITOS[int(c)] for c in str(lados))} by dado{lados};'
        for lados in sorted(DADOS, key=lambda n: -len(str(n))) for d in ('d', 'D'))
    addOpenTypeFeaturesFromString(fb.font, f'feature liga {{\n{ligas}\n}} liga;')
    encostar_multiplicador(fb.font)

    pasta = Path(__file__).parent
    fb.save(pasta / 'odisseia-dados.ttf')
    fb.font.flavor = 'woff2'
    fb.save(pasta / 'odisseia-dados.woff2')
    print('ok:', ', '.join(f'dado{n}' for n in DADOS))


if __name__ == '__main__':
    main(sys.argv[1])
