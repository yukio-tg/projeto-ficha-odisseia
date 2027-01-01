// node --test ficha/js/core/itens.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { doLivro, guardarItem, lerItem, categoriaDe, protecaoDe, ataqueDe, efeitosDosItens, temArmadura, ajustarCura, numero, lerQuadros, QUADROS_PADRAO } from './itens.js';
import { ICONE_ITEM, CAMPOS_DO_LIVRO, GRAVURAS } from '../config/itens-livro.js';
import { iconeValido } from '../config/icones-poder.js';
import { reconciliarLinhas } from './efeitos-passivos.js';
import { setIncrementos, getIncrementos, incrementar, getBonusPericia } from './incrementos.js';

const { itens: livro } = JSON.parse(readFileSync(new URL('../../data/itens.json', import.meta.url), 'utf8'));
const doNome = nome => livro.find(i => i.nome === nome);
let n = 0;
const item = (nome, mais = {}) => ({ id: `item_${++n}`, ...structuredClone(doLivro(doNome(nome))), ...mais });
const v = (i, r) => i.campos.find(c => c[0] === r)?.[1];
/** Como a versão anterior da ficha salvava um item do livro. */
const antigo = (nome, mais = {}) => { const m = doNome(nome); return { id: `item_${++n}`, nome, quantidade: 1, pesoUnit: m.peso, raridade: m.raridade, estado: 'padrao', categoria: m.categoria, descricao: m.descricao, valor1: m.valor1 || '', valor2: '', itemSource: JSON.stringify(m), equipado: false, escolha: '', ...mais }; };
const soma = (...itens) => Object.fromEntries(efeitosDosItens(itens).map(l => [l.campo, l.valor]));

test('todo item do livro tem ícone, quadro e a mesma categoria do catálogo', () => {
    assert.deepEqual(livro.filter(m => !iconeValido(ICONE_ITEM[m.nome])).map(m => m.nome), []);
    assert.deepEqual(livro.filter(m => categoriaDe(doLivro(m)) !== m.categoria).map(m => m.nome), []);
    assert.deepEqual([...Object.keys(CAMPOS_DO_LIVRO), ...Object.keys(ICONE_ITEM)].filter(nome => !doNome(nome)), []);
    assert.deepEqual(Object.keys(GRAVURAS).filter(id => !iconeValido(id)), []);
    assert.equal(doLivro(doNome('Poção Cronos')).r, 'epico');
    assert.ok(livro.every(m => QUADROS_PADRAO.some(q => q.id === doLivro(m).g)));
});

test('salvar e ler devolve o mesmo item, sem lista dentro de lista', () => {
    const i = item('Espada Longa', { estado: 'anulado', qtd: 3, mel: [{ n: 'Brutal', t: 'x', ic: 'bloody-sword', fez: [['dado', 1], ['raridade', 1]] }], img: 'https://exemplo.org/a.png', foto: { z: 2, fx: 10, fy: 20, r: 0, m: 'raridade' }, g: 'ferramentas' });
    const salvo = guardarItem(i);
    assert.ok(Object.values(salvo).every(x => typeof x !== 'object'));
    const { antigo: _, ...lido } = lerItem(JSON.parse(JSON.stringify(salvo)));
    assert.deepEqual(lido, i);
    assert.deepEqual([salvo.quantidade, salvo.estado, salvo.categoria], [3, 'anular', 'arma']);
});

test('detalhes de fora só passam no formato esperado', () => {
    const ruim = { ...guardarItem(item('Faca')), detalhes: JSON.stringify({ sub: 'Arma', icone: '"><script>', img: 'javascript:alert(1)', campos: ['x', ['Dano', 3]], mel: [{ n: 'a', ic: '"' }, null], usos: 7 }) };
    const i = lerItem(ruim);
    assert.deepEqual([i.icone, i.img, i.campos, i.mel, i.usos], ['swap-bag', undefined, [['Dano', '3']], [{ n: 'a', t: '' }], undefined]);
    assert.equal(lerItem({ ...antigo('Faca'), detalhes: '{quebrado' }, { livro }).sub, 'Arma leve');
});

