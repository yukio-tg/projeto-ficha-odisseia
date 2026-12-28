// core/besta-regras.js — Fórmulas da besta, sem DOM.
// Os incrementos do modo Livre ficam em `b.incrementos`, no mesmo formato do log da ficha.

import { incrementarEm, normalizarLog, somarIncrementos, bonusPericiaEm, argumentosEm, rdPorTipoEm } from './incrementos.js';
import { grauDoAspecto } from './efeitos-passivos.js';

// Campos da besta com base no livro. RD e deslocamento são números livres, sem fórmula.
export const CAMPOS_BESTA = ['pm', 'def', 'attr', 'skill', 'bio'];

export function calcPmMax(nivel, conMod, sabMod) {
    // Vida da Besta: baseada em Constituição e Sabedoria (não Carisma)
    const base = 25 + conMod + sabMod;
    return Math.floor(base + nivel * (3 + (conMod + sabMod) / 2));
}

/** Animal aliado (Parceria Animal): só PV, 10 + CON e mais 2 + CON/2 por nível. */
export function calcPvAnimal(nivel, con) {
    return Math.floor(10 + con + nivel * (2 + con / 2));
}

export function calcDefesa(desMod) { return 12 + desMod; }

export function calcProfLimit(nivel) { return 3 + Math.floor(parseInt(nivel, 10) / 2); }

const BIO_BONUS_LEVELS = new Set([3, 6, 7, 9, 11, 13, 14, 17, 19]);
export function calcBioLimit(nivel) {
    const n = parseInt(nivel, 10) || 1;
    let extra = 0;
    for (const lvl of BIO_BONUS_LEVELS) { if (n >= lvl) extra++; }
    return 6 + extra;
}

export function calcTetoAtributos(nivel) { return 13 + (parseInt(nivel, 10) || 1); }

export function nivelBesta(b) {
    return parseInt(b?.nivel, 10) || 1;
}

/** Valores do livro, antes de qualquer incremento ou override. */
export function basesBesta(b) {
    const n = nivelBesta(b);
    const attrs = b?.attrs || {};
    return {
        pm: b?.tipo === 'animal' ? calcPvAnimal(n, attrs.CON || 0) : calcPmMax(n, attrs.CON || 0, attrs.SAB || 0),
        def: calcDefesa(attrs.DES || 0),
        attr: calcTetoAtributos(n),
        skill: calcProfLimit(n),
        bio: calcBioLimit(n),
    };
}

/**
 * Valores exibidos. O override antigo (pmMaxManual / defesaManual) ainda vence;
 * no modo Livre o log de incrementos da besta entra por cima da base.
 */
export function derivadosBesta(b) {
    const base = basesBesta(b);
    const log = normalizarLog(b?.incrementos);
    const inc = (campo) => incrementarEm(log, campo, base[campo]);
    const fixo = campo => somarIncrementos(log, campo).flat;
    return {
        desl: Math.max(b?.deslocamento ?? 6, fixo('desl-base:terra')) + fixo('desl'),
        rd: (b?.rd || 0) + fixo('rd'),
        la: fixo('la'),
        pmMax: b?.pmMaxManual != null ? b.pmMaxManual : inc('pm'),
        defesa: b?.defesaManual != null ? b.defesaManual : inc('def'),
        tetoAttr: Math.max(0, inc('attr')),
        profLim: Math.max(0, inc('skill')),
        bioLim: Math.max(0, inc('bio')),
    };
}

/** Bônus de um teste da Besta: o que o jogador escreveu mais o que vem do log dela. */
export function bonusPericiaBesta(b, nome, attr) {
    return (parseInt(b?.periciaBonus?.[nome], 10) || 0) + bonusPericiaEm(normalizarLog(b?.incrementos), nome, attr);
}

// Ataques dos Aspectos Biológicos ofensivos, da Besta e do personagem com a Marca da Maldição (grau I).
// `soma`: atributos que entram no dano (vale o maior). `graus`: o que muda do II e do III em relação ao I.
export const ATAQUES_DE_ASPECTO = {
    'Disparo': { pericia: 'Atirar', attr: 'DES', alcance: 'Curto', dado: '3d6', fixo: 0, soma: [], tipo: 'Perfurante', ameaca: 19, multi: 1.5,
        graus: [{ soma: ['DES'] }, { soma: ['DES'], alcance: 'Médio', ameaca: 17, multi: 2.5 }] },
    'Ferrão': { pericia: 'Lutar', attr: 'DES', alcance: 'Corpo-a-corpo', dado: '2d4', fixo: 0, soma: ['FOR'], tipo: 'Perfurante', ameaca: 19, multi: 1.5,
        graus: [{}, { ameaca: 18, nota: 'Ignora RD' }] },
    'Garras': { pericia: 'Lutar', attr: 'FOR', alcance: 'Corpo-a-corpo', dado: '2d8', fixo: 0, soma: ['FOR', 'DES'], tipo: 'Corte', ameaca: 19, multi: 1.5,
        graus: [{ dado: '3d8', ameaca: 18, nota: '2 ataques' }, { dado: '4d8', ameaca: 18, multi: 2, nota: '2 ataques' }] },
    'Mordida': { pericia: 'Lutar', attr: 'FOR', alcance: 'Corpo-a-corpo', dado: '3d8', fixo: 3, soma: ['FOR'], tipo: 'Perfurante', ameaca: 20, multi: 2,
        graus: [{ dado: '5d8', multi: 2.5 }, { dado: '5d8', multi: 2.5 }] },
};

