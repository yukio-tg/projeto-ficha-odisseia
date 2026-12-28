import test from 'node:test';
import assert from 'node:assert/strict';
import { marcarTrecho } from './utils.js';

test('marcarTrecho: acha sem acento nem maiúscula, mantém o nome como é e escapa', () => {
    assert.equal(marcarTrecho('Mão Ampla', 'mao'), '<mark>Mão</mark> Ampla');
    assert.equal(marcarTrecho('Mão Ampla', 'o a'), 'Mã<mark>o A</mark>mpla');
    assert.equal(marcarTrecho('Ação', 'ÇÃO '), 'A<mark>ção</mark>');
    assert.equal(marcarTrecho('Fuga', 'x'), 'Fuga');
    assert.equal(marcarTrecho('Fuga', ''), 'Fuga');
    assert.equal(marcarTrecho('<b> & cia', 'cia'), '&lt;b&gt; &amp; <mark>cia</mark>');
});