test('ficha antiga: nenhum número muda e nada some', () => {
    const arm = antigo('Armadura Pesada'), esc = antigo('Escudo Leve'), solta = antigo('Armadura Leve');
    // a proteção vale pelo que a ficha somava, mesmo editado
    const protecoes = { [arm.id]: { defesa: 11, rd: 10, deslocPct: .5 }, [esc.id]: { defesa: 2, rd: 1, deslocPct: 0 } };
    const [a, e, s] = [arm, esc, solta].map(d => lerItem(d, { livro, protecoes }));
    assert.deepEqual([a, e, s].map(protecaoDe), [protecoes[arm.id], protecoes[esc.id], null]);
    assert.deepEqual([a.veste, s.veste], [1, 0]);

    const mochila = lerItem(antigo('Mochilão', { equipado: true }), { livro }), parada = lerItem(antigo('Calçado de Marcha'), { livro });
    const luva = lerItem(antigo('Utensílio', { equipado: true, escolha: 'Cuidar' }), { livro }), manto = lerItem(antigo('Vestimenta', { escolha: 'Magia' }), { livro });
    assert.deepEqual(soma(mochila, parada, luva, manto), { inv: 5, 'pericia:Cuidar': 2 });
    assert.deepEqual([parada.fora, v(manto, 'Perícia'), manto.veste], [1, 'Magia +2', 0]);
    assert.equal(efeitosDosItens([mochila])[0].id, `poder_item_${mochila.id}_mochilao_inv`); // o id que o log antigo já tem

    // escrito à mão
    const faca = lerItem(antigo('Faca', { valor2: '2d6+3', nome: 'Faca do Vô', quantidade: 2 }), { livro });
    assert.deepEqual([v(faca, 'Dano'), faca.livro, faca.qtd, faca.nome], ['2d6 + 3', 'Faca', 2, 'Faca do Vô']);
    const meu = lerItem({ id: 'z', nome: 'Amuleto', quantidade: 1, pesoUnit: 0, raridade: 'raro', estado: 'comprado', categoria: 'básico', descricao: 'Herança.', valor1: 'brilha', valor2: '', itemSource: '' }, { livro });
    assert.deepEqual([meu.txt, meu.estado, meu.peso, meu.campos, meu.sub], ['Herança.\nValor 1: brilha', 'comprado', 0, [], '']);
    // cura que já estava com o dado do poder não soma de novo
    const pocao = antigo('Poção de Cura', { curaExtra: '1', descricao: 'Recupera 3d8+3 PV. Ação protagonista.', valor1: '3d8+3' });
    const p = lerItem(pocao, { livro });
    assert.deepEqual([p.txt, v(p, 'Cura'), ajustarCura(p, 1)], [pocao.descricao, '3d8 + 3', false]);
    assert.ok(ajustarCura(p, 0));
    assert.deepEqual([p.txt, v(p, 'Cura'), p.curaExtra], ['Recupera 2d8+3 PV. Ação protagonista.', '2d8 + 3', undefined]);
});

test('o que cada item soma', () => {
    assert.deepEqual(soma(item('Mochilão'), item('Mochilão', { campos: [['Inventário', '+7 espaços']] }), item('Calçado de Marcha')), { inv: 7, desl: 3 });
    assert.deepEqual(soma(item('Escudo de Pulso')), { def: 1 });
    assert.deepEqual(soma(item('Escudo de Pulso'), item('Escudo Leve')), {});
    assert.deepEqual(soma(item('Poção de Veia-Pedra'), item('Bomba'), item('Capa Anti-queda')), {});
    const manto = p => item('Vestimenta', { veste: 1, campos: [['Perícia', `${p} +2`]] });
    assert.equal(efeitosDosItens([manto('Magia'), manto('Magia'), manto('Magia')]).length, 2);
    assert.deepEqual(soma(manto('Lutar')), {});
    assert.deepEqual(soma(item('Armadura Leve', { veste: 1, campos: [['Defesa', '5'], ['RD mágica', '5'], ['Reação complexa', '+1']] })), { 'rd:mágico': 5, 'acao-reacao': 1 });
    assert.equal(temArmadura([item('Armadura Leve')]), false);
    assert.equal(temArmadura([item('Armadura Leve', { veste: 1 })]), true);
    assert.deepEqual(['+3 m', '−25%', 'Magia +2', '4,5', ''].map(numero), [3, -25, 2, 4.5, 0]);
});

test('item que muda, muda a linha dele; o que sai devolve o número', () => {
    const m = item('Mochilão'), roupa = item('Vestimenta', { veste: 1, campos: [['Perícia', 'Cuidar +2']] });
    const conferir = itens => setIncrementos(reconciliarLinhas(getIncrementos(), efeitosDosItens(itens)).log);
    conferir([m, roupa]);
    assert.deepEqual([incrementar('inv', 10), getBonusPericia('Cuidar', 'INT')], [15, 2]);
    m.campos[0][1] = '+7 espaços';
    conferir([m, roupa]);
    assert.equal(incrementar('inv', 10), 17);
    conferir([]);
    assert.deepEqual([incrementar('inv', 10), getBonusPericia('Cuidar', 'INT')], [10, 0]);
});

test('números que a arma leva para o ataque, e quadros salvos', () => {
    const { empunhadura: _, ...a } = ataqueDe(item('Lança'));
    assert.deepEqual(a, { nome: 'Lança', dano: 'd6 + FOR', ameaca: '19', multiplicador: '2', alcance: '4.5m', tipoDano: 'Perfurante' });
    assert.deepEqual(lerQuadros(undefined), QUADROS_PADRAO);
    assert.deepEqual(lerQuadros([{ id: 'x', nome: 'Meu', coluna: 1 }]), [{ id: 'x', nome: 'Meu', coluna: 1 }]);
});