/** O que o Venenoso faz no cartão de um ataque de aspecto ofensivo; vazio sem ele. No Ferrão o veneno também enfraquece. */
export function notaDoVeneno(aspecto, grau) {
    if (!grau) return '';
    const ferrao = aspecto === 'Ferrão';
    const fraco = grau > 2 || ferrao ? ' e Fraco' : '';
    const ateOFim = grau > 2 && ferrao ? ' até o fim do dia' : '';
    const critico = `No crítico: Envenenado (${['2d6', '2d6+6', '3d6+6'][grau - 1]} de dano de magia por 1d4 rodadas)${fraco}${ateOFim}`;
    return grau < 2 ? critico : `${critico} · Em alvo agarrado: Envenenado${grau > 2 ? ' e Fraco' : ''}`;
}

const DADO_DO_GRAU = ['', '1d4', '1d6', '1d8', '1d10', '1d12'];
const comSinal = n => (n ? `${n > 0 ? '+' : ''}${n}` : '');

/** Os ataques que os aspectos da Besta pedem agora, com os números do cartão. */
export function ataquesDosAspectos(b) {
    const bio = b?.hab?.bio;
    const valor = attr => parseInt(b?.attrs?.[attr], 10) || 0;
    const venenoso = grauDoAspecto(bio, 'Venenoso');
    return Object.entries(ATAQUES_DE_ASPECTO).flatMap(([aspecto, base]) => {
        const grau = grauDoAspecto(bio, aspecto);
        if (!grau) return [];
        const cfg = { ...base, ...base.graus[grau - 2] };
        if (aspecto === 'Ferrão' && venenoso) cfg.dado = '2d8';
        // Garras: Lutar com Força ou Destreza
        const doAtaque = aspecto === 'Garras' ? Math.max(valor('FOR'), valor('DES')) : valor(cfg.attr);
        const attrDaPericia = cfg.pericia === 'Atirar' ? 'DES' : 'FOR';
        const acerto = DADO_DO_GRAU[b?.pericias?.[cfg.pericia] || 0] + comSinal(doAtaque + bonusPericiaBesta(b, cfg.pericia, attrDaPericia));
        return [{
            aspecto,
            acerto: acerto || '0',
            dano: cfg.dado + comSinal(cfg.fixo + (cfg.soma.length ? Math.max(...cfg.soma.map(valor)) : 0)),
            critico: `${cfg.ameaca}/×${cfg.multi}`,
            tipo: cfg.tipo,
            alcance: cfg.alcance,
            nota: [cfg.nota, notaDoVeneno(aspecto, venenoso)].filter(Boolean).join(' · '),
        }];
    });
}

/** Casos especiais automáticos: { defesa: [['Correndo', 24]], rd: [['mundano', 10], ['não mágico', '½']], desl: [['Voo', 6]] }. */
export function casosDaBesta(b) {
    const log = normalizarLog(b?.incrementos);
    const { defesa, rd } = derivadosBesta(b);
    const doPrefixo = (prefixo, valor) => argumentosEm(log, prefixo).map(arg => [arg, valor(somarIncrementos(log, `${prefixo}:${arg}`).flat)]);
    return {
        defesa: doPrefixo('def', v => defesa + v),
        rd: [
            ...Object.entries(rdPorTipoEm(log)).filter(([, v]) => v).map(([tipo, v]) => [tipo, rd + v]),
            ...doPrefixo('rd-metade', () => '½'),
        ],
        desl: doPrefixo('desl-modo', v => v),
    };
}

/** O que o Curioso muda no PT de um Aspecto de Treino. */
export function ajustePtTreino(b, treino) {
    const log = normalizarLog(b?.incrementos);
    return somarIncrementos(log, 'pt-treino:todos').flat + somarIncrementos(log, `pt-treino:${treino?.id}`).flat;
}

/** PT que um Aspecto de Treino gasta, com o Curioso; nunca abaixo de 0. */
export function custoTreino(b, treino) {
    return Math.max(0, (parseInt(treino?.custo, 10) || 0) + ajustePtTreino(b, treino));
}

/** "(-4 PM) Texto" com Apaixonado: { de: 4, para: 3 }. null se não custa PM ou nada muda; o mínimo é 1. */
export function custoDaHabilidade(b, desc) {
    const de = parseInt(String(desc || '').match(/^\s*\(-(\d+) PM\)/i)?.[1], 10) || 0;
    const para = Math.max(1, de + somarIncrementos(normalizarLog(b?.incrementos), 'custo-hab:todas').flat);
    return de && para < de ? { de, para } : null;
}

/** O que os aspectos põem no dano de um ataque: número somado e textos curtos. */
export function extrasDoAtaque(b, atk) {
    const log = normalizarLog(b?.incrementos);
    return {
        dano: somarIncrementos(log, 'dano:todos').flat + somarIncrementos(log, `dano-ataque:${atk?.id}`).flat,
        notas: argumentosEm(log, 'ataque-nota'),
    };
}
