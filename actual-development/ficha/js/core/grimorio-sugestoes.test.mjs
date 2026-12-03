import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliar } from './grimorio-acesso.js';
import { selecionarSugestoes } from './grimorio-sugestoes.js';

const perfil = {
    nivel: 9,
    classe: 'Arcanista',
    ptRestante: 4,
    laRestante: 7,
    laRestanteFeromancia: 6,
    hierarquia: 'duque',
    cotasUsadas: { lendario: 1 },
    pesoAtual: 1,
    pesoLimite: 5,
};

function poder(nome, origem, ptCost, extra = {}) {
    const raw = { nome, origem, ptCost, ...extra };
    return { nome, raw, ...avaliar({ kind: 'poder', ...raw }, perfil) };
}

function magia(nome, tipo, grau, la) {
    const raw = { nome, tipo, grau, la };
    return {
        nome, raw, ordem: [tipo === 'arcanismo' ? 0 : 1, grau, la],
        ...avaliar({ kind: 'magia', nome, tradicao: tipo, grau, la }, perfil),
    };
}

function item(nome, raridade, peso, indice) {
    return {
        nome, raw: { nome, raridade, peso }, ordem: [indice],
        ...avaliar({ kind: 'item', nome, raridade, peso }, perfil),
    };
}

test('seleciona todos os tipos de poder elegível em ordem de PT antes de cortar o limite', () => {
    const catalogo = {
        poderes: [
            poder('Comum', 'geral', 2),
            poder('Hábito', 'habito', 0, { habito: 'magia' }),
            poder('PT insuficiente', 'geral', 7),
            poder('De classe', 'classe', 3, { classe: 'Arcanista' }),
            poder('Prioritário', 'geral', 4),
        ],
        magias: [],
        itens: [],
        aspectos: [],
    };
    assert.deepEqual(selecionarSugestoes(catalogo, perfil).map(e => e.nome),
        ['Prioritário', 'De classe', 'Comum', 'Hábito']);
});

test('seleciona magias por LA e raridades altas que cabem na cota e no inventário', () => {
    const catalogo = {
        poderes: [],
        magias: [
            magia('Preferida barata', 'arcanismo', 1, 1),
            magia('Fora do saldo de Feromancia', 'feromancia', 2, 7),
            magia('LA 5', 'arcanismo', 2, 5),
            magia('LA 6', 'feromancia', 1, 6),
        ],
        itens: [
            item('Comum', 'comum', 1, 1),
            item('Cota cheia', 'lendario', 1, 5),
            item('Acima do peso', 'epico', 10, 4),
            item('Raro', 'raro', 1, 3),
            item('Épico', 'épico', 1, 4),
        ],
        aspectos: [],
    };
    assert.deepEqual(selecionarSugestoes(catalogo, perfil).map(e => e.nome),
        ['LA 6', 'LA 5', 'Épico', 'Raro']);
});

test('prioriza FÉ mais alta para Teurgia quando a Fonte comporta a magia', () => {
    const perfilTeurgia = {
        ...perfil, alinhamento: 'Safira',
        fontes: [{ grauMax: 2, laMax: 7, usedLa: 1, deusa: 'Safira' }],
    };
    const magias = [2, 7, 4, 6].map(fe => {
        const raw = { kind: 'magia', nome: `FÉ ${fe}`, grau: 2, tipo: 'teurgia', fe, divindade: 'Safira' };
        return {
            nome: raw.nome, raw, ordem: [2, raw.grau, fe],
            ...avaliar({ ...raw, tradicao: raw.tipo, la: fe }, perfilTeurgia),
        };
    });
    const catalogo = { poderes: [], magias, itens: [], aspectos: [] };
    assert.deepEqual(selecionarSugestoes(catalogo).map(e => e.nome), ['FÉ 6', 'FÉ 4']);
});
