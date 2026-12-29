import test from 'node:test';
import assert from 'node:assert/strict';
import { buscarPorNome, marcarTrecho } from './utils.js';

test('marcarTrecho: acha sem acento nem maiúscula, mantém o nome como é e escapa', () => {
    assert.equal(marcarTrecho('Mão Ampla', 'mao'), '<mark>Mão</mark> Ampla');
    assert.equal(marcarTrecho('Mão Ampla', 'o a'), 'Mã<mark>o A</mark>mpla');
    assert.equal(marcarTrecho('Ação', 'ÇÃO '), 'A<mark>ção</mark>');
    assert.equal(marcarTrecho('Fuga', 'x'), 'Fuga');
    assert.equal(marcarTrecho('Fuga', ''), 'Fuga');
    assert.equal(marcarTrecho('<b> & cia', 'cia'), '&lt;b&gt; &amp; <mark>cia</mark>');
});

test('buscarPorNome: começo do nome, depois começo de palavra, depois o resto, sem seguir a ordem do arquivo', () => {
    const lista = ['Rastro de Alma', 'Contato', 'Raio de Alma', 'Alterar', 'Água', 'Voo'].map(nome => ({ nome }));
    assert.deepEqual(buscarPorNome(lista, 'AL').map(m => m.nome), ['Alterar', 'Raio de Alma', 'Rastro de Alma']);
    assert.deepEqual(buscarPorNome(lista, 'a').map(m => m.nome), ['Água', 'Alterar', 'Raio de Alma', 'Rastro de Alma', 'Contato']);
});
