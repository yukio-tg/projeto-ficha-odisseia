import test from 'node:test';
import assert from 'node:assert/strict';
import { reconciliar, reconciliarLinhas, linhasDesejadas, linhasAspectosBesta, chaveRepeticaoPoder } from './efeitos-passivos.js';
import {
    setIncrementos, getIncrementos, incrementar, registrarAjusteManual, normalizarLog,
} from './incrementos.js';
import { somarNoTextoMod } from './radar-service.js';
import { setSheetMode, MODO_REGRAS, MODO_LIVRE } from './state.js';

const reset = () => { setIncrementos([]); setSheetMode(MODO_REGRAS); };
const cartao = (id, nome) => ({ id, nome });

test('A Prática Supera a Teoria vira +8 PV e +5 PM', () => {
    reset();
    const { log, campos } = reconciliar([], [cartao('c1', 'A Prática Supera a Teoria')]);
    setIncrementos(log);
    assert.deepEqual(campos.sort(), ['pm', 'pv']);
    assert.equal(incrementar('pv', 30), 38);
    assert.equal(incrementar('pm', 20), 25);
    reset();
});

test('A Teoria Supera a Prática: +5 PT, -8 PV, -5 PM', () => {
    reset();
    setIncrementos(reconciliar([], [cartao('c1', 'a teoria supera a pratica')]).log);
    assert.equal(incrementar('pt', 10), 15);
    assert.equal(incrementar('pv', 30), 22);
    assert.equal(incrementar('pm', 20), 15);
    reset();
});

test('sincronizar duas vezes não soma em dobro', () => {
    reset();
    const cartoes = [cartao('c1', 'Auto-preservação')];
    const um = reconciliar([], cartoes).log;
    const dois = reconciliar(um, cartoes);
    assert.equal(dois.campos.length, 0);
    assert.equal(dois.log.length, 1);
    setIncrementos(dois.log);
    assert.equal(incrementar('pv', 30), 40);
    reset();
});

test('remover o cartão tira o bônus e deixa o resto do log', () => {
    reset();
    let log = reconciliar([], [cartao('c1', 'Patrulha')]).log;
    setIncrementos(log);
    registrarAjusteManual('def', -10);
    log = getIncrementos();
    const r = reconciliar(log, []);
    setIncrementos(r.log);
    assert.deepEqual(r.campos, ['def']);
    assert.equal(incrementar('def', 12), 2);
    assert.equal(getIncrementos().length, 1);
    reset();
});

test('poder +5 e ajuste manual -10 acumulam: resultado -5 (Regras e Livre)', () => {
    reset();
    setIncrementos(reconciliar([], [cartao('c1', 'Patrulha')]).log);
    registrarAjusteManual('def', -8);
    for (const modo of [MODO_REGRAS, MODO_LIVRE]) {
        setSheetMode(modo);
        assert.equal(incrementar('def', 12), 12 + 3 - 8);
    }
    reset();
});

test('renomear o cartão troca as linhas; nome fora da tabela não cria nada', () => {
    reset();
    let r = reconciliar([], [cartao('c1', 'Patrulha')]);
    r = reconciliar(r.log, [cartao('c1', 'Mana Sensível')]);
    assert.equal(r.log.length, 1);
    assert.equal(r.log[0].valor, 2);
    assert.deepEqual(linhasDesejadas([cartao('c2', 'Poder Inventado')]), []);
    reset();
});

test('dois cartões do mesmo poder contam uma vez', () => {
    assert.equal(linhasDesejadas([cartao('a', 'Auto-didata'), cartao('b', 'Auto-didata')]).length, 1);
});

test('a origem do poder sobrevive ao normalizarLog (salvar e carregar)', () => {
    const log = reconciliar([], [cartao('c1', 'Patrulha')]).log;
    const volta = normalizarLog(JSON.parse(JSON.stringify(log)));
    assert.equal(volta[0].origem, 'poder:Patrulha');
    assert.equal(reconciliar(volta, [cartao('c1', 'Patrulha')]).campos.length, 0);
});

