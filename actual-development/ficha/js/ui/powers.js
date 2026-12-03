// ui/powers.js
'use strict';

import { normalizar, escapeHtml } from '../core/utils.js';
import { createDataLoader } from '../core/data-loader.js';
import { isHydrating } from '../core/state.js';
import { getIncrementos } from '../core/incrementos.js';
import { chaveRepeticaoPoder, linhasDesejadas, normalizarNomePoder } from '../core/efeitos-passivos.js';
import { offerUndo, bindEmptyHint, showCatalogWarning } from './escrita-ui.js';
import { cartaoAberto, lembrarCartao, esquecerCartao } from '../core/card-state.js';

// ========== Configuração ==========
const poderesLoader = createDataLoader('/ficha/data/poderes.json', 'Powers', null, {
    onError() {
        showCatalogWarning('tab-habilidades', 'Não foi possível carregar o catálogo de poderes. A busca do livro não está disponível.');
    },
});

const ordemCores = [
    "Vermelho",
    "Vermelho escuro",
    "Laranja",
    "Amarelo",
    "Azul",
    "Verde",
    "Roxo",
    "Rosa"
];

const corCSSMap = {
    "Vermelho": "#c0392b",
    "Vermelho escuro": "#7b1a10",
    "Laranja": "#c96a12",
    "Amarelo": "#b8920a",
    "Azul": "#2e6e9e",
    "Verde": "#4a7c3f",
    "Roxo": "#6b4a8a",
    "Rosa": "#a85070"
};

let containerCards;
let inputBusca;
let ptAtualInput;
let btnAdicionar;
let btnCategorySearch;
let currentSelectedColor = null;
let colorDropdownGlobal = null;
let cardCounter = 0;

// ---------- Funções auxiliares ----------

export function nomeDoPoderNoCartao(card) {
    return card.dataset.nomeCatalogo || card.querySelector('.power-name-input')?.value || '';
}

export function fonteDoPoderNoCartao(card) {
    return {
        id: card.dataset.cardId,
        nome: nomeDoPoderNoCartao(card),
        escolha: card.dataset.escolha || '',
        tipoFonte: 'poder',
    };
}

export function atualizarTotalPt({ notificar = true, apenasDuplicatas = false } = {}) {
    if (isHydrating()) return;
    if (!ptAtualInput) return;
    let soma = 0;
    let temDuplicata = false;
    const cobranca = new Map();
    containerCards.querySelectorAll('.card-power').forEach(card => {
        const custo = parseInt(card.querySelector('.pt-cost-input')?.value, 10) || 0;
        const chave = chaveRepeticaoPoder(nomeDoPoderNoCartao(card), card.dataset.escolha);
        if (chave) {
            // Em fichas antigas, uma cópia gratuita (por exemplo, Herança) já concede o poder.
            temDuplicata ||= cobranca.has(chave);
            cobranca.set(chave, Math.min(cobranca.get(chave) ?? custo, custo));
        } else {
            soma += custo;
        }
    });
    if (apenasDuplicatas && !temDuplicata) return;
    for (const custo of cobranca.values()) soma += custo;
    soma += parseInt(document.body.dataset.bestaPt || 0, 10);
    ptAtualInput.value = soma;
    // Força o calculation.js a verificar overflow
    ptAtualInput.dispatchEvent(new Event('input', { bubbles: notificar }));
}

function indiceCor(cor) {
    const idx = ordemCores.indexOf(cor);
    return idx !== -1 ? idx : ordemCores.length;
}

function reordenarCards() {
    const cards = Array.from(containerCards.querySelectorAll('.card-power'));
    cards.sort((a, b) => {
        const corA = a.dataset.cor || "Vermelho";
        const corB = b.dataset.cor || "Vermelho";
        return indiceCor(corA) - indiceCor(corB);
    });
    cards.forEach(card => containerCards.appendChild(card));
}

function toggleCard(card, collapsed) {
    const body = card.querySelector('.body-power');
    const btn = card.querySelector('.btn-summarize');
    if (collapsed) {
        body.style.display = 'none';
        btn.classList.add('collapsed');
    } else {
        body.style.display = '';
        btn.classList.remove('collapsed');
    }
    card.dataset.collapsed = collapsed ? 'true' : 'false';
}

