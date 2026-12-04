import assert from 'node:assert/strict';
import { colunasPara, spanEfetivo, larguraDeSpan, spanMinimo, linhasPara, alturaFinal, planejarEncaixe, mover, normalizar } from './blocos-modelo.js';

assert.deepEqual([1200, 700, 360].map(colunasPara), [12, 6, 2]);
assert.equal(spanEfetivo(12, 2), 2);
assert.equal(spanEfetivo(3, 2), 1);   // nunca zero
assert.equal(spanEfetivo(9, 6), 5);
assert.equal(larguraDeSpan(1, 2), 6);
assert.equal(larguraDeSpan(spanEfetivo(8, 12), 12), 8);

// coluna de 80px + gap 12: 200px pedem 3 colunas (80+12+80+12+80 = 264 ≥ 200; 2 colunas = 172 < 200)
assert.equal(spanMinimo(200, 80, 12), 3);
assert.equal(spanMinimo(10, 80, 12), 1);
// 100px de altura, linhas de 4px, gap 12 → 28 linhas (112px de área)
assert.equal(linhasPara(100, 4, 12), 28);
assert.equal(alturaFinal(300, null), 300);
assert.equal(alturaFinal(300, 50), 300);   // pedir menos que o conteúdo não corta
assert.equal(alturaFinal(300, 120), 480);

// auto-encaixe (12 colunas)
const enc = o => planejarEncaixe({ cols: 12, lateral: true, minA: 3, minD: 3, ...o });
assert.deepEqual(enc({ d: 4, sa: 4, livre: 8 }), { span: 4, cabe: true });              // cabe e sobra espaço útil
assert.deepEqual(enc({ d: 6, sa: 4, livre: 7 }), { span: 7, cabe: true });              // sobra 1: preenche a fresta
assert.deepEqual(enc({ d: 9, sa: 3, livre: 6 }), { span: 6, cabe: true });              // encolhe para caber
assert.deepEqual(enc({ d: 9, sa: 9, livre: 0 }), { span: 4, alvoSpan: 5, cabe: true }); // alvo cede: dividem ao meio
assert.deepEqual(enc({ d: 3, sa: 9, livre: 0 }), { span: 3, alvoSpan: 6, cabe: true });  // pequeno: só o que precisa
assert.deepEqual(enc({ d: 9, sa: 9, livre: 0, minD: 8, minA: 6 }), { span: 9, cabe: false });
assert.deepEqual(planejarEncaixe({ cols: 12, lateral: false, d: 8, minD: 3, sa: 9, minA: 3, livre: 0 }), { span: 9, cabe: true }); // alinha
assert.deepEqual(planejarEncaixe({ cols: 12, lateral: false, d: 3, minD: 3, sa: 9, minA: 3, livre: 0 }), { span: 3, cabe: true }); // muito diferente: mantém

const L = ['a', 'b', 'c'].map(id => ({ id, tipo: 'x', w: 4, h: null }));
assert.deepEqual(mover(L, 'a', 2).map(x => x.id), ['b', 'c', 'a']);
assert.deepEqual(mover(L, 'c', 0).map(x => x.id), ['c', 'a', 'b']);
assert.equal(mover(L, 'b', 1), L);            // sem mudança → mesma referência
assert.equal(mover(L, 'zzz', 0), L);

const P = [{ id: 'p', tipo: 'x', w: 6, h: null }];
assert.deepEqual(normalizar(null, P, ['x']), P);
assert.deepEqual(
    normalizar([{ id: 'a', tipo: 'x', w: 99, h: -3 }, { id: 'a', tipo: 'x', w: 1 }, { id: 'b', tipo: '??', w: 4 }, { id: 'c', tipo: 'x', w: 4, h: null }], P, ['x']),
    [{ id: 'a', tipo: 'x', w: 12, h: 1 }, { id: 'c', tipo: 'x', w: 4, h: null }],
);
console.log('ok');
