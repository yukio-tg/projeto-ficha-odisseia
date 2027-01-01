// ui/inventory.js — Os itens da ficha: a lista, os limites de raridade, o peso e o que cada item move em outras abas.
// O formato e as contas de um item estão em core/itens.js; o desenho, em ui/bolsa.js, que ouve `itens:mudou`.
'use strict';

import { normalizar } from '../core/utils.js';
import { createDataLoader } from '../core/data-loader.js';
import { notifyFichaChanged } from '../core/dom-helpers.js';
import { isHydrating } from '../core/state.js';
import { getNivel } from '../core/radar-service.js';
import { getItensSemRaridade, getItensRaridadeMenor, getEfeitoAtivo, getPesoExtra, getDadosCuraItem } from '../core/incrementos.js';
import { raridadesDeSucata } from '../core/efeitos-passivos.js';
import { RARIDADES, doLivro, lerItem, guardarItem, lerQuadros, categoriaDe, pesoDoItem, protecaoDe, ataqueDe, ajustarCura } from '../core/itens.js';
import { onItemAdded, onItemRemoved, onItemCategoryChanged, onFonteRaridadeChanged, onFonteNomeChanged, definirProtecao, atualizarAtaqueDaArma, getFontes, setFonteDeusa } from '../core/item-effects.js';
import { offerUndo, showCatalogWarning } from './escrita-ui.js';

const itensLoader = createDataLoader('/ficha/data/itens.json', 'Inventário', 'itens', {
    onError() {
        showCatalogWarning('tab-inventario', 'Não foi possível carregar o catálogo de itens. A busca do livro não está disponível.');
    },
});

/** Limite de comum a lendário em cada hierarquia. Banal não tem limite. */
export const LIMITES = {
    pobre: [2, 0, 0, 0, 0], trabalhador: [2, 1, 0, 0, 0], vendedor: [3, 2, 0, 0, 0], burgues: [3, 2, 1, 0, 0],
    barao: [3, 3, 2, 1, 0], duque: [4, 3, 3, 2, 1], herdeiro: [4, 4, 4, 3, 2], imperador: [5, 5, 4, 3, 3],
};
const ORDEM = RARIDADES.slice(0, 6);

let itens = [], quadros = lerQuadros(), sequencia = 0;
const vistos = new Map(); // id → o que Combate, Defesa e Fontes já sabem do item

export const getItens = () => itens;
export const getQuadros = () => quadros;
export const getItensCatalogo = () => itensLoader.getData();
export const novoIdDeItem = () => `item_${Date.now()}_${sequencia++}`;

const campoDaFicha = nome => document.querySelector(`[data-field="${nome}"]`);
export function getHierarquia() {
    const valor = campoDaFicha('hierarquia')?.value;
    return LIMITES[valor] ? valor : 'pobre';
}

// ── Limite de raridade ──────────────────────────────────────────────────────
const conta = i => !i.estado;

/** Itens que o Item de Sucata pode escolher no nível atual. */
export function itensParaSucata() {
    const raridades = raridadesDeSucata(getNivel());
    return itens.filter(i => i.nome.trim() && conta(i) && raridades.includes(i.r));
}

/** Armas que o Contrabando pode escolher: Banal não tem raridade menor. */
export function armasComRaridade() {
    return itens.filter(i => i.nome.trim() && categoriaDe(i) === 'arma' && ORDEM.indexOf(i.r) > 0);
}

/** Raridade para o limite: a arma do Contrabando conta com uma a menos. */
export function raridadeQueConta(i) {
    const [arma] = getItensRaridadeMenor();
    return arma && armasComRaridade().find(a => a.nome.trim() === arma) === i ? ORDEM[ORDEM.indexOf(i.r) - 1] : i.r;
}

/** Itens que um poder tira do limite, com o nome do poder. O estado escolhido pelo jogador não muda. */
function itensSemRaridade() {
    const nomes = new Set(getItensSemRaridade());
    const fora = new Map(itensParaSucata().filter(i => nomes.delete(i.nome.trim())).map(i => [i, 'Item de Sucata']));
    if (getEfeitoAtivo('raridade-extra:maior')) {
        const maior = ORDEM[LIMITES[getHierarquia()].findLastIndex(n => n > 0) + 1];
        const item = itens.find(i => i.nome.trim() && conta(i) && !fora.has(i) && raridadeQueConta(i) === maior);
        if (item) fora.set(item, 'Podre de Rico');
    }
    return fora;
}

export function itensQueContamRaridade() {
    const fora = itensSemRaridade();
    return itens.filter(i => conta(i) && !fora.has(i));
}

/** O que os poderes fazem em cada item, para o papel dele dizer: Map(item → [[poder, o que faz]]). */
export function poderesNosItens() {
    const fora = itensSemRaridade();
    return new Map(itens.map(i => [i, [
        i.curaExtra && ['Aplicação Correta', 'a cura já está com o dado a mais'],
        fora.has(i) && [fora.get(i), 'não conta no limite de raridade'],
        raridadeQueConta(i) !== i.r && ['Contrabando', 'conta com 1 raridade a menos'],
        i.dependeDe && ['Pai da Máquina', 'entra e sai com o poder'],
    ].filter(Boolean)]));
}

// ── Mudanças ────────────────────────────────────────────────────────────────