test('Calejado: +2 PV por nível, refeito quando o nível muda', () => {
    reset();
    const cartoes = [cartao('c1', 'Calejado')];
    let r = reconciliar([], cartoes, 3);
    setIncrementos(r.log);
    assert.equal(incrementar('pv', 30), 36);
    r = reconciliar(getIncrementos(), cartoes, 4);
    assert.deepEqual(r.campos, ['pv']);
    setIncrementos(r.log);
    assert.equal(incrementar('pv', 30), 38);
    assert.equal(getIncrementos().length, 1);
    assert.equal(reconciliar(getIncrementos(), cartoes, 4).campos.length, 0);
    reset();
});

test('Calejado e Treino de Resistência somam; remover um tira só o dele', () => {
    reset();
    const dois = [cartao('a', 'Calejado'), cartao('b', 'Treino de Resistência')];
    setIncrementos(reconciliar([], dois, 5).log);
    assert.equal(incrementar('pv', 40), 60);
    setIncrementos(reconciliar(getIncrementos(), [dois[1]], 5).log);
    assert.equal(incrementar('pv', 40), 50);
    reset();
});

test('porNivel sobrevive ao salvar e carregar', () => {
    const log = reconciliar([], [cartao('c1', 'Calejado')], 2).log;
    const volta = normalizarLog(JSON.parse(JSON.stringify(log)));
    assert.equal(volta[0].porNivel, 2);
    assert.equal(reconciliar(volta, [cartao('c1', 'Calejado')], 2).campos.length, 0);
});

test('Volátil: grau pelo nome, maior grau vale, não soma graus', () => {
    const v = (aspectos, n) => linhasAspectosBesta(aspectos, n);
    assert.equal(v([{ nome: 'Volátil', nivel: 'I' }], 3)[0].valor, 6);
    assert.equal(v([{ nome: 'Volátil II', nivel: 'II' }], 3)[0].valor, 9);
    assert.equal(v([{ nome: 'Volátil III', nivel: 'III' }], 4)[0].valor, 20);
    const juntos = v([{ nome: 'Volátil', nivel: 'I' }, { nome: 'Volátil III', nivel: 'III' }], 2);
    assert.equal(juntos.length, 1);
    assert.equal(juntos[0].valor, 10);
    assert.equal(v([{ nome: 'Volátil', nivel: 'II' }], 2)[0].valor, 6);
    assert.equal(v([{ nome: 'Ágil' }], 2).length, 0);
    assert.equal(v([], 2).length, 0);
});

test('Volátil na besta: muda com o nível, sai ao remover, linha manual fica', () => {
    reset();
    let log = [];
    let r = reconciliarLinhas(log, linhasAspectosBesta([{ nome: 'Volátil II' }], 2));
    assert.equal(r.log[0].valor, 6);
    log = r.log;
    r = reconciliarLinhas(log, linhasAspectosBesta([{ nome: 'Volátil II' }], 5));
    assert.equal(r.log[0].valor, 15);
    log = [...r.log, { id: 'm', campo: 'pm', tipo: 'flat', valor: -4, origem: 'manual' }];
    r = reconciliarLinhas(log, linhasAspectosBesta([], 5));
    assert.deepEqual(r.log.map(l => l.id), ['m']);
    reset();
});

// ── Perícias, atributos e graus ─────────────────────────────────────────────
import {
    getBonusAtributo, getBonusMod, getBonusPericia, getGrauExtra, bonusPericiaEm, grauExtraEm, bonusAtributoEm,
    campoValido, rotuloCampo,
} from './incrementos.js';
import { escolhaDoPoder, opcoesEscolha } from './efeitos-passivos.js';

test('campos compostos: válidos e inválidos', () => {
    assert.equal(campoValido('atributo:FOR'), true);
    assert.equal(campoValido('atributo:XYZ'), false);
    assert.equal(campoValido('pericia:Lutar'), true);
    assert.equal(campoValido('pericias:todas'), true);
    assert.equal(campoValido('pericias:CAR'), true);
    assert.equal(campoValido('pericias:XYZ'), false);
    assert.equal(campoValido('grau:Lutar'), true);
    assert.equal(campoValido('pericia:'), false);
    assert.equal(campoValido('coisa:Lutar'), false);
    assert.equal(rotuloCampo('pericias:CAR').rotulo, 'Perícias CAR');
});

