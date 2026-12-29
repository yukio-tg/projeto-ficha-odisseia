// core/efeitos-passivos.js — Efeitos automáticos escritos no log de incrementos.
// Dado puro, sem DOM. Cada poder vira linhas { campo, tipo, valor } com `origem: 'poder:<Nome>'`.
// A fonte da lista é reference/glossario-passivas.md e o catálogo de poderes.

import { campoValido, TIPO_FLAT } from './incrementos.js';
import { CONDICOES_LISTA } from '../config/condicoes.js';
import { ASPECTOS_BIO } from '../config/aspectos-besta.js';
import { ALINHAMENTOS_PADRAO } from '../config/classes.js';
import { linhasDaFavorita } from './magias-poderes.js';

export const PREFIXO_ORIGEM_PODER = 'poder:';

/**
 * Quantos pontos o poder troca de fato: o pedido, até a origem zerar.
 * `disponivel` null = um dos lados não existe na ficha (Fé sem deusa).
 */
export function pontosTrocados(pedido, disponivel) {
    return Math.max(0, Math.min(parseInt(pedido, 10) || 0, disponivel ?? 0));
}

/** Poder com campo de valor que tira de `de` e põe em `para`, 1 por 1. */
const troca = (de, para) => ({
    escolha: 'troca', troca: [de, para],
    montar: ({ escolha, vitais }) => {
        const pontos = vitais?.[para] == null ? 0 : pontosTrocados(escolha, vitais[de]);
        return [{ campo: `troca:${de}`, valor: -pontos }, { campo: `troca:${para}`, valor: pontos }];
    },
});

/** "Corte|3" → ['Corte', '3']; o nome da magia pode ter "|", o número não. */
export function partesDaFavorita(escolha) {
    const corte = String(escolha || '').lastIndexOf('|');
    return corte < 0 ? [String(escolha || ''), ''] : [escolha.slice(0, corte), escolha.slice(corte + 1)];
}

