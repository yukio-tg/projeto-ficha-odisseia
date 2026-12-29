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

/** Linhas da Magia Favorita: cada multiplicador soma o benefício dele aos anteriores. `livro`: o nome no livro, se o jogador trocou. */
export function linhasDaFavorita({ nome, livro = nome, la, custo }, vezes) {
    const beneficio = beneficioFavorita(livro);
    if (!beneficio || !MULTIPLICADORES_LA.includes(vezes)) return [];
    const linhas = [{ campo: `magia-la:${nome}`, valor: la * (vezes - 1) }];
    if (beneficio === 'teste') linhas.push({ campo: `magia-teste:${nome}`, valor: 3 });
    else linhas.push({ campo: `magia-dado:${nome}`, tipo: 'dado', valor: beneficio === 'cura' ? 1 : 2 });
    if (vezes >= 3) linhas.push({ campo: `magia-alcance:${nome}`, valor: 1 });
    if (vezes >= 4) linhas.push({ campo: `magia-custo:${nome}`, valor: -Math.floor(custo / 2) });
    if (vezes >= 5) linhas.push({ campo: `magia-execucao:${nome}`, valor: 1 });
    return linhas;
}

// "2d6+3 pontos de dano", "12d10 pontos de dano", "o dano aumenta para 2d10", "3d8 de Fogo" e "recupera 2d8+3 PV".
// "Aumenta em +2d6 de Fogo" e "perde 2d8 PV" não são o dano nem a cura da magia.
const TIPOS_DE_DANO = 'Fogo|Água|Terra|Vento|Corte|Impacto|Perfuração|Trevas|Radiante|Veneno';
const ROLAGEM_NO_TEXTO = new RegExp(String.raw`(\bdano aumenta para )?(\d*d\d+)(?:\s*\+\s*(\d+))?(?:(\s+(?:pontos?\s+)?de\s+dano|(?<!\+\d*d\d+)\s+de\s+(?:${TIPOS_DE_DANO})(?![\wÀ-ú]))|((?<!\bperde\s+\d*d\d+(?:\s*\+\s*\d+)?)\s+(?:PV|pontos?\s+de\s+vida))|(?![\wÀ-ú]))`, 'gi');
// "+5 em testes de Perspicácia", "+10 em todos os testes", "+5 em todo o tipo de teste"
const TESTE_NO_TEXTO = /\+(\d+)(?=\s+em\s+(?:todos\s+os\s+|todo\s+o\s+tipo\s+de\s+)?testes?(?![\wÀ-ú]))/gi;

/** O texto rola dano? Cura? Decide quais poderes cabem na magia. */
export function rolagensDoTexto(texto) {
    const achadas = [...String(texto || '').matchAll(ROLAGEM_NO_TEXTO)];
    return { dano: achadas.some(m => m[1] || m[4]), cura: achadas.some(m => m[5]) };
}

/** A magia pede um teste contra a DT de quem conjura? Na Feromancia nunca: quem testa é o conjurador (livro, "Produto-caos"). */
export function pedeResistencia(tipo, resistencia, texto) {
    return tipo !== 'feromancia' && Boolean(resistencia || /\bDT\b|direito (a|à) um teste|\bresistir\b|(anula|reduz à metade)/i.test(texto));
}

// "Aumenta o dano do disparo em +1d6", "O dano aumenta para 5d8+14", "aumenta a recuperação em +1d8+3", "reduz o dano em -(1d8+10)"
const VALOR = String.raw`([+−-]?\(?(?:\d*d\d*|\d+)(?:\s*\+\s*\d+)?|um valor equivalente à sua Sabedoria)`;
const DE_QUEM = String.raw`(?:\s+base)?(?:\s+d[oa]\s+[\wÀ-ú]+)?`;
const MUDANCA_DO_APRIMORAMENTO = new RegExp([
    String.raw`\b(?:aument|reduz)[\wÀ-ú]*\s+[oa]\s+(cura/dano|dano|cura|recuperação|vida recuperada)${DE_QUEM}\s+(em|para)\s+${VALOR}`,
    String.raw`\b(dano)${DE_QUEM}\s+aumenta(?:do)?\s+(em|para)\s+${VALOR}`,
    String.raw`\bpassa a (recuperar)\s+()(\+\d*d\d+(?:\s*\+\s*\d+)?)`,
].join('|'), 'gi');

