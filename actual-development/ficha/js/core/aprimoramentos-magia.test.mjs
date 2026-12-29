import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aplicarAprimoramentos, vezesPermitidas } from './aprimoramentos-magia.js';
import { TROCAS_DOS_APRIMORAMENTOS } from '../config/trocas-magia.js';
import { indicesNovos } from '../ui/lampejo.js';

const LIVRO = Object.values(JSON.parse(readFileSync(new URL('../../data/magias.json', import.meta.url)))).flat();
const partes = m => ({ efeito: m.descricao || m.descricao_geral || '', sucesso: m.descricao_sucesso || '', fracasso: m.descricao_fracasso || '' });
const usar = (nome, ...quais) => {
    const m = LIVRO.find(x => x.nome === nome);
    return aplicarAprimoramentos(quais.map(q => [q].flat()).map(([i, vezes = 1]) => ({ texto: m.aprimoramentos[i].descricao, vezes })), { campos: m, textos: partes(m) }, 3);
};

test('toda troca escrita acha o trecho dela no livro', () => {
    const doLivro = LIVRO.flatMap(m => (m.aprimoramentos || []).map((a, i) => ({ m, i, texto: a.descricao })));
    TROCAS_DOS_APRIMORAMENTOS.filter(([inicio]) => !/^(O bônus em |A condição atinge até 3)/.test(inicio)).forEach(([inicio, { trocas, efeito, sucesso }]) => {
        const quem = doLivro.filter(a => a.texto.startsWith(inicio));
        assert.ok(quem.length, `nenhum aprimoramento começa com "${inicio}"`);
        if (!trocas || inicio.startsWith('Se usando Arremesso')) return;
        assert.ok(quem.some(({ m, texto }) => {
            let textos = aplicarAprimoramentos([], { campos: m, textos: partes(m) }, 0).textos;
            return (typeof trocas === 'function' ? trocas(1) : trocas).every(([de, para]) => Object.values(textos).some(t => t.replace(de, para) !== t) || /raio de 10m/.test(de));
        }), `"${inicio}" tem trecho que não está no texto da magia`);
        assert.ok(!(efeito && sucesso));
    });
    doLivro.forEach(({ texto }) => assert.ok(TROCAS_DOS_APRIMORAMENTOS.filter(([inicio]) => texto.startsWith(inicio)).length < 2, texto));
});

test('campos: a frase diz o que muda, e só isso muda', () => {
    assert.deepEqual(usar('Precisão Absoluta', 3).campos, { alcance: 'curto', duracao: 'cena', alvo: 'seres à sua escolha' });
    assert.deepEqual(usar('Negar Condição', 1).campos, { duracao: 'sustentada (1 PM)' });
    assert.deepEqual(usar('Inferno', 2).campos, { area: 'círculo (18m de raio)' });
    assert.deepEqual(usar('Corte', 5).campos, { execucao: 'complexa' }, 'o "ou aumentar o alcance" é escolha do jogador');
    assert.deepEqual(usar('Bússola', 0, 1, 2, 3).campos, {});
    assert.equal(usar('Jato Perfurante', 1).dt, 2);
});

test('texto: troca o efeito inteiro, o trecho ou acrescenta o efeito com nome', () => {
    assert.equal(usar('Hipnose', 1).textos.efeito, 'Você lê os pensamentos de 1 ser até o fim da cena.');
    assert.match(usar('Azarar', 0, 1).textos.efeito, /têm -5 em todos/);
    const agua = usar("Dobra d'Água", 2, 4).textos.efeito;
    assert.match(agua, /\n- \*\*Arremesso D'água:\*\*.*3d6 de Água \+ 3d6 de Impacto/);
    assert.match(usar('Chuva de Meteoros', 1, 2).textos.efeito, /raio de 20m.*segunda rodada.*10d4×3/);
    assert.match(usar('Armadura de Pedra', 0, 2, 4, 5).textos.efeito, /75 PV e 7 RD/);
});

test('aprimoramento repetido soma tantas vezes quantas foi pego', () => {
    const clivar = LIVRO.find(m => m.nome === 'Clivar').aprimoramentos[0].descricao;
    assert.deepEqual([1, 3, 4].map(grau => vezesPermitidas(clivar, grau)), [1, 3, 4]);
    assert.equal(vezesPermitidas('Pode ser pego até 3x.', 1), 3);
    assert.equal(vezesPermitidas('Só pode ser usado uma vez por dia.', 4), 1);
    assert.deepEqual(usar('Clivar', [0, 3]).dano, { extras: [[1, '6'], [1, '6'], [1, '6']], fixo: 3, vira: '' });
    assert.match(usar('Ilusão Viva', [0, 2]).textos.efeito, /^Você projeta 3 constructos/);
});

test('lampejo: só as palavras que mudaram', () => {
    assert.deepEqual(indicesNovos('sofre 2 d6 de dano'.split(' '), 'sofre 3 d6 +6 de dano'.split(' ')), [1, 3]);
    assert.deepEqual(indicesNovos([], ['Linha', 'reta']), [0, 1]);
    assert.deepEqual(indicesNovos(['a', 'b'], ['a']), []);
});
