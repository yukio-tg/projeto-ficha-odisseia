// ui/geral-blocos.js
// Aba Geral em 7 cards. Este módulo guarda o que é comum a qualquer motor de
// blocagem (ícones, alça e bordas dos cards, enquadramento do retrato, API do
// save) e liga o motor de layout: "fluxo" (ui/geral-blocos-fluxo.js).
// As candidatas antigas (faixas, módulos) ficaram em disco, mas não são mais carregadas:
// elas não conhecem o card "nome".
// O estado vai no save da ficha (sheet-serializer: layoutGeral).

import * as motor from './geral-blocos-fluxo.js';
import { enquadramento, moldura } from '../core/geral-layout-state.js';

const NOMES = {
    retrato: 'Retrato',
    nome: 'Nome e título',
    identidade: 'Identidade',
    origem: 'Origem e fortuna',
    vitais: 'Vitalidade',
    combate: 'Combate',
    atributos: 'Atributos',
};

const svg = id => `<svg class="sv-ico" aria-hidden="true" focusable="false"><use href="#${id}"/></svg>`;

// Campo (data-field) → ícone da legenda do seu fieldset
const ICONES_CAMPO = {
    'classe-nome': 'i-classe',
    'ramo-nome': 'i-ramo',
    'individualidade-nome': 'i-individual',
    'alinhamento-nome': 'i-alinhamento',
    'besta-nome': 'i-vinculo',
    tamanho: 'i-tamanho',
    'inertidao-base': 'i-inertidao',
    'heranca-nome': 'i-heranca',
    hierarquia: 'i-fortuna',
    monstro: 'i-monstro',
};
const ICONES_VITAL = { '.vital-card-hp': 'i-vida', '.vital-card-mana': 'i-mana', '.vital-card-fe': 'i-fe' };
const ICONES_CSTAT = { '.cstat-defesa': 'i-defesa', '.cstat-rd': 'i-rd', '.cstat-desl': 'i-desl' };

let tab = null;
let iniciado = false;
let pendente;                                  // layout restaurado antes de a aba estar pronta
let retrato = { z: 1, x: 0, y: 0, r: 0 };

export function initGeralBlocos() {
    tab = document.getElementById('tab-geral');
    if (!tab) return;
    const cards = {};
    motor.ids.forEach(id => {
        const el = tab.querySelector(`[data-card="${id}"]`);
        if (el) cards[id] = { el, corpo: el.querySelector(':scope > .card-corpo') };
    });

    tab.dataset.blocos = motor.nome;
    decorarIcones();
    criarBarra();
    Object.entries(cards).forEach(([id, c]) => criarAcessorios(id, c.el));

    motor.iniciar({ tab, cards, NOMES, svg, salvar });
    iniciado = true;
    retrato = motor.definir(pendente);
    pendente = undefined;
    aplicarRetrato();
    tab.addEventListener('click', e => {
        if (!e.target.closest('.geral-layout-restaurar')) return;
        motor.restaurar();
        salvar();
    });
}

/** Estado para o save. Antes da inicialização devolve o que foi restaurado. */
export function getGeralLayoutState() {
    if (!iniciado) return pendente ?? null;
    return { ...motor.estadoAtual(), retrato: { ...retrato } };
}

/** Aplicado pelo restore da ficha. Sem argumento, volta ao padrão. */
export function setGeralLayoutState(raw) {
    if (!iniciado) { pendente = raw; return; }
    retrato = motor.definir(raw);
    aplicarRetrato();
}

export const getRetrato = () => ({ ...retrato });

/** Grava o enquadramento do retrato, reaplica e dispara o autosave. */
export function setRetrato(e) {
    if (!iniciado) return;
    const { z, x, y } = enquadramento(e.z, e.x, e.y);
    retrato = { z, x, y, r: moldura(e.r) };
    aplicarRetrato();
    salvar();
}

// Mesmo evento de um campo editado: dispara o autosave da ficha
function salvar() {
    tab.dispatchEvent(new Event('input', { bubbles: true }));
}

function aplicarRetrato() {
    const area = document.getElementById('retrato-area');
    if (!area) return;
    const { z, x, y, r } = retrato;
    area.style.setProperty('--retrato-z', String(z));
    area.style.setProperty('--retrato-x', `${x}%`);
    area.style.setProperty('--retrato-y', `${y}%`);
    area.style.setProperty('--retrato-raio', `${r / 2}%`);
    area.closest('.portrait-column')?.classList.toggle('moldura-redonda', r > 0);
}

// ── Decoração ───────────────────────────────────────────────────

function decorarIcones() {
    Object.entries(ICONES_CAMPO).forEach(([campo, icone]) => {
        const legenda = tab.querySelector(`[data-field="${campo}"]`)?.closest('fieldset')?.querySelector(':scope > legend');
        if (legenda && !legenda.querySelector('.sv-ico')) legenda.insertAdjacentHTML('afterbegin', svg(icone));
    });
    Object.entries(ICONES_VITAL).forEach(([sel, icone]) => {
        const el = tab.querySelector(`${sel} .vital-card-icon`);
        if (el) el.innerHTML = svg(icone);
    });
    Object.entries(ICONES_CSTAT).forEach(([sel, icone]) => {
        const el = tab.querySelector(`${sel} .cstat-label`);
        if (el && !el.querySelector('.sv-ico')) el.insertAdjacentHTML('afterbegin', svg(icone));
    });
    const placeholder = tab.querySelector('.portrait-placeholder-icon');
    if (placeholder) placeholder.innerHTML = svg('i-retrato');
}

function criarBarra() {
    const barra = document.createElement('div');
    barra.className = 'geral-layout-barra';
    barra.innerHTML = `<button type="button" class="geral-layout-restaurar" title="Voltar os cards à disposição original">${svg('i-layout')} Restaurar layout</button>`;
    tab.prepend(barra);
}

function criarAcessorios(id, el) {
    el.insertAdjacentHTML('afterbegin',
        `<button type="button" class="card-alca" title="Arrastar para mover" aria-label="Mover ${NOMES[id]}">${svg('i-grip')}</button>`);
    el.insertAdjacentHTML('beforeend',
        `<span class="card-borda card-borda-d" data-eixo="w" title="Arrastar para largura"></span>` +
        `<span class="card-borda card-borda-b" data-eixo="h" title="Arrastar para altura"></span>` +
        `<span class="card-borda card-borda-c" data-eixo="wh" title="Arrastar para tamanho"></span>`);
}