/** Conta para Combate, Defesa e Fontes só o que mudou desde a última conferência. */
function conferirEfeitos() {
    for (const i of itens) {
        const antes = vistos.get(i.id), agora = { categoria: categoriaDe(i), nome: i.nome, r: i.r, ataque: ataqueDe(i) };
        vistos.set(i.id, agora);
        const dados = { ...agora.ataque, nome: i.nome, raridade: i.r };
        if (!antes) onItemAdded(i.id, agora.categoria, dados);
        else if (antes.categoria !== agora.categoria) onItemCategoryChanged(i.id, antes.categoria, agora.categoria, dados);
        else if (agora.categoria === 'arma') atualizarAtaqueDaArma(i.id, antes.ataque, agora.ataque);
        else if (agora.categoria === 'fonte') {
            if (antes.nome !== i.nome) onFonteNomeChanged(i.id, i.nome.trim());
            if (antes.r !== i.r) onFonteRaridadeChanged(i.id, i.r);
        }
        definirProtecao(i.id, protecaoDe(i));
    }
}

const avisar = () => document.dispatchEvent(new CustomEvent('itens:mudou'));

/** Quem mexe em um item, na ordem ou nos quadros chama isto no fim. */
export function itensMudaram() {
    conferirEfeitos();
    atualizarPesoTotal();
    avisar();
    notifyFichaChanged();
}

/** A ordem da tela é a ordem guardada. */
export function setOrdem(novosItens, novosQuadros = quadros) {
    itens = novosItens;
    quadros = novosQuadros;
    itensMudaram();
}

export function porItem(i, posicao = itens.length) {
    if (!quadros.some(q => q.id === i.g)) i.g = quadros.at(-1).id;
    itens.splice(posicao, 0, i);
    itensMudaram();
    return i;
}

export function adicionarItemCatalogo(registro) {
    return registro ? porItem({ ...doLivro(registro), id: novoIdDeItem() }) : null;
}

function esquecer(i) {
    itens = itens.filter(x => x !== i);
    vistos.delete(i.id);
}

export async function removerItem(i) {
    if (i.dependeDe) return; // sai com o poder
    const posicao = itens.indexOf(i), deusa = getFontes().find(f => f.id === i.id)?.deusa, categoria = categoriaDe(i);
    esquecer(i);
    definirProtecao(i.id, null);
    const resposta = onItemRemoved(i.id, categoria);
    itensMudaram();
    await resposta; // o desfazer dura pouco: só aparece depois que o livro da Fonte fecha
    offerUndo('Item removido', () => {
        porItem(i, Math.min(posicao, itens.length));
        if (deusa) setFonteDeusa(i.id, deusa);
    });
}

/** Aplicação Correta: soma os dados na cura dos itens e volta ao normal sem o poder. */
export function atualizarItensDeCura() {
    const extra = getDadosCuraItem();
    if (itens.filter(i => ajustarCura(i, extra)).length) avisar();
}

const guardados = new Map(); // item que saiu com o poder, para voltar igual se o poder voltar

/** Pai da Máquina: a Torreta no inventário entra e sai com o poder. `donos`: ids dos cartões do poder. */
export function sincronizarTorretas(donos) {
    const faltam = new Set(donos);
    itens.filter(i => i.dependeDe && !faltam.delete(i.dependeDe)).forEach(i => {
        guardados.set(i.dependeDe, i);
        esquecer(i);
        itensMudaram();
    });
    faltam.forEach(dono => porItem(guardados.get(dono) || {
        id: novoIdDeItem(), dependeDe: dono, nome: 'Torreta', sub: 'Máquina', icone: 'ballista', r: 'banal', peso: 5, estado: '', g: 'ferramentas',
        campos: [['PV', '20'], ['RD da máquina', '20']],
        txt: 'Máquina do poder Pai da Máquina, de tamanho pequeno. Plantar ou retirar custa uma ação protagonista. Plantada, não pesa: ponha os espaços em 0.',
    }));
}

// ── Peso ────────────────────────────────────────────────────────────────────

/** Espaços usados. O Grimório Arcano pesa e não é item. */
export const pesoTotal = () => itens.reduce((s, i) => s + pesoDoItem(i), getPesoExtra());

function atualizarPesoTotal() {
    const campo = campoDaFicha('inv-atual'), total = String(pesoTotal());
    if (isHydrating() || !campo || campo.value === total) return;
    campo.value = total;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
}

// ── Persistência (core/sheet-serializer.js) ─────────────────────────────────

export const getInventarioState = () => itens.map(guardarItem);

/** `itemEffects` é o que a ficha salva somava: um item de antes da bolsa entra com esses mesmos números. */
export function setInventarioState(salvos, { itemEffects, quadros: quadrosSalvos } = {}) {
    if (!Array.isArray(salvos)) return;
    const p = itemEffects?.protections, protecoes = Array.isArray(p) ? Object.fromEntries(p) : p;
    quadros = lerQuadros(quadrosSalvos);
    itens = salvos.map(d => lerItem(d, { livro: getItensCatalogo(), protecoes }));
    vistos.clear();
    itens.forEach(i => {
        i.id ||= novoIdDeItem();
        if (!quadros.some(q => q.id === i.g)) i.g = quadros.at(-1).id;
        // Combate, Defesa e Fontes voltam pelo próprio estado salvo: nada a refazer
        vistos.set(i.id, { categoria: categoriaDe(i), nome: i.nome, r: i.r, ataque: ataqueDe(i) });
    });
    avisar();
    setTimeout(atualizarPesoTotal, 80); // depois da hidratação
}

/** Dinheiro e hierarquia moram na aba Geral; a bolsa só os mostra. */
export const syncMirroredFields = avisar;

// ── Início ──────────────────────────────────────────────────────────────────
export async function initInventory() {
    await itensLoader.load();
    for (const evento of ['reacoes:atualizar-stats', 'incrementos:mudou']) document.addEventListener(evento, atualizarPesoTotal);
}

/** Itens do livro cujo nome é este. */
export const doCatalogo = nome => getItensCatalogo().find(m => normalizar(m.nome) === normalizar(nome));
