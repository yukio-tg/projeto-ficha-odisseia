import test from 'node:test';
import assert from 'node:assert/strict';
import { chave } from './alturas-texto.js';

// DOM mínimo: só o que chave() lê.
function no(dataset = {}, pai = null, filhos = []) {
    const n = { dataset, parentElement: pai, filhos, querySelectorAll: () => todos(n) };
    return n;
}
function todos(n) { return n.filhos.flatMap(f => (f.className !== undefined ? [f] : []).concat(todos(f))); }
function caixa(pai, className, extra = {}) {
    const t = { dataset: extra.dataset || {}, id: extra.id || '', className, parentElement: pai, filhos: [] };
    pai.filhos.push(t);
    return t;
}

test('chave da caixa de texto', () => {
    const raiz = no();
    assert.equal(chave(caixa(raiz, 'a', { dataset: { field: 'ataque-desc-1' } })), 'ataque-desc-1');
    assert.equal(chave(caixa(raiz, 'a', { id: 'notas' })), 'notas');
    assert.equal(chave(caixa(raiz, 'solta')), null);

    const besta = no({ bestaId: 'b1' }, raiz);
    const atk = no({ bestaAtkId: 'k9' }, besta);
    besta.filhos.push(atk);
    const t1 = caixa(atk, 'desc');
    const t2 = caixa(atk, 'desc');
    assert.equal(chave(t1), 'bestaId:b1/bestaAtkId:k9|desc#0');
    assert.equal(chave(t2), 'bestaId:b1/bestaAtkId:k9|desc#1');
});
