// core/itens.js — O item do Inventário fora da tela: como sai do livro, como é salvo, como uma ficha antiga vira o
// formato novo e o que cada item soma na ficha. Quem guarda a lista é ui/inventory.js; quem desenha, ui/bolsa.js.
'use strict';

import { normalizar } from './utils.js';
import { formatarRolagem } from './rolagem.js';
import { somarDadosNaExpressao, TIPO_FLAT } from './incrementos.js';
import { PERICIAS, PREFIXO_ORIGEM_PODER } from './efeitos-passivos.js';
import { campo } from './melhorias.js';
import { iconeValido } from '../config/icones-poder.js';
import { ICONE_ITEM, CAMPOS_DO_LIVRO } from '../config/itens-livro.js';

export const RARIDADES = ['banal', 'comum', 'incomum', 'raro', 'epico', 'lendario', 'desconhecido'];
export const QUADROS_PADRAO = [
    { id: 'armas', nome: 'Armas', coluna: 0 }, { id: 'protecoes', nome: 'Proteções e roupas', coluna: 0 },
    { id: 'consumiveis', nome: 'Consumíveis', coluna: 1 }, { id: 'ferramentas', nome: 'Ferramentas', coluna: 1 },
];
const ESTADOS = { padrao: '', anular: 'anulado', comprado: 'comprado' };

const texto = v => String(v ?? '');
const inteiro = (v, padrao = 0) => Math.max(0, parseInt(v, 10) || padrao);
const raridade = r => (RARIDADES.includes(normalizar(r)) ? normalizar(r) : 'banal');
/** O número de um valor escrito: "+3 m" → 3, "−25%" → -25, "Magia +2" → 2. */
export const numero = v => parseFloat(texto(v).replace(/−/g, '-').replace(/(\d),(?=\d)/g, '$1.').match(/[+-]?\s*\d+(?:\.\d+)?/)?.[0].replace(/\s/g, '')) || 0;

export const pesoDoItem = i => i.peso * (i.qtd ?? 1);
/** Só armadura e vestimenta se vestem; o resto vale por estar na ficha. */
export const vestivel = i => normalizar(i.sub).match(/^(armadura|vestimenta)/)?.[1] || '';
const estaEmUso = i => !i.fora && (!vestivel(i) || Boolean(i.veste));

/** Categoria que move Combate, Defesa e Fontes. Vem do tipo escrito no item. */
export function categoriaDe(i) {
    const s = normalizar(i.sub);
    if (/^arma\b/.test(s)) return 'arma';
    if (/^(armadura|escudo|protecao)\b/.test(s)) return 'proteção';
    return /^fonte\b/.test(s) ? 'fonte' : 'básico';
}

// ── Do livro ────────────────────────────────────────────────────────────────

function tipoDoLivro({ nome, categoria, empunhadura }) {
    if (categoria === 'arma') return !empunhadura ? 'Arma' : empunhadura === 'Leve' ? 'Arma leve' : `Arma, ${empunhadura.toLowerCase()}`;
    if (categoria === 'proteção') return nome.startsWith('Escudo') ? 'Escudo' : 'Armadura';
    if (categoria === 'fonte') return 'Fonte';
    if (nome === 'Vestimenta') return 'Vestimenta';
    if (nome === 'Cetro') return 'Conjurador';
    if (/^(Poção|Frasco|Antídoto|Pó |Bomba|Munição|Flecha)/.test(nome)) return 'Consumível';
    return /^(Utensílio|Calçado|Capa|Mochilão|Lampião|Contra-temporal|Concha|Pedra|Escudo)/.test(nome) ? 'Acessório' : 'Ferramenta';
}

function quadroDoLivro(nome, categoria, sub) {
    if (categoria === 'arma') return 'armas';
    if (categoria === 'proteção' || /^(Vestimenta|Calçado|Capa|Mochilão|Escudo)/.test(nome)) return 'protecoes';
    return sub === 'Consumível' ? 'consumiveis' : 'ferramentas';
}

/** Registro de data/itens.json → item da ficha, ainda sem id. */
export function doLivro(m) {
    const extra = CAMPOS_DO_LIVRO[m.nome] || {}, sub = tipoDoLivro(m), categoria = m.categoria || 'básico';
    const campos = [
        ['Dano', m.dano && formatarRolagem(m.dano)], ['Crítico', m.ameaca && `${m.ameaca}/x${m.multiplicador}`], ['Alcance', m.alcance], ['Tipo', m.tipoDano],
        ['Defesa', m.defesa], ['RD', m.rd], ['Deslocamento', m.deslocamento ? `−${Math.round(m.deslocamento * 100)}%` : ''], ...(extra.campos || []),
    ].filter(([, v]) => v !== undefined && v !== '').map(([r, v]) => [r, texto(v)]);
    return {
        nome: m.nome, livro: m.nome, sub, icone: ICONE_ITEM[m.nome] || 'swap-bag', r: raridade(m.raridade), peso: inteiro(m.peso ?? 1), estado: '', txt: m.descricao || '',
        campos, g: quadroDoLivro(m.nome, categoria, sub), ...(extra.usos && { usos: [extra.usos, extra.usos] }), ...(extra.etq && { etq: extra.etq }),
    };
}

