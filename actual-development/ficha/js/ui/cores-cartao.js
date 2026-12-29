// Aparência livre dos cartões: a cor (paleta da ficha, cores criadas pelo jogador e a do tema) e, nas habilidades e magias, o ícone.
// O cartão guarda a cor escolhida ('#rrggbb', ou '' para seguir o tipo do poder); o que se vê é essa cor
// clareada ou escurecida até ficar legível no papel do tema atual (legivelNoPapel).

import { isHex6 } from '../../../js/theme-palette.js';
import { legivelNoPapel } from './theme.js';
import { notifyFichaChanged } from '../core/dom-helpers.js';
import { normalizar } from '../core/utils.js';
import { GRUPOS_ICONES, svgIcone } from '../config/icones-poder.js';

// Os nomes também são o formato antigo do campo `cor` nas fichas salvas.
const PALETA = {
    'Vermelho': '#c0392b',
    'Vermelho escuro': '#7b1a10',
    'Laranja': '#c96a12',
    'Amarelo': '#b8920a',
    'Verde': '#4a7c3f',
    'Azul': '#2e6e9e',
    'Roxo': '#6b4a8a',
    'Rosa': '#a85070',
};

let criadas = [];
let painel = null;
let ancora = null;
let corAtual = '';
let corPadrao = ''; // o que a opção '' mostra
let aoEscolher = null;
let aoEscolherIcone = null;
let pendente = ''; // cor nova ainda em ajuste no seletor do navegador

/** Cor salva (hex, nome antigo ou nada) em hex, ou '' quando não há cor escolhida. */
export function normalizarCor(cor) {
    return isHex6(cor) ? cor.toLowerCase() : PALETA[cor] || '';
}

/** Valor CSS com que a cor aparece no tema atual. */
export function corVisivel(cor) {
    return cor ? legivelNoPapel(cor) : 'var(--detalhe-legivel)';
}

export function getCoresCriadas() {
    return [...criadas];
}

export function setCoresCriadas(cores) {
    criadas = Array.isArray(cores) ? [...new Set(cores.filter(isHex6).map(c => c.toLowerCase()))] : [];
}

function guardarPendente() {
    const cor = pendente;
    pendente = '';
    if (!cor || criadas.includes(cor) || Object.values(PALETA).includes(cor)) return;
    criadas.push(cor);
    notifyFichaChanged();
}

function amostra(cor, nome) {
    const marcada = cor === corAtual;
    return `<button type="button" class="paleta-cor" data-cor="${cor}" style="--amostra:${corVisivel(cor || corPadrao)}"
        title="${nome}" aria-label="${nome}" aria-pressed="${marcada}"></button>`;
}

function desenhar() {
    painel.querySelector('.paleta-cores__cores').innerHTML = `
        <div class="paleta-cores__grade" role="group" aria-label="Cores da ficha">
            ${amostra('', 'Cor do tipo do poder')}
            ${Object.entries(PALETA).map(([nome, cor]) => amostra(cor, nome)).join('')}
        </div>
        ${criadas.length ? `<div class="paleta-cores__grade" role="group" aria-label="Suas cores">
            ${criadas.map(cor => `<span class="paleta-criada">${amostra(cor, `Sua cor ${cor}`)}<button type="button"
                class="paleta-apagar" data-apagar="${cor}" title="Tirar da paleta" aria-label="Tirar ${cor} da paleta">×</button></span>`).join('')}
        </div>` : ''}
        <label class="paleta-nova"><input type="color" value="${corAtual || '#7a5a2e'}"> Criar cor</label>
        <p class="paleta-dica">O tom se ajusta ao papel do tema para combinar e continuar legível.</p>`;
}

