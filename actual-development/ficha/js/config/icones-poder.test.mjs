// node --test js/config/icones-poder.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { GRUPOS_ICONES, ICONE_PADRAO, OFICIAIS, iconeValido } from './icones-poder.js';
import { MALS_MONSTRO } from '../core/grimorio-acesso.js';

const poderes = JSON.parse(readFileSync(new URL('../../data/poderes.json', import.meta.url), 'utf8'));
const { magias } = JSON.parse(readFileSync(new URL('../../data/magias.json', import.meta.url), 'utf8'));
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

test('toda magia tem um ícone que existe, e nenhum se repete entre as magias', () => {
    assert.deepEqual(magias.filter(m => !iconeValido(m.icone)).map(m => m.nome), []);
    const usos = Object.groupBy(magias, m => m.icone);
    assert.deepEqual(Object.values(usos).filter(lista => lista.length > 1).map(lista => lista.map(m => m.nome)), []);
});

test('a lista do pop-up e os desenhos são os mesmos', () => {
    const lista = Object.values(GRUPOS_ICONES).flatMap(Object.keys).sort();
    const ids = [...desenhos.matchAll(/<symbol id="([^"]+)"/g)].map(m => m[1]).concat(Object.keys(OFICIAIS)).sort();
    assert.deepEqual(lista, ids);
});

test('os ícones oficiais da ficha existem, e classes e condições estão todas na lista', () => {
    const pasta = new URL('../../../image/', import.meta.url);
    const arquivos = Object.values(OFICIAIS);
    assert.deepEqual(arquivos.filter(a => !existsSync(new URL(`${a}.svg`, pasta))), []);
    const condicoes = readdirSync(new URL('condicoes/', pasta)).filter(a => a.endsWith('.svg')).map(a => `condicoes/${a.slice(0, -4)}`);
    const classes = ['arcanista', 'certeiro', 'coracao', 'engenhoso', 'feromantico', 'terrivel', 'teurgista', 'treinador'];
    assert.deepEqual([...condicoes, ...classes].filter(a => !arquivos.includes(a)), []);
});
