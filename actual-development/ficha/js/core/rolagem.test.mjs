import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatarRolagemAtaque, formatarRolagemPericia, formatarRolagem, compactarRolagem } from './rolagem.js';

test('formatarRolagem: dados em minúsculo, sinais espaçados, fixos somados no fim', () => {
    assert.equal(formatarRolagem('1D8+4'), 'd8 + 4');
    assert.equal(formatarRolagem('D4'), 'd4');
    assert.equal(formatarRolagem(' 2+1d6 +3 '), 'd6 + 5');
    assert.equal(formatarRolagem('d20-2'), 'd20 − 2');
    assert.equal(formatarRolagem('1d8+2d6-1'), 'd8 + 2d6 − 1');
    assert.equal(formatarRolagem('1d4+for'), 'd4 + FOR');
    assert.equal(formatarRolagem('1d4+2-2'), 'd4');
    assert.equal(formatarRolagem('5'), '5');
    assert.equal(formatarRolagem('1d20+10'), 'd20 + 10');
    assert.equal(formatarRolagem('11d6'), '11d6');
    assert.equal(formatarRolagem(''), '');
    assert.equal(formatarRolagem('1d8 + 4'), 'd8 + 4');
});

test('formatarRolagem: texto livre só troca D por d', () => {
    assert.equal(formatarRolagem('Especial: 2D6 de fogo'), 'Especial: 2d6 de fogo');
});

test('compactarRolagem volta ao formato das contas', () => {
    assert.equal(compactarRolagem('1d8 + 2d6 − 1'), '1d8+2d6-1');
});

test('ataque sem dado ganha o d20', () => {
    assert.equal(formatarRolagemAtaque('+6'), 'd20 + 6');
    assert.equal(formatarRolagemAtaque('5'), 'd20 + 5');
    assert.equal(formatarRolagemAtaque('-2'), 'd20 − 2');
    assert.equal(formatarRolagemAtaque('0'), 'd20');
    assert.equal(formatarRolagemAtaque('2D20+3'), '2d20 + 3');
    assert.equal(formatarRolagemAtaque(''), '');
});

test('formatarRolagemPericia: o dado da perícia soma com o d20, não toma o lugar dele', () => {
    assert.equal(formatarRolagemPericia('1d4+5'), 'd20 + d4 + 5');
    assert.equal(formatarRolagemPericia('1d4'), 'd20 + d4');
    assert.equal(formatarRolagemPericia('1d6-2'), 'd20 + d6 − 2');
    assert.equal(formatarRolagemPericia('-2'), 'd20 − 2');
    assert.equal(formatarRolagemPericia('+0'), 'd20');
    assert.equal(formatarRolagemPericia(''), '');
});
