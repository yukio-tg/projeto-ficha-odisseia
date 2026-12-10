import assert from 'node:assert/strict';
import {
    IDS, colunasPara, spanEfetivo, larguraDeSpan, spanMinimo, linhasPara, alturaFinal,
    planejarEncaixe, mover, padrao, normalizar,
} from './geral-layout-fluxo.js';

assert.deepEqual([1200, 700, 360].map(colunasPara), [12, 6, 2]);
assert.equal(spanEfetivo(3, 2), 1);
assert.equal(spanEfetivo(9, 6), 5);
assert.equal(larguraDeSpan(1, 2), 6);
assert.equal(spanMinimo(200, 80, 12), 3);
assert.equal(linhasPara(100, 4, 12), 28);
assert.equal(alturaFinal(300, 50), 300);   // pedir menos que o conteúdo não corta
assert.equal(alturaFinal(300, 120), 480);

// auto-encaixe (12 colunas)
const enc = o => planejarEncaixe({ cols: 12, lateral: true, minA: 3, minD: 3, ...o });
assert.deepEqual(enc({ d: 4, sa: 4, livre: 8 }), { span: 4, cabe: true });
assert.deepEqual(enc({ d: 6, sa: 4, livre: 7 }), { span: 7, cabe: true });              // fresta preenchida
assert.deepEqual(enc({ d: 9, sa: 3, livre: 6 }), { span: 6, cabe: true });              // encolhe para caber
assert.deepEqual(enc({ d: 9, sa: 9, livre: 0 }), { span: 4, alvoSpan: 5, cabe: true }); // dividem ao meio
assert.deepEqual(enc({ d: 3, sa: 9, livre: 0 }), { span: 3, alvoSpan: 6, cabe: true });
assert.deepEqual(enc({ d: 9, sa: 9, livre: 0, minD: 8, minA: 6 }), { span: 9, cabe: false });
assert.deepEqual(planejarEncaixe({ cols: 12, lateral: false, d: 8, minD: 3, sa: 9, minA: 3, livre: 0 }), { span: 9, cabe: true });

const L = ['a', 'b', 'c'].map(id => ({ id, w: 4, h: null }));
assert.deepEqual(mover(L, 'a', 2).map(x => x.id), ['b', 'c', 'a']);
assert.equal(mover(L, 'b', 1), L);

// save
assert.deepEqual(normalizar(null), padrao());
assert.deepEqual(normalizar({ v: 3, modelo: 'faixas', faixas: [], retrato: { z: 2, x: 10, y: 0, r: 50 } }).retrato, { z: 2, x: 10, y: 0, r: 50 }); // layout antigo: mantém o retrato
const n = normalizar({ v: 4, modelo: 'fluxo', lista: [{ id: 'atributos', w: 99, h: -1 }, { id: 'atributos', w: 2 }, { id: 'xxx', w: 4 }, { id: 'nome', w: 6, h: null }] });
assert.deepEqual(n.lista.slice(0, 2), [{ id: 'atributos', w: 12, h: 1 }, { id: 'nome', w: 6, h: null }]);
assert.deepEqual(n.lista.map(b => b.id).sort(), [...IDS].sort()); // os que faltam entram no fim
console.log('ok');
