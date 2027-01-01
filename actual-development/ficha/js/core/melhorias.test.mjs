// node --test ficha/js/core/melhorias.test.mjs
import assert from 'node:assert/strict';
import { MELHORIAS, ENCANTAMENTOS, aplicar, desfazer, sugestoes, achar, tipoDe } from './melhorias.js';
const arma = () => ({ nome: 'Montante', sub: 'Arma, duas mãos', r: 'incomum', peso: 5, campos: [['Dano', '2d8 + 8'], ['Crítico', '20/x2.5']], mel: [] });
const cota = () => ({ nome: 'Armadura Leve', sub: 'Armadura', r: 'comum', peso: 2, campos: [['Defesa', '5'], ['RD', '0']], mel: [] });
const manto = () => ({ nome: 'Manto', sub: 'Vestimenta', r: 'comum', peso: 1, campos: [['Perícia', 'Magia +2']], mel: [] });
const cetro = () => ({ nome: 'Cetro', sub: 'Conjurador, duas mãos', r: 'comum', peso: 2, campos: [['Conjura', 'Arcanismo']], mel: [] });
const por = (i, n) => { const m = { n: '', t: '' }; i.mel.push(m); aplicar(i, m, achar(n)); return m; };
const v = (i, r) => i.campos.find(c => c[0] === r)?.[1];

let i = arma(); por(i, 'Brutal'); assert.equal(v(i, 'Dano'), '3d8 + 8'); assert.equal(i.r, 'raro');
por(i, 'Pesada'); assert.equal(v(i, 'Dano'), '3d10 + 8'); por(i, 'Cruel'); por(i, 'Letal'); assert.equal(v(i, 'Crítico'), '18/x3'); assert.equal(i.r, 'lendario');
i = arma(); por(i, 'Certeira'); assert.equal(v(i, 'Ataque'), '+2'); por(i, 'Tática'); assert.equal(i.sub, 'Arma, uma mão'); por(i, 'Peso-Pena'); assert.equal(i.peso, 2);
i = arma(); i.sub = 'Arma, uma mão'; const t = por(i, 'Tática'); assert.equal(i.sub, 'Arma leve'); assert.ok(!sugestoes({ ...i, mel: [] }).some(m => m.nome === 'Tática')); desfazer(i, t); assert.equal(i.sub, 'Arma, uma mão');
i = cota(); por(i, 'Densa'); por(i, 'Reforçada'); por(i, 'Ungida'); assert.deepEqual([v(i, 'RD'), v(i, 'Defesa'), v(i, 'RD mágica'), i.peso], ['2', '7', '5', 3]);
i = manto(); assert.ok(!sugestoes(i).some(m => m.nome === 'Da Sorte')); por(i, 'Aprimorada'); assert.equal(v(i, 'Perícia'), 'Magia +5'); por(i, 'Da Sorte'); assert.equal(v(i, 'Perícia'), 'Magia +7'); por(i, 'Bolso Extra'); assert.equal(v(i, 'Inventário'), '+2');
i = manto(); const ver = por(i, 'Versátil'); assert.equal(v(i, 'Outra perícia'), '+2'); i.campos.at(-1)[1] = 'Cuidar +2'; desfazer(i, ver); assert.equal(v(i, 'Outra perícia'), undefined);
i = cetro(); por(i, 'Reduzido'); assert.equal(i.peso, 0); const antes = i.r; por(i, 'Uso-duplo'); assert.equal(i.r, antes);
assert.deepEqual(sugestoes({ nome: 'Gancho', sub: 'Ferramenta', campos: [], mel: [] }), []); assert.ok(sugestoes({ nome: 'Coisa minha', sub: '', campos: [], mel: [] }).length > 20);
// limites: 1d12 não recebe Pesada; arma só leva 2 encantamentos; consumível não tem melhoria no livro; lendário não sobe
assert.ok(!sugestoes({ ...arma(), campos: [['Dano', '1d12']] }).some(m => m.nome === 'Pesada'));
i = arma(); por(i, 'Furiosa'); por(i, 'Espectral'); assert.ok(!sugestoes(i).some(m => m.magica)); assert.ok(sugestoes(i, i.mel[0]).some(m => m.magica));
assert.deepEqual(sugestoes({ nome: 'Antídoto', sub: 'Consumível', campos: [], mel: [] }), []);
i = { ...arma(), r: 'lendario' }; const b = por(i, 'Brutal'); assert.equal(i.r, 'lendario'); desfazer(i, b); assert.equal(i.r, 'lendario');
// o que o jogador mudou depois continua: tirar a melhoria só devolve a parte dela
i = arma(); const br = por(i, 'Brutal'); i.campos[0][1] = '5d8 + 12'; desfazer(i, br); assert.equal(v(i, 'Dano'), '4d8 + 12');
// pôr todas e tirar em qualquer ordem devolve o item igual
for (const [novo, tipo] of [[arma, 'arma'], [cota, 'protecao'], [manto, 'acessorio'], [cetro, 'conjurador']]) for (const ordem of [l => l, l => [...l].reverse()]) {
    for (const lista of [MELHORIAS[tipo], ENCANTAMENTOS[tipo] || []]) {
        const x = { ...novo(), r: 'banal' }, ini = JSON.stringify([x.campos, x.peso, x.sub, x.r]);
        assert.equal(tipoDe(x), tipo);
        const ms = lista.slice(0, 5).map(m => por(x, m.nome)); ordem(ms).forEach(m => desfazer(x, m));
        assert.equal(JSON.stringify([x.campos, x.peso, x.sub, x.r]), ini, `${tipo}: ${lista.map(m => m.nome)}`);
    }
}
console.log('melhorias: ok');