export const EFEITOS_PODERES = {
    'A Prática Supera a Teoria': [
        { campo: 'pv', valor: 8 },
        { campo: 'pm', valor: 5 },
    ],
    'A Teoria Supera a Prática': [
        { campo: 'pt', valor: 5 },
        { campo: 'pv', valor: -8 },
        { campo: 'pm', valor: -5 },
    ],
    'Auto-análise': [{ campo: 'pm', valor: 6 }],
    'Auto-didata': [{ campo: 'pt', valor: 5 }],
    'Auto-preservação': [{ campo: 'pv', valor: 10 }],
    'Auto-arcano': [{ campo: 'la', valor: 5 }],
    'Bolso Mágico': [{ campo: 'inv', valor: 2 }],
    'Passo Largo': [{ campo: 'desl', valor: 3 }],
    'Patrulha': [{ campo: 'def', valor: 3 }],
    'Mana Sensível': [{ campo: 'def', valor: 2 }, { campo: 'imune:Desprevenido', valor: 1 }],
    // porNivel: o valor da linha é porNivel x nível da ficha, refeito a cada mudança de nível.
    'Calejado': [{ campo: 'pv', porNivel: 2 }],
    'Treino de Resistência': [{ campo: 'pv', porNivel: 2 }],
    'Vigor Flecha': [{ campo: 'pv', porNivel: 2 }],

    // Perícias e atributos sem escolha.
    'Sorte da Deusa': [{ campo: 'pericias:todas', valor: 1 }, { campo: 'pm', tipo: 'pct', valor: -20 }],
    'Provação da Deusa': [{ campo: 'pericias:todas', valor: -1 }, { campo: 'fe', tipo: 'pct', valor: 25, deusa: 'qualquer' }],
    'Divino Inerente': [{ campo: 'fe', valor: 10, deusa: 'qualquer' }, { campo: 'pv', valor: -10 }],
    'Ler Aura': [{ campo: 'pericias:CAR', valor: 2 }],
    'Camuflagem Perfeita': [{ campo: 'pericia:Quietude', valor: 5 }],
    'Fisiculturismo': [{ campo: 'pericias:CAR', valor: 2 }, { campo: 'tamanho:grande', valor: 1 }],
    'Multi Alcance': [{ campo: 'vinculo-grau:Lutar-Atirar', valor: 1 }],
    'Vigor da Alma': [{ campo: 'formula-pv:SAB', valor: 1 }],

    // Ônus (cartões de Bônus/Ônus da aba Combate).
    'Burro': [{ campo: 'skill', valor: -2 }],
    'Macabro': [{ campo: 'mod:CAR', valor: -5 }],
    'Malformado': [{ campo: 'pv', tipo: 'pct', valor: -20 }],
    'Impedido de Sentidos': [{ escolha: 'sentido', prefixo: 'condicao', valor: 1 }],
    // Sem braços é só regra: não gera linha.
    'Sem Membros': [{ escolha: 'membros', porEscolha: { 'Sem pernas': 'condicao:Caído' }, valor: 1 }],

    // Ataque: dano, acerto, crítico e alcance. O cartão de ataque lê estas linhas.
    'Mira Boa': [{ campo: 'dano:distancia', valor: 2 }],
    'Disparo Pesado': [{ campo: 'dano:distancia', tipo: 'dado', valor: 1 }],
    'Ataque Pesado': [{ campo: 'dano:corpo', tipo: 'dado', valor: 1 }],
    'Benefício da Distância': [{ campo: 'acerto:distancia', valor: 5 }, { campo: 'alcance:distancia', valor: 1 }],

    // Defesa e magia.
    'Cuidado Onde Pisa!': [
        { campo: 'rd:queda', valor: 2 },
        { campo: 'aviso:terreno-acrobacia', valor: 1 },
        { campo: 'aviso:terreno-esforco', valor: 1 },
    ],
    'Casca Grossa': [{ campo: 'rd:mundano', valor: 2, aCada: 3 }],
    'Potência Mágica': [{ campo: 'dt', valor: 2 }, { campo: 'pericia:Produto-Caos', valor: 2 }],
    'Requintes do Treino': [{ campo: 'la-pericia:Magia', valor: 1 }],
    'Proteção da Distância': [{ campo: 'def:além de curto', valor: 3 }],
    'Atenção Máxima': [{ campo: 'def:até curto', valor: 5 }],
    'Treino da Armadura': [{ campo: 'rd:mundano', valor: 2, requerArmadura: true }],
    'Motor Imóvel': [{ campo: 'consciente:Morrendo', valor: 1 }],
    'Desvio e te Mato': [{ campo: 'contra-ataque:completo', valor: 1 }],
    'Proteção Aprimorada': [{ campo: 'reacao:Proteção Mágica', valor: 2 }],

    // Com escolha: o jogador escolhe o alvo no cartão. Sem escolha, o poder não faz nada.
    // `escolha` diz de onde vêm as opções; `prefixo` diz que tipo de campo a linha escreve.
    'Atributo Extra': [{ escolha: 'atributo', prefixo: 'atributo', valor: 1 }],
    'Acrescento': [{ escolha: 'pericia', prefixo: 'pericia', valor: 1 }],
    'Treinamento de Perícia': [{ escolha: 'pericia', prefixo: 'grau', valor: 1 }],
    'Aprendizado Acadêmico': [{ escolha: 'pericia-sem-fisico', prefixo: 'grau', valor: 1 }],
    'Diplomacia': [{ escolha: 'pericia-social', prefixo: 'grau', valor: 1 }],
    // porAtributo: a linha vale o atributo escolhido (ou o que está escrito ali) e acompanha a mudança dele.
    'Magia do Saber': [{ escolha: 'atributo-magia', porEscolha: { SAB: 'dano:magia', INT: 'dano:magia' }, porAtributo: true }],
    'Arcanismo Especializado': [
        { escolha: 'magia-arcana', prefixo: 'magia-custo', valor: -2 },
        { escolha: 'magia-arcana', prefixo: 'magia-dt', valor: 2 },
    ],
    // deusa: só com esse alinhamento. nivelMin: só a partir desse nível.
    'Mutação Deísta': [
        { campo: 'rd:Água', valor: 10, deusa: 'Thalasya', nivelMin: 7 },
        { campo: 'rd:Fogo', valor: 10, deusa: 'Agni', nivelMin: 7 },
        { campo: 'rd:Vento', valor: 10, deusa: 'Zephyra', nivelMin: 7 },
        { campo: 'imune:queda', valor: 1, deusa: 'Zephyra', nivelMin: 7 },
        { campo: 'rd:Terra', valor: 10, deusa: 'Gaya', nivelMin: 7 },
        // RD 10 a tudo e mais 10 contra Trevas: 20 no total
        { campo: 'rd', valor: 10, deusa: 'Aurorya', nivelMin: 7 },
        { campo: 'rd:Trevas', valor: 10, deusa: 'Aurorya', nivelMin: 7 },
        { campo: 'dano:todos', valor: 10, deusa: 'Nixya', nivelMin: 7 },
        { campo: 'rd:Radiante', valor: 10, deusa: 'Nixya', nivelMin: 7 },
    ],
    'Fé Saudável': [troca('pm', 'fe')],
    'Ecleticidade do Mago': [troca('la', 'pt')],
    'Arcabouço da Magia': [troca('pt', 'la')],
    'Item de Sucata': [{ escolha: 'item-sucata', prefixo: 'sem-raridade', valor: 1 }],
    'Aproximação por Instinto': [{ campo: 'desl:Em direção à Besta', tipo: 'pct', valor: 50 }],
    'Fundo de Reserva': [{ campo: 'dinheiro', valor: 10 }],
    'Inventário por Tamanho': [{ campo: 'inv', porAtributo: 'CON' }],
    // dependente: não gera linha; o hábito escolhido entra na ficha como outro cartão (powers.js).
    'Hábito Forçado': [{ escolha: 'habito', dependente: true }],
    // aPartirDe [nível, valor]: d8, e d12 no nível 10.
    'Arte Marcial': [
        { campo: 'porrada:dado', valor: 4, aPartirDe: [10, 8] },
        { campo: 'aviso:vantagem-manobra', valor: 1 },
    ],
    // seCondicao: só com essa condição no quadro.
    'Sangue Quente': ['FOR', 'DES', 'CON'].map(attr => ({ campo: `pericias:${attr}`, valor: 2, seCondicao: 'Machucado' })),
    'Olhos da Magia': [{ campo: 'aviso:ve-escondidos', valor: 1 }],
    // falta(fonte): o que o jogador ainda precisa ter na ficha; quem lê é oQueFalta.
    'Cultura Própria': [{ campo: 'heranca:todas', valor: 1, falta: f => !f.temHeranca && 'Escolha a Herança na aba Geral.' }],
    'Marca da Maldição': [{ escolha: 'aspecto-bio', dependente: true }],
    'Contrabando': [{ escolha: 'arma', prefixo: 'raridade-menos', valor: 1 }],
    'Parceria Animal': [{ campo: 'animal:aliado', valor: 1 }],
    'Filho da Deusa': [{ campo: 'fe', valor: 5, deusa: 'qualquer' }],
    'Podre de Rico': [{ campo: 'raridade-extra:maior', valor: 1 }],
    'Evolução Consagrada': [
        { escolha: 'evolucao', prefixo: 'condicao', valor: 1 },
        { escolha: 'evolucao', porEscolha: { Fraco: 'evolucao:adiantada', Frustrado: 'evolucao:adiantada' }, valor: 1 },
    ],
    'Coronhar': [{ campo: 'dano:corpo', porAtributo: 'DES' }, { campo: 'desl:Depois de atacar', valor: 4.5 }],
    'Em Guarda': [{ campo: 'rd-caso:Protegendo aliado', valor: 10 }],
    // sePoder: só com esse outro poder na ficha.
    'Parede de Carne': [{ campo: 'tamanho:grande', valor: 1 }, { campo: 'pv', valor: 20, sePoder: 'Fisiculturismo' }],
    'Fúria dos Caídos': [{ campo: 'dano:todos', tipo: 'dado', valor: 1, seCondicao: 'Machucado' }],
    'Bolso Místico': [{ campo: 'formula-inv:SAB', valor: 1 }],
    'Grimório Arcano': [{ campo: 'grimorio:LA', valor: 20 }, { campo: 'peso:Grimório Arcano', valor: 1 }],
    // montar: as linhas saem de uma conta sobre a ficha, refeita a cada mudança.
    'Limite Técnico': [{
        falta: ({ magias = [] }) => (!magias.length || magias.length > 3) && `Vale com 1 a 3 magias na ficha. Você tem ${magias.length}.`,
        montar: ({ nivel, atributos, magias = [] }) => (!magias.length || magias.length > 3 ? [] : [
            { campo: 'magia-dano:todas', valor: atributos?.SAB || 0 },
            { campo: 'magia-dt:todas', valor: 3 },
            { campo: 'magia-custo:todas', valor: nivel >= 5 ? -1 : 0 },
            { campo: 'magia-dado:todas', tipo: 'dado', valor: nivel >= 10 ? 2 : 0 },
            { campo: 'magia-execucao:todas', valor: nivel >= 15 ? 1 : 0 },
        ]),
    }],
    'Cetro Especial': [{
        escolha: 'duas-magias',
        montar: ({ escolha, magias = [] }) => [...new Set(magiasDoCetro(escolha))]
            .filter(nome => magias.some(m => m.arcana && m.nome === nome))
            .map(nome => ({ campo: `magia-custo:${nome}`, valor: -2 })),
    }],
    'Magia Favorita': [{
        escolha: 'magia-favorita',
        montar: ({ escolha, magias = [] }) => {
            const [nome, vezes] = partesDaFavorita(escolha);
            const magia = magias.find(m => m.arcana && m.nome === nome);
            return magia ? linhasDaFavorita(magia, Number(vezes)) : [];
        },
    }],
    'Voto Puro': [{ campo: 'dano:magia', tipo: 'dado', valor: -1 }, { campo: 'cura:magia', tipo: 'dado', valor: 1 }],
    'Voto Imundo': [{ campo: 'dano:magia', tipo: 'dado', valor: 1 }, { campo: 'cura:magia', tipo: 'dado', valor: -1 }],
    // sem escolha vale a benigna, que é a do texto do poder
    'Banir Trevas': [{
        escolha: 'teurgia',
        montar: ({ escolha }) => [{ campo: `rd-caso:${escolha === 'Maligna' ? 'Não-monstros' : 'Sombras e Monstros'}`, valor: 10 }],
    }],
    'Aplicação Correta': [{ campo: 'cura-item:todos', tipo: 'dado', valor: 1 }],
    // seBesta: só com uma Besta na aba (o animal da Parceria Animal não é vínculo).
    'Confiança Cordial': [{ campo: 'rd', valor: 3, seBesta: true }],
    'Uma Mente, Dois Corpos': [{ campo: 'custo-metade:Ataque Coordenado', valor: 1, falta: f => !f.poderes?.some(p => normalizarNomePoder(p) === 'ataque coordenado') && 'Precisa do poder Ataque Coordenado na ficha.' }],
    // dependente: a magia montada é um cartão da aba Magias (magias.js).
    'Magnum Opus': [{ escolha: 'magnum-opus', dependente: true }],
    // custoPt: não gera linha; o custo em PT do cartão vira o LA da magia escolhida.
    'Conjuração Inerte': [{ escolha: 'magia-arcana', custoPt: true }],

    // Itens: só valem equipados (botão "Equipado" no cartão do item).
    'Mochilão': [{ campo: 'inv', valor: 5 }],
    'Calçado de Marcha': [{ campo: 'desl', valor: 3 }],
    'Escudo de Pulso': [{ campo: 'def', valor: 1 }],
    'Utensílio': [{ escolha: 'pericia-item', prefixo: 'pericia', valor: 2 }],
    'Vestimenta': [{ escolha: 'pericia-item', prefixo: 'pericia', valor: 2 }],
};