// ---------- Color Dot Selector (shared dropdown) ----------
function criarColorDropdownGlobal() {
    if (colorDropdownGlobal) return colorDropdownGlobal;
    colorDropdownGlobal = document.createElement('div');
    colorDropdownGlobal.className = 'color-dot-dropdown';

    const noneBtn = document.createElement('button');
    noneBtn.type = 'button';
    noneBtn.className = 'color-dot color-dot--none';
    noneBtn.title = 'Nenhuma';
    colorDropdownGlobal.appendChild(noneBtn);

    ordemCores.forEach(cor => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'color-dot';
        btn.style.backgroundColor = corCSSMap[cor];
        btn.dataset.cor = cor;
        btn.title = cor;
        colorDropdownGlobal.appendChild(btn);
    });

    document.body.appendChild(colorDropdownGlobal);
    return colorDropdownGlobal;
}

function fecharColorDropdown() {
    if (colorDropdownGlobal) colorDropdownGlobal.classList.remove('color-dot-dropdown--open');
    colorDropdownGlobal._callback = null;
    colorDropdownGlobal._anchor = null;
}

function abrirColorDropdown(anchorEl, corAtual, callback) {
    const dropdown = criarColorDropdownGlobal();
    dropdown._callback = callback;
    dropdown._anchor = anchorEl;

    dropdown.querySelectorAll('.color-dot').forEach(btn => {
        btn.classList.toggle('color-dot--active', btn.dataset.cor === corAtual);
    });

    const rect = anchorEl.getBoundingClientRect();
    dropdown.style.top = `${rect.bottom + window.scrollY + 4}px`;
    dropdown.style.left = `${rect.left + window.scrollX}px`;
    dropdown.classList.add('color-dot-dropdown--open');
}

function setupColorDropdownEvents() {
    document.addEventListener('click', (e) => {
        if (!colorDropdownGlobal) return;
        if (!colorDropdownGlobal.classList.contains('color-dot-dropdown--open')) return;

        const dot = e.target.closest('.color-dot');
        if (dot && colorDropdownGlobal.contains(dot)) {
            const cor = dot.dataset.cor || null;
            if (colorDropdownGlobal._callback) colorDropdownGlobal._callback(cor);
            fecharColorDropdown();
            return;
        }

        if (!colorDropdownGlobal._anchor?.contains(e.target) && !colorDropdownGlobal.contains(e.target)) {
            fecharColorDropdown();
        }
    });
}

// ---------- Category Search dot ----------
function atualizarCategoryDot() {
    if (!btnCategorySearch) return;
    const dot = btnCategorySearch.querySelector('.category-color-dot');
    if (!dot) return;
    if (currentSelectedColor && corCSSMap[currentSelectedColor]) {
        dot.style.backgroundColor = corCSSMap[currentSelectedColor];
        dot.classList.add('category-color-dot--active');
    } else {
        dot.style.backgroundColor = '';
        dot.classList.remove('category-color-dot--active');
    }
}