test('Sorte da Deusa: +1 em todas as perícias e -20% PM', () => {
    reset();
    setIncrementos(reconciliar([], [cartao('c1', 'Sorte da Deusa')], 1).log);
    assert.equal(getBonusPericia('Lutar', 'FOR'), 1);
    assert.equal(getBonusPericia('Magia', 'SAB'), 1);
    assert.equal(incrementar('pm', 50), 40);
    reset();
});

test('Ler Aura soma nas perícias de Carisma; Macabro tira 5 do MOD, não das perícias', () => {
    reset();
    setIncrementos(reconciliar([], [cartao('a', 'Ler Aura'), cartao('b', 'Macabro')]).log);
    assert.equal(getBonusPericia('Mentir', 'CAR'), 2);
    assert.equal(getBonusMod('CAR'), -5);
    assert.equal(getBonusPericia('Lutar', 'FOR'), 0);
    reset();
});

test('Atributo Extra: sem escolha não faz nada; com escolha soma +1 no atributo', () => {
    reset();
    assert.equal(escolhaDoPoder('Atributo Extra'), 'atributo');
    assert.equal(reconciliar([], [cartao('a', 'Atributo Extra')]).log.length, 0);
    setIncrementos(reconciliar([], [{ id: 'a', nome: 'Atributo Extra', escolha: 'DES' }]).log);
    assert.equal(getBonusAtributo('DES'), 1);
    assert.equal(getBonusAtributo('FOR'), 0);
    // trocar a escolha troca a linha
    const r = reconciliar(getIncrementos(), [{ id: 'a', nome: 'Atributo Extra', escolha: 'FOR' }]);
    setIncrementos(r.log);
    assert.equal(getBonusAtributo('DES'), 0);
    assert.equal(getBonusAtributo('FOR'), 1);
    assert.equal(getIncrementos().length, 1);
    assert.deepEqual(r.campos.sort(), ['atributo:DES', 'atributo:FOR']);
    reset();
});

test('Acrescento repetível: duas perícias diferentes, cada cartão com sua escolha', () => {
    reset();
    const cartoes = [
        { id: 'a', nome: 'Acrescento', escolha: 'Lutar' },
        { id: 'b', nome: 'Acrescento', escolha: 'Atirar' },
    ];
    setIncrementos(reconciliar([], cartoes).log);
    assert.equal(getBonusPericia('Lutar', 'FOR'), 1);
    assert.equal(getBonusPericia('Atirar', 'DES'), 1);
    assert.equal(getBonusPericia('Magia', 'SAB'), 0);
    reset();
});

test('grau grátis: Treinamento de Perícia e Diplomacia; opções por tipo', () => {
    reset();
    setIncrementos(reconciliar([], [
        { id: 'a', nome: 'Treinamento de Perícia', escolha: 'Lutar' },
        { id: 'b', nome: 'Diplomacia', escolha: 'Mentir' },
    ]).log);
    assert.equal(getGrauExtra('Lutar'), 1);
    assert.equal(getGrauExtra('Mentir'), 1);
    assert.equal(getGrauExtra('Magia'), 0);
    // Diplomacia só aceita Convencer, Mentir ou Ameaçar
    assert.equal(reconciliar([], [{ id: 'c', nome: 'Diplomacia', escolha: 'Lutar' }]).log.length, 0);
    assert.equal(opcoesEscolha('pericia-sem-fisico').includes('Lutar'), false);
    assert.equal(opcoesEscolha('pericia-sem-fisico').includes('Magia'), true);
    reset();
});

test('perícia casa sem acento e sem diferença de maiúscula', () => {
    const log = [{ id: 'x', campo: 'pericia:Perspicácia', tipo: 'flat', valor: 2 }];
    assert.equal(bonusPericiaEm(log, 'perspicacia', 'INT'), 2);
    assert.equal(grauExtraEm([{ id: 'y', campo: 'grau:Esforço', tipo: 'flat', valor: 1 }], 'ESFORCO'), 1);
    assert.equal(bonusAtributoEm([{ id: 'z', campo: 'atributo:CON', tipo: 'flat', valor: 3 }], 'CON'), 3);
});

