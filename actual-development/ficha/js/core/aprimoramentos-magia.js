// O que os aprimoramentos marcados mudam no cartão da magia: os campos do topo, o texto e a conta de dano e cura.
'use strict';

import { TROCAS_DOS_APRIMORAMENTOS } from '../config/trocas-magia.js';
import { mudancasDosAprimoramentos } from './magias-poderes.js';

const SEM_LIMITE = 99;

/** Quantas vezes o aprimoramento pode ser pego na mesma conjuração. O livro diz no texto dele; sem dizer, é uma. */
export function vezesPermitidas(texto, grau) {
    const m = String(texto || '').match(/pode ser (?:pego|feito)\s+(?:(uma quantidade de vezes igual aos Graus)|(?:até\s+)?(\d+)\s*(?:x|vezes)|(quantas vezes|mais de uma vez|várias vezes))/i);
    if (!m) return 1;
    return m[1] ? grau : Number(m[2]) || SEM_LIMITE;
}

// "Muda o alcance para toque e o alvo para 1 pessoa", "Execução torna-se Coesão", "O alvo é 1 ser ou objeto"
const MUDA = String.raw`\s+(?:da\s+magia\s+)?(?:(?:muda|aumenta|passa)\s+)?(?:torna-se|se\s+torna|para(?:\s+[ao])?|a(?:\s+ser)?(?:\s+o)?|é)\s+["“']?`;
const MUDA_OU_NADA = String.raw`(?:${MUDA}|\s+)`; // "torna a Execução Coesão", "e a duração instantânea"
const campo = (nome, liga, valor) => new RegExp(String.raw`(?<![\wÀ-ú])${nome}${liga}(${valor})(?![\wÀ-ú])`, 'i');
const EXECUCAO = String.raw`(?:ação\s+(?:de\s+)?)?(?:livre|coesão|protagonista|complexa|reação\s+simples|reação\s+complexa|duas\s+rodadas)`;
const FRASES = {
    execucao: [campo('execução', MUDA_OU_NADA, EXECUCAO), new RegExp(String.raw`(?<![\wÀ-ú])conjura(?:da|\s+[ao]\s+[^.,]{1,30}?)\s+como\s+(${EXECUCAO})(?![\wÀ-ú])`, 'i')],
    alcance: [campo('alcance', MUDA, String.raw`toque|pessoal|curto|médio|longo|extremo|\d+(?:[.,]\d+)?\s?m(?!\s+de\s+raio)`)],
    alvo: [campo('alvos?', MUDA, String.raw`você|objeto|(?:seres|armas)\s+à\s+sua\s+escolha|(?:até\s+)?\d+\s+(?:ser\s+ou\s+objeto|seres|ser|pessoa|objetos)`)],
    duracao: [campo('duração', MUDA_OU_NADA, String.raw`instantânea|indefinida|cena|1\s+dia|sustentada(?:\s+\([^)]*\)|\s+\d+\s+(?:PM|FE|FÉ))?`)],
};
const AREA = /(?<![\wÀ-ú])área(?:\s+d[oa]\s+[\wÀ-ú]+)?\s+(?:para|de|em)\s+(\+?)(\d+(?:[.,]\d+)?)\s?m(?![\wÀ-ú])/i;

/** Os campos que a frase do aprimoramento muda. `escritos`: o que o cartão mostra antes dele. */
function camposDaFrase(texto, escritos) {
    const mudam = {};
    for (const [nome, frases] of Object.entries(FRASES)) {
        const valor = frases.map(f => texto.match(f)?.[1]).find(Boolean);
        if (valor) mudam[nome] = valor.toLowerCase().replace(/^ação\s+(de\s+)?/, '').replace(/(\d+) (pm|f[eé])$/, (_, n, un) => `(${n} ${un.toUpperCase()})`).replace(/\((.*)\)/, t => t.toUpperCase());
    }
    const [, mais, metros] = texto.match(AREA) || [];
    if (metros) {
        const escrita = escritos.area || '', numero = /\d+(?:[.,]\d+)?/;
        mudam.area = numero.test(escrita) ? escrita.replace(numero, n => (mais ? Number(n) + Number(metros) : metros)) : `${metros}m de raio`;
    }
    return mudam;
}

const trocaDe = texto => TROCAS_DOS_APRIMORAMENTOS.find(([inicio]) => texto.startsWith(inicio))?.[1] || {};

/** "**Lança-chamas:** ..." é um efeito a mais: entra como tópico no fim da lista de efeitos. */
const EFEITO_COM_NOME = /^\*\*[^*]+:\*\*/;

/**
 * A magia com os aprimoramentos marcados. `marcados`: [{ texto, vezes }], na ordem do cartão. `campos` e `textos` são os escritos
 * nela; `textos` tem `efeito` e, na Feromancia, `sucesso` e `fracasso`.
 * Devolve { campos (só os que mudam), textos, dano, cura, dt }.
 */
export function aplicarAprimoramentos(marcados, { campos, textos }, sab) {
    const usados = marcados.map(m => ({ ...m, troca: trocaDe(m.texto) }));
    const novos = { ...textos }, mudam = {};
    // primeiro o que troca o texto inteiro, depois os efeitos a mais, e só então os trechos, que podem estar em qualquer um deles
    usados.forEach(({ texto, troca }) => ['efeito', 'sucesso'].forEach(parte => {
        const novo = troca[parte];
        if (novo) novos[parte] = novo === true ? texto : typeof novo === 'function' ? novo(texto) : novo;
    }));
    usados.forEach(({ texto }) => { if (EFEITO_COM_NOME.test(texto)) novos.efeito += `\n- ${texto}`; });
    usados.forEach(({ texto, vezes, troca }) => {
        const trocas = typeof troca.trocas === 'function' ? troca.trocas(vezes) : troca.trocas || [];
        Object.keys(novos).forEach(parte => trocas.forEach(([de, para]) => { novos[parte] = (novos[parte] || '').replace(de, para); }));
        const antes = { ...campos, ...mudam };
        Object.entries(troca.campos || camposDaFrase(texto, antes)).forEach(([nome, valor]) => { mudam[nome] = typeof valor === 'function' ? valor(antes[nome] || '') : valor; });
    });
    const frases = usados.flatMap(({ texto, vezes, troca }) => Array(vezes).fill(troca.conta ?? texto));
    const dt = frases.reduce((soma, f) => soma + Number(f.match(/\bDT da magia aumenta em \+(\d+)/i)?.[1] || 0), 0);
    return { campos: mudam, textos: novos, ...mudancasDosAprimoramentos(frases, sab), dt };
}