// ---------- Card ----------
// `idFixo`: id gravado na ficha (o poder mantém o cartão aberto/fechado ao recarregar).
// `abertoLegado`: estado de fichas antigas, que o gravavam no próprio cartão.
function criarCardPower(powerData, nomeForcado = '', corSobrescrita = null, idFixo = '', abertoLegado) {
    const cardId = idFixo || `power_${Date.now()}_${cardCounter++}`;
    const card = document.createElement('div');
    card.className = 'card-power';
    card.setAttribute('data-card-id', cardId);

    let nome = '';
    let ptCost = 0;
    let otherCosts = '';
    let descricao = '';
    let corInicial = corSobrescrita || "Vermelho";

    if (powerData) {
        nome = powerData.nome || '';
        ptCost = powerData.ptCost !== undefined ? powerData.ptCost : 0;
        otherCosts = powerData.otherCosts || '';
        descricao = powerData.descricao || '';
        corInicial = (corSobrescrita !== null) ? corSobrescrita : (powerData.cor || "Vermelho");
    } else if (nomeForcado && nomeForcado.trim() !== '') {
        nome = nomeForcado.trim();
        corInicial = corSobrescrita || "Vermelho";
    }

    card.dataset.cor = corInicial;
    if (powerData?.nomeCatalogo) card.dataset.nomeCatalogo = powerData.nomeCatalogo;
    card.style.setProperty('--card-color', corCSSMap[corInicial] || corCSSMap["Vermelho"]);

    card.innerHTML = `
        <div class="header-power">
            <button class="btn-summarize" type="button" title="Minimizar/Expandir"></button>
            <div class="card-color-dot-wrapper"></div>
            <div class="power-first-container">
                <input type="number" class="pt-cost-input" data-field="${cardId}_pt" value="${ptCost}" min="0" step="1" placeholder="PT">
                <div class="power-name-container">
                    <input type="text" class="power-name-input" data-field="${cardId}_nome" value="${escapeHtml(nome)}" placeholder="Nome do Poder" oninput="this.parentNode.dataset.value = this.value">
                </div>
                <input type="text" class="other-costs-input" data-field="${cardId}_other" value="${escapeHtml(otherCosts)}" placeholder="0">
            </div>
            <button class="btn-remove-power" type="button" title="Remover poder"><span class="material-symbols-outlined" style="font-size:15px;" aria-hidden="true">close</span></button>
        </div>
        <span class="power-auto-badge" title="Aplica efeitos no Log de Incrementos" hidden>Automático</span>
        <div class="body-power">
            <textarea class="power-desc-textarea" data-field="${cardId}_desc" placeholder="Descrição do poder...">${escapeHtml(descricao)}</textarea>
        </div>
    `;

    const dotWrapper = card.querySelector('.card-color-dot-wrapper');
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'card-color-dot';
    dot.style.backgroundColor = corCSSMap[corInicial] || corCSSMap["Vermelho"];
    dot.dataset.cor = corInicial;
    dot.title = corInicial;
    dotWrapper.appendChild(dot);

    dot.addEventListener('click', (e) => {
        e.stopPropagation();
        abrirColorDropdown(dot, card.dataset.cor, (novaCor) => {
            const cor = novaCor || "Vermelho";
            card.dataset.cor = cor;
            card.style.setProperty('--card-color', corCSSMap[cor]);
            dot.style.backgroundColor = corCSSMap[cor];
            dot.dataset.cor = cor;
            dot.title = cor;
            reordenarCards();
            // Notifica auto-save (cor não gera evento input/change nativo)
            document.dispatchEvent(new Event('ficha:changed', { bubbles: true }));
        });
    });

    // Poderes novos abrem; depois vale o que esta pessoa deixou (guardado por pessoa, sem acender "não salvo")
    toggleCard(card, !cartaoAberto('poder:' + cardId, true, abertoLegado));

    // Auto-resize textarea to content
    const textarea = card.querySelector('.power-desc-textarea');
    const autoResize = () => {
        textarea.style.height = 'auto';
        textarea.style.height = textarea.scrollHeight + 'px';
    };
    textarea.addEventListener('input', autoResize);
    // Run after content is set
    requestAnimationFrame(autoResize);

    card.querySelector('.pt-cost-input').addEventListener('input', atualizarTotalPt);

    card.querySelector('.btn-remove-power').addEventListener('click', () => {
        const estavaAberto = card.dataset.collapsed !== 'true';
        const ids = new Set(linhasDesejadas([fonteDoPoderNoCartao(card)]).map(linha => linha.id));
        const linhas = getIncrementos().filter(linha => ids.has(linha.id));
        esquecerCartao('poder:' + cardId);
        card.remove();
        atualizarTotalPt();
        reordenarCards();
        document.dispatchEvent(new Event('ficha:changed'));
        offerUndo('Poder removido', () => {
            if (Array.from(containerCards.children).some(outro => outro.dataset.cardId === cardId)) return;
            lembrarCartao('poder:' + cardId, estavaAberto);
            if (card.dataset.herancaPower === 'true') {
                const adquirido = document.querySelector('[data-field="habilidadeAdquirida"]');
                if (adquirido) adquirido.checked = true;
            }
            containerCards.appendChild(card);
            atualizarTotalPt();
            reordenarCards();
            document.dispatchEvent(new CustomEvent('poderes:desfeito', { detail: linhas }));
            document.dispatchEvent(new Event('ficha:changed'));
        });
    });

    card.querySelector('.btn-summarize').addEventListener('click', () => {
        const isCollapsed = card.dataset.collapsed === 'true';
        toggleCard(card, !isCollapsed);
        if (isCollapsed) autoResize();
        lembrarCartao('poder:' + cardId, isCollapsed);
    });

    return card;
}

