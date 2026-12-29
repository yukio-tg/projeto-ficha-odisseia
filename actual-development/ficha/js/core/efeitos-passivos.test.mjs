import test from 'node:test';
import assert from 'node:assert/strict';
import { reconciliar, reconciliarLinhas, linhasDesejadas, oQueFalta, partesDoAspecto, linhasAspectosBesta, chaveRepeticaoPoder, raridadesDeSucata, PREFIXO_ASPECTO } from './efeitos-passivos.js';
import { calcPvAnimal, derivadosBesta, casosDaBesta, custoTreino, custoDaHabilidade, extrasDoAtaque, ataquesDosAspectos, notaDoVeneno, bonusPericiaBesta } from './besta-regras.js';
import { habitosAcessiveis } from './grimorio-acesso.js';
import {
    setIncrementos, getIncrementos, incrementar, registrarAjusteManual, normalizarLog, getDadoPorrada, getItensSemRaridade, getDeslCasosEspeciais, getBonusDinheiro, getItensRaridadeMenor, getDanoCoronhar,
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
    assert.deepEqual(r.log.map(l => [l.campo, l.valor]), [['def', 2], ['imune:Desprevenido', 1]]);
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
    assert.equal(v([{ nome: 'Guloso' }], 2).length, 0);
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

test('Disparo Pesado soma +1d só à distância; Ataque Pesado, só no corpo a corpo', () => {
    reset();
    setIncrementos(reconciliar([], [cartao('a', 'Disparo Pesado'), cartao('b', 'Ataque Pesado')]).log);
    assert.equal(getBonusAtaque('distancia').dados, 1);
    assert.equal(getBonusAtaque('corpo').dados, 1);
    assert.equal(getBonusAtaque('magia').dados, 0);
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

import { getAvisosPericia } from './incrementos.js';

test('Caído: a Defesa contra distância fica separada da total', () => {
    reset();
    setIncrementos(reconciliar([], fontesDaCondicao('Caído')).log);
    assert.equal(getDefCasosEspeciais().distância, 5);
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

// ── Lote 1 da planilha de poderes ───────────────────────────────────────────
import { getDefCasosEspeciais, getBonusReacao, getBonusDanoMagia, getBonusMagia, getEfeitoAtivo } from './incrementos.js';

const poder = (id, nome, extra) => ({ id, nome, tipoFonte: 'poder', ...extra });

test('Defesa contra longe e contra perto são casos à parte, fora da Defesa total', () => {
    reset();
    setIncrementos(reconciliar([], [poder('a', 'Proteção da Distância'), poder('b', 'Atenção Máxima')]).log);
    assert.deepEqual(getDefCasosEspeciais(), { 'além de curto': 3, 'até curto': 5 });
    assert.equal(incrementar('def', 10), 10);
    reset();
});

test('Treino da Armadura só vale com armadura no inventário', () => {
    reset();
    const com = reconciliar([], [poder('a', 'Treino da Armadura', { semArmadura: false })]).log;
    assert.deepEqual(com.map(l => [l.campo, l.valor]), [['rd:mundano', 2]]);
    assert.deepEqual(reconciliar(com, [poder('a', 'Treino da Armadura', { semArmadura: true })]).log, []);
});

test('Magia do Saber vale o atributo escolhido e acompanha a mudança dele', () => {
    reset();
    const p = (escolha, SAB, INT) => [poder('a', 'Magia do Saber', { escolha, atributos: { SAB, INT } })];
    setIncrementos(reconciliar([], p('SAB', 4, 2)).log);
    assert.equal(getBonusDanoMagia(), 4);
    assert.equal(getBonusAtaque('magia').dano, 4);
    setIncrementos(reconciliar(getIncrementos(), p('SAB', 5, 2)).log);
    assert.equal(getBonusDanoMagia(), 5);
    setIncrementos(reconciliar(getIncrementos(), p('INT', 5, 2)).log);
    assert.equal(getBonusDanoMagia(), 2);
    assert.deepEqual(reconciliar(getIncrementos(), p('INT', 5, 2)).campos, []);
    // atributo 0 não deixa linha nem fica entrando de novo a cada conferência
    const zerado = reconciliar(getIncrementos(), p('INT', 5, 0)).log;
    assert.deepEqual(zerado, []);
    assert.deepEqual(reconciliar(zerado, p('INT', 5, 0)).campos, []);
    reset();
});

test('Arcanismo Especializado muda só a magia escolhida e pode ser pego uma vez por magia', () => {
    reset();
    const p = (id, escolha) => poder(id, 'Arcanismo Especializado', { escolha });
    setIncrementos(reconciliar([], [p('a', 'Corte'), p('b', 'Corte'), p('c', 'Aura'), p('d', '')]).log);
    assert.deepEqual([getBonusMagia('Corte')].map(b => [b.custo, b.dt]), [[-2, 2]]);
    assert.deepEqual([getBonusMagia('Aura')].map(b => [b.custo, b.dt]), [[-2, 2]]);
    assert.deepEqual([getBonusMagia('Cura')].map(b => [b.custo, b.dt]), [[0, 0]]);
    assert.equal(chaveRepeticaoPoder('Arcanismo Especializado'), null);
    reset();
});

test('Conjuração Inerte não gera linha: a escolha dela muda o custo em PT', () => {
    assert.deepEqual(linhasDesejadas([poder('a', 'Conjuração Inerte', { escolha: 'Corte' })]), []);
    assert.equal(chaveRepeticaoPoder('Conjuração Inerte'), null);
});

test('Proteção Aprimorada, Desvio e te Mato e Motor Imóvel entram no log e saem com o poder', () => {
    reset();
    setIncrementos(reconciliar([], [poder('a', 'Proteção Aprimorada'), poder('b', 'Desvio e te Mato'), poder('c', 'Motor Imóvel')]).log);
    assert.equal(getBonusReacao('Proteção Mágica'), 2);
    assert.ok(getEfeitoAtivo('contra-ataque:completo'));
    assert.ok(getEfeitoAtivo('consciente:Morrendo'));
    setIncrementos(reconciliar(getIncrementos(), []).log);
    assert.equal(getBonusReacao('Proteção Mágica'), 0);
    assert.ok(!getEfeitoAtivo('contra-ataque:completo'));
    assert.ok(!getEfeitoAtivo('consciente:Morrendo'));
    reset();
});

test('Morrendo não traz mais os efeitos de Inconsciente', () => {
    assert.deepEqual(fontesDaCondicao('Morrendo').map(f => f.nome), ['Morrendo']);
});

// ── Lote 2 ──────────────────────────────────────────────────────────────────

const camposDe = (fonte, nivel = 1) => Object.fromEntries(linhasDesejadas([{ id: 'c1', tipoFonte: 'poder', ...fonte }], nivel).map(l => [l.campo, l.valor]));

test('Mutação Deísta segue o alinhamento e só a partir do nível 7', () => {
    const nome = 'Mutação Deísta';
    assert.deepEqual(camposDe({ nome, alinhamento: 'Agni' }, 6), {});
    assert.deepEqual(camposDe({ nome, alinhamento: 'nenhum' }, 7), {});
    assert.deepEqual(camposDe({ nome, alinhamento: ' agni ' }, 7), { 'rd:Fogo': 10 });
    assert.deepEqual(camposDe({ nome, alinhamento: 'Zephyra' }, 7), { 'rd:Vento': 10, 'imune:queda': 1 });
    assert.deepEqual(camposDe({ nome, alinhamento: 'Aurorya' }, 7), { rd: 10, 'rd:Trevas': 10 });
    assert.deepEqual(camposDe({ nome, alinhamento: 'Nixya' }, 7), { 'dano:todos': 10, 'rd:Radiante': 10 });
});

test('Arte Marcial: Porrada d8, d12 no nível 10, e o aviso em Lutar', () => {
    reset();
    const cartoes = [cartao('c1', 'Arte Marcial')];
    const log = reconciliar([], cartoes, 9).log;
    setIncrementos(log);
    assert.equal(getDadoPorrada(), 8);
    assert.deepEqual(getAvisosPericia('Lutar'), ['Vantagem em Manobra']);
    setIncrementos(reconciliar(getIncrementos(), cartoes, 10).log);
    assert.equal(getDadoPorrada(), 12);
    setIncrementos(reconciliar(getIncrementos(), [], 10).log);
    assert.equal(getDadoPorrada(), 4);
    reset();
});

test('Inventário por Tamanho acompanha CON; CON 0 não gera linha', () => {
    const nome = 'Inventário por Tamanho';
    assert.deepEqual(camposDe({ nome, atributos: { CON: 3 } }), { inv: 3 });
    assert.deepEqual(camposDe({ nome, atributos: { CON: 0 } }), {});
});

test('Item de Sucata, Aproximação e Fundo de Reserva viram linhas', () => {
    reset();
    setIncrementos(linhasDesejadas([
        { id: 'a', nome: 'Item de Sucata', escolha: 'Espada: a Velha' }, { id: 'b', nome: 'Aproximação por Instinto' },
        { id: 'c', nome: 'Fundo de Reserva' },
    ]));
    assert.deepEqual(getItensSemRaridade(), ['Espada: a Velha']);
    assert.deepEqual(getDeslCasosEspeciais(), { 'Em direção à Besta': 'x1.5' });
    assert.equal(getBonusDinheiro(), 10);
    reset();
    assert.deepEqual([1, 7, 12].map(n => raridadesDeSucata(n).at(-1)), ['comum', 'incomum', 'raro']);
});

test('Hábito Forçado pode repetir, não gera linha e só oferece hábitos da classe', () => {
    assert.equal(chaveRepeticaoPoder('Hábito Forçado', 'Ler Aura'), null);
    assert.deepEqual(camposDe({ nome: 'Hábito Forçado', escolha: 'Ler Aura' }), {});
    const catalogo = [{ nome: 'L', origem: 'habito', habito: 'luta' }, { nome: 'M', origem: 'habito', habito: 'magia' }, { nome: 'G', origem: 'habito', habito: 'geral' }, { nome: 'X', origem: 'geral' }];
    assert.deepEqual(habitosAcessiveis(catalogo, 'Certeiro').map(p => p.nome), ['L', 'G']);
    assert.deepEqual(habitosAcessiveis(catalogo, 'Arcanista').map(p => p.nome), ['M', 'G']);
});

// ── Lote 3 ──────────────────────────────────────────────────────────────────

test('Sangue Quente só conta com Machucado no quadro', () => {
    const nome = 'Sangue Quente';
    assert.deepEqual(camposDe({ nome }), {});
    assert.deepEqual(camposDe({ nome, condicoes: ['Caído'] }), {});
    assert.deepEqual(camposDe({ nome, condicoes: ['Machucado'] }), { 'pericias:FOR': 2, 'pericias:DES': 2, 'pericias:CON': 2 });
});

test('Filho da Deusa pede alinhamento de uma deusa', () => {
    const nome = 'Filho da Deusa';
    assert.deepEqual(camposDe({ nome, alinhamento: 'nenhum' }), {});
    assert.deepEqual(camposDe({ nome, alinhamento: '' }), {});
    assert.deepEqual(camposDe({ nome, alinhamento: 'gaya' }), { fe: 5 });
});

test('Coronhar soma DES no corpo a corpo e 4,5 m depois de atacar', () => {
    reset();
    setIncrementos(linhasDesejadas([{ id: 'a', nome: 'Coronhar', atributos: { DES: 4 } }]));
    assert.equal(getDanoCoronhar(), 4);
    assert.deepEqual(getDeslCasosEspeciais(), { 'Depois de atacar': '+4,5 m' });
    reset();
    assert.equal(getDanoCoronhar(), 0);
});

test('Evolução Consagrada só vale com a condição escolhida', () => {
    const nome = 'Evolução Consagrada';
    assert.deepEqual(camposDe({ nome }), {});
    assert.deepEqual(camposDe({ nome, escolha: 'Fraco' }), { 'condicao:Fraco': 1, 'evolucao:adiantada': 1 });
    assert.deepEqual(camposDe({ nome, escolha: 'Frustrado' }), { 'condicao:Frustrado': 1, 'evolucao:adiantada': 1 });
});

test('Contrabando guarda o nome da arma escolhida', () => {
    reset();
    setIncrementos(linhasDesejadas([{ id: 'a', nome: 'Contrabando', escolha: 'Arco: longo' }]));
    assert.deepEqual(getItensRaridadeMenor(), ['Arco: longo']);
    reset();
});

test('Marca da Maldição oferece só aspectos de grau I e o número vale só no cartão dela', () => {
    const opcoes = opcoesEscolha('aspecto-bio');
    assert.ok(opcoes.includes('Ágil') && opcoes.includes('Mordida'));
    assert.deepEqual(camposDe({ nome: 'Marca da Maldição', escolha: 'Ágil' }), {});
    assert.deepEqual(camposDe({ nome: 'Ágil' }), {});
    assert.deepEqual(camposDe({ nome: `${PREFIXO_ASPECTO}Ágil` }), { def: 5 });
    assert.deepEqual(camposDe({ nome: `${PREFIXO_ASPECTO}Volátil` }, 5), { pv: 10 });
    reset();
    setIncrementos(linhasDesejadas([{ id: 'a', nome: `${PREFIXO_ASPECTO}Voo` }]));
    assert.deepEqual(getDeslCasosEspeciais(), { Voo: '6 m' });
    reset();
});

test('efeitos só estruturais do Lote 3 sobrevivem a salvar e carregar', () => {
    const nomes = ['Olhos da Magia', 'Cultura Própria', 'Parceria Animal', 'Podre de Rico', 'Cuidado Onde Pisa!', 'Mana Sensível'];
    const log = linhasDesejadas(nomes.map((nome, i) => ({ id: `c${i}`, nome })));
    assert.equal(normalizarLog(JSON.parse(JSON.stringify(log))).length, log.length);
    assert.ok(log.length >= nomes.length);
});

test('PV do animal aliado: 10 + CON, mais 2 + CON/2 por nível', () => {
    assert.equal(calcPvAnimal(1, 0), 12);
    assert.equal(calcPvAnimal(3, 3), 23);
});

// ── Lote 4 ──────────────────────────────────────────────────────────────────
import { getTroca, getLaDoGrimorio, getPesoExtra, getRdCasosEspeciais } from './incrementos.js';
import { beneficioFavorita, execucaoMaisRapida, alcanceDobrado, lerReceitaOpus, montarMagnumOpus, somarNoTextoDaMagia } from './magias-poderes.js';

const linhasDe = (fonte, nivel = 1) => Object.fromEntries(linhasDesejadas([{ id: 'x', ...fonte }], nivel).map(l => [l.campo, l.valor]));
const MAGIAS = [{ nome: 'Corte', la: 2, custo: 4, arcana: true }, { nome: 'Cura', la: 4, custo: 8, arcana: true }, { nome: 'Bênção', la: 1, custo: 0, arcana: false }];

test('troca 1 por 1: para quando a origem zera, e sem deusa não há Fé para receber', () => {
    const fe = (escolha, vitais) => linhasDe({ nome: 'Fé Saudável', escolha, vitais });
    assert.deepEqual(fe('5', { pm: 12, fe: 10 }), { 'troca:pm': -5, 'troca:fe': 5 });
    assert.deepEqual(fe('30', { pm: 12, fe: 10 }), { 'troca:pm': -12, 'troca:fe': 12 });
    assert.deepEqual(fe('5', { pm: 12, fe: null }), {});
    assert.deepEqual(fe('-5', { pm: 12, fe: 10 }), {});
    assert.deepEqual(fe('', { pm: 12, fe: 10 }), {});
    assert.deepEqual(fe('5', undefined), {});
    assert.deepEqual(linhasDe({ nome: 'Ecleticidade do Mago', escolha: '9', vitais: { la: 4, pt: 2 } }), { 'troca:la': -4, 'troca:pt': 4 });
    assert.deepEqual(linhasDe({ nome: 'Arcabouço da Magia', escolha: '3', vitais: { la: 4, pt: 20 } }), { 'troca:pt': -3, 'troca:la': 3 });
});

test('a linha da troca acompanha o valor e a origem, e some com o poder', () => {
    reset();
    const fonte = { id: 'x', nome: 'Fé Saudável', escolha: '8', vitais: { pm: 20, fe: 5 } };
    setIncrementos(reconciliar([], [fonte]).log);
    assert.deepEqual([getTroca('pm'), getTroca('fe')], [-8, 8]);
    setIncrementos(reconciliar(getIncrementos(), [{ ...fonte, vitais: { pm: 3, fe: 5 } }]).log);
    assert.deepEqual([getTroca('pm'), getTroca('fe')], [-3, 3]);
    setIncrementos(reconciliar(getIncrementos(), []).log);
    assert.equal(getIncrementos().length, 0);
});

test('Limite Técnico vale com até 3 magias e cresce nos níveis 5, 10 e 15', () => {
    const com = (magias, nivel) => linhasDe({ nome: 'Limite Técnico', magias, atributos: { SAB: 4 } }, nivel);
    assert.deepEqual(com(MAGIAS, 1), { 'magia-dano:todas': 4, 'magia-dt:todas': 3 });
    assert.deepEqual(com(MAGIAS, 15), { 'magia-dano:todas': 4, 'magia-dt:todas': 3, 'magia-custo:todas': -1, 'magia-dado:todas': 2, 'magia-execucao:todas': 1 });
    assert.deepEqual(com([...MAGIAS, MAGIAS[0]], 15), {});
    assert.deepEqual(com([], 15), {});
});

test('Cetro Especial: até duas magias diferentes, só de Arcanismo e só as que estão na ficha', () => {
    const com = lista => linhasDe({ nome: 'Cetro Especial', escolha: JSON.stringify(lista), magias: MAGIAS });
    assert.deepEqual(com(['Corte', 'Cura']), { 'magia-custo:Corte': -2, 'magia-custo:Cura': -2 });
    assert.deepEqual(com(['Corte', 'Corte']), { 'magia-custo:Corte': -2 });
    assert.deepEqual(com(['Bênção', 'Sumiu']), {});
    assert.deepEqual(linhasDe({ nome: 'Cetro Especial', escolha: 'não é lista', magias: MAGIAS }), {});
});

test('Magia Favorita: os benefícios se somam do x2 ao x5', () => {
    const com = escolha => linhasDe({ nome: 'Magia Favorita', escolha, magias: MAGIAS });
    assert.deepEqual(com('Corte|2'), { 'magia-la:Corte': 2, 'magia-dado:Corte': 2 });
    assert.deepEqual(com('Cura|5'), { 'magia-la:Cura': 16, 'magia-dado:Cura': 1, 'magia-alcance:Cura': 1, 'magia-custo:Cura': -4, 'magia-execucao:Cura': 1 });
    ['Corte|', 'Corte|6', 'Bênção|2', ''].forEach(e => assert.deepEqual(com(e), {}));
});

test('curadoria da Magia Favorita bate com o catálogo', async () => {
    const { readFile } = await import('node:fs/promises');
    const { magias = [] } = JSON.parse(await readFile(new URL('../../data/magias.json', import.meta.url), 'utf8'));
    const cabem = magias.filter(m => m.tipo === 'arcanismo' && beneficioFavorita(m.nome));
    assert.equal(cabem.length, 16);
    cabem.filter(m => beneficioFavorita(m.nome) !== 'teste').forEach(m => assert.match(m.descricao, /\d+d\d+/, m.nome));
    assert.equal(beneficioFavorita('Bola de Fogo'), 'dano');
    assert.equal(beneficioFavorita('Azarar'), null);
});

test('execução um passo mais rápida e alcance dobrado seguem o livro', () => {
    assert.equal(execucaoMaisRapida('ação complexa', 1), 'protagonista');
    assert.equal(execucaoMaisRapida('protagonista', 1), 'coesão');
    assert.equal(execucaoMaisRapida('coesão', 1), 'reação complexa');
    assert.equal(execucaoMaisRapida('reação complexa', 2), 'livre');
    assert.equal(execucaoMaisRapida('reação simples', 1), '');
    assert.equal(alcanceDobrado('Curto'), 'médio');
    assert.equal(alcanceDobrado('médio'), 'longo');
    assert.equal(alcanceDobrado('7,5m'), '15 m');
    assert.equal(alcanceDobrado('toque'), '');
});

test('Magnum Opus: um efeito custa LA 2, dois custam LA 4; receita estranha é limpa', () => {
    const uma = montarMagnumOpus(lerReceitaOpus('[{"tipo":"dano","alvo":"Fogo","resist":"Reflexos"}]'));
    assert.deepEqual([uma.la, uma.custo, uma.resistencia, uma.aprimoramentos.length], [2, '4 PM', 'Reflexos reduz à metade', 1]);
    assert.match(uma.descricao, /3d6\+3 pontos de dano de Fogo/);
    const duas = montarMagnumOpus(lerReceitaOpus('[{"tipo":"cura"},{"tipo":"ruim","alvo":"Lento"}]'));
    assert.deepEqual([duas.la, duas.custo, duas.aprimoramentos.length], [4, '8 PM', 2]);
    assert.deepEqual(lerReceitaOpus('[{"tipo":"cura"},{"tipo":"cura"},{"tipo":"toString"},null]'), [{ tipo: 'cura' }]);
    assert.deepEqual(lerReceitaOpus('[{"tipo":"dano","alvo":"Trevas"}]'), [{ tipo: 'dano' }]);
    assert.deepEqual(lerReceitaOpus('quebrado'), []);
});

test('Em Guarda, Parede de Carne, Fúria dos Caídos, Bolso Místico e Grimório Arcano', () => {
    reset();
    assert.deepEqual(linhasDe({ nome: 'Parede de Carne', poderes: ['Parede de Carne'] }), { 'tamanho:grande': 1 });
    assert.deepEqual(linhasDe({ nome: 'Parede de Carne', poderes: ['Fisiculturismo'] }), { 'tamanho:grande': 1, pv: 20 });
    assert.deepEqual(linhasDe({ nome: 'Fúria dos Caídos', condicoes: [] }), {});
    setIncrementos(linhasDesejadas([
        { id: 'a', nome: 'Em Guarda' }, { id: 'b', nome: 'Fúria dos Caídos', condicoes: ['Machucado'] },
        { id: 'c', nome: 'Bolso Místico' }, { id: 'd', nome: 'Grimório Arcano' },
    ]));
    assert.deepEqual(getRdCasosEspeciais(), { 'Protegendo aliado': 10 });
    assert.deepEqual(['corpo', 'distancia', 'magia'].map(c => getBonusAtaque(c).dados), [1, 1, 1]);
    assert.ok(getEfeitoAtivo('formula-inv:SAB'));
    assert.deepEqual([getLaDoGrimorio(), getPesoExtra()], [20, 1]);
    assert.equal(normalizarLog(getIncrementos()).length, 5);
    reset();
});

// Besta com os aspectos já calculados, como a tela faz
const besta = (nomes, extra = {}) => {
    const b = { nivel: 4, attrs: {}, pericias: {}, periciaBonus: {}, ataques: [], hab: { bio: [], treino: [] }, ...extra };
    b.hab.bio = nomes.map((n, i) => (typeof n === 'string' ? { id: `h${i}`, nome: n } : { id: `h${i}`, ...n }));
    b.incrementos = reconciliarLinhas([], linhasAspectosBesta(b.hab.bio, b.nivel, {
        ataques: b.ataques.map(a => a.id), treinos: b.hab.treino.map(x => x.id),
    })).log;
    return b;
};

test('Besta: o maior grau do aspecto vale e não soma com o menor', () => {
    const base = derivadosBesta(besta([]));
    assert.equal(derivadosBesta(besta(['Ágil'])).defesa, base.defesa + 5);
    const agil = derivadosBesta(besta(['Ágil', 'Ágil II']));
    assert.equal(agil.defesa, base.defesa + 7);
    assert.equal(agil.desl, 9);
    const apatico = derivadosBesta(besta(['Apático III']));
    assert.deepEqual([apatico.rd, apatico.pmMax - base.pmMax, apatico.defesa - base.defesa], [4, 4, 4]);
    assert.equal(derivadosBesta(besta(['Adepto de Magia', 'Adepto de Magia III'])).la, 30);
});

test('Besta: Corrida troca o deslocamento base, só se for maior, e o Ágil soma por cima', () => {
    assert.equal(derivadosBesta(besta(['Corrida'])).desl, 9);
    assert.equal(derivadosBesta(besta(['Corrida'], { deslocamento: 12 })).desl, 12);
    const b = besta(['Corrida III', 'Ágil II']);
    assert.equal(derivadosBesta(b).desl, 21);
    assert.deepEqual(casosDaBesta(b).defesa, [['Correndo', derivadosBesta(b).defesa + 6]]);
});

test('Besta: Cascudo, Físico Espectro, Voo, Nado e Cavo viram casos especiais', () => {
    const casos = casosDaBesta(besta(['Apático', 'Cascudo III', 'Físico Espectro', 'Voo II', 'Nado', 'Cavo']));
    assert.deepEqual(casos.rd, [['mundano', 24], ['mágico', 14], ['não mágico', '½']]); // RD 4 do Apático + a do tipo
    assert.deepEqual(Object.fromEntries(casos.desl), { Voo: 12, Nado: 9, Cavar: 4 });
});

test('Besta: Cruel I só no ataque escolhido; Cruel II em todos, sem somar de novo', () => {
    const ataques = [{ id: 'a' }, { id: 'b' }];
    const um = besta([{ nome: 'Cruel', escolha: 'a' }], { ataques });
    assert.deepEqual(ataques.map(a => extrasDoAtaque(um, a).dano), [4, 0]);
    const dois = besta([{ nome: 'Cruel', escolha: 'a' }, 'Cruel II'], { ataques });
    assert.deepEqual(ataques.map(a => extrasDoAtaque(dois, a).dano), [4, 4]);
    // o ataque escolhido foi apagado
    assert.equal(besta([{ nome: 'Cruel', escolha: 'x' }], { ataques }).incrementos.length, 0);
});

test('Besta: Curioso e Apaixonado baixam o custo até o mínimo', () => {
    const treino = [{ id: 't1', custo: '10' }, { id: 't2', custo: '2' }, { id: 't3', custo: '30' }];
    const custos = nomes => { const b = besta(nomes, { hab: { bio: [], treino } }); return treino.map(x => custoTreino(b, x)); };
    assert.deepEqual(custos([]), [10, 2, 30]);
    assert.deepEqual(custos(['Curioso']), [9, 1, 29]);
    assert.deepEqual(custos(['Curioso', 'Curioso II']), [7, 0, 27]);
    assert.deepEqual(custos([{ nome: 'Curioso III', escolha: 't3' }]), [7, 0, 7]);
    assert.deepEqual(custoDaHabilidade(besta(['Apaixonado II']), '(-4 PM) Morde'), { de: 4, para: 2 });
    assert.deepEqual(custoDaHabilidade(besta(['Apaixonado II']), '(-2 PM) Morde'), { de: 2, para: 1 });
    assert.equal(custoDaHabilidade(besta(['Apaixonado II']), '(-1 PM) Morde'), null);
    assert.equal(custoDaHabilidade(besta(['Apaixonado II']), 'Sem custo'), null);
});

test('Besta: Membros Extras não repete membro e respeita o grau', () => {
    const cabeca = { membro: 'Cabeça extra' }, aux = { membro: 'Auxiliares extras', pericia: 'Trabalho' };
    const b = besta([{ nome: 'Membros Extras', membros: [aux, cabeca] }, { nome: 'Membros Extras II', membros: [aux, cabeca] }]);
    assert.equal(derivadosBesta(b).desl, 9);
    assert.equal(bonusPericiaBesta(b, 'Trabalho', 'FOR'), 2);
    assert.equal(b.incrementos.filter(l => l.campo.startsWith('vantagem:')).length, 0); // só 1 vaga em cada cartão
});

test('Besta: um ataque por aspecto ofensivo, com o dado do maior grau', () => {
    const ataques = ataquesDosAspectos(besta(['Garras', 'Garras III', 'Mordida', 'Voo']));
    assert.deepEqual(ataques.map(a => a.aspecto).sort(), ['Garras', 'Mordida']);
    assert.match(ataques.find(a => a.aspecto === 'Garras').dano, /^4d8/);
});

test('Votos, Banir Trevas e Confiança Cordial', () => {
    const linhas = (nome, extra = {}) => linhasDesejadas([{ id: 'c', nome, ...extra }], 1).map(l => [l.campo, l.valor]);
    assert.deepEqual(linhas('Confiança Cordial', { temBesta: false }), []);
    assert.deepEqual(linhas('Confiança Cordial', { temBesta: true }), [['rd', 3]]);
    assert.deepEqual(linhas('Banir Trevas'), [['rd-caso:Sombras e Monstros', 10]]);
    assert.deepEqual(linhas('Banir Trevas', { escolha: 'Maligna' }), [['rd-caso:Não-monstros', 10]]);
    assert.equal(linhas('Voto Puro').length, 2);
    assert.equal(linhas('Voto Imundo').length, 2);
});

test('Texto da magia mostra dano e cura já somados e não mexe no resto', () => {
    const nixya = { dano: { dados: 0, fixo: 10 }, cura: { dados: 0, fixo: 0 } };
    assert.equal(somarNoTextoDaMagia('sofrem 2d6 pontos de dano Mágico.', nixya), 'sofrem **2d6 + 10** pontos de dano Mágico.');
    assert.equal(somarNoTextoDaMagia('desfere 4d6+4 pontos de dano', nixya), 'desfere **4d6 + 14** pontos de dano');
    assert.equal(somarNoTextoDaMagia('o dano aumenta para 2d10.', nixya), 'o dano aumenta para **2d10 + 10**.');
    assert.equal(somarNoTextoDaMagia('recupera 2d8+3 PV, role 1d6', nixya), 'recupera 2d8+3 PV, role 1d6');
    const voto = { dano: { dados: -1, fixo: 0 }, cura: { dados: 1, fixo: 4 } };
    assert.equal(somarNoTextoDaMagia('Cura 2d6+2 pontos de vida e causa 2d6 de dano', voto), 'Cura **3d6 + 6** pontos de vida e causa **1d6** de dano');
});

test('oQueFalta diz por que o poder ainda não vale, e se cala quando nada falta', () => {
    const falta = (nome, fonte = {}, nivel = 1) => oQueFalta({ nome, ...fonte }, nivel);
    assert.match(falta('Fúria dos Caídos', { condicoes: [] }), /Machucado/);
    assert.equal(falta('Fúria dos Caídos', { condicoes: ['Machucado'] }), '');
    assert.match(falta('Limite Técnico', { magias: [1, 2, 3, 4] }), /Você tem 4/);
    assert.equal(falta('Limite Técnico', { magias: [1] }), '');
    assert.match(falta('Mutação Deísta', { alinhamento: '' }, 8), /deusa/);
    assert.match(falta('Mutação Deísta', { alinhamento: 'Nixya' }, 3), /nível 7/);
    assert.equal(falta('Mutação Deísta', { alinhamento: 'Nixya' }, 7), '');
    assert.match(falta('Magia do Saber', { escolha: 'INT', atributos: { INT: 0 } }), /INT está em 0/);
    assert.match(falta('Confiança Cordial', { temBesta: false }), /Besta/);
    assert.equal(falta('Patrulha'), '');
});

test('poder de monstro do personagem: vale o maior grau, uma vez, e a vida da Besta vira PV', () => {
    const fonte = (id, nome) => ({ id, nome: PREFIXO_ASPECTO + nome, deslBase: 6 });
    const campos = (fontes, nivel) => Object.fromEntries(linhasDesejadas(fontes, nivel).map(l => [l.campo, l.valor]));
    assert.deepEqual(campos([fonte('a', 'Ágil I'), fonte('b', 'Ágil II')]), { def: 7, desl: 3 });
    assert.deepEqual(campos([fonte('a', 'Volátil III')], 4), { pv: 20 });
    assert.deepEqual(campos([fonte('a', 'Cascudo III')]), { 'rd:mundano': 20, 'rd:mágico': 10 });
    assert.deepEqual(campos([fonte('a', 'Corrida II')]), { desl: 8 });
    assert.deepEqual(campos([fonte('a', 'Curioso II'), fonte('b', 'Apaixonado I'), fonte('c', 'Cruel I')]), {});
    // cada grau de Membros Extras é mais um membro; Cruel I soma o nível no ataque escolhido
    const comEscolha = (id, nome, escolha) => ({ ...fonte(id, nome), escolha });
    assert.deepEqual(campos([comEscolha('a', 'Membros Extras I', 'Auxiliares extras: Atirar'), comEscolha('b', 'Membros Extras II', 'Cabeça extra')]),
        { 'pericia:Atirar': 2, desl: 3, 'vantagem:Perspicácia': 1, 'vantagem:Poder': 1, 'vantagem:Ameaçar': 1, 'vantagem:Acrobacia': -1, 'vantagem:Reflexos': -1, 'vantagem:Quietude': -1 });
    assert.deepEqual(campos([comEscolha('a', 'Cruel I', 'Garras')], 6), { 'dano-ataque:Garras': 6 });
    assert.match(oQueFalta({ ...fonte('a', 'Corrida I'), deslBase: 9 }), /já é 9 m/);
    assert.deepEqual(partesDoAspecto('Garras III'), { base: 'Garras', grau: 3 });
    assert.equal(partesDoAspecto('Camuflagem Perfeita'), null);
});

test('Venenoso escreve no cartão do ataque o que o veneno faz, e no Ferrão ele também enfraquece', () => {
    assert.equal(notaDoVeneno('Ferrão', 0), '');
    assert.equal(notaDoVeneno('Garras', 1), 'No crítico: Envenenado (2d6 de dano de magia por 1d4 rodadas)');
    assert.equal(notaDoVeneno('Ferrão', 2), 'No crítico: Envenenado (2d6+6 de dano de magia por 1d4 rodadas) e Fraco · Em alvo agarrado: Envenenado');
    assert.equal(notaDoVeneno('Ferrão', 3), 'No crítico: Envenenado (3d6+6 de dano de magia por 1d4 rodadas) e Fraco até o fim do dia · Em alvo agarrado: Envenenado e Fraco');
    const [ferrao] = ataquesDosAspectos({ attrs: {}, pericias: {}, hab: { bio: [{ nome: 'Ferrão III' }, { nome: 'Venenoso' }] } });
    assert.match(ferrao.nota, /^Ignora RD · No crítico: Envenenado/);
});

import { renomearNaEscolha, renomearMagiaNoLog } from './efeitos-passivos.js';
import { linhasDaFavorita, PODERES_DA_CONJURACAO, poderesDaConjuracao, somaDaConjuracao, pedeResistencia, mudancasDosAprimoramentos } from './magias-poderes.js';

test('Magia que muda de nome leva a escolha do poder e as linhas, ligadas ou não', () => {
    const muda = (tipo, escolha) => renomearNaEscolha(tipo, escolha, 'Corte', 'Talho | 2');
    assert.equal(muda('magia-arcana', 'Corte'), 'Talho | 2');
    assert.equal(muda('magia-arcana', 'Cura'), 'Cura');
    assert.equal(muda('duas-magias', '["Cura","Corte"]'), '["Cura","Talho | 2"]');
    assert.equal(muda('magia-favorita', 'Corte|3'), 'Talho | 2|3');
    assert.equal(muda('pericia', 'Corte'), 'Corte');
    [undefined, ''].forEach(e => ['magia-arcana', 'duas-magias', 'magia-favorita'].forEach(t => assert.equal(muda(t, e), e)));

    const cartao = escolha => [{ id: 'c1', nome: 'Arcanismo Especializado', escolha, magias: [] }];
    const { log } = reconciliar([], cartao('Corte'));
    const desligado = log.map(l => ({ ...l, ativo: false }));
    const novo = renomearMagiaNoLog(desligado, 'Corte', 'Talho');
    assert.deepEqual(reconciliar(novo, cartao('Talho')).campos, [], 'o id novo é o que o poder pede');
    assert.ok(novo.every(l => l.campo.endsWith(':Talho') && l.ativo === false));
    assert.deepEqual(linhasDaFavorita({ nome: 'Talho', livro: 'Corte', la: 2, custo: 4 }, 2).map(l => l.campo), ['magia-la:Talho', 'magia-dado:Talho']);
});

test('Texto da magia: dano pelo tipo e bônus em teste', () => {
    const bonus = { dano: { dados: 1, fixo: 2 }, cura: { dados: 1, fixo: 0 }, teste: 3 };
    assert.equal(somarNoTextoDaMagia('você perde 2d8 pontos de Vida e recupera 2d8 PV', bonus), 'você perde 2d8 pontos de Vida e recupera **3d8** PV');
    assert.equal(somarNoTextoDaMagia('sofre 3d8 de Fogo (Reflexos anula)', bonus), 'sofre **4d8 + 2** de Fogo (Reflexos anula)');
    assert.equal(somarNoTextoDaMagia('aumenta o dano da arma em +2d6 de Fogo', bonus), 'aumenta o dano da arma em +2d6 de Fogo');
    assert.equal(somarNoTextoDaMagia('+5 em testes de Perspicácia, +2 em todos os testes, +5 na DT', bonus), '**+8** em testes de Perspicácia, **+5** em todos os testes, +5 na DT');
});

test('Poderes da conjuração: existem no livro, com o custo dele, e só entram na magia em que cabem', async () => {
    const { readFile } = await import('node:fs/promises');
    const livro = JSON.parse(await readFile(new URL('../../data/poderes.json', import.meta.url), 'utf8'));
    const custoFixo = c => c?.match(/^-(\d+) PM$/)?.[1];
    PODERES_DA_CONJURACAO.forEach(p => {
        const poder = livro.find(x => x.nome === p.nome);
        assert.ok(poder, p.nome);
        if (custoFixo(poder.otherCosts)) assert.equal(p.custo, `+${custoFixo(poder.otherCosts)} PM`, p.nome);
    });
    const ficha = { nivel: 5, sab: 3 };
    const todos = PODERES_DA_CONJURACAO.map(p => p.nome);
    const cabem = magia => poderesDaConjuracao(todos, { resistencia: false, execucao: 'coesão', alcance: '', duracao: 'cena', ...magia }, ficha).map(p => p.nome);
    assert.ok(!cabem({ tipo: 'arcanismo' }).includes('Magia Intensa'), 'sem dano nem cura');
    assert.ok(!cabem({ tipo: 'feromancia', dano: true, alcance: 'toque' }).includes('Expurgar O Mal'));
    assert.ok(cabem({ tipo: 'feromancia', dano: true, alcance: 'toque' }).includes('Expansão de Domínio'));
    assert.ok(cabem({ tipo: 'arcanismo', alcance: 'Médio' }).includes('Magia Parabólica'));
    assert.deepEqual(poderesDaConjuracao(['Aposta Alta'], { tipo: 'feromancia', dano: true }, { nivel: 5, sab: 0 }), []);

    const soma = somaDaConjuracao([{ nome: 'Magia Intensa' }, { nome: 'Expurgo Final' }, { nome: 'Aposta Alta', pontos: 9 }], ficha);
    assert.deepEqual([soma.dadoDano, soma.dadoCura, soma.dano, soma.cura, soma.pontos], [2, 1, 3 + 9, 9, 3]);
});

test('DT só em magia que pede teste do alvo', () => {
    assert.equal(pedeResistencia('arcanismo', 'Reflexos anula', ''), true);
    assert.equal(pedeResistencia('teurgia', '', 'Reflexos DT SAB'), true);
    assert.equal(pedeResistencia('arcanismo', '', 'O alvo têm +2 em todos os testes de perícia.'), false);
    assert.equal(pedeResistencia('feromancia', 'Poder', 'direito a um teste'), false);
});

test('Aprimoramentos marcados mudam o dano e a cura do texto', () => {
    const com = (texto, ...apr) => {
        const { dano, cura } = mudancasDosAprimoramentos(apr, 3);
        return somarNoTextoDaMagia(texto, { dano: { dados: 0, ...dano }, cura: { dados: 0, ...cura } });
    };
    const corte = 'desfere 2d6 pontos de dano';
    assert.equal(com(corte, 'Aumenta o dano em +6.', 'Aumenta o dano em +1d.'), 'desfere **3d6 + 6** pontos de dano');
    assert.equal(com(corte, 'Aumenta o dano em +2d+6.'), 'desfere **4d6 + 6** pontos de dano');
    assert.equal(com(corte, 'Aumenta o dano em +1d8.'), 'desfere **2d6 + 1d8** pontos de dano', 'outro dado fica à parte');
    assert.equal(com(corte, 'Aumenta o dano do disparo em um valor equivalente à sua Sabedoria.'), 'desfere **2d6 + 3** pontos de dano');
    assert.equal(com('desfere 3d8+8 de dano de Água', 'O dano aumenta para 5d8+14, mas aumenta o custo de sustentação para 2 FE.'), 'desfere **5d8 + 14** de dano de Água');
    assert.equal(com('sofre 6d8+20 de dano de Água', 'O efeito muda para área de 4.5m de raio, mas reduz o dano em -(1d8+10).'), 'sofre **5d8 + 10** de dano de Água');
    assert.equal(com('recupera 2d8+3 PV', 'Aumenta a recuperação em +1d8+3.'), 'recupera **3d8 + 6** PV');
    assert.equal(com('Recupera 2d8 PV', 'Aumenta a cura/dano para 4d8+4.'), 'Recupera **4d8 + 4** PV');
    assert.equal(com('sofre 50 de dano de Fogo', 'Aumenta o dano para 100.'), 'sofre **100** de dano de Fogo');
    ['Em Sucesso, o dano desferido ignora RD.', 'O aumento de dano aumenta para +2d8+2.', 'passa a recuperar 1d8 PV por rodada', '']
        .forEach(t => assert.equal(com(corte, t), corte, t));
});
