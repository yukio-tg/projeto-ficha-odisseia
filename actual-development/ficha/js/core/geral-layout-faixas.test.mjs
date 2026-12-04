import test from 'node:test';
import assert from 'node:assert/strict';
import {
    CARD_IDS,
    COLUNAS,
    LARGURA_MIN,
    padrao,
    normalizar,
    mover,
    mudarDivisor,
    definirAltura,
} from './geral-layout-faixas.js';

const ids = l => l.faixas.flatMap(f => f.cols.flatMap(c => c.ids));

function invariantes(l) {
    assert.deepEqual([...ids(l)].sort(), [...CARD_IDS].sort(), 'cada card exatamente uma vez');
    for (const f of l.faixas) {
        assert.ok(f.cols.length > 0, 'faixa vazia');
        assert.equal(f.cols.reduce((s, c) => s + c.w, 0), COLUNAS, 'faixa soma 12');
        for (const c of f.cols) {
            assert.ok(c.ids.length > 0, 'coluna vazia');
            assert.ok(c.w >= Math.max(...c.ids.map(i => LARGURA_MIN[i])), 'abaixo do mínimo');
        }
    }
}

test('o padrão reproduz o layout original: retrato | identidade+origem, depois vitais+combate | atributos', () => {
    const l = padrao();
    invariantes(l);
    assert.deepEqual(l.faixas.map(f => f.cols.map(c => c.ids)), [
        [['retrato'], ['identidade', 'origem']],
        [['vitais', 'combate'], ['atributos']],
    ]);
    assert.deepEqual(l.faixas.map(f => f.cols.map(c => c.w)), [[3, 9], [6, 6]]);
});

test('normalizar devolve o padrão para entrada ausente, antiga ou de outro modelo', () => {
    const base = normalizar(null);
    assert.deepEqual(normalizar(undefined), base);
    assert.deepEqual(normalizar({ v: 2, cards: {} }), base);
    assert.deepEqual(normalizar({ v: 3, modelo: 'modulos', cards: {} }), base);
    assert.deepEqual(base.faixas, padrao().faixas);
});

test('normalizar conserta ids repetidos, desconhecidos, faltantes e larguras inválidas', () => {
    const l = normalizar({
        v: 3, modelo: 'faixas',
        faixas: [
            { cols: [{ w: 1, ids: ['retrato', 'retrato', 'zumbi'] }, { w: 'x', ids: ['vitais'] }, { w: 50, ids: [] }] },
            { cols: [] },
        ],
    });
    invariantes(l);
    assert.equal(l.faixas[0].cols[0].ids.filter(i => i === 'retrato').length, 1);
});

test('normalizar move colunas que não cabem (somar mínimos > 12) para uma nova faixa', () => {
    const cols = ['retrato', 'identidade', 'origem', 'vitais', 'combate', 'atributos'].map(i => ({ w: 2, ids: [i] }));
    const l = normalizar({ v: 3, modelo: 'faixas', faixas: [{ cols }] });
    invariantes(l);
    assert.ok(l.faixas.length > 1);
});

test('mover para a pilha de outra coluna', () => {
    const l = mover(padrao(), 'atributos', { tipo: 'pilha', alvo: 'vitais', depois: false });
    invariantes(l);
    assert.deepEqual(l.faixas[1].cols.map(c => c.ids), [['atributos', 'vitais', 'combate']]);
    assert.equal(l.faixas[1].cols[0].w, COLUNAS); // a coluna vazia cedeu a largura
});

test('mover para uma nova coluna divide a largura sem passar do mínimo de ninguém', () => {
    const l = mover(padrao(), 'combate', { tipo: 'coluna', alvo: 'atributos', depois: true });
    invariantes(l);
    assert.deepEqual(l.faixas[1].cols.map(c => c.ids), [['vitais'], ['atributos'], ['combate']]);
});

test('mover para uma nova faixa antes e depois', () => {
    const a = mover(padrao(), 'atributos', { tipo: 'faixa', alvo: 'retrato', depois: false });
    invariantes(a);
    assert.deepEqual(a.faixas[0].cols.map(c => c.ids), [['atributos']]);
    const b = mover(padrao(), 'retrato', { tipo: 'faixa', alvo: 'atributos', depois: true });
    invariantes(b);
    assert.deepEqual(b.faixas.at(-1).cols.map(c => c.ids), [['retrato']]);
});

test('mover para si mesmo não muda nada; destino impossível devolve o layout intacto', () => {
    const l = padrao();
    assert.deepEqual(mover(l, 'vitais', { tipo: 'pilha', alvo: 'vitais', depois: true }), l);
    // faixa já cheia de colunas mínimas: 4 colunas de 3 não deixam espaço para a quinta
    const cheia = normalizar({ v: 3, modelo: 'faixas', faixas: [{ cols: [
        { w: 3, ids: ['origem'] }, { w: 3, ids: ['vitais'] }, { w: 3, ids: ['combate'] }, { w: 3, ids: ['retrato'] }] },
        { cols: [{ w: 12, ids: ['identidade', 'atributos'] }] }] });
    invariantes(cheia);
    const r = mover(cheia, 'atributos', { tipo: 'coluna', alvo: 'origem', depois: true });
    assert.deepEqual(r, cheia);
});

test('mudarDivisor move a fronteira em doze avos e respeita os mínimos', () => {
    const l = mudarDivisor(padrao(), 1, 0, 2);
    invariantes(l);
    assert.deepEqual(l.faixas[1].cols.map(c => c.w), [8, 4].map((w, i) => (i ? Math.max(w, LARGURA_MIN.atributos) : w)));
    const lim = mudarDivisor(padrao(), 1, 0, 99);
    invariantes(lim);
    assert.equal(lim.faixas[1].cols[1].w, LARGURA_MIN.atributos);
    assert.equal(mudarDivisor(padrao(), 1, 0, -99).faixas[1].cols[0].w, LARGURA_MIN.combate);
});

test('definirAltura grava em px e remove com null', () => {
    const l = definirAltura(padrao(), 'retrato', 321.4);
    assert.equal(l.h.retrato, 321);
    assert.equal(definirAltura(l, 'retrato', null).h.retrato, undefined);
    assert.equal(definirAltura(l, 'retrato', 3).h.retrato, undefined); // abaixo do útil = automático
});

test('sequência aleatória de movimentos mantém todas as invariantes', () => {
    let seed = 7;
    const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
    let l = padrao();
    const tipos = ['pilha', 'coluna', 'faixa'];
    for (let k = 0; k < 400; k++) {
        const id = CARD_IDS[rnd(CARD_IDS.length)];
        const alvo = CARD_IDS[rnd(CARD_IDS.length)];
        l = mover(l, id, { tipo: tipos[rnd(3)], alvo, depois: !!rnd(2) });
        if (rnd(3) === 0) l = mudarDivisor(l, rnd(l.faixas.length), rnd(3), rnd(5) - 2);
        invariantes(l);
    }
});
