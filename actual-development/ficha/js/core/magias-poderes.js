// core/magias-poderes.js — Contas dos poderes que mexem em magias. Dado puro, sem DOM.

import { chaveNome, somarDadosNaExpressao } from './incrementos.js';
import { CONDICOES_LISTA } from '../config/condicoes.js';

// ── Magia Favorita ──────────────────────────────────────────────────────────

/**
 * Magias de Arcanismo que cabem na Magia Favorita e o que o x2 aumenta nelas, pela forma básica (sem aprimoramento).
 * Ficou de fora a magia que não tem dado de dano, cura nem bônus em teste próprios. Exemplos: Azarar e Raio
 * Degenerador só pioram o teste do inimigo; Dano Espelho devolve o dano de outro; Barreira e Voo não rolam nada.
 */
const MAGIAS_FAVORITAS = {
    'Raio Mágico': 'dano',
    'Corte': 'dano',
    'Projétil de Mana': 'dano',
    'Ataque Psíquico': 'dano',
    'Bola de (Elemento)': 'dano',
    'Canhão Mágico': 'dano',
    'Ilusão Viva': 'dano',
    'Fim Absoluto': 'dano',
    'Cura': 'cura',
    'Bússola': 'teste',
    'Fortuna': 'teste',
    'Aura': 'teste',
    'Invisibilidade': 'teste',
    'Avatar de Mana': 'teste',
    'Técnica Suprema': 'teste',
    'Pilares da Constituição': 'teste',
};
const FAVORITA_POR_NOME = new Map(Object.entries(MAGIAS_FAVORITAS).map(([nome, beneficio]) => [chaveNome(nome), beneficio]));

/** 'dano', 'cura' ou 'teste'; null se a magia não cabe no poder. "Bola de Fogo" é a Bola de (Elemento) já escolhida. */
export function beneficioFavorita(nome) {
    const chave = chaveNome(nome);
    return FAVORITA_POR_NOME.get(chave) || (/^bola de (fogo|agua|terra|ar|vento)$/.test(chave) ? 'dano' : null);
}

export const MULTIPLICADORES_LA = [2, 3, 4, 5];

/** Linhas da Magia Favorita: cada multiplicador soma o benefício dele aos anteriores. */
export function linhasDaFavorita({ nome, la, custo }, vezes) {
    const beneficio = beneficioFavorita(nome);
    if (!beneficio || !MULTIPLICADORES_LA.includes(vezes)) return [];
    const linhas = [{ campo: `magia-la:${nome}`, valor: la * (vezes - 1) }];
    if (beneficio === 'teste') linhas.push({ campo: `magia-teste:${nome}`, valor: 3 });
    else linhas.push({ campo: `magia-dado:${nome}`, tipo: 'dado', valor: beneficio === 'cura' ? 1 : 2 });
    if (vezes >= 3) linhas.push({ campo: `magia-alcance:${nome}`, valor: 1 });
    if (vezes >= 4) linhas.push({ campo: `magia-custo:${nome}`, valor: -Math.floor(custo / 2) });
    if (vezes >= 5) linhas.push({ campo: `magia-execucao:${nome}`, valor: 1 });
    return linhas;
}

// "2d6+3 pontos de dano", "12d10 pontos de dano", "o dano aumenta para 2d10" e "recupera 2d8+3 PV"
const ROLAGEM_NO_TEXTO = /(\bdano aumenta para )?(\d*d\d+)(?:\s*\+\s*(\d+))?(?:(\s+(?:pontos?\s+)?de\s+dano)|(\s+(?:PV|pontos?\s+de\s+vida))|(?![\wÀ-ú]))/gi;

/** Texto da magia com o dano e a cura já somados, em negrito. `dano` e `cura`: { dados, fixo }. O texto salvo não muda. */
export function somarNoTextoDaMagia(texto, { dano, cura }) {
    return String(texto || '').replace(ROLAGEM_NO_TEXTO, (tudo, aumenta = '', dados, fixo, deDano, deCura) => {
        const bonus = aumenta || deDano ? dano : deCura ? cura : null;
        if (!bonus?.dados && !bonus?.fixo) return tudo;
        const soma = (Number(fixo) || 0) + (bonus.fixo || 0);
        const final = somarDadosNaExpressao(`${dados}${soma ? ` ${soma > 0 ? '+' : '−'} ${Math.abs(soma)}` : ''}`, bonus.dados);
        return `${aumenta}**${final}**${deDano || deCura || ''}`;
    });
}

const PASSOS_EXECUCAO = ['complexa', 'protagonista', 'coesão', 'reação complexa', 'livre'];

/** Execução tantos passos mais rápida; vazio se já é a mais rápida ou não está na escada do livro (Reação Simples). */
export function execucaoMaisRapida(texto, passos) {
    const atual = PASSOS_EXECUCAO.findIndex(p => chaveNome(p) === chaveNome(texto).replace(/^acao (de )?/, ''));
    const nova = Math.min(atual + passos, PASSOS_EXECUCAO.length - 1);
    return atual < 0 || nova === atual ? '' : PASSOS_EXECUCAO[nova];
}