/** Prefixo com que um Aspecto Biológico do personagem (não da Besta) entra nas fontes de efeito. */
export const PREFIXO_ASPECTO = 'Aspecto Biológico: ';

/** Nomes de item com efeito fixo. O cartão mostra o botão "Equipado" só para eles. */
export const ITENS_COM_EFEITO = ['Mochilão', 'Calçado de Marcha', 'Escudo de Pulso', 'Utensílio', 'Vestimenta'];
const ONUS_COM_EFEITO = ['Burro', 'Macabro', 'Malformado', 'Impedido de Sentidos', 'Sem Membros'];
export const LIMITE_EQUIPADO = { 'Vestimenta': 2 };
const ESCUDOS_QUE_ANULAM_PULSO = ['Escudo Leve', 'Escudo Pesado'];

export const PERICIAS = [
    ['Lutar', 'FOR'], ['Trabalho', 'FOR'], ['Esforço', 'CON'],
    ['Acrobacia', 'DES'], ['Atirar', 'DES'], ['Quietude', 'DES'], ['Reflexos', 'DES'],
    ['Ameaçar', 'CAR'], ['Convencer', 'CAR'], ['Mentir', 'CAR'],
    ['Cuidar', 'INT'], ['Cultura', 'INT'], ['Engenhosidade', 'INT'], ['Perspicácia', 'INT'],
    ['Magia', 'SAB'], ['Poder', 'SAB'],
];