/**
 * O que os aprimoramentos marcados fazem com o dano e a cura do texto: { dano, cura }, cada um { extras: [[quantos, faces]], fixo, vira }.
 * `faces` vazio é "+1d", o dado da própria magia; `vira` é a rolagem que toma o lugar da escrita.
 * Só dano e cura escritos como aumento; o que troca o efeito inteiro está em config/trocas-magia.js.
 */
export function mudancasDosAprimoramentos(textos, sab) {
    const mudancas = { dano: { extras: [], fixo: 0, vira: '' }, cura: { extras: [], fixo: 0, vira: '' } };
    textos.forEach(texto => [...String(texto || '').matchAll(MUDANCA_DO_APRIMORAMENTO)].forEach(m => {
        const [oQue, modo, valor] = m.slice(1).filter(v => v !== undefined);
        const alvos = ['dano', 'cura'].filter(a => oQue.toLowerCase().includes(a) || (a === 'cura' && /recupera/i.test(oQue)));
        if (modo.toLowerCase() === 'para') {
            if (/^\d/.test(valor)) alvos.forEach(a => { mudancas[a].vira = valor; });
            return;
        }
        const sinal = /^[−-]/.test(valor) ? -1 : 1;
        const [, n, faces, fixo] = valor.match(/(?:(\d*)d(\d*))?(?:\+?\s*(\d+))?\)?$/i);
        alvos.forEach(a => {
            if (n !== undefined) mudancas[a].extras.push([sinal * (Number(n) || 1), faces]);
            mudancas[a].fixo += /sabedoria/i.test(valor) ? sab : sinal * (Number(fixo) || 0);
        });
    }));
    return mudancas;
}

/** Texto da magia com dano, cura e bônus em teste já somados, em negrito. `dano` e `cura`: { dados, fixo, extras, vira }. O texto salvo não muda. */
export function somarNoTextoDaMagia(texto, { dano, cura, teste = 0 }) {
    const comSinal = (n, resto = '') => ` ${n > 0 ? '+' : '−'} ${Math.abs(n)}${resto}`;
    // dano sem dado, como os 50 da Boca do Vulcão, só muda quando o aprimoramento dá outro número
    const base = /^\d+$/.test(dano.vira || '') ? String(texto || '').replace(/(?<![\wÀ-ú])\d+(?=\s+de\s+dano(?![\wÀ-ú]))/i, `**${dano.vira}**`) : String(texto || '');
    const somado = base.replace(ROLAGEM_NO_TEXTO, (tudo, aumenta = '', dados, fixo, deDano, deCura) => {
        const bonus = aumenta || deDano ? dano : deCura ? cura : null;
        if (!bonus?.dados && !bonus?.fixo && !bonus?.extras?.length && !bonus?.vira) return tudo;
        if (bonus.vira) [dados, fixo] = /d/i.test(bonus.vira) ? bonus.vira.split('+') : ['', bonus.vira];
        const faces = dados.trim().split(/d/i)[1];
        let mais = bonus.dados || 0, outros = '';
        (bonus.extras || []).forEach(([n, f]) => { if (!f || f === faces) mais += n; else outros += comSinal(n, `d${f}`); });
        const soma = (Number(fixo) || 0) + (bonus.fixo || 0);
        const final = somarDadosNaExpressao(`${dados.trim()}${outros}${soma ? (dados ? comSinal(soma) : soma) : ''}`, mais);
        return `${aumenta}**${final}**${deDano || deCura || ''}`;
    });
    return teste ? somado.replace(TESTE_NO_TEXTO, (_, n) => `**+${Number(n) + teste}**`) : somado;
}

const PASSOS_EXECUCAO = ['complexa', 'protagonista', 'coesão', 'reação complexa', 'livre'];