test('porcentagem em campo composto é ignorada', () => {
    const log = [{ id: 'x', campo: 'pericias:todas', tipo: 'pct', valor: 50 }];
    assert.equal(bonusPericiaEm(log, 'Lutar', 'FOR'), 0);
});

test('o poder +5 com ajuste manual -10 em perícia acumula (-5)', () => {
    reset();
    setIncrementos([
        { id: 'p', campo: 'pericia:Lutar', tipo: 'flat', valor: 5, origem: 'poder:Teste' },
        { id: 'm', campo: 'pericia:Lutar', tipo: 'flat', valor: -10, origem: 'manual' },
    ]);
    assert.equal(getBonusPericia('Lutar', 'FOR'), -5);
    reset();
});

// ── Itens equipados ─────────────────────────────────────────────────────────
import { itensQueContam, ehItemComEfeito } from './efeitos-passivos.js';

test('Mochilão e Calçado de Marcha equipados dão inventário e deslocamento', () => {
    reset();
    const fontes = itensQueContam([
        { id: 'item_1', nome: 'Mochilão', escolha: '' },
        { id: 'item_2', nome: 'Calçado de Marcha', escolha: '' },
    ], ['Mochilão', 'Calçado de Marcha']);
    setIncrementos(reconciliar([], fontes).log);
    assert.equal(incrementar('inv', 10), 15);
    assert.equal(incrementar('desl', 6), 9);
    reset();
});

test('Utensílio e Vestimenta: +2 na perícia escolhida; sem escolha não faz nada', () => {
    reset();
    assert.equal(reconciliar([], [{ id: 'item_1', nome: 'Utensílio', escolha: '' }]).log.length, 0);
    // Luta e Atirar não são opções
    assert.equal(reconciliar([], [{ id: 'item_1', nome: 'Utensílio', escolha: 'Lutar' }]).log.length, 0);
    setIncrementos(reconciliar([], [{ id: 'item_1', nome: 'Utensílio', escolha: 'Cuidar' }]).log);
    assert.equal(getBonusPericia('Cuidar', 'INT'), 2);
    reset();
});

test('Vestimenta: no máximo 2 contam', () => {
    const v = (i) => ({ id: `item_${i}`, nome: 'Vestimenta', escolha: 'Cuidar' });
    const contam = itensQueContam([v(1), v(2), v(3)], ['Vestimenta', 'Vestimenta', 'Vestimenta']);
    assert.equal(contam.length, 2);
    reset();
    setIncrementos(reconciliar([], contam).log);
    assert.equal(getBonusPericia('Cuidar', 'INT'), 4);
    reset();
});

test('Escudo de Pulso não vale com Escudo Leve ou Pesado no inventário', () => {
    const pulso = [{ id: 'item_1', nome: 'Escudo de Pulso', escolha: '' }];
    assert.equal(itensQueContam(pulso, ['Escudo de Pulso']).length, 1);
    assert.equal(itensQueContam(pulso, ['Escudo de Pulso', 'Escudo Leve']).length, 0);
    assert.equal(itensQueContam(pulso, ['Escudo de Pulso', 'Escudo Pesado']).length, 0);
    assert.equal(ehItemComEfeito('mochilao'), true);
    assert.equal(ehItemComEfeito('Espada Longa'), false);
});

test('desequipar tira o bônus e deixa as outras linhas', () => {
    reset();
    let log = reconciliar([], [{ id: 'item_1', nome: 'Mochilão' }, { id: 'p', nome: 'Patrulha' }]).log;
    setIncrementos(log);
    assert.equal(incrementar('inv', 10), 15);
    const r = reconciliar(getIncrementos(), [{ id: 'p', nome: 'Patrulha' }]);
    setIncrementos(r.log);
    assert.equal(incrementar('inv', 10), 10);
    assert.equal(incrementar('def', 12), 15);
    reset();
});

// ── Ataque, RD por tipo, avisos, desligar linha ─────────────────────────────
import {
    getBonusAtaque, getRdPorTipo, getVantagem, vantagemEm, aplicarEdicao,
} from './incrementos.js';