// Estas opções estão na ficha (magias, itens): quem tem a tela as lê e confere.
const ESCOLHAS_DA_FICHA = ['magia-arcana', 'item-sucata', 'arma'];

/** Raridades que o Item de Sucata alcança: até Comum, Incomum no nível 7 e Raro no 12. */
export function raridadesDeSucata(nivel) {
    return ['banal', 'comum', ...(nivel >= 7 ? ['incomum'] : []), ...(nivel >= 12 ? ['raro'] : [])];
}

/** Opções fixas do seletor de escolha de um poder. */
export function opcoesEscolha(tipo) {
    if (tipo === 'atributo') return ['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'];
    if (tipo === 'atributo-magia') return ['SAB', 'INT'];
    if (tipo === 'pericia') return PERICIAS.map(([n]) => n);
    if (tipo === 'pericia-sem-fisico') return PERICIAS.filter(([, a]) => a !== 'FOR' && a !== 'CON').map(([n]) => n);
    if (tipo === 'evolucao') return ['Fraco', 'Frustrado'];
    // só o grau I: os graus II e III pedem o anterior
    if (tipo === 'aspecto-bio') return ASPECTOS_BIO.filter(a => a.nivel === 'I').map(a => a.nome);
    if (tipo === 'teurgia') return ['Benigna', 'Maligna'];
    if (tipo === 'sentido') return ['Cego', 'Surdo'];
    if (tipo === 'membros') return ['Sem braços', 'Sem pernas'];
    if (tipo === 'membro-extra') return MEMBROS_EXTRAS.flatMap(m => (m === 'Auxiliares extras' ? PERICIAS.map(([n]) => `${m}: ${n}`) : [m]));
    if (tipo === 'pericia-social') return ['Convencer', 'Mentir', 'Ameaçar'];
    if (tipo === 'pericia-item') return PERICIAS.map(([n]) => n).filter(n => n !== 'Lutar' && n !== 'Atirar');
    return [];
}

export function ehItemComEfeito(nome) {
    const n = normalizarNomePoder(nome);
    return ITENS_COM_EFEITO.some(i => normalizarNomePoder(i) === n);
}

/**
 * Itens equipados que realmente contam.
 * - Vestimenta: no máximo 2 (as duas primeiras da lista).
 * - Escudo de Pulso: não vale com Escudo Leve ou Pesado no inventário.
 * `todosNomes` são os nomes de todos os itens do inventário.
 */
export function itensQueContam(equipados, todosNomes = []) {
    const nomesTodos = new Set(todosNomes.map(normalizarNomePoder));
    const temEscudo = ESCUDOS_QUE_ANULAM_PULSO.some(e => nomesTodos.has(normalizarNomePoder(e)));
    const contagem = new Map();
    return (equipados || []).filter(it => {
        const chave = normalizarNomePoder(it.nome);
        if (chave === normalizarNomePoder('Escudo de Pulso') && temEscudo) return false;
        const limite = LIMITE_EQUIPADO[Object.keys(LIMITE_EQUIPADO).find(k => normalizarNomePoder(k) === chave)];
        const n = (contagem.get(chave) || 0) + 1;
        contagem.set(chave, n);
        return !limite || n <= limite;
    });
}

/** Tipo de escolha que o poder pede, ou null. */
export function escolhaDoPoder(nome, tipoFonte) {
    const achado = POR_NOME.get(normalizarNomePoder(nome));
    if (!achado || (tipoFonte && tipoFonte !== achado.fonte)) return null;
    return achado.efeitos.find(e => e.escolha)?.escolha || null;
}

/** Os dois vitais que o poder troca, ['pm', 'fe'], ou null. */
export function trocaDoPoder(nome) {
    return POR_NOME.get(normalizarNomePoder(nome))?.efeitos.find(e => e.troca)?.troca || null;
}

/** As duas magias do Cetro Especial, salvas como lista. */
export function magiasDoCetro(escolha) {
    try {
        const lista = JSON.parse(escolha || '[]');
        return Array.isArray(lista) ? lista.filter(n => typeof n === 'string' && n).slice(0, 2) : [];
    } catch { return []; }
}

/** Magia que mudou de nome: a escolha do poder vai junto. Escolha de outra coisa volta igual. */
export function renomearNaEscolha(tipo, escolha, antes, depois) {
    const trocar = nome => (nome === antes ? depois : nome);
    if (tipo === 'magia-arcana') return trocar(escolha);
    if (tipo === 'duas-magias') return escolha && JSON.stringify(magiasDoCetro(escolha).map(trocar));
    if (tipo === 'magia-favorita') return escolha && partesDaFavorita(escolha).map((p, i) => (i ? p : trocar(p))).join('|');
    return escolha;
}

