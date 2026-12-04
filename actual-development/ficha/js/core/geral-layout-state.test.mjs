import test from 'node:test';
import assert from 'node:assert/strict';
import {
    PADRAO,
    COLUNAS,
    normalizarLayout,
    posicionar,
    compactar,
    redimensionar,
    enquadramento,
    moldura,
    colocar,
    padraoPara,
} from './geral-layout-state.js';

const sobrepoe = (a, ha, b, hb) =>
    a.col < b.col + b.w && b.col < a.col + a.w && a.row < b.row + hb && b.row < a.row + ha;

function semSobreposicao(cards, alturas) {
    const ids = Object.keys(cards);
    for (const i of ids) for (const j of ids) {
        if (i >= j) continue;
        assert.equal(sobrepoe(cards[i], alturas[i], cards[j], alturas[j]), false, `${i} e ${j} se sobrepõem`);
    }
}

test('normalizarLayout descarta o layout antigo e entradas sem versão', () => {
    const base = { v: 3, modelo: 'modulos', cards: PADRAO, retrato: { z: 1, x: 0, y: 0, r: 0 } };
    assert.deepEqual(normalizarLayout(null), base);
    assert.deepEqual(normalizarLayout(undefined), base);
    assert.deepEqual(normalizarLayout({ ordem: ['hp'], w: { nome: 5 }, retrato: { z: 2, x: 0, y: 0 } }), base);
});

test('normalizarLayout corrige col+w>12, w abaixo do mínimo, row negativa e NaN', () => {
    const l = normalizarLayout({ v: 3, modelo: 'modulos', cards: { vitais: { col: 11, row: -3, w: 1, h: NaN } } });
    assert.equal(l.cards.vitais.w, 3);
    assert.equal(l.cards.vitais.col, 9);
    assert.equal(l.cards.vitais.row, 0);
    assert.equal(l.cards.vitais.h, null);
    assert.deepEqual(l.cards.identidade, PADRAO.identidade);
});

test('normalizarLayout mantém um layout v2 válido e limita o retrato', () => {
    const cards = { ...PADRAO, vitais: { col: 0, row: 5, w: 6, h: 20 } };
    const l = normalizarLayout({ v: 3, modelo: 'modulos', cards, retrato: { z: 9, x: 500, y: -500, r: 150 } });
    assert.deepEqual(l.cards.vitais, { col: 0, row: 5, w: 6, h: 20 });
    assert.deepEqual(l.retrato, { z: 3, x: 100, y: -100, r: 100 });
});

test('posicionar empurra quem está no caminho e compacta', () => {
    const cards = {
        a: { col: 0, row: 0, w: 6, h: null },
        b: { col: 6, row: 0, w: 6, h: null },
        c: { col: 0, row: 10, w: 12, h: null },
    };
    const alturas = { a: 5, b: 5, c: 5 };
    const r = posicionar(cards, alturas, 'c', 0, 0);
    semSobreposicao(r, alturas);
    assert.equal(r.c.row, 0);
    assert.equal(r.a.row, 5);
    assert.equal(r.b.row, 5);
});

test('compactar sobe cada card até encostar', () => {
    const cards = {
        a: { col: 0, row: 0, w: 6, h: null },
        b: { col: 0, row: 50, w: 6, h: null },
        c: { col: 6, row: 80, w: 6, h: null },
    };
    const r = compactar(cards, { a: 5, b: 5, c: 5 });
    assert.equal(r.a.row, 0);
    assert.equal(r.b.row, 5);
    assert.equal(r.c.row, 0);
});

test('posicionar prende o card dentro da grade', () => {
    const cards = { a: { col: 0, row: 0, w: 6, h: null } };
    assert.equal(posicionar(cards, { a: 5 }, 'a', 20, 0).a.col, COLUNAS - 6);
    assert.equal(posicionar(cards, { a: 5 }, 'a', -4, -9).a.col, 0);
    assert.equal(posicionar(cards, { a: 5 }, 'a', -4, -9).a.row, 0);
});

