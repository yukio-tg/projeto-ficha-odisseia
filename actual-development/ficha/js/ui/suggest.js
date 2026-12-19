// ui/suggest.js
// Sugestões dos campos de texto que usam <datalist> (Classe, Ramo, Herança, Reação, Condição, Ônus...).
// Troca a lista nativa do navegador por um painel no tema da ficha. O campo continua livre:
// o jogador pode escrever qualquer nome e só os nomes que o sistema conhece puxam seus cálculos.
// Funciona por delegação, então vale também para campos criados depois (cards de reação, condição, besta).

import { normalizar } from '../core/utils.js';

let painel = null;
let campo = null;
let itens = [];      // opções exibidas (strings)
let ativo = -1;      // índice destacado pelo teclado

const slug = s => normalizar(s);

function opcoesDe(input) {
    const lista = document.getElementById(input.dataset.sgLista);
    return lista ? [...lista.options].map(o => o.value).filter(Boolean) : [];
}

function marcar(texto, consulta) {
    if (!consulta) return escapar(texto);
    const i = normalizar(texto).indexOf(consulta);
    if (i < 0) return escapar(texto);
    return escapar(texto.slice(0, i)) + '<mark>' + escapar(texto.slice(i, i + consulta.length)) + '</mark>' + escapar(texto.slice(i + consulta.length));
}

function escapar(s) {
    return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function garantirPainel() {
    if (painel) return painel;
    painel = document.createElement('div');
    painel.className = 'sg-lista';
    painel.setAttribute('role', 'listbox');
    painel.hidden = true;
    // Não tira o foco do campo ao clicar numa opção.
    painel.addEventListener('mousedown', e => e.preventDefault());
    painel.addEventListener('click', e => {
        const li = e.target.closest('[data-i]');
        if (li) escolher(itens[Number(li.dataset.i)]);
    });
    document.body.append(painel);
    return painel;
}

function posicionar() {
    if (!painel || painel.hidden || !campo) return;
    const r = campo.getBoundingClientRect();
    const abaixo = window.innerHeight - r.bottom;
    painel.style.minWidth = r.width + 'px';
    painel.style.left = Math.max(4, Math.min(r.left, window.innerWidth - painel.offsetWidth - 4)) + 'px';
    const alto = painel.offsetHeight;
    // Sem espaço embaixo e com espaço em cima: abre para cima.
    const paraCima = abaixo < alto + 8 && r.top > abaixo;
    painel.style.top = (paraCima ? Math.max(4, r.top - alto - 2) : r.bottom + 2) + 'px';
}

function fechar() {
    if (painel) painel.hidden = true;
    ativo = -1;
    campo = null;
}

function destacar(i) {
    ativo = i;
    painel.querySelectorAll('[data-i]').forEach(li => li.classList.toggle('ativo', Number(li.dataset.i) === i));
    painel.querySelector('.ativo')?.scrollIntoView({ block: 'nearest' });
}

function escolher(valor) {
    if (!campo || valor == null) return;
    const input = campo;
    input.value = valor;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    fechar();
    input.focus();
}

function mostrar(input, tudo = false) {
    const todas = opcoesDe(input);
    if (!todas.length) { fechar(); return; }
    campo = input;
    const texto = input.value.trim();
    const consulta = normalizar(texto);
    const exata = todas.some(o => normalizar(o) === consulta);
    // Campo vazio ou já igual a uma opção: mostra a lista inteira, para dar para trocar.
    const filtrar = !tudo && consulta && !exata;
    itens = filtrar
        ? todas.filter(o => normalizar(o).includes(consulta))
            .sort((a, b) => (normalizar(b).startsWith(consulta) ? 1 : 0) - (normalizar(a).startsWith(consulta) ? 1 : 0))
        : todas;
    const comIcone = input.dataset.sgLista === 'lista-classes';
    const p = garantirPainel();
    let html = itens.map((o, i) => `<div class="sg-item" role="option" data-i="${i}">`
        + (comIcone ? `<span class="sg-ic" style="--ico:url(/image/${slug(o)}.svg)" aria-hidden="true"></span>` : '')
        + `<span class="sg-txt">${marcar(o, filtrar ? consulta : '')}</span></div>`).join('');
    // Nome que o sistema não conhece: o jogador pode inventar.
    if (texto && !exata) {
        html += `<div class="sg-livre">${itens.length ? '' : 'Nenhuma sugestão. '}Enter usa “${escapar(texto)}” como nome próprio</div>`;
    }
    p.innerHTML = html;
    p.hidden = false;
    ativo = -1;
    p.scrollTop = 0;
    posicionar();
}

function ligar(input) {
    if (input.dataset.sgLista || !input.hasAttribute('list')) return false;
    input.dataset.sgLista = input.getAttribute('list');
    input.removeAttribute('list');       // sem isso o navegador abre a lista dele junto
    input.setAttribute('autocomplete', 'off');
    return true;
}

export function initSuggest() {
    if (initSuggest.feito) return;
    initSuggest.feito = true;

    document.addEventListener('focusin', e => {
        const input = e.target;
        if (!(input instanceof HTMLInputElement)) return;
        ligar(input);
        if (input.dataset.sgLista) mostrar(input);
    });

    document.addEventListener('click', e => {
        const input = e.target;
        if (input instanceof HTMLInputElement && input.dataset.sgLista && (!painel || painel.hidden)) mostrar(input);
    });

    document.addEventListener('input', e => {
        const input = e.target;
        if (input instanceof HTMLInputElement && input.dataset.sgLista && document.activeElement === input) mostrar(input);
    });

    document.addEventListener('focusout', e => {
        if (e.target === campo) setTimeout(() => { if (document.activeElement !== campo) fechar(); }, 0);
    });

    document.addEventListener('keydown', e => {
        if (!campo || !painel || painel.hidden || e.target !== campo) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); destacar(itens.length ? (ativo + 1) % itens.length : -1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); destacar(itens.length ? (ativo - 1 + itens.length) % itens.length : -1); }
        else if (e.key === 'Enter') {
            if (ativo >= 0) { e.preventDefault(); escolher(itens[ativo]); }
            else fechar();   // sem opção escolhida: fica o que foi digitado
        }
        else if (e.key === 'Escape') { e.stopPropagation(); fechar(); }
        else if (e.key === 'Tab') fechar();
    }, true);

    window.addEventListener('resize', posicionar);
    window.addEventListener('scroll', posicionar, true);

    // Liga os campos assim que aparecem: com o atributo list, o navegador mostra a setinha da lista nativa
    // até o primeiro foco (cartões trocados ao renomear uma reação, por exemplo).
    const ligarEm = raiz => raiz.querySelectorAll?.('input[list]').forEach(ligar);
    ligarEm(document);
    new MutationObserver(mudancas => {
        for (const m of mudancas) for (const n of m.addedNodes) {
            if (n instanceof HTMLInputElement) ligar(n); else ligarEm(n);
        }
    }).observe(document.body, { childList: true, subtree: true });
}