test('Mira Boa: +2 de dano só nos ataques à distância', () => {
    reset();
    setIncrementos(reconciliar([], [cartao('c1', 'Mira Boa')]).log);
    assert.equal(getBonusAtaque('distancia').dano, 2);
    assert.equal(getBonusAtaque('corpo').dano, 0);
    reset();
});

test('Disparo Pesado soma +1d em todos os ataques; Ataque Pesado +1d só no corpo a corpo', () => {
    reset();
    setIncrementos(reconciliar([], [cartao('a', 'Disparo Pesado'), cartao('b', 'Ataque Pesado')]).log);
    assert.equal(getBonusAtaque('distancia').dados, 1);
    assert.equal(getBonusAtaque('corpo').dados, 2);
    assert.equal(getBonusAtaque('magia').dados, 1);
    reset();
});

test('Benefício da Distância: +5 de acerto e +1 passo de alcance à distância', () => {
    reset();
    setIncrementos(reconciliar([], [cartao('a', 'Benefício da Distância')]).log);
    const d = getBonusAtaque('distancia');
    assert.equal(d.acerto, 5);
    assert.equal(d.alcance, 1);
    assert.equal(getBonusAtaque('corpo').acerto, 0);
    reset();
});

test('Casca Grossa: RD mundano +2 a cada 3 níveis, desde o nível 1', () => {
    reset();
    const valor = (nivel) => {
        const r = reconciliar(getIncrementos(), [cartao('a', 'Casca Grossa')], nivel);
        setIncrementos(r.log);
        return getRdPorTipo().mundano;
    };
    assert.equal(valor(1), 2);
    assert.equal(valor(3), 2);
    assert.equal(valor(4), 4);
    assert.equal(valor(7), 6);
    reset();
});

test('RD por tipo e DT entram no Log', () => {
    reset();
    setIncrementos(reconciliar([], [
        cartao('a', 'Cuidado Onde Pisa!'), cartao('b', 'Potência Mágica'),
    ]).log);
    assert.equal(getRdPorTipo().queda, 2);
    assert.equal(incrementar('dt', 14), 16);
    reset();
});

test('poderes que apenas avisavam deixam o Log, inclusive em fichas antigas', () => {
    const poderes = [
        'Conexão Premeditada', 'Concessão por Mérito', 'Atrair Mana', 'Recuperação Acelerada',
        'Recuperação Rápida', 'Lucro', 'Movimento Tático',
    ];
    const cartoes = poderes.map((nome, i) => ({ id: `p${i}`, nome, tipoFonte: 'poder', descricao: 'Descrição da ficha' }));
    const notaAntiga = {
        id: 'poder_p0_conexao-premeditada_nota:Fé',
        origem: 'poder:Conexão Premeditada',
        campo: 'nota:Fé', tipo: 'nota', valor: 1, texto: 'Vantagem em todos os testes de Fé.',
    };
    const manual = { id: 'm', origem: 'manual', campo: 'def', tipo: 'flat', valor: 2 };
    assert.deepEqual(reconciliar([notaAntiga, manual], cartoes), { log: [manual], campos: ['nota:Fé'] });
    assert.ok(cartoes.every(cartao => cartao.descricao === 'Descrição da ficha'));
    assert.ok(poderes.every(nome => chaveRepeticaoPoder(nome)));
});

test('ônus sem número não gera incremento; o aviso salvo em ficha antiga sai', () => {
    const cartoes = ['Frágil', 'Instável']
        .map((nome, i) => ({ id: `onus_${i}`, nome, tipoFonte: 'onus' }));
    assert.deepEqual(linhasDesejadas(cartoes), []);
    const aviso = {
        id: 'poder_onus_0_fragil_nota:Frágil', origem: 'poder:Frágil',
        campo: 'nota:Frágil', tipo: 'nota', valor: 1, texto: 'Ao cair em Morrendo, morre na hora.',
    };
    setIncrementos([aviso]);
    assert.deepEqual(getIncrementos(), []);
    reset();
});

