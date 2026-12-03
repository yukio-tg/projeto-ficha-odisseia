import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliar, fontesCompativeis, limitesDaHierarquia } from './grimorio-acesso.js';

test('item de raridade que a hierarquia não permite fica escondido; cota cheia vira "falta"', () => {
    const raro = { kind: 'item', nome: 'X', raridade: 'raro', peso: 1 };
    assert.equal(avaliar(raro, { hierarquia: 'trabalhador' }).visivel, false);
    assert.equal(avaliar(raro, { hierarquia: 'barao' }).podeAdicionar, true);
    const incomum = { kind: 'item', nome: 'Y', raridade: 'incomum', peso: 1 };
    const cheia = avaliar(incomum, { hierarquia: 'trabalhador', cotasUsadas: { incomum: 1 } });
    assert.equal(cheia.visivel, true);
    assert.equal(cheia.podeAdicionar, false);
    assert.equal(cheia.motivo, 'cota de raridade esgotada');
});

test('aspecto biológico nível II só depois do I; III só depois do II', () => {
    const perfil = (nomes) => ({ besta: { nomes, bioUsado: 0, bioLim: 6 } });
    const ii = { kind: 'aspecto', grupo: 'bio', nome: 'Disparo II', nivel: 'II' };
    const iii = { kind: 'aspecto', grupo: 'bio', nome: 'Disparo III', nivel: 'III' };
    assert.equal(avaliar(ii, perfil([])).visivel, false);
    assert.equal(avaliar(ii, perfil(['Disparo'])).podeAdicionar, true);
    assert.equal(avaliar(iii, perfil(['Disparo'])).visivel, false);
    assert.equal(avaliar(iii, perfil(['Disparo', 'Disparo II'])).podeAdicionar, true);
});

test('limitesDaHierarquia devolve uma cópia da tabela', () => {
    const l = limitesDaHierarquia('trabalhador');
    assert.deepEqual(l.slice(1), [2, 1, 0, 0, 0]);
    l[1] = 99;
    assert.equal(limitesDaHierarquia('trabalhador')[1], 2);
});

test('LA extra exclusivo de Arcanismo não aprova uma magia de Feromancia no Grimório', () => {
    const perfil = { nivel: 1, laRestante: 6, laRestanteFeromancia: 5 };
    const magia = { kind: 'magia', nome: 'Teste', grau: 1, la: 6 };
    assert.equal(avaliar({ ...magia, tradicao: 'arcanismo' }, perfil).podeAdicionar, true);
    assert.equal(avaliar({ ...magia, tradicao: 'feromancia' }, perfil).podeAdicionar, false);
});

const teurgia = { kind: 'magia', nome: 'Oferenda', tradicao: 'teurgia', grau: 2, la: 4, divindade: 'Safira' };

test('Teurgia sem Fonte fica escondida mesmo para o alinhamento correto', () => {
    const perfil = { nivel: 5, alinhamento: 'Safira' };
    assert.equal(avaliar(teurgia, perfil).visivel, false);
    assert.equal(avaliar(teurgia, { ...perfil, fontes: [], nomesMagia: [teurgia.nome] }).visivel, false);
});

test('Teurgia aceita Fonte neutra ou da mesma divindade com grau e saldo suficientes', () => {
    const fonte = { grauMax: 2, laMax: 5, usedLa: 1, raridade: 'raro' };
    const perfil = { nivel: 5, alinhamento: 'Safira', fontes: [fonte] };
    assert.equal(avaliar(teurgia, perfil).podeAdicionar, true);
    assert.equal(avaliar(teurgia, { ...perfil, fontes: [{ ...fonte, deusa: 'Safira' }] }).podeAdicionar, true);
    assert.equal(avaliar(teurgia, { ...perfil, fontes: [{ ...fonte, deusa: 'Rubi' }] }).podeAdicionar, false);
    assert.equal(avaliar(teurgia, { ...perfil, fontes: [{ ...fonte, usedLa: 2 }] }).podeAdicionar, false);
    assert.equal(avaliar(teurgia, { ...perfil, fontes: [{ ...fonte, grauMax: 1 }] }).podeAdicionar, false);
    assert.equal(avaliar(teurgia, { ...perfil, alinhamento: 'Rubi' }).visivel, false);
});

test('seletor de Teurgia prefere Fonte vinculada com espaço e conserva a neutra como opção', () => {
    const neutra = { grauMax: 2, laMax: 5, usedLa: 1 };
    const vinculada = { ...neutra, deusa: 'Safira' };
    const fontes = [neutra, { ...vinculada, usedLa: 2 }, { ...neutra, deusa: 'Rubi' }, vinculada];
    assert.deepEqual(fontesCompativeis(fontes, teurgia), [vinculada, neutra]);
    assert.equal(fontes[0], neutra);
});
