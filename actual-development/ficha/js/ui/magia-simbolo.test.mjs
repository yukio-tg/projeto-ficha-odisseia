// node --test ficha/js/ui/magia-simbolo.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simbolo } from './magia-simbolo.js';

const GRAUS = ['1', '2', '3', '4', 'S'];

test('cada grau tem um símbolo mais complexo que o anterior, sem conta quebrada', () => {
    const tamanhos = GRAUS.map(g => simbolo(g).length);
    assert.deepEqual(tamanhos, [...tamanhos].sort((a, b) => a - b));
    assert.equal(new Set(tamanhos).size, 5);
    for (const g of GRAUS) assert.doesNotMatch(simbolo(g), /NaN|Infinity|undefined/, `grau ${g}`);
});

test('grau em minúscula, em número ou desconhecido também tem símbolo', () => {
    assert.equal(simbolo('s'), simbolo('S'));
    assert.equal(simbolo(2), simbolo('2'));
    assert.equal(simbolo('x'), simbolo('1'));
});

test('grau especial: os círculos da espiral se tocam sem se atropelar', () => {
    const [, d] = simbolo('S').match(/class="parado".*?<path d="([^"]+)"/s);
    const cs = Array.from(d.matchAll(/M(\S+) (\S+?)a(\S+) /g), ([, x, y, r]) => ({ x: +x + +r, y: +y, r: +r }));
    assert.ok(cs.length > 30);
    cs.forEach((a, i) => cs.slice(i + 1).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r - .4, `${JSON.stringify(a)} e ${JSON.stringify(b)}`)));
});