// ── Salvar e ler ────────────────────────────────────────────────────────────

const SO_DETALHES = ['sub', 'icone', 'g', 'campos', 'livro', 'usos', 'qtd', 'etq', 'mel', 'criados', 'img', 'foto', 'veste', 'fora'];

/** As chaves de sempre, mais `detalhes`: um texto, porque o Firestore não guarda lista dentro de lista. */
export function guardarItem(i) {
    return {
        id: i.id, nome: i.nome, quantidade: i.qtd ?? 1, pesoUnit: i.peso, raridade: i.r, estado: Object.keys(ESTADOS).find(k => ESTADOS[k] === i.estado) || 'padrao', categoria: categoriaDe(i), descricao: i.txt,
        // o que só a versão anterior da ficha lê
        valor1: i.antigo?.valor1 || '', valor2: i.antigo?.valor2 || '', itemSource: i.antigo?.itemSource || '', equipado: estaEmUso(i), escolha: periciasDe(campo(i, 'Perícia')?.[1])[0] || '',
        ...(i.curaExtra && { curaExtra: String(i.curaExtra) }), ...(i.dependeDe && { dependeDe: i.dependeDe }),
        detalhes: JSON.stringify(Object.fromEntries(SO_DETALHES.filter(k => i[k] !== undefined).map(k => [k, i[k]]))),
    };
}