const ALCANCES_DOBRADOS = { curto: '18 m', medio: '36 m', longo: '72 m', extremo: '180 m' };

/** Dobro do alcance em metros; vazio para toque e pessoal, que não têm distância. */
export function alcanceDobrado(texto) {
    const metros = String(texto || '').match(/^\s*(\d+(?:[.,]\d+)?)\s*m\s*$/i);
    if (metros) return `${String(parseFloat(metros[1].replace(',', '.')) * 2).replace('.', ',')} m`;
    return ALCANCES_DOBRADOS[chaveNome(texto)] || '';
}

// ── Magnum Opus ─────────────────────────────────────────────────────────────

const RESISTENCIAS = ['Reflexos', 'Esforço', 'Poder'];
const FORA_DA_CONDICAO_RUIM = ['Machucado', 'Morrendo']; // dependem do PV, não de uma magia

/** O que o jogador monta: cada efeito e as perguntas dele (`alvo` e `resist`), na ordem em que aparecem. */
export const EFEITOS_OPUS = {
    dano: {
        nome: 'Dano',
        alvo: ['Tipo de dano', ['Mágico', 'Fogo', 'Água', 'Terra', 'Vento', 'Corte', 'Impacto', 'Perfuração', 'Veneno', 'Mental']],
        resist: ['Resistência', RESISTENCIAS],
    },
    cura: { nome: 'Cura' },
    boa: {
        nome: 'Condição boa',
        alvo: ['+2 em', ['Defesa', 'RD', 'testes de ataque', 'rolagens de dano', 'DT', 'testes de resistência', 'testes de perícia']],
    },
    ruim: {
        nome: 'Condição ruim',
        alvo: ['Condição', CONDICOES_LISTA.map(c => c.nome).filter(n => !FORA_DA_CONDICAO_RUIM.includes(n))],
        resist: ['Resistência', RESISTENCIAS],
    },
};

/** Lê a receita salva no cartão. Só passa o que existe em EFEITOS_OPUS, no máximo dois efeitos diferentes. */
export function lerReceitaOpus(texto) {
    let lista;
    try { lista = JSON.parse(texto || '[]'); } catch { return []; }
    if (!Array.isArray(lista)) return [];
    const vistos = new Set();
    return lista.filter(e => Object.hasOwn(EFEITOS_OPUS, e?.tipo) && !vistos.has(e.tipo) && vistos.add(e.tipo)).slice(0, 2).map(e => {
        const limpo = { tipo: e.tipo };
        ['alvo', 'resist'].forEach(p => {
            if (EFEITOS_OPUS[e.tipo][p]?.[1].includes(e[p])) limpo[p] = e[p];
        });
        return limpo;
    });
}

const PARTES_OPUS = {
    dano: ({ alvo, resist }) => ({
        texto: `Causa 3d6+3 pontos de dano de ${alvo || '(escolha o tipo)'}. O alvo tem direito a um teste de ${resist || 'resistência'} para reduzir o dano à metade.`,
        alvo: '1 ser', duracao: 'instantânea', resistencia: `${resist || 'teste a escolher:'} reduz à metade`,
        aprimoramento: 'O dano aumenta em +1d6.',
    }),
    cura: () => ({
        texto: 'Cura 2d6+2 pontos de vida.',
        alvo: '1 ser', duracao: 'instantânea',
        aprimoramento: 'A cura aumenta em +1d6.',
    }),
    boa: ({ alvo }) => ({
        texto: `Aliados em alcance curto recebem +2 em ${alvo || '(escolha o efeito)'}.`,
        alvo: 'aliados', duracao: 'cena',
        aprimoramento: `O bônus em ${alvo || '(escolha o efeito)'} aumenta para +5.`,
    }),
    ruim: ({ alvo, resist }) => ({
        texto: `Um inimigo em alcance curto fica ${alvo || '(escolha a condição)'}. Ele tem direito a um teste de ${resist || 'resistência'} para ignorar a condição.`,
        alvo: '1 inimigo', duracao: 'cena', resistencia: `${resist || 'teste a escolher:'} ignora condição`,
        aprimoramento: 'A condição atinge até 3 alvos no alcance.',
    }),
};

/**
 * Magia pronta para o cartão. O poder define LA, efeitos e aprimoramentos; o PM segue as magias do livro (2 por LA).
 * shortcut: execução, alcance e duração não estão no texto do poder; usam o comum das magias de 1° grau até o livro definir.
 */
export function montarMagnumOpus(receita) {
    const partes = receita.map(e => PARTES_OPUS[e.tipo](e));
    const juntar = campo => [...new Set(partes.map(p => p[campo]).filter(Boolean))].join(' e ');
    const la = partes.length > 1 ? 4 : 2;
    return {
        la,
        custo: `${la * 2} PM`,
        execucao: 'protagonista',
        alcance: 'curto',
        alvo: juntar('alvo'),
        duracao: juntar('duracao'),
        resistencia: juntar('resistencia'),
        descricao: partes.map(p => p.texto).join(' '),
        aprimoramentos: partes.map(p => ({ custo: '+2 PM', descricao: p.aprimoramento, requisito: '' })),
    };
}
