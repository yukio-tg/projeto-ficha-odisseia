// node --test ficha/js/ui/arcano/pagina.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { compor } from './pagina.js';
import * as desenhos from './desenhos.js';
import { LEGENDAS } from './diario.js';

const telas = [];
for (let W = 320; W <= 3840; W += 40) for (let H = 480; H <= 2160; H += 60) telas.push([W, H, compor(W, H)]);
const ruins = falha => telas.filter(([W, H, plano]) => falha(plano, W, H)).map(([W, H]) => `${W}x${H}`);

test('em qualquer tela há um selo na esquerda e outro na direita, sem se tocarem', () => {
    assert.deepEqual(ruins(({ selos: [e, d] }, W) => !(e.x < W / 2 && d.x > W / 2 && Math.hypot(d.x - e.x, d.y - e.y) > e.R + d.R)), []);
});

test('as peças ficam dentro da folha e não se sobrepõem', () => {
    const fora = (q, W, H) => q.x < 0 || q.y < 0 || q.x + q.l > W || q.y + q.a > H;
    const cruza = (p, q) => p.x < q.x + q.l && q.x < p.x + p.l && p.y < q.y + q.a && q.y < p.y + p.a;
    assert.deepEqual(ruins(({ pecas }, W, H) => pecas.some((q, i) => fora(q, W, H) || pecas.slice(i + 1).some(p => cruza(p, q)))), []);
});

test('as colunas cobrem a folha de margem a margem, sem buraco nem sobreposição', () => {
    assert.deepEqual(ruins(({ colunas }, W) => {
        const ordem = [...colunas].sort((a, b) => a.de.x - b.de.x), margem = ordem[0].de.x;
        return margem > 40 || ordem.at(-1).ate.x !== W - margem || ordem.some((c, i) => i && c.de.x !== ordem[i - 1].ate.x);
    }), []);
});

test('a folha maior traz mais conteúdo', () => {
    const conta = (W, H) => compor(W, H).pecas.length, contagens = [[390, 844], [768, 1024], [1440, 900], [1920, 1080], [2560, 1440]].map(t => conta(...t));
    assert.deepEqual(contagens, [...new Set(contagens)].sort((a, b) => a - b));
});

test('toda gravura aparece em alguma tela, e toda peça tem imagem ou função que a desenha', () => {
    const nomes = new Set(telas.flatMap(([, , { pecas }]) => pecas.map(q => q.nome)));
    const sem = [...nomes].filter(n => n in LEGENDAS ? !existsSync(new URL(`../../../../image/arcano/${n}.webp`, import.meta.url)) : n !== 'deusas' && typeof desenhos[n] !== 'function');
    assert.deepEqual(sem, []);
    assert.deepEqual(Object.keys(LEGENDAS).filter(n => !nomes.has(n)), []);
});