function desenharIcones(atual) {
    painel.querySelector('.paleta-icones').innerHTML = `
        <input type="search" class="paleta-busca" placeholder="Buscar ícone…" aria-label="Buscar ícone">
        <div class="paleta-icones__lista">
            ${Object.entries(GRUPOS_ICONES).map(([grupo, icones]) => `<section aria-label="${grupo}">
                <h4>${grupo}</h4>
                <div class="paleta-cores__grade">${Object.entries(icones).map(([id, nome]) => `<button type="button" class="paleta-icone"
                    data-icone="${id}" title="${nome}" aria-label="${nome}" aria-pressed="${id === atual}">${svgIcone(id)}</button>`).join('')}</div>
            </section>`).join('')}
            <p class="paleta-dica paleta-vazia" hidden>Nenhum ícone com esse nome.</p>
        </div>`;
}

function filtrarIcones(busca) {
    const q = normalizar(busca).trim();
    let achou = false;
    painel.querySelectorAll('.paleta-icones section').forEach(grupo => {
        const grupoBate = normalizar(grupo.getAttribute('aria-label')).includes(q);
        let visiveis = 0;
        grupo.querySelectorAll('.paleta-icone').forEach(botao => {
            botao.hidden = !grupoBate && !normalizar(botao.title).includes(q);
            visiveis += !botao.hidden;
        });
        grupo.hidden = !visiveis;
        achou ||= visiveis > 0;
    });
    painel.querySelector('.paleta-vazia').hidden = achou;
}

function criarPainel() {
    painel = document.createElement('div');
    painel.className = 'paleta-cores';
    painel.popover = 'auto';
    painel.innerHTML = '<div class="paleta-icones"></div><div class="paleta-cores__cores"></div>';
    painel.addEventListener('click', e => {
        const apagar = e.target.closest('[data-apagar]');
        if (apagar) {
            criadas = criadas.filter(c => c !== apagar.dataset.apagar);
            notifyFichaChanged();
            desenhar();
            return;
        }
        const icone = e.target.closest('.paleta-icone');
        const cor = e.target.closest('.paleta-cor');
        if (icone) aoEscolherIcone(icone.dataset.icone);
        else if (cor) aoEscolher(cor.dataset.cor);
        else return;
        painel.hidePopover();
        ancora.focus();
    });
    painel.addEventListener('input', e => {
        if (e.target.type === 'search') return filtrarIcones(e.target.value);
        pendente = e.target.value.toLowerCase();
        corAtual = pendente;
        aoEscolher(pendente);
    });
    painel.addEventListener('change', e => {
        if (e.target.type === 'search') return;
        guardarPendente();
        desenhar();
    });
    // fechar o painel com o seletor do navegador aberto pode não disparar "change"
    painel.addEventListener('toggle', e => { if (e.newState === 'closed') guardarPendente(); });
    document.body.appendChild(painel);
}

/**
 * Abre a paleta junto de `alvo`. `escolher(cor)` recebe o hex, ou '' para a cor do tipo do poder (`padrao`), também enquanto se cria uma cor.
 * Com `escolherIcone(id)`, a paleta mostra também os ícones, com `icone` marcado; com `escolher` nulo, só os ícones.
 */
export function abrirPaleta(alvo, cor, escolher, icone = '', escolherIcone = null, padrao = '') {
    if (!painel) criarPainel();
    ancora = alvo;
    corAtual = cor;
    corPadrao = padrao;
    aoEscolher = escolher;
    aoEscolherIcone = escolherIcone;
    painel.classList.toggle('paleta-cores--icones', !!escolherIcone);
    if (escolherIcone) desenharIcones(icone);
    else painel.querySelector('.paleta-icones').replaceChildren();
    painel.querySelector('.paleta-cores__cores').hidden = !escolher;
    if (escolher) desenhar();
    else painel.querySelector('.paleta-cores__cores').replaceChildren();
    painel.showPopover();
    const r = alvo.getBoundingClientRect();
    painel.style.top = `${Math.max(8, Math.min(r.bottom + 6, innerHeight - painel.offsetHeight - 8))}px`;
    painel.style.left = `${Math.max(8, Math.min(r.left, innerWidth - painel.offsetWidth - 8))}px`;
    painel.querySelector('[aria-pressed="true"]')?.focus();
}