export function getPoderesCatalogo() {
    return poderesLoader.getData();
}

function atualizarStatusAdicao(mensagem = '') {
    const busca = inputBusca?.closest('.container-big-infos');
    if (!busca) return;
    let status = busca.parentElement.querySelector('.power-add-status');
    if (!status && mensagem) {
        status = document.createElement('p');
        status.className = 'power-add-status easy-disclaimer';
        status.setAttribute('role', 'status');
        busca.after(status);
    }
    if (status) {
        status.textContent = mensagem;
        status.hidden = !mensagem;
    }
}

function localizarPoderCatalogo(nome) {
    const chave = normalizarNomePoder(nome);
    return getPoderesCatalogo().find(poder => normalizarNomePoder(poder.nome) === chave);
}

export function adicionarPoderCatalogo(powerData, cor) {
    if (!containerCards || !powerData) return null;
    const chave = chaveRepeticaoPoder(powerData.nome);
    if (chave && Array.from(containerCards.querySelectorAll('.card-power'))
        .some(card => chaveRepeticaoPoder(nomeDoPoderNoCartao(card)) === chave)) {
        atualizarStatusAdicao(`${powerData.nome} já está na ficha.`);
        return null;
    }
    atualizarStatusAdicao();
    const nomeCatalogo = localizarPoderCatalogo(powerData.nome)?.nome;
    const card = criarCardPower({ ...powerData, nomeCatalogo }, '', cor || powerData.cor || 'Vermelho');
    containerCards.appendChild(card);
    atualizarTotalPt();
    reordenarCards();
    document.dispatchEvent(new Event('ficha:changed', { bubbles: true }));
    return card;
}

function adicionarPoderDoBusca() {
    if (!inputBusca) return;
    const nomeDigitado = inputBusca.value.trim();
    const corParaCard = currentSelectedColor !== null ? currentSelectedColor : 'Vermelho';

    if (nomeDigitado === '') {
        const novoCard = criarCardPower(null, '', corParaCard);
        containerCards.appendChild(novoCard);
        atualizarTotalPt();
        reordenarCards();
    } else {
        let poderEncontrado = null;
        if (!poderesLoader.hasError() && !poderesLoader.isLoading()) {
            poderEncontrado = localizarPoderCatalogo(nomeDigitado);
        }
        if (poderEncontrado) {
            const cor = currentSelectedColor || poderEncontrado.cor || 'Vermelho';
            adicionarPoderCatalogo(poderEncontrado, cor);
        } else {
            const novoCard = criarCardPower(null, nomeDigitado, corParaCard);
            containerCards.appendChild(novoCard);
            atualizarTotalPt();
            reordenarCards();
        }
    }
    currentSelectedColor = null;
    atualizarCategoryDot();
    inputBusca.value = '';
    fecharAutocomplete();
    inputBusca.focus();
}

// ---------- Autocomplete (com suporte a erro e loading) ----------
function criarAutocomplete() {
    let dropdown = document.querySelector('.autocomplete-powers-dropdown');
    if (!dropdown) {
        dropdown = document.createElement('div');
        dropdown.className = 'autocomplete-powers-dropdown';
        const container = inputBusca.closest('.power-container-searcher');
        container.style.position = 'relative';
        container.appendChild(dropdown);
    }
    return dropdown;
}

function fecharAutocomplete() {
    const dropdown = document.querySelector('.autocomplete-powers-dropdown');
    if (dropdown) dropdown.style.display = 'none';
}