/** As linhas da magia no log acompanham o nome novo, com o id que o poder vai pedir: a que estava desligada continua desligada. */
export function renomearMagiaNoLog(log, antes, depois) {
    return log.map(l => {
        const [prefixo, ...resto] = l.campo.split(':');
        if (!prefixo.startsWith('magia-') || resto.join(':') !== antes) return l;
        const campo = `${prefixo}:${depois}`;
        return { ...l, campo, id: l.id.endsWith(l.campo) ? l.id.slice(0, -l.campo.length) + campo : l.id };
    });
}

/** O custo em PT deste poder é o LA da magia escolhida? */
export function custaLaDaMagia(nome) {
    return Boolean(POR_NOME.get(normalizarNomePoder(nome))?.efeitos.some(e => e.custoPt));
}

// Aspectos que mexem nos números da Besta (log da besta; 'pm' é a vida dela). Uma lista por grau, já com o
// total daquele grau: vale só o maior grau presente. Sem lista para o grau, vale a última.
export const EFEITOS_ASPECTOS_BESTA = {
    'Volátil': [[{ campo: 'pm', porNivel: 2 }], [{ campo: 'pm', porNivel: 3 }], [{ campo: 'pm', porNivel: 5 }]],
    'Ágil': [[{ campo: 'def', valor: 5 }], [{ campo: 'def', valor: 7 }, { campo: 'desl', valor: 3 }]],
    'Camuflagem': [[{ campo: 'def', valor: 3 }, { campo: 'pericia:Quietude', valor: 3 }]],
    'Cascudo': [
        [{ campo: 'rd:mundano', valor: 5 }],
        [{ campo: 'rd:mundano', valor: 10 }],
        [{ campo: 'rd:mundano', valor: 20 }, { campo: 'rd:mágico', valor: 10 }],
    ],
    'Apaixonado': [[{ campo: 'custo-hab:todas', valor: -1 }], [{ campo: 'custo-hab:todas', valor: -2 }]],
    'Apático': [
        [{ campo: 'rd', porNivel: 1 }],
        [{ campo: 'rd', porNivel: 1 }, { campo: 'pm', porNivel: 1 }],
        [{ campo: 'rd', porNivel: 1 }, { campo: 'pm', porNivel: 1 }, { campo: 'def', porNivel: 1 }],
    ],
    // montar: a linha sai da escolha feita no cartão do aspecto
    'Cruel': [
        [{ montar: ({ escolha, ataques }) => (ataques.includes(escolha) ? [{ campo: `dano-ataque:${escolha}`, porNivel: 1 }] : []) }],
        [{ campo: 'dano:todos', porNivel: 1 }],
    ],
    'Curioso': [
        [{ campo: 'pt-treino:todos', valor: -1 }],
        [{ campo: 'pt-treino:todos', valor: -3 }],
        [{ campo: 'pt-treino:todos', valor: -3 }, { montar: ({ escolha, treinos }) => (treinos.includes(escolha) ? [{ campo: `pt-treino:${escolha}`, valor: -20 }] : []) }],
    ],
    'Cavo': [[{ campo: 'desl-modo:Cavar', valor: 4 }], [{ campo: 'desl-modo:Cavar', valor: 9 }]],
    'Corrida': [
        [{ campo: 'desl-base:terra', valor: 9 }],
        [{ campo: 'desl-base:terra', valor: 14 }],
        [{ campo: 'desl-base:terra', valor: 18 }, { campo: 'def:Correndo', valor: 6 }, { campo: 'ataque-nota:+6 correndo', valor: 1 }],
    ],
    'Nado': [[{ campo: 'desl-modo:Nado', valor: 9 }], [{ campo: 'desl-modo:Nado', valor: 15 }]],
    'Voo': [[{ campo: 'desl-modo:Voo', valor: 6 }], [{ campo: 'desl-modo:Voo', valor: 12 }]],
    'Adepto de Magia': [[{ campo: 'la', valor: 10 }], [{ campo: 'la', valor: 20 }], [{ campo: 'la', valor: 30 }]],
    'Físico Espectro': [[{ campo: 'rd-metade:não mágico', valor: 1 }, { campo: 'ataque-nota:metade do dano não mágico', valor: 1 }]],
    'Imponente': [[{ campo: 'vantagem:CAR', valor: 1 }]],
    'Membros Extras': [[{ montar: ({ membros }) => membros.flatMap(({ membro, pericia }) => EFEITOS_MEMBROS[membro]?.(pericia) || []) }]],
    'Sentidos Aguçados': [[], [], [{ campo: 'def', valor: 3 }, { campo: 'imune:Desprevenido', valor: 1 }]],
};

const EFEITOS_MEMBROS = {
    'Cabeça extra': () => [
        ...['Perspicácia', 'Poder', 'Ameaçar'].map(p => ({ campo: `vantagem:${p}`, valor: 1 })),
        ...['Acrobacia', 'Reflexos', 'Quietude'].map(p => ({ campo: `vantagem:${p}`, valor: -1 })),
    ],
    'Braços extras': () => [], // o segundo ataque é pago: fica no texto
    'Auxiliares extras': pericia => (PERICIAS.some(([n]) => n === pericia) ? [{ campo: `pericia:${pericia}`, valor: 2 }, { campo: 'desl', valor: 3 }] : []),
};
export const MEMBROS_EXTRAS = Object.keys(EFEITOS_MEMBROS);

