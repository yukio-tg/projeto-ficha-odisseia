// node --test js/core/migracao-habilidades.test.mjs
// TEMPORÁRIO: remover junto com migracao-habilidades.js a partir de 15/01/2027.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { migrarHabilidades, precisaMigrarHabilidades } from './migracao-habilidades.js';

const catalogo = JSON.parse(readFileSync(new URL('../../data/poderes.json', import.meta.url)));
const ORIGENS = { classe: 'Classe', ramo: 'Ramo', geral: 'Geral', habito: 'Hábito', heranca: 'Herança', aspecto: 'Aspecto', mal: 'Mal' };
const livro = (nome, classe) => catalogo.find(p => p.nome === nome && (!classe || p.classe === classe));
const migrar = (...poderes) => migrarHabilidades({ poderes }, catalogo, ORIGENS).poderes;
const antigo = (nome, mais) => ({ id: 'p1', nome, ptCost: 3, otherCosts: '', descricao: '', cor: 'Azul', escolha: '', herancaPower: false, ...mais });

test('todo poder do livro é achado e ganha cor, ícone e origem', () => {
    for (const p of catalogo) {
        const [m] = migrar(antigo(p.nome, { ptCost: p.ptCost, otherCosts: p.otherCosts, descricao: p.descricao }));
        assert.deepEqual([m.nome, m.cor, m.icone, m.subtitulo], [p.nome, '', p.icone, ORIGENS[p.origem]]);
    }
});

test('acha com maiúsculas, acento, observação entre parênteses e uma letra errada', () => {
    for (const nome of ['disparo pesado', 'DISPARO PESADO!', 'Disparo Pesado (nível 3)', 'Disparo Pesaddo']) {
        const [m] = migrar(antigo(nome));
        assert.equal(m.nome, 'Disparo Pesado', nome);
        assert.equal(m.descricao, livro('Disparo Pesado').descricao);
    }
});

test('graus de aspecto não se confundem', () => {
    assert.equal(migrar(antigo('Ágil II'))[0].nome, 'Ágil II');
    const [agil] = migrar(antigo('Ágil'));
    assert.deepEqual([agil.nome, agil.icone, agil.subtitulo, agil.nomeCatalogo], ['Ágil', livro('Ágil I').icone, 'Aspecto', undefined]);
});

test('dos dois Ameaçar, decide o texto e depois o PT', () => {
    const treinador = livro('Ameaçar', 'Treinador');
    assert.equal(migrar(antigo('Ameaçar', { descricao: treinador.descricao }))[0].icone, treinador.icone);
    assert.equal(migrar(antigo('Ameaçar', { ptCost: 13 }))[0].icone, treinador.icone);
});

test('o que o jogador escreveu fica: texto, custo, PT, escolha e nome trocado', () => {
    const [m] = migrar(antigo('Tiro do Vovô', { nomeCatalogo: 'Disparo Pesado', descricao: 'Do meu jeito', otherCosts: '-1 PM', ptCost: 0, escolha: 'FOR' }));
    assert.deepEqual([m.nome, m.descricao, m.otherCosts, m.ptCost, m.escolha, m.icone],
        ['Tiro do Vovô', 'Do meu jeito', '-1 PM', 0, 'FOR', livro('Disparo Pesado').icone]);
});

test('sem par no livro: marcado como Autoral e intacto', () => {
    const meu = antigo('Bênção da Lua de Sangue', { descricao: 'Texto meu', cor: 'Verde' });
    assert.deepEqual(migrar(meu), [{ ...meu, subtitulo: 'Autoral' }]);
    assert.deepEqual(migrar(antigo('')), [antigo('')]);
});

test('poder da Herança mantém o nome que a Herança reconhece; Mal é do livro', () => {
    const [lucro] = migrar(antigo('Lucro!', { herancaPower: true }));
    assert.deepEqual([lucro.nome, lucro.nomeCatalogo, lucro.subtitulo], ['Lucro!', undefined, 'Herança']);
    assert.equal(migrar(antigo('Mal: Burro'))[0].subtitulo, 'Mal');
});

test('roda uma vez só, e espera o catálogo', () => {
    const pronta = migrarHabilidades({ poderes: [antigo('Fuga')], fields: { a: 1 } }, catalogo, ORIGENS);
    assert.equal(pronta.habilidadesMigradas, true);
    assert.deepEqual(pronta.fields, { a: 1 });
    pronta.poderes[0].cor = '#123456';
    assert.equal(migrarHabilidades(pronta, catalogo, ORIGENS), pronta);
    const semCatalogo = { poderes: [antigo('Fuga')] };
    assert.equal(migrarHabilidades(semCatalogo, [], ORIGENS), semCatalogo);
    assert.equal(precisaMigrarHabilidades({}, catalogo), true);
});