/** `detalhes` chega de ficha compartilhada: só passa o que a tela sabe mostrar. */
function lerDetalhes(json) {
    const x = JSON.parse(json), lista = v => (Array.isArray(v) ? v : []), objeto = v => v && typeof v === 'object';
    return {
        sub: texto(x.sub), icone: iconeValido(x.icone) ? x.icone : 'swap-bag', g: texto(x.g), livro: texto(x.livro),
        campos: lista(x.campos).filter(Array.isArray).map(([r, v]) => [texto(r), texto(v)]),
        ...(lista(x.mel).length && { mel: lista(x.mel).filter(objeto).map(m => ({ n: texto(m.n), t: texto(m.t), ...(iconeValido(m.ic) && { ic: m.ic }), ...(Array.isArray(m.fez) && { fez: m.fez.filter(Array.isArray) }) })) }),
        ...(lista(x.criados).length && { criados: lista(x.criados).map(texto) }),
        ...(x.usos?.length === 2 && { usos: x.usos.map(v => Math.min(99, inteiro(v))) }), ...(x.qtd !== undefined && { qtd: inteiro(x.qtd, 1) }), ...(x.etq && { etq: texto(x.etq) }),
        ...(/^https?:\/\//i.test(x.img) && { img: x.img, ...(objeto(x.foto) && { foto: x.foto }) }), ...(x.veste && { veste: 1 }), ...(x.fora && { fora: 1 }),
    };
}

/**
 * Item salvo → item da ficha. Sem `detalhes`, ele é de antes da bolsa e é convertido sem mudar nenhum número da ficha:
 * a proteção entra com o que somava (`protecoes`, os efeitos salvos por id) e o que não estava equipado fica fora da conta.
 */
export function lerItem(d, { livro = [], protecoes } = {}) {
    const base = {
        id: texto(d.id), nome: texto(d.nome), r: raridade(d.raridade), estado: ESTADOS[d.estado] || '', peso: inteiro(d.pesoUnit), txt: texto(d.descricao),
        antigo: { valor1: texto(d.valor1), valor2: texto(d.valor2), itemSource: texto(d.itemSource) },
        ...(d.curaExtra && { curaExtra: Number(d.curaExtra) || 0 }), ...(d.dependeDe && { dependeDe: texto(d.dependeDe) }),
    };
    if (d.detalhes) try { return { ...base, ...lerDetalhes(d.detalhes) }; } catch { /* texto quebrado: vale a conversão das chaves de sempre */ }
    return converterAntigo(d, base, livro, protecoes);
}

const SEM_LIVRO = { 'arma': ['Arma', 'broadsword', 'armas'], 'proteção': ['Proteção', 'round-shield', 'protecoes'], 'fonte': ['Fonte', 'crystal-ball', 'ferramentas'], 'básico': ['', 'swap-bag', 'ferramentas'] };
const por = (i, rotulo, valor) => { const c = campo(i, rotulo); if (c) c[1] = valor; else i.campos.push([rotulo, valor]); };

function converterAntigo(d, i, livro, protecoes) {
    let fonte = {};
    try { fonte = JSON.parse(d.itemSource || '{}') || {}; } catch { /* sem origem */ }
    const achar = nome => nome && livro.find(m => normalizar(m.nome) === normalizar(nome));
    const origem = achar(fonte.nome) || achar(d.nome) || (fonte.nome ? fonte : null), modelo = origem && doLivro(origem);
    const categoria = SEM_LIVRO[d.categoria] ? d.categoria : modelo ? categoriaDe(modelo) : 'básico';
    if (modelo && categoriaDe(modelo) === categoria) {
        const { sub, icone, g, campos, livro: nomeNoLivro, usos, etq } = modelo;
        Object.assign(i, { sub, icone, g, campos, livro: nomeNoLivro, ...(usos && { usos }), ...(etq && { etq }) });
    } else {
        const [sub, icone, g] = SEM_LIVRO[categoria];
        Object.assign(i, { sub: categoria === 'proteção' ? d.nome?.match(/armadura|escudo/i)?.[0].toLowerCase().replace(/^./, l => l.toUpperCase()) || sub : sub, icone, g, campos: [], livro: '' });
    }
    if (Number(d.quantidade) > 1) i.qtd = inteiro(d.quantidade);

    if (categoria === 'proteção') {
        const p = protecoes?.[d.id];
        if (p) {
            por(i, 'Defesa', texto(p.defesa || 0));
            por(i, 'RD', texto(p.rd || 0));
            if (p.deslocPct || campo(i, 'Deslocamento')) por(i, 'Deslocamento', `−${Math.round((p.deslocPct || 0) * 100)}%`);
        }
        if (vestivel(i)) i.veste = p ? 1 : 0; else if (!p) i.fora = 1;
    } else {
        if (d.escolha && campo(i, 'Perícia')) por(i, 'Perícia', `${d.escolha} +2`);
        if (vestivel(i)) i.veste = d.equipado ? 1 : 0;
        else if (!d.equipado && temBonus(i)) i.fora = 1;
    }
    if (i.curaExtra && campo(i, 'Cura')) por(i, 'Cura', somarDadosNaExpressao(campo(i, 'Cura')[1], i.curaExtra));

    // Valor 1 e Valor 2 escritos à mão: dado de arma vira o Dano; o resto vai para o fim da descrição
    [d.valor1, d.valor2].forEach((v, k) => {
        const chave = `valor${k + 1}`;
        if (!v || v === fonte[chave] || v === origem?.[chave] || (i.curaExtra && k === 0)) return;
        if (categoria === 'arma' && /^\s*\d*d\d+/i.test(v)) por(i, 'Dano', formatarRolagem(v));
        else i.txt += `${i.txt ? '\n' : ''}Valor ${k + 1}: ${v}`;
    });
    return i;
}

// ── O que o item faz na ficha ───────────────────────────────────────────────

/** Números que o cartão de ataque da arma recebe. */
export function ataqueDe(i) {
    const v = r => campo(i, r)?.[1] || '', [, ameaca = '', multiplicador = ''] = v('Crítico').match(/(\d+)?\s*(?:\/?\s*x\s*([\d.,]+))?/i) || [];
    return { nome: i.nome || 'Ataque', dano: v('Dano'), ameaca, multiplicador: multiplicador.replace(',', '.'), alcance: v('Alcance'), tipoDano: v('Tipo'), empunhadura: /\bleve\b/i.test(i.sub) ? 'Leve' : i.sub };
}

/** Defesa, RD e deslocamento da armadura vestida e do escudo; null se este item não protege agora. */
export function protecaoDe(i) {
    if (categoriaDe(i) !== 'proteção' || !estaEmUso(i)) return null;
    const desl = campo(i, 'Deslocamento')?.[1];
    return { defesa: numero(campo(i, 'Defesa')?.[1]), rd: numero(campo(i, 'RD')?.[1]), deslocPct: /%/.test(desl) ? Math.abs(numero(desl)) / 100 : 0 };
}

/** Perícias citadas no valor de um campo. O livro não dá bônus de item a Lutar nem a Atirar. */
export const PERICIAS_DE_ITEM = PERICIAS.map(([n]) => n).filter(n => n !== 'Lutar' && n !== 'Atirar');
function periciasDe(valor) {
    const palavras = normalizar(valor).split(/[^a-z]+/);
    return PERICIAS_DE_ITEM.filter(n => palavras.includes(normalizar(n)));
}

const CAMPO_DO_ROTULO = { 'inventario': 'inv', 'deslocamento': 'desl', 'defesa': 'def', 'rd': 'rd', 'rd magica': 'rd:mágico', 'reacao complexa': 'acao-reacao' };

/** [campo do log, valor] de cada bônus escrito no item. Armadura e escudo somam Defesa, RD e deslocamento por `protecaoDe`. */
function bonusDoItem(i) {
    if (/^(consumivel|municao)/.test(normalizar(i.sub))) return []; // vale quando usado, não por estar na bolsa
    const protecao = categoriaDe(i) === 'proteção';
    return i.campos.flatMap(([rotulo, valor]) => {
        const r = normalizar(rotulo), n = numero(valor), c = CAMPO_DO_ROTULO[r];
        if (!n) return [];
        if (/\bpericia\b/.test(r)) return periciasDe(valor).map(p => [`pericia:${p}`, n]);
        return c && !(protecao && ['def', 'rd', 'desl'].includes(c)) && !/%/.test(valor) ? [[c, n]] : [];
    });
}
/** Se o item tem bônus que soma sozinho, contando a perícia ainda por escolher. */
export const temBonus = i => bonusDoItem(i).length > 0 || i.campos.some(([r, v]) => /\bpericia\b/.test(normalizar(r)) && numero(v));

/**
 * Linhas do log de incrementos que os itens em uso pedem agora.
 * O mesmo bônus de dois itens iguais do livro conta uma vez (o maior); perícias somam por item, com até duas vestimentas;
 * o Escudo de Pulso não acumula com escudo convencional.
 */
export function efeitosDosItens(itens) {
    const escudo = itens.some(i => protecaoDe(i) && normalizar(i.sub).startsWith('escudo'));
    const linhas = new Map();
    let roupas = 0;
    for (const i of itens) {
        if (!estaEmUso(i) || (vestivel(i) === 'vestimenta' && ++roupas > 2)) continue;
        const nome = normalizar(i.livro || i.nome) || i.id, somas = new Map();
        bonusDoItem(i).forEach(([c, v]) => somas.set(c, (somas.get(c) || 0) + v));
        somas.forEach((valor, c) => {
            if (!valor || (c === 'def' && escudo && nome === 'escudo de pulso')) return;
            const grupo = c.startsWith('pericia:') ? `${i.id}|${c}` : `${nome}|${c}`;
            if (linhas.get(grupo)?.valor >= valor) return;
            // `porNivel` marca a linha como refeita sozinha quando o item muda
            linhas.set(grupo, { id: `poder_item_${i.id}_${(i.livro ? nome : 'item').replace(/ /g, '-')}_${c}`, campo: c, tipo: TIPO_FLAT, valor, porNivel: valor, origem: `${PREFIXO_ORIGEM_PODER}${i.nome || 'Item'}` });
        });
    }
    return [...linhas.values()];
}

/** Treino da Armadura e afins: armadura vestida, ou coisa com "armadura" no nome que não se veste. */
export const temArmadura = itens => itens.some(i => /\barmadura\b/.test(normalizar(`${i.nome} ${i.sub}`)) && estaEmUso(i));

// "Recupera 2d8+3 PV", "recuperando 1d8+3 PV": o dado, na mesma frase, entre o verbo de cura e os PV
const DADO_DE_CURA = /\b((?:recuper|regener)\p{L}*|cur(?:a|ar|ando|e|em)\b)([^.]*?)(\d*d\d+)(?=[^.]*\b(?:PV|pontos de vida)\b)/iu;

/** Aplicação Correta: deixa `extra` dados somados na cura do item, no texto e no campo. Devolve se mudou. */
export function ajustarCura(i, extra) {
    const alvo = DADO_DE_CURA.test(i.txt) ? extra : 0, diferenca = alvo - (i.curaExtra || 0);
    if (!diferenca) return false;
    i.txt = i.txt.replace(DADO_DE_CURA, (_, verbo, meio, dado) => verbo + meio + somarDadosNaExpressao(dado, diferenca));
    const c = campo(i, 'Cura');
    if (c) c[1] = somarDadosNaExpressao(c[1], diferenca);
    if (alvo) i.curaExtra = alvo; else delete i.curaExtra;
    return true;
}

/** Quadros salvos, sempre com pelo menos os do padrão que algum item usa. */
export function lerQuadros(salvos) {
    const lidos = (Array.isArray(salvos) ? salvos : []).filter(q => q?.id).map(q => ({ id: texto(q.id), nome: texto(q.nome), coluna: q.coluna ? 1 : 0 }));
    return lidos.length ? lidos : structuredClone(QUADROS_PADRAO);
}