function mostrarAutocomplete(query) {
    const dropdown = criarAutocomplete();
    
    if (poderesLoader.isLoading() || poderesLoader.hasError()) {
        return;
    }
    
    // Sem query
    if (!query || query.trim() === '') {
        fecharAutocomplete();
        return;
    }
    
    const qNorm = normalizar(query);
    const resultados = poderesLoader.getData().filter(p => normalizar(p.nome).includes(qNorm)).slice(0, 8);
    if (resultados.length === 0) {
        return;
    }

    dropdown.innerHTML = '';
    resultados.forEach(p => {
        const item = document.createElement('div');
        item.className = 'autocomplete-item-power';
        const bolinha = `<span class="autocomplete-cor-dot" style="background-color:${corCSSMap[p.cor] || '#ccc'}"></span>`;
        item.innerHTML = `${bolinha}<strong>${escapeHtml(p.nome)}</strong><span>PT: ${p.ptCost}</span>`;
        // mousedown prevents blur; click fills the input (user presses Enter to add)
        item.addEventListener('mousedown', e => e.preventDefault());
        item.addEventListener('click', () => {
            adicionarPoderCatalogo(p, p.cor || 'Vermelho');
            currentSelectedColor = null;
            atualizarCategoryDot();
            inputBusca.value = '';
            fecharAutocomplete();
            inputBusca.focus();
        });
        dropdown.appendChild(item);
    });
    dropdown.style.display = 'block';
    dropdown.style.width = inputBusca.offsetWidth + 'px';
}

function setupAutocompleteKeyboard() {
    let currentIndex = -1;
    inputBusca.addEventListener('keydown', (e) => {
        const dropdown = document.querySelector('.autocomplete-powers-dropdown');
        const isDropdownVisible = dropdown && dropdown.style.display === 'block';
        const items = isDropdownVisible ? dropdown.querySelectorAll('.autocomplete-item-power') : [];

        if (isDropdownVisible && items.length) {
            // Navegação com setas ou Tab quando dropdown está visível
            if (e.key === 'ArrowDown' || e.key === 'Tab') {
                e.preventDefault();
                currentIndex = (currentIndex + 1) % items.length;
                items.forEach((item, i) => item.classList.toggle('autocomplete-item-power--active', i === currentIndex));
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                currentIndex = (currentIndex - 1 + items.length) % items.length;
                items.forEach((item, i) => item.classList.toggle('autocomplete-item-power--active', i === currentIndex));
                return;
            }
            if (e.key === 'Enter') {
                e.preventDefault();
                if (currentIndex >= 0 && items[currentIndex]) {
                    items[currentIndex].click();   // seleciona o item do autocomplete
                    return;
                }
            }
            if (e.key === 'Escape') {
                fecharAutocomplete();
                return;
            }
        }

        // Se o dropdown NÃO está visível, ou está mas não há item selecionado, Enter chama adicionar
        if (e.key === 'Enter') {
            e.preventDefault();
            adicionarPoderDoBusca();
        }
    });

    // Fechar dropdown ao clicar fora
    document.addEventListener('click', (e) => {
        const dropdown = document.querySelector('.autocomplete-powers-dropdown');
        if (!inputBusca.contains(e.target) && !dropdown?.contains(e.target)) fecharAutocomplete();
    });
}

// ---------- Inicialização (assíncrona) ----------
export async function initPowers() {
    await poderesLoader.load();
    
    containerCards = document.querySelector('.powers-container');
    if (!containerCards) return console.error('[Powers] .powers-container não encontrado');
    inputBusca = document.querySelector('.power-searchbox input');
    if (!inputBusca) return console.error('[Powers] .power-searchbox input não encontrado');
    ptAtualInput = document.querySelector('.total-pt input[data-field="pt-atual"]');

    btnAdicionar = document.getElementById('btn-add-power');
    if (!btnAdicionar) {
        const containerSearcher = document.querySelector('.power-container-searcher');
        if (containerSearcher) {
            btnAdicionar = document.createElement('button');
            btnAdicionar.id = 'btn-add-power';
            btnAdicionar.type = 'button';
            btnAdicionar.className = 'btn-add-power';
            btnAdicionar.innerHTML = '<span class="material-symbols-outlined" style="font-size:15px;" aria-hidden="true">add</span>';
            containerSearcher.appendChild(btnAdicionar);
        } else return console.error('[Powers] .power-container-searcher não encontrado');
    }
    btnAdicionar.addEventListener('click', adicionarPoderDoBusca);

    btnCategorySearch = document.querySelector('.power-container-searcher .power-category');
    if (btnCategorySearch) {
        btnCategorySearch.innerHTML = '<span class="category-color-dot"></span>';
        btnCategorySearch.classList.add('power-category--dot');
        btnCategorySearch.style.cursor = 'pointer';
        btnCategorySearch.addEventListener('click', (e) => {
            e.stopPropagation();
            abrirColorDropdown(btnCategorySearch, currentSelectedColor, (novaCor) => {
                currentSelectedColor = novaCor;
                atualizarCategoryDot();
            });
        });
    }

    setupColorDropdownEvents();

    inputBusca.addEventListener('input', (e) => {
        atualizarStatusAdicao();
        mostrarAutocomplete(e.target.value);
    });
    inputBusca.addEventListener('blur', () => setTimeout(fecharAutocomplete, 200));
    setupAutocompleteKeyboard();

    // Remove cards estáticos de exemplo
    document.querySelectorAll('.powers-container .card-power').forEach(card => card.remove());
    bindEmptyHint(containerCards, '.card-power', 'Nenhum poder ainda.');

    document.body.addEventListener('input', (e) => {
        if (e.target.classList?.contains('pt-cost-input')) atualizarTotalPt();
    });

    // Listener do sistema de herança: adiciona/remove o poder automaticamente
    document.addEventListener('heranca:atualizar-poder', (e) => {
        if (e.detail) {
            adicionarPoderHeranca(e.detail);
        } else {
            removerPoderHeranca();
        }
        atualizarTotalPt();
    });

    console.log('[Powers] Inicializado com sucesso');
}