test('Impedido de Sentidos e Sem Membros viram condição conforme a escolha', () => {
    const campos = (nome, escolha) =>
        normalizarLog(linhasDesejadas([{ id: 'onus_a', nome, escolha, tipoFonte: 'onus' }])).map(l => l.campo);
    assert.deepEqual(campos('Impedido de Sentidos', 'Cego'), ['condicao:Cego']);
    assert.deepEqual(campos('Impedido de Sentidos', 'Surdo'), ['condicao:Surdo']);
    assert.deepEqual(campos('Impedido de Sentidos', 'Sem pernas'), []);
    assert.deepEqual(campos('Impedido de Sentidos', ''), []);
    assert.deepEqual(campos('Sem Membros', 'Sem pernas'), ['condicao:Caído']);
    assert.deepEqual(campos('Sem Membros', 'Sem braços'), []);
    assert.equal(campoValido('condicao:Lento'), false);
});

test('texto do MOD: soma e desfaz sem perder o que o jogador digitou', () => {
    for (const [digitado, mostrado] of [['', '-5'], ['+2', '-3'], ['+5', '+0'], ['+2 (anel)', '-3 (anel)']]) {
        assert.equal(somarNoTextoMod(digitado, -5, true), mostrado);
        assert.equal(somarNoTextoMod(mostrado, 5), digitado);
    }
});

test('desligar uma linha tira o efeito, mas guarda a linha; a conferência não a recria', () => {
    reset();
    const cartoes = [cartao('a', 'Mira Boa'), cartao('b', 'Patrulha')];
    let log = reconciliar([], cartoes).log;
    setIncrementos(log);
    const id = getIncrementos().find(l => l.campo === 'dano:distancia').id;
    setIncrementos(aplicarEdicao(getIncrementos(), id, { ativo: false }));
    assert.equal(getBonusAtaque('distancia').dano, 0);
    assert.equal(getIncrementos().length, 2);
    const r = reconciliar(getIncrementos(), cartoes);
    assert.equal(r.campos.length, 0);
    setIncrementos(r.log);
    assert.equal(getIncrementos().length, 2);
    // ligar de novo
    setIncrementos(aplicarEdicao(getIncrementos(), id, { ativo: true }));
    assert.equal(getBonusAtaque('distancia').dano, 2);
    // desligar também vale para campos de base
    const idDef = getIncrementos().find(l => l.campo === 'def').id;
    setIncrementos(aplicarEdicao(getIncrementos(), idDef, { ativo: false }));
    assert.equal(incrementar('def', 12), 12);
    reset();
});

test('vantagem e desvantagem se anulam; perícia, atributo e todas', () => {
    const log = [
        { id: 'a', campo: 'vantagem:Lutar', tipo: 'flat', valor: 1 },
        { id: 'b', campo: 'vantagem:FOR', tipo: 'flat', valor: -1 },
        { id: 'c', campo: 'vantagem:CAR', tipo: 'flat', valor: -1 },
    ];
    assert.equal(vantagemEm(log, 'Lutar', 'FOR'), 0);
    assert.equal(vantagemEm(log, 'Trabalho', 'FOR'), -1);
    assert.equal(vantagemEm(log, 'Mentir', 'CAR'), -1);
    assert.equal(vantagemEm(log, 'Magia', 'SAB'), 0);
    reset();
    setIncrementos(log.slice(0, 1));
    assert.equal(getVantagem('Lutar', 'FOR'), 1);
    reset();
});

test('porcentagem e dado não contaminam a soma de campos de base', () => {
    reset();
    setIncrementos([
        { id: 'a', campo: 'pv', tipo: 'flat', valor: 5 },
        { id: 'b', campo: 'dano:todos', tipo: 'dado', valor: 1 },
    ]);
    assert.equal(incrementar('pv', 30), 35);
    reset();
});