test('redimensionar respeita mínimo e máximo e não deixa sobrepor', () => {
    const alturas = { retrato: 48, identidade: 30, origem: 20, vitais: 15, combate: 25, atributos: 50 };
    const base = compactar(PADRAO, alturas);
    assert.equal(redimensionar(base, alturas, 'vitais', 1, null).vitais.w, 3);
    const largo = redimensionar(base, alturas, 'vitais', 40, null);
    assert.equal(largo.vitais.w, COLUNAS);
    assert.equal(largo.vitais.col, 0);
    semSobreposicao(largo, alturas);
    assert.equal(redimensionar(base, alturas, 'vitais', 5, 40).vitais.h, 40);
});

test('moldura e enquadramento limitam os valores', () => {
    assert.equal(moldura(150), 100);
    assert.equal(moldura(-5), 0);
    assert.equal(moldura(NaN), 0);
    assert.deepEqual(enquadramento(1, 30, -30), { z: 1, x: 0, y: 0 });
    assert.deepEqual(enquadramento(2, 80, -10), { z: 2, x: 50, y: -10 });
    assert.equal(enquadramento(9, 0, 0).z, 3);
});

test('colocar em espaço livre apenas posiciona; sobre um único card troca os dois de lugar', () => {
    const cards = {
        a: { col: 0, row: 0, w: 6, h: null },
        b: { col: 6, row: 0, w: 6, h: null },
        c: { col: 0, row: 5, w: 6, h: null },
    };
    const alt = { a: 5, b: 5, c: 5 };
    const troca = colocar(cards, alt, 'a', 6, 0);
    assert.equal(troca.tipo, 'troca');
    assert.deepEqual([troca.cards.a.col, troca.cards.a.row, troca.cards.b.col, troca.cards.b.row], [6, 0, 0, 0]);
    semSobreposicao(troca.cards, alt);
    const livre = colocar({ a: cards.a, c: cards.c }, alt, 'a', 6, 0);
    assert.equal(livre.tipo, 'livre');
    assert.equal(livre.cards.a.col, 6);
});

test('colocar sobre dois ou mais cards é recusado; troca com tamanhos diferentes se acomoda sem sobrepor', () => {
    const cards = {
        a: { col: 0, row: 0, w: 12, h: null },
        b: { col: 0, row: 5, w: 6, h: null },
        c: { col: 6, row: 5, w: 6, h: null },
    };
    const alt = { a: 5, b: 5, c: 5 };
    assert.equal(colocar(cards, alt, 'a', 0, 5), null); // cobriria b e c
    // y (8 col) não cabe no lugar antigo de x sem encostar nele: a troca vale e o excedente desce
    const largo = { x: { col: 0, row: 0, w: 4, h: null }, y: { col: 4, row: 0, w: 8, h: null } };
    const r = colocar(largo, { x: 5, y: 5 }, 'x', 6, 0);
    assert.equal(r.tipo, 'troca');
    semSobreposicao(r.cards, { x: 5, y: 5 });
    assert.deepEqual([r.cards.y.col, r.cards.y.row], [0, 0]);
});

test('padraoPara reproduz o layout original: retrato estica até o fim de identidade+origem', () => {
    const alt = { retrato: 4, identidade: 8, origem: 4, vitais: 9, combate: 7, atributos: 14 };
    const p = padraoPara(alt);
    assert.equal(p.retrato.h, 12);
    assert.deepEqual([p.retrato.col, p.identidade.col, p.origem.col, p.origem.w], [0, 3, 3, 9]);
    assert.deepEqual([p.vitais.col, p.vitais.w, p.atributos.col, p.atributos.w], [0, 6, 6, 6]);
    assert.equal(p.origem.row, 8);
    assert.equal(p.vitais.row, 12);
    assert.equal(p.combate.row, 21);
    semSobreposicao(p, { ...alt, retrato: 12 });
});