/** Execução tantos passos mais rápida; vazio se já é a mais rápida ou não está na escada do livro (Reação Simples). */
export function execucaoMaisRapida(texto, passos) {
    const atual = PASSOS_EXECUCAO.findIndex(p => chaveNome(p) === chaveNome(texto).replace(/^acao (de )?/, ''));
    const nova = Math.min(atual + passos, PASSOS_EXECUCAO.length - 1);
    return atual < 0 || nova === atual ? '' : PASSOS_EXECUCAO[nova];
}

const ALCANCES_DOBRADOS = { curto: 'médio', medio: 'longo', longo: '72 m', extremo: '180 m' };

/** Dobro do alcance, pelo nome quando há um com essa distância e em metros no resto; vazio para toque e pessoal, que não têm distância. */
export function alcanceDobrado(texto) {
    const metros = String(texto || '').match(/^\s*(\d+(?:[.,]\d+)?)\s*m\s*$/i);
    if (metros) return `${String(parseFloat(metros[1].replace(',', '.')) * 2).replace('.', ',')} m`;
    return ALCANCES_DOBRADOS[chaveNome(texto)] || '';
}

const PASSOS_ALCANCE = ['curto', 'médio', 'longo', 'extremo'];

/** Alcance um passo maior; vazio para toque, pessoal, metros e o maior de todos. */
export function alcanceMaior(texto) {
    const atual = PASSOS_ALCANCE.findIndex(p => chaveNome(p) === chaveNome(texto));
    return atual < 0 ? '' : PASSOS_ALCANCE[atual + 1] || '';
}

// ── Poderes usados ao conjurar ──────────────────────────────────────────────

const rola = m => m.dano || m.cura;
const feromancia = m => m.tipo === 'feromancia';
const teurgia = m => m.tipo === 'teurgia';
const deProtagonista = m => /protagonista/i.test(m.execucao);

/**
 * Poderes que o jogador marca no cartão da magia, como um aprimoramento. `cabe` recebe a magia: { tipo, dano, cura,
 * resistencia, execucao, alcance, duracao }. O resto é o que muda nela; número que depende da ficha é função de
 * { nivel, sab }. `pontos`: o jogador escolhe quantos, até o que a função devolve, e `dano` e `cura` valem por ponto.
 */