test('passivas do catálogo incluem os efeitos fixos e a segunda parte de efeitos mistos', () => {
    const casos = [
        ['Passo Largo', { desl: 3 }],
        ['Auto-arcano', { la: 5 }],
        ['Bolso Mágico', { inv: 2 }],
        ['Camuflagem Perfeita', { 'pericia:Quietude': 5 }],
        ['Fisiculturismo', { 'pericias:CAR': 2, 'tamanho:grande': 1 }],
        ['Potência Mágica', { dt: 2, 'pericia:Produto-Caos': 2 }],
        ['Requintes do Treino', { 'la-pericia:Magia': 1 }],
        ['Multi Alcance', { 'vinculo-grau:Lutar-Atirar': 1 }],
        ['Vigor da Alma', { 'formula-pv:SAB': 1 }],
    ];
    for (const [nome, esperado] of casos) {
        const linhas = normalizarLog(linhasDesejadas([{ id: 'card', nome, tipoFonte: 'poder' }]));
        assert.deepEqual(Object.fromEntries(linhas.map(l => [l.campo, l.valor])), esperado, nome);
    }
});

test('cada fonte só ativa efeitos da sua própria família', () => {
    const cartoes = [
        { id: 'p', nome: 'Mochilão', tipoFonte: 'poder' },
        { id: 'o', nome: 'Mira Boa', tipoFonte: 'onus' },
        { id: 'a', nome: 'Burro', tipoFonte: 'poder' },
        { id: 't', nome: 'Calejado', tipoFonte: 'item' },
        { id: 'i', nome: 'Mochilão', tipoFonte: 'item' },
        { id: 'g', nome: 'Mira Boa', tipoFonte: 'poder' },
        { id: 'f', nome: 'Burro', tipoFonte: 'onus' },
    ];
    assert.deepEqual(linhasDesejadas(cartoes).map(l => l.campo), ['inv', 'dano:distancia', 'skill']);
});

test('Acrescento só conta uma vez por perícia, Treinamento é repetível e outros poderes são únicos', () => {
    const p = (id, nome, escolha) => ({ id, nome, escolha, tipoFonte: 'poder' });
    const linhas = linhasDesejadas([
        p('a', 'Acrescento', 'Lutar'), p('b', 'Acrescento', 'Lutar'), p('c', 'Acrescento', 'Magia'),
        p('d', 'Treinamento de Perícia', 'Lutar'), p('e', 'Treinamento de Perícia', 'Lutar'),
        p('f', 'Atributo Extra', ''), p('g', 'Atributo Extra', 'FOR'), p('h', 'Atributo Extra', 'DES'),
    ]);
    assert.deepEqual(linhas.map(l => l.campo), ['pericia:Lutar', 'pericia:Magia', 'grau:Lutar', 'grau:Lutar', 'atributo:FOR']);
});

test('reordenar cartões duplicados preserva a linha já salva com o estado desligado', () => {
    const a = cartao('a', 'Mira Boa');
    const b = cartao('b', 'Mira Boa');
    const [linha] = linhasDesejadas([b, a]);
    const log = normalizarLog([{ ...linha, ativo: false }]);
    assert.deepEqual(reconciliar(log, [a, b]), { log, campos: [] });
});

test('excluir visualmente uma linha automática persiste e desativa seu efeito', () => {
    const a = cartao('a', 'Mira Boa');
    const [linha] = linhasDesejadas([a]);
    const log = normalizarLog([{ ...linha, oculto: true }]);
    assert.equal(log[0].oculto, true);
    assert.equal(log[0].ativo, false);
    setIncrementos(reconciliar(log, [a]).log);
    assert.equal(getBonusAtaque('distancia').dano, 0);
    assert.equal(reconciliar(log, []).log.length, 0);
    reset();
});

test('edição de bônus por nível sobrevive à reconciliação e ao round-trip do log', () => {
    const a = cartao('a', 'Calejado');
    const [linha] = linhasDesejadas([a], 1);
    const editado = aplicarEdicao([linha], linha.id, { valor: 7 });
    const log = normalizarLog(JSON.parse(JSON.stringify(editado)));
    assert.equal(reconciliar(log, [a, cartao('b', 'Mira Boa')], 1).log[0].valor, 7);
    assert.equal(reconciliar(log, [a], 4).log[0].valor, 7);
    assert.equal(reconciliar([linha], [a], 4).log[0].valor, 8);
});

