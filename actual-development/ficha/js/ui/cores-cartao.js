// Cor livre dos cartões: paleta da ficha, cores criadas pelo jogador e a do tema.
// O cartão guarda a cor escolhida ('#rrggbb', ou '' para seguir o tema); o que se vê é essa cor
// clareada ou escurecida até ficar legível no papel do tema atual (legivelNoPapel).

import { isHex6 } from '../../../js/theme-palette.js';
import { legivelNoPapel } from './theme.js';
import { notifyFichaChanged } from '../core/dom-helpers.js';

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
let aoEscolher = null;
let pendente = ''; // cor nova ainda em ajuste no seletor do navegador

/** Cor salva (hex, nome antigo ou nada) em hex, ou '' para a cor do tema. */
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
    return `<button type="button" class="paleta-cor" data-cor="${cor}" style="--amostra:${corVisivel(cor)}"
        title="${nome}" aria-label="${nome}" aria-pressed="${marcada}"></button>`;
}

function desenhar() {
    painel.innerHTML = `
        <div class="paleta-cores__grade" role="group" aria-label="Cores da ficha">
            ${amostra('', 'Cor do tema')}
            ${Object.entries(PALETA).map(([nome, cor]) => amostra(cor, nome)).join('')}
        </div>
        ${criadas.length ? `<div class="paleta-cores__grade" role="group" aria-label="Suas cores">
            ${criadas.map(cor => `<span class="paleta-criada">${amostra(cor, `Sua cor ${cor}`)}<button type="button"
                class="paleta-apagar" data-apagar="${cor}" title="Tirar da paleta" aria-label="Tirar ${cor} da paleta">×</button></span>`).join('')}
        </div>` : ''}
        <label class="paleta-nova"><input type="color" value="${corAtual || '#7a5a2e'}"> Criar cor</label>
        <p class="paleta-dica">O tom se ajusta ao papel do tema para combinar e continuar legível.</p>`;
}

function criarPainel() {
    painel = document.createElement('div');
    painel.className = 'paleta-cores';
    painel.popover = 'auto';
    painel.addEventListener('click', e => {
        const apagar = e.target.closest('[data-apagar]');
        if (apagar) {
            criadas = criadas.filter(c => c !== apagar.dataset.apagar);
            notifyFichaChanged();
            desenhar();
            return;
        }
        const cor = e.target.closest('.paleta-cor');
        if (!cor) return;
        aoEscolher(cor.dataset.cor);
        painel.hidePopover();
        ancora.focus();
    });
    painel.addEventListener('input', e => {
        pendente = e.target.value.toLowerCase();
        corAtual = pendente;
        aoEscolher(pendente);
    });
    painel.addEventListener('change', () => { guardarPendente(); desenhar(); });
    // fechar o painel com o seletor do navegador aberto pode não disparar "change"
    painel.addEventListener('toggle', e => { if (e.newState === 'closed') guardarPendente(); });
    document.body.appendChild(painel);
}

/** Abre a paleta junto de `alvo`. `escolher(cor)` recebe o hex, ou '' para a cor do tema, também enquanto se cria uma cor. */
export function abrirPaleta(alvo, cor, escolher) {
    if (!painel) criarPainel();
    ancora = alvo;
    corAtual = cor;
    aoEscolher = escolher;
    desenhar();
    painel.showPopover();
    const r = alvo.getBoundingClientRect();
    painel.style.top = `${Math.max(8, Math.min(r.bottom + 6, innerHeight - painel.offsetHeight - 8))}px`;
    painel.style.left = `${Math.max(8, Math.min(r.left, innerWidth - painel.offsetWidth - 8))}px`;
    painel.querySelector('[aria-pressed="true"]')?.focus();
}
