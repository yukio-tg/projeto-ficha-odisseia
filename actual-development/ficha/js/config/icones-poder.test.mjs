// node --test js/config/icones-poder.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GRUPOS_ICONES, ICONE_PADRAO, iconeValido } from './icones-poder.js';
import { MALS_MONSTRO } from '../core/grimorio-acesso.js';

const poderes = JSON.parse(readFileSync(new URL('../../data/poderes.json', import.meta.url), 'utf8'));
const desenhos = readFileSync(new URL('../../../image/poderes/icones.svg', import.meta.url), 'utf8');
const comIcone = [...poderes, ...MALS_MONSTRO];

test('todo poder tem um ícone que existe', () => {
    const sem = comIcone.filter(p => !iconeValido(p.icone)).map(p => p.nome);
    assert.deepEqual(sem, []);
    assert.ok(iconeValido(ICONE_PADRAO));
});

test('nenhum ícone serve a mais de 3 poderes', () => {
    const usos = Object.groupBy(comIcone, p => p.icone);
    const demais = Object.entries(usos).filter(([, lista]) => lista.length > 3).map(([icone, lista]) => `${icone}: ${lista.length}`);
    assert.deepEqual(demais, []);
});

test('a lista do pop-up e os desenhos são os mesmos', () => {
    const lista = Object.values(GRUPOS_ICONES).flatMap(Object.keys).sort();
    const ids = [...desenhos.matchAll(/<symbol id="([^"]+)"/g)].map(m => m[1]).sort();
    assert.deepEqual(lista, ids);
});