test('Burro tira 2 do teto de perícias; Faminto (condicional) não entra', () => {
    const { log } = reconciliar([], [
        { id: 'onus_a', nome: 'Burro', tipoFonte: 'onus' },
        { id: 'onus_b', nome: 'Faminto', tipoFonte: 'onus' },
    ]);
    assert.deepEqual(log.map(l => [l.campo, l.valor, l.origem]), [['skill', -2, 'poder:Burro']]);
});

// ── Condições ───────────────────────────────────────────────────────────────
import { fontesDaCondicao } from './efeitos-passivos.js';
import { limitarDeslocamento } from './incrementos.js';
import { CONDICOES_LISTA } from '../config/condicoes.js';

test('todas as condições: cada efeito tem campo válido e cada `inclui` existe', () => {
    const nomes = CONDICOES_LISTA.map(c => c.nome);
    CONDICOES_LISTA.forEach(c => {
        (c.efeitos || []).forEach(e => assert.ok(campoValido(e.campo), `${c.nome}: ${e.campo}`));
        (c.inclui || []).forEach(n => assert.ok(nomes.includes(n), `${c.nome} inclui ${n}`));
    });
});

test('Cego traz Desprevenido e Lento; a mesma condição por dois caminhos conta uma vez', () => {
    reset();
    const fontes = nomes => nomes.flatMap(fontesDaCondicao);
    setIncrementos(reconciliar([], fontes(['cego', 'Desprevenido', 'Lento'])).log);
    assert.equal(getBonusPericia('Reflexos', 'DES'), -10); // -5 do Cego (DES) e -5 do Desprevenido
    assert.equal(getBonusPericia('Lutar', 'FOR'), -5);
    assert.equal(getBonusAtaque('corpo').acerto, 0); // a perícia já leva o -5 para o ataque
    assert.equal(limitarDeslocamento(9), 4.5);
    // tirar o Cego deixa o que as outras ainda pedem
    setIncrementos(reconciliar(getIncrementos(), fontes(['Desprevenido', 'Lento'])).log);
    assert.equal(getBonusPericia('Reflexos', 'DES'), -5);
    assert.equal(limitarDeslocamento(9), 4.5);
    setIncrementos(reconciliar(getIncrementos(), []).log);
    assert.deepEqual(getIncrementos(), []);
    assert.equal(limitarDeslocamento(9), 9);
    assert.deepEqual(fontesDaCondicao('Maldição caseira'), []);
    reset();
});

test('deslocamento: Caído limita a 1,5m e Imóvel zera', () => {
    reset();
    setIncrementos(reconciliar([], fontesDaCondicao('Caído')).log);
    assert.equal(limitarDeslocamento(9), 1.5);
    setIncrementos(reconciliar([], fontesDaCondicao('Paralisado')).log);
    assert.equal(limitarDeslocamento(9), 0);
    assert.equal(incrementar('def', 12), 2);
    reset();
});

import { getAvisosPericia, getDefDistancia } from './incrementos.js';

test('Caído: a Defesa contra distância fica separada da total', () => {
    reset();
    setIncrementos(reconciliar([], fontesDaCondicao('Caído')).log);
    assert.equal(getDefDistancia(), 5);
    assert.equal(incrementar('def', 10), 10);
    reset();
});

test('avisos de perícia: Paralisado falha em Reflexos; Cego e Surdo limitam Perspicácia', () => {
    reset();
    setIncrementos(reconciliar([], ['Paralisado', 'Cego', 'Surdo'].flatMap(fontesDaCondicao)).log);
    assert.deepEqual(getAvisosPericia('Reflexos'), ['falha automática']);
    assert.deepEqual(getAvisosPericia('Perspicácia'), ['não observa', 'não ouve']);
    reset();
    assert.deepEqual(getAvisosPericia('Reflexos'), []);
});

test('`agrava` aponta para condições que existem e não anda em círculo', () => {
    const achar = nome => CONDICOES_LISTA.find(c => c.nome === nome);
    CONDICOES_LISTA.filter(c => c.agrava).forEach(c => {
        const vistas = new Set();
        for (let atual = c; atual.agrava; atual = achar(atual.agrava)) {
            assert.ok(!vistas.has(atual.nome), c.nome);
            vistas.add(atual.nome);
            assert.ok(achar(atual.agrava), atual.agrava);
        }
    });
});