export function getPowersState() {
    if (!containerCards) return [];
    return Array.from(containerCards.querySelectorAll('.card-power')).map(card => ({
        id: card.getAttribute('data-card-id'),
        ptCost: parseInt(card.querySelector('.pt-cost-input')?.value, 10) || 0,
        nome: card.querySelector('.power-name-input')?.value || '',
        otherCosts: card.querySelector('.other-costs-input')?.value || '',
        descricao: card.querySelector('.power-desc-textarea')?.value || '',
        cor: card.dataset.cor || 'Vermelho',
        herancaPower: card.dataset.herancaPower === 'true',
        escolha: card.dataset.escolha || '',
        ...(card.dataset.nomeCatalogo ? { nomeCatalogo: card.dataset.nomeCatalogo } : {}),
    }));
}

export function setPowersState(data) {
    if (!containerCards || !Array.isArray(data)) return;
    containerCards.innerHTML = '';
    data.forEach(p => {
        const card = criarCardPower({
            nome: p.nome, ptCost: p.ptCost, otherCosts: p.otherCosts,
            descricao: p.descricao, cor: p.cor,
            nomeCatalogo: p.nomeCatalogo || localizarPoderCatalogo(p.nome)?.nome,
        }, '', p.cor, p.id || '', typeof p.collapsed === 'boolean' ? !p.collapsed : undefined);
        if (p.herancaPower) _marcarComoPoderHeranca(card);
        if (p.escolha) card.dataset.escolha = p.escolha;
        containerCards.appendChild(card);
    });
    atualizarTotalPt();
    reordenarCards();
}

// ---------- Herança power ----------

function _marcarComoPoderHeranca(card) {
    card.dataset.herancaPower = 'true';
    // Ao remover o card manualmente, desmarca o checkbox habilidadeAdquirida
    card.querySelector('.btn-remove-power')?.addEventListener('click', () => {
        const cb = document.querySelector('[data-field="habilidadeAdquirida"]');
        if (cb && cb.checked) {
            cb.checked = false;
            cb.dispatchEvent(new Event('change', { bubbles: true }));
        }
    });
}

export function removerPoderHeranca() {
    if (!containerCards) return;
    containerCards.querySelectorAll('.card-power[data-heranca-power="true"]').forEach(card => card.remove());
    atualizarTotalPt();
}

export function adicionarPoderHeranca(poderData) {
    if (!containerCards) return;
    const atual = containerCards.querySelector('.card-power[data-heranca-power="true"]');
    if (atual && normalizarNomePoder(nomeDoPoderNoCartao(atual)) === normalizarNomePoder(poderData.nome)) return;
    removerPoderHeranca();
    const nomeCatalogo = localizarPoderCatalogo(poderData.nome)?.nome;
    const card = criarCardPower({ ...poderData, nomeCatalogo }, '', poderData.cor || 'Verde');
    _marcarComoPoderHeranca(card);
    containerCards.appendChild(card);
    atualizarTotalPt();
    reordenarCards();
}