export function normalizarNomePoder(nome) {
    return String(nome || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
}

const POR_NOME = new Map(Object.entries(EFEITOS_PODERES).map(([nome, efeitos]) => {
    const fonte = ITENS_COM_EFEITO.includes(nome) ? 'item' : ONUS_COM_EFEITO.includes(nome) ? 'onus' : 'poder';
    return [normalizarNomePoder(nome), { nome, efeitos, fonte }];
}));
// No personagem valem os mesmos números da Besta (a vida dela está em 'pm'). O que só existe na Besta (Aspectos de
// Treino, custo das habilidades dela) fica no texto do cartão.
const SO_DA_BESTA = ['custo-hab', 'pt-treino', 'rd-metade', 'ataque-nota'];
const noPersonagem = e => {
    if (e.campo === 'pm') return { ...e, campo: 'pv' };
    // o maior deslocamento vale; o que a ficha já tem conta
    if (e.campo === 'desl-base:terra') return {
        falta: ({ deslBase }) => deslBase >= e.valor && `Seu deslocamento já é ${String(deslBase).replace('.', ',')} m.`,
        montar: ({ deslBase }) => [{ campo: 'desl', valor: Math.max(0, e.valor - (deslBase ?? e.valor)) }],
    };
    return e;
};
// O personagem escolhe no próprio cartão: um membro por grau, ou o ataque do Cruel I.
const ESCOLHAS_NO_PERSONAGEM = {
    'Membros Extras': [{ escolha: 'membro-extra', dependente: true }, {
        falta: ({ escolha }) => escolha === 'Braços extras' && 'O segundo ataque custa 10 PM: desconte ao usar.',
        montar: ({ escolha }) => { const [membro, pericia] = String(escolha || '').split(': '); return EFEITOS_MEMBROS[membro]?.(pericia) || []; },
    }],
    'Cruel': [{ escolha: 'ataque', dependente: true }, { montar: ({ escolha }) => (escolha ? [{ campo: `dano-ataque:${escolha}`, porNivel: 1 }] : []) }],
    'Corrida III': [{ falta: () => 'Enquanto corre, some +6 no dano.' }],
};
Object.entries(EFEITOS_ASPECTOS_BESTA).forEach(([base, graus]) => ['I', 'II', 'III'].forEach((romano, i) => {
    const efeitos = graus[Math.min(i, graus.length - 1)].filter(e => e.campo && !SO_DA_BESTA.includes(e.campo.split(':')[0])).map(noPersonagem);
    const nome = i ? `${base} ${romano}` : base;
    efeitos.push(...(ESCOLHAS_NO_PERSONAGEM[base === 'Membros Extras' ? base : nome] || []));
    const achado = { nome, efeitos, fonte: 'poder' };
    POR_NOME.set(normalizarNomePoder(`${PREFIXO_ASPECTO}${base} ${romano}`), achado);
    if (!i) POR_NOME.set(normalizarNomePoder(PREFIXO_ASPECTO + base), achado);
}));
const CONDICAO_POR_NOME = new Map(CONDICOES_LISTA.map(c => [normalizarNomePoder(c.nome), c]));
CONDICAO_POR_NOME.forEach((c, chave) => POR_NOME.set(chave, { nome: c.nome, efeitos: c.efeitos || [], fonte: 'condicao' }));

/**
 * A condição e as que vêm junto (Cego traz Desprevenido e Lento), como fontes de efeito.
 * O id não depende do cartão: a mesma condição, vinda de onde vier, conta uma vez.
 */
export function fontesDaCondicao(nome) {
    const vistas = new Map();
    const juntar = n => {
        const chave = normalizarNomePoder(n);
        const c = CONDICAO_POR_NOME.get(chave);
        if (!c || vistas.has(chave)) return;
        vistas.set(chave, { id: 'cond', nome: c.nome, tipoFonte: 'condicao' });
        (c.inclui || []).forEach(juntar);
    };
    juntar(nome);
    return [...vistas.values()];
}

// Mesmo sem linhas no Log, estes poderes continuam limitados a uma aquisição.
const PODERES_NAO_REPETIVEIS_SEM_EFEITO = new Set([
    'Conexão Premeditada',
    'Concessão por Mérito',
    'Atrair Mana',
    'Recuperação Acelerada',
    'Recuperação Rápida',
    'Lucro',
    'Movimento Tático',
].map(normalizarNomePoder));

/** Chave que limita efeitos e custos duplicados de poderes do catálogo. */
export function chaveRepeticaoPoder(nome, escolha) {
    const chave = normalizarNomePoder(nome);
    const poderLimitado = POR_NOME.get(chave)?.fonte === 'poder' || PODERES_NAO_REPETIVEIS_SEM_EFEITO.has(chave);
    if (!poderLimitado || chave === 'treinamento de pericia' || chave === 'habito forcado') return null;
    if (['acrescento', 'arcanismo especializado', 'conjuracao inerte'].includes(chave)) return escolha ? `${chave}:${escolha}` : null;
    return chave;
}

function nivelValido(nivel) {
    const n = parseInt(nivel, 10);
    return Number.isFinite(n) && n > 0 ? n : 1;
}

/** Valor da linha no nível dado: fixo, por nível (porNivel) ou por degrau (aCada: +valor a cada N níveis, desde o 1). */
function valorDoEfeito(e, nivel) {
    if (e.porNivel) return e.porNivel * nivelValido(nivel);
    if (e.aPartirDe && nivelValido(nivel) >= e.aPartirDe[0]) return e.aPartirDe[1];
    if (e.aCada) return e.valor * (Math.floor((nivelValido(nivel) - 1) / e.aCada) + 1);
    return e.valor;
}

const mesmoNome = (a, b) => normalizarNomePoder(a) === normalizarNomePoder(b);

/** Por que um poder automático ainda não vale nesta ficha, em uma frase; '' se nada falta. A escolha pendente fica com a tela. */
export function oQueFalta(fonte, nivel = 1) {
    const achado = POR_NOME.get(normalizarNomePoder(fonte.nome));
    if (!achado) return '';
    const temDeusa = ALINHAMENTOS_PADRAO.some(d => mesmoNome(d, fonte.alinhamento));
    for (const e of achado.efeitos) {
        const attr = e.porAtributo === true ? fonte.escolha : e.porAtributo;
        const falta = e.falta?.(fonte)
            || (e.deusa && !temDeusa && 'Escolha uma deusa no Alinhamento, na aba Geral.')
            || (e.nivelMin && nivelValido(nivel) < e.nivelMin && `Vale a partir do nível ${e.nivelMin}.`)
            || (e.requerArmadura && fonte.semArmadura && 'Vale com uma armadura no Inventário.')
            || (e.seCondicao && !fonte.condicoes?.some(c => mesmoNome(c, e.seCondicao)) && `Vale enquanto a condição ${e.seCondicao} estiver na aba Combate.`)
            || (e.seBesta && !fonte.temBesta && 'Precisa de uma Besta vinculada.')
            || (attr && !fonte.atributos?.[attr] && `${attr} está em 0: nada a somar.`);
        if (falta) return falta;
    }
    return '';
}

const ROMANOS = { I: 1, II: 2, III: 3 };

export function ehLinhaDePoder(linha) {
    return typeof linha?.origem === 'string' && linha.origem.startsWith(PREFIXO_ORIGEM_PODER);
}

/**
 * Linhas que os cartões de poder pedem agora.
 * Prioriza a linha já salva quando cartões duplicados mudam de ordem na tela.
 * Cada linha tem um ID estável derivado do cartão, nome canônico e campo.
 */
export function linhasDesejadas(cartoes, nivel = 1, logAnterior = []) {
    const ordemAnterior = new Map(logAnterior.map((linha, i) => [linha?.id, i]));
    const porGrupo = new Map();
    const ehAspecto = nome => String(nome || '').startsWith(PREFIXO_ASPECTO);
    const aspectos = aspectosQueValem((cartoes || []).filter(c => ehAspecto(c.nome)).map(c => ({ id: c.id, nome: c.nome.slice(PREFIXO_ASPECTO.length) })));
    (cartoes || []).forEach(({ id, nome, escolha, tipoFonte, atributos, semArmadura, alinhamento, condicoes, poderes, magias, vitais, temBesta, deslBase }) => {
        const achado = POR_NOME.get(normalizarNomePoder(nome));
        if (ehAspecto(nome) && !aspectos.has(id)) return;
        if (!achado || !id || (tipoFonte && tipoFonte !== achado.fonte)) return;
        const chave = normalizarNomePoder(achado.nome);
        const limite = achado.fonte === 'poder'
            ? chaveRepeticaoPoder(chave, escolha)
            : achado.efeitos.some(e => e.escolha) ? null : chave;
        const grupo = limite ? `${achado.fonte}:${limite}` : `cartao:${id}:${chave}`;
        const linhas = [];
        const contas = { escolha, atributos, magias, vitais, deslBase, nivel: nivelValido(nivel) };
        achado.efeitos.flatMap(e => (e.montar ? e.montar(contas).map(l => ({ ...l, montada: true })) : [e])).forEach(e => {
            if (e.custoPt || e.dependente || (e.requerArmadura && semArmadura)) return;
            if (e.nivelMin && nivelValido(nivel) < e.nivelMin) return;
            if (e.deusa && !(e.deusa === 'qualquer' ? ALINHAMENTOS_PADRAO : [e.deusa]).some(d => normalizarNomePoder(d) === normalizarNomePoder(alinhamento))) return;
            if (e.seCondicao && !condicoes?.some(c => normalizarNomePoder(c) === normalizarNomePoder(e.seCondicao))) return;
            if (e.sePoder && !poderes?.some(p => normalizarNomePoder(p) === normalizarNomePoder(e.sePoder))) return;
            if (e.seBesta && !temBesta) return;
            let campo = e.campo;
            if (e.escolha) {
                if (!escolha || (!ESCOLHAS_DA_FICHA.includes(e.escolha) && !opcoesEscolha(e.escolha).includes(escolha))) return;
                campo = e.porEscolha ? e.porEscolha[escolha] : `${e.prefixo}:${escolha}`;
            }
            const valor = e.porAtributo ? atributos?.[e.porAtributo === true ? escolha : e.porAtributo] : valorDoEfeito(e, nivel);
            if (!campoValido(campo) || valor === 0) return;
            const linha = {
                id: `poder_${id}_${chave.replace(/ /g, '-')}_${campo}`,
                campo,
                tipo: e.tipo || TIPO_FLAT,
                valor,
                origem: `${PREFIXO_ORIGEM_PODER}${achado.nome}`,
            };
            if (e.porNivel) linha.porNivel = e.porNivel;
            if (e.aCada) linha.porNivel = e.valor;
            if (e.porAtributo || e.aPartirDe || e.montada) linha.porNivel = valor; // marca a linha como refeita sozinha
            linhas.push(linha);
        });
        if (!linhas.length) return;
        const ordem = Math.min(...linhas.map(l => ordemAnterior.get(l.id) ?? Infinity));
        const anterior = porGrupo.get(grupo);
        if (!anterior || ordem < anterior.ordem) porGrupo.set(grupo, { linhas, ordem });
    });
    return Array.from(porGrupo.values()).flatMap(({ linhas }) => linhas);
}

/** Maior grau (0 a 3) de um aspecto. Vem do sufixo do nome (Volátil II) ou, sem sufixo, do botão de grau do cartão. */
export function grauDoAspecto(aspectos, base) {
    const alvo = normalizarNomePoder(base);
    return Math.max(0, ...(aspectos || []).map(a => {
        const [, nome, grau] = normalizarNomePoder(a?.nome).match(/^(.*?)(?: (i{1,3}))?$/);
        return nome === alvo ? ROMANOS[(grau || String(a?.nivel || 'I')).toUpperCase()] || 1 : 0;
    }));
}

/** 'Garras II' → { base: 'Garras', grau: 2 }; null se não é um Aspecto Biológico do livro. */
export function partesDoAspecto(nome) {
    const base = ASPECTOS_BIO.find(a => a.nivel === 'I' && grauDoAspecto([{ nome }], a.nome))?.nome;
    return base ? { base, grau: grauDoAspecto([{ nome }], base) } : null;
}

/** De cada aspecto do personagem vale só o maior grau, uma vez: ids dos cartões que valem. Em Membros Extras cada grau é mais um membro. */
export function aspectosQueValem(cartoes) {
    const maior = new Map();
    cartoes.forEach(({ id, nome }) => {
        const { base, grau } = partesDoAspecto(nome) || {};
        if (base === 'Membros Extras') { if (!maior.has(base + grau)) maior.set(base + grau, { id, grau }); return; }
        if (base && grau > (maior.get(base)?.grau || 0)) maior.set(base, { id, grau });
    });
    return new Set([...maior.values()].map(m => m.id));
}

/** Quantos membros este cartão escolhe: um por grau, menos os que outro cartão de Membros Extras já dá. */
export function vagasDeMembro(aspectos, cartao) {
    const familia = (aspectos || []).map(a => ({ a, grau: grauDoAspecto([a], 'Membros Extras') })).filter(f => f.grau);
    const i = familia.findIndex(f => f.a === cartao);
    if (i < 0) return 0;
    const meu = familia[i].grau;
    return meu - Math.max(0, ...familia.filter((f, j) => f.grau < meu || (f.grau === meu && j < i)).map(f => f.grau));
}

/** Os membros escolhidos na Besta toda, sem repetir. */
export function membrosEscolhidos(aspectos) {
    const vistos = new Set();
    return (aspectos || []).flatMap(a => (a.membros || []).slice(0, vagasDeMembro(aspectos, a)))
        .filter(m => m?.membro && !vistos.has(m.membro) && vistos.add(m.membro));
}

/** Aspectos que o Alterar Forma III empresta: grau I, nem temperamental nem optativo. */
export const ASPECTOS_DA_FORMA = ASPECTOS_BIO.filter(a => a.nivel === 'I' && !['Temperamental', 'Optativo'].includes(a.subtipo));

/**
 * Linhas dos aspectos de Besta. `aspectos` vem de b.hab.bio: { nome, nivel, escolha, membros }.
 * `ataques` e `treinos`: ids que a Besta tem agora, para conferir as escolhas do Cruel e do Curioso III.
 */
export function linhasAspectosBesta(aspectos, nivelBesta = 1, { ataques = [], treinos = [] } = {}) {
    return Object.entries(EFEITOS_ASPECTOS_BESTA).flatMap(([base, graus]) => {
        const grau = grauDoAspecto(aspectos, base);
        if (!grau) return [];
        const escolha = (aspectos || []).find(a => a.escolha && grauDoAspecto([a], base))?.escolha;
        const contas = { escolha, ataques, treinos, membros: membrosEscolhidos(aspectos) };
        return graus[Math.min(grau, graus.length) - 1].flatMap(e => (e.montar ? e.montar(contas) : [e])).map(e => ({
            id: `aspecto_besta_${normalizarNomePoder(base)}_${e.campo}`,
            campo: e.campo,
            tipo: TIPO_FLAT,
            valor: valorDoEfeito(e, nivelBesta),
            porNivel: e.porNivel || e.valor, // marca a linha como refeita sozinha (o grau muda)
            origem: `${PREFIXO_ORIGEM_PODER}${base} ${'I'.repeat(grau)}`,
        }));
    });
}

/**
 * Compara o log com as linhas pedidas.
 * - Linha pedida e ausente: entra.
 * - Linha de poder que ninguém pede mais: sai.
 * - Linha pedida e presente: fica (se o jogador editou o valor, a edição vale).
 *   Linhas por nível acompanham o nível até receberem uma edição manual.
 * - Linhas manuais e de outras origens não são tocadas.
 * Devolve { log, campos } com os campos que mudaram.
 */
export function reconciliarLinhas(log, desejadas) {
    const porId = new Map(desejadas.map(l => [l.id, l]));
    const campos = new Set();
    const atual = Array.isArray(log) ? log : [];

    const mantidas = atual.map(l => {
        if (!ehLinhaDePoder(l)) return l;
        const pedida = porId.get(l.id);
        if (!pedida) {
            campos.add(l.campo);
            return null;
        }
        if (pedida.porNivel && !l.valorEditado && (l.valor !== pedida.valor || l.origem !== pedida.origem || l.porNivel !== pedida.porNivel)) {
            campos.add(l.campo);
            return { ...l, valor: pedida.valor, origem: pedida.origem, porNivel: pedida.porNivel };
        }
        return l;
    }).filter(Boolean);
    const idsPresentes = new Set(mantidas.map(l => l.id));
    desejadas.forEach(l => {
        if (idsPresentes.has(l.id)) return;
        mantidas.push(l);
        campos.add(l.campo);
    });
    return { log: mantidas, campos: Array.from(campos) };
}

/** Atalho para a ficha: cartões de poder e nível da ficha. */
export function reconciliar(log, cartoes, nivel = 1) {
    return reconciliarLinhas(log, linhasDesejadas(cartoes, nivel, Array.isArray(log) ? log : []));
}
