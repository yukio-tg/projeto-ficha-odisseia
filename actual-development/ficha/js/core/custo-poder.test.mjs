// node --test js/core/custo-poder.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comPmAMais, completarCusto, recursoDoCusto } from './custo-poder.js';

test('custo perde os parênteses e ganha PM só quando não diz o recurso', () => {
    const casos = {
        '8': '8 PM', '-8': '-8 PM', '(-8)': '-8 PM', '(-8 PM)': '-8 PM', '8pm': '8pm', 'Varia': 'Varia PM',
        '2 PV': '2 PV', '(-2 PV)': '-2 PV', '1 FE': '1 FE', '(-1 FÉ)': '-1 FÉ', '1 fé': '1 fé',
        '-10 PM máx; -10 PV máx': '-10 PM máx; -10 PV máx', 'Varia PM da Besta': 'Varia PM da Besta',
        '3 ferimentos': '3 ferimentos PM', '': '', '  ': '', '()': '',
    };
    for (const [entra, sai] of Object.entries(casos)) {
        assert.equal(completarCusto(entra), sai);
        assert.equal(completarCusto(sai), sai, 'aplicar de novo não muda');
    }
});

test('a cor vem do primeiro recurso citado', () => {
    assert.equal(recursoDoCusto('8'), 'pm');
    assert.equal(recursoDoCusto('-2 PV'), 'pv');
    assert.equal(recursoDoCusto('-1 FÉ'), 'fe');
    assert.equal(recursoDoCusto('1 FE'), 'fe');
    assert.equal(recursoDoCusto('-10 PM máx; -10 PV máx'), 'pm');
});

test('Alquebrado soma 1 só em gasto de PM do personagem', () => {
    const casos = {
        '-8 PM': '-9 PM', '9 PM': '10 PM', '-1 FÉ e -1 PM': '-1 FÉ e -2 PM', '2 PM por alvo': '3 PM por alvo',
        '-2 PV': '-2 PV', '-1 FÉ': '-1 FÉ', 'Varia PM': 'Varia PM', '0 PM': '0 PM', '+15 PM': '+15 PM',
        '-10 PM máx; -10 PV máx': '-10 PM máx; -10 PV máx', '-12 PM da Besta': '-12 PM da Besta', '': '',
    };
    for (const [entra, sai] of Object.entries(casos)) assert.equal(comPmAMais(entra), sai);
});

test('os custos do catálogo já estão no formato da ficha', () => {
    const poderes = JSON.parse(readFileSync(new URL('../../data/poderes.json', import.meta.url), 'utf8'));
    assert.deepEqual(poderes.filter(p => completarCusto(p.otherCosts) !== p.otherCosts).map(p => p.nome), []);
});