export const PODERES_DA_CONJURACAO = [
    { nome: 'Magia Intensa', custo: '+5 PM', texto: 'O dano ou a cura aumenta em +1d.', cabe: rola, dadoDano: 1, dadoCura: 1 },
    { nome: 'Aumento Mágico Inatural', custo: '+6 PM', texto: 'O dano ou a cura aumenta em +1d.', cabe: rola, dadoDano: 1, dadoCura: 1 },
    { nome: 'Força Sobrenatural', custo: '+3 PM', texto: 'A DT aumenta em +2.', cabe: m => m.resistencia, dt: 2 },
    { nome: 'Magia Parabólica', custo: '+5 PM', texto: 'O alcance aumenta em 1 passo.', cabe: m => alcanceMaior(m.alcance), passoDeAlcance: true },
    { nome: 'Magia Estendida', custo: '+10 PM', texto: 'A magia dura uma rodada a mais; se é instantânea, o efeito se repete na próxima rodada.', cabe: () => true },
    { nome: 'Em 2 Décimos de Segundo', custo: '+12 PM', texto: 'Uma vez por rodada, conjura como ação livre.', cabe: deProtagonista, execucao: 'livre' },
    { nome: 'Overclock', custo: '+2 PM', texto: 'Uma vez por cena, usa um aprimoramento de outra magia parecida. O custo dele não está somado aqui.', cabe: () => true },
    { nome: 'Esconder Magia', custo: '+2 PM', texto: 'Conjura sem chamar a atenção, mesmo sem mãos ou voz.', cabe: () => true },
    { nome: 'Munição Mágica', custo: '+2 PM', texto: 'A magia vai num disparo: vale se o ataque acertar, no alcance da arma e sem teste de resistência.', cabe: m => m.dano && /^instant/i.test(m.duracao) },
    { nome: 'Magia Bruta', custo: '+5 PM', texto: 'O dano aumenta em +2d, com desvantagem no teste de produto-caos.', cabe: m => feromancia(m) && m.dano, dadoDano: 2 },
    { nome: 'Aposta Alta', texto: 'Cada ponto a mais na DT aumenta o dano ou a cura em +3.', cabe: m => feromancia(m) && rola(m), pontos: f => f.sab, dano: 3, cura: 3 },
    { nome: 'Esforço Feromântico', custo: '+2 PM', texto: 'Vantagem no teste de produto-caos.', cabe: feromancia },
    { nome: 'Produto-ordem', custo: '+4 PM', texto: 'Uma vez por cena, rola de novo o teste de produto-caos.', cabe: feromancia },
    { nome: 'Absorver Mana', custo: '+3 PM', texto: 'Recupera em PM um terço do dano que o alvo sofrer.', cabe: m => feromancia(m) && m.dano },
    { nome: 'Expansão de Domínio', custo: '+12 PM', texto: 'O alcance passa de toque para médio.', cabe: m => feromancia(m) && /^(toque)?$/i.test(m.alcance), alcance: 'médio' },
    { nome: 'Conjuração Marcial', custo: '+3 PM', texto: 'Uma vez por rodada, conjura junto de um ataque corpo a corpo, no mesmo alvo.', cabe: feromancia },
    { nome: 'Multiplicidade de Almas', custo: '+8 PM', texto: 'Uma vez por rodada, conjura como ação livre.', cabe: feromancia, execucao: 'livre' },
    { nome: 'Expurgar O Mal', custo: '+4 PM', texto: 'O dano aumenta em +1d.', cabe: m => teurgia(m) && m.dano, dadoDano: 1 },
    { nome: 'Expurgar Males', custo: '+4 PM', texto: 'A cura aumenta em +1d.', cabe: m => teurgia(m) && m.cura, dadoCura: 1 },
    { nome: 'Expurgo Final', custo: '+6 PM', texto: 'O dano aumenta em +1d mais a sua Sabedoria.', cabe: m => teurgia(m) && m.dano, dadoDano: 1, dano: f => f.sab },
    { nome: 'Abolir Heresia', texto: 'Contra quem segue outra Deusa, o dano aumenta no valor do seu nível.', cabe: m => teurgia(m) && m.dano, dano: f => f.nivel },
];

/** Os poderes de `nomes` que cabem na magia, na ordem da lista. Os de pontos saem se a ficha não tem nenhum para gastar. */
export function poderesDaConjuracao(nomes, magia, ficha) {
    const tem = new Set([...nomes].map(chaveNome));
    return PODERES_DA_CONJURACAO.filter(p => tem.has(chaveNome(p.nome)) && p.cabe(magia) && (!p.pontos || p.pontos(ficha) > 0));
}

/** Soma do que os poderes marcados mudam. `usados`: [{ nome, pontos }]. */
export function somaDaConjuracao(usados, ficha) {
    const soma = { dadoDano: 0, dadoCura: 0, dano: 0, cura: 0, dt: 0, pontos: 0, passoDeAlcance: false, alcance: '', execucao: '' };
    usados.forEach(({ nome, pontos = 0 }) => {
        const p = PODERES_DA_CONJURACAO.find(x => x.nome === nome);
        if (!p) return;
        const vezes = p.pontos ? Math.min(Math.max(0, pontos), p.pontos(ficha)) : 1;
        const valor = v => (typeof v === 'function' ? v(ficha) : v || 0) * vezes;
        ['dadoDano', 'dadoCura', 'dano', 'cura', 'dt'].forEach(c => { soma[c] += valor(p[c]); });
        if (p.pontos) soma.pontos += vezes;
        ['passoDeAlcance', 'alcance', 'execucao'].forEach(c => { soma[c] = p[c] || soma[c]; });
    });
    return soma;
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
