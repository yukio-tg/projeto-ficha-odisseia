// ui/powers.js
'use strict';

import { normalizar, escapeHtml } from '../core/utils.js';
import { createDataLoader } from '../core/data-loader.js';
import { completarCusto, recursoDoCusto } from '../core/custo-poder.js';
import { isHydrating } from '../core/state.js';
import { getIncrementos } from '../core/incrementos.js';
import { chaveRepeticaoPoder, linhasDesejadas, normalizarNomePoder } from '../core/efeitos-passivos.js';
import { offerUndo, bindEmptyHint, showCatalogWarning } from './escrita-ui.js';
import { cartaoAberto, lembrarCartao, esquecerCartao } from '../core/card-state.js';
import { setupAccordion, isAccordionOpen, notifyFichaChanged } from '../core/dom-helpers.js';
import { criarBotaoExcluir, lixeiraAoLadoDaDescricao, ligarVistaDescricao } from './combat.js';
import { ligarArrasteCards } from './arraste-cards.js';
import { abrirPaleta, corVisivel, normalizarCor } from './cores-cartao.js';
import { ICONE_PADRAO, iconeValido, svgIcone } from '../config/icones-poder.js';
import { MALS_MONSTRO } from '../core/grimorio-acesso.js';

// ========== Configuração ==========
const poderesLoader = createDataLoader('/ficha/data/poderes.json', 'Powers', null, {
    onError() {
        showCatalogWarning('tab-habilidades', 'Não foi possível carregar o catálogo de poderes. A busca do livro não está disponível.');
    },
});

// `origem` do catálogo → subtítulo do cartão, que o jogador pode reescrever
const ORIGENS = { classe: 'Classe', ramo: 'Ramo', geral: 'Geral', habito: 'Hábito', heranca: 'Herança', aspecto: 'Aspecto', mal: 'Mal' };

let containerCards;
let inputBusca;
let ptAtualInput;
let btnAdicionar;
let btnCategorySearch;
let corDaBusca = ''; // cor do próximo cartão; '' segue o tema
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

// ---------- Colunas ----------

const getColunas = () => [...containerCards.querySelectorAll('.powers-coluna')];
const getCards = () => [...containerCards.querySelectorAll('.card-power')];

/** Cartão novo entra no fim da coluna com menos habilidades. */
function adicionarNaColuna(card) {
    const [esquerda, direita] = getColunas();
    (direita.childElementCount < esquerda.childElementCount ? direita : esquerda).appendChild(card);
}

// ---------- Card ----------

function pintarCard(card, cor) {
    card.dataset.cor = cor;
    card.style.setProperty('--reacao-cor', corVisivel(cor));
}

/** Ícone com que o livro apresenta o poder. Depois disso o ícone é do cartão: trocar o nome não o muda. */
function iconeDoLivro(nome) {
    // a ficha escreve alguns nomes de outro jeito: "Ágil" (monstro) é "Ágil I" no catálogo, "Lucro!" (Herança) é "Lucro"
    const poder = localizarPoderCatalogo(nome) || localizarPoderCatalogo(`${nome} I`) || localizarPoderCatalogo(nome.replace(/!$/, ''));
    return poder?.icone || MALS_MONSTRO.find(m => nome === `Mal: ${m.nome}`)?.icone || ICONE_PADRAO;
}

function mostrarIcone(card, icone) {
    card.dataset.icone = icone;
    card.querySelector('.power-icone').innerHTML = svgIcone(icone);
}

// Pontos de Treino: clicar seleciona, digitar troca (até 2 algarismos).
function ligarPt(pt) {
    const campo = pt.querySelector('.pt-cost-input');
    campo.addEventListener('click', () => campo.select());
    campo.addEventListener('input', () => {
        const limpo = campo.value.replace(/\D/g, '').slice(0, 2);
        if (campo.value !== limpo) campo.value = limpo;
    });
    campo.addEventListener('change', () => { campo.value = Number(campo.value) || 0; });
    campo.addEventListener('keydown', e => { if (e.key === 'Enter') campo.blur(); });
}

// Mesmo desenho dos cartões do Combate (combate.css, .combate-quadro .combat-card).
// `idFixo`: id gravado na ficha (o poder mantém o cartão aberto/fechado ao recarregar).
// `abertoLegado`: estado de fichas antigas, que o gravavam no próprio cartão.
function criarCardPower({ nome = '', ptCost = 0, otherCosts = '', descricao = '', cor = '', icone, nomeCatalogo, origem, subtitulo } = {}, idFixo = '', abertoLegado) {
    const cardId = idFixo || `power_${Date.now()}_${cardCounter++}`;
    const chave = 'poder:' + cardId;
    const card = document.createElement('div');
    card.className = 'combat-card card-power';
    card.dataset.cardId = cardId;
    if (nomeCatalogo) card.dataset.nomeCatalogo = nomeCatalogo;

    subtitulo ??= ORIGENS[origem || localizarPoderCatalogo(nomeCatalogo || nome)?.origem] || '';

    card.innerHTML = `
        <div class="combat-card__header" role="button" tabindex="0" aria-expanded="false">
            <button type="button" class="ataque-alca material-symbols-outlined" title="Arraste para mover" aria-label="Mover habilidade (setas)">drag_indicator</button>
            <div class="combat-card__header-left">
                <span class="power-pt" title="Pontos de Treino">
                    <input type="number" class="pt-cost-input" data-field="${cardId}_pt" value="${Number(ptCost) || 0}" min="0" max="99" step="1" inputmode="numeric" aria-label="Custo em Pontos de Treino">
                </span>
                <button type="button" class="power-icone" title="Trocar ícone e cor" aria-label="Escolher o ícone e a cor do cartão"></button>
                <span class="power-titulo">
                    <textarea class="combat-card__name-input power-name-input" data-field="${cardId}_nome" rows="1" placeholder="Nome da habilidade" aria-label="Nome da habilidade">${escapeHtml(nome)}</textarea>
                    <input type="text" class="power-origem" data-field="${cardId}_origem" value="${escapeHtml(subtitulo)}" placeholder="+ origem" title="De onde vem o poder" aria-label="De onde vem o poder">
                </span>
            </div>
            <span class="reacao-trilho">
                <label class="reacao-stat-chip power-custo"><input type="text" class="other-costs-input" data-field="${cardId}_other" value="${escapeHtml(completarCusto(otherCosts))}" placeholder="+" title="Custo de uso. Só o número vira PM. Para outro recurso, escreva PV ou FE." aria-label="Custo de uso em PM, PV ou FE"></label>
                <span class="reacao-stat-chip power-auto-badge" role="img" title="Automático: aplica efeitos no Log de Incrementos" aria-label="Automático: aplica efeitos no Log de Incrementos" hidden><span class="material-symbols-outlined" aria-hidden="true">auto_awesome</span></span>
            </span>
            <span class="combat-card__chevron ataque-minimizar btn-summarize material-symbols-outlined" aria-hidden="true">expand_more</span>
        </div>
        <div class="combat-card__body body-power" hidden>
            <div class="ataque-notas__linha">
                <textarea class="combat-textarea power-desc-textarea" data-field="${cardId}_desc" placeholder="Descrição da habilidade…" rows="2" aria-label="Descrição da habilidade">${escapeHtml(descricao)}</textarea>
            </div>
        </div>`;

    pintarCard(card, cor);
    ligarPt(card.querySelector('.power-pt'));
    const custo = card.querySelector('.other-costs-input');
    const corDoCusto = () => { custo.parentElement.dataset.recurso = recursoDoCusto(custo.value); };
    custo.addEventListener('input', corDoCusto);
    custo.addEventListener('change', () => { custo.value = completarCusto(custo.value); corDoCusto(); });
    custo.addEventListener('keydown', e => { if (e.key === 'Enter') custo.blur(); });
    corDoCusto();
    // o nome é textarea só para quebrar em duas linhas: Enter confirma e texto colado perde as quebras
    const campoNome = card.querySelector('.power-name-input');
    campoNome.addEventListener('input', () => { if (campoNome.value.includes('\n')) campoNome.value = campoNome.value.replace(/\s*\n\s*/g, ' '); });
    card.querySelectorAll('.power-titulo > *').forEach(campo => campo.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); campo.blur(); }
    }));
    mostrarIcone(card, iconeValido(icone) ? icone : iconeDoLivro(nomeCatalogo || nome));
    const btnIcone = card.querySelector('.power-icone');
    btnIcone.addEventListener('click', () => abrirPaleta(btnIcone, card.dataset.cor, nova => {
        pintarCard(card, nova);
        notifyFichaChanged();
    }, card.dataset.icone, novo => {
        mostrarIcone(card, novo);
        notifyFichaChanged();
    }));

    // Poderes novos abrem; depois vale o que esta pessoa deixou (guardado por pessoa, sem acender "não salvo")
    setupAccordion(card, {
        open: cartaoAberto(chave, true, abertoLegado),
        ignoreSelectors: ['.ataque-alca', '.power-pt', '.power-icone', '.power-titulo', '.reacao-stat-chip'],
        onUserToggle: aberto => lembrarCartao(chave, aberto),
    });
    criarBotaoExcluir(card, 'habilidade', () => removerCard(card));
    lixeiraAoLadoDaDescricao(card);
    ligarVistaDescricao(card.querySelector('.power-desc-textarea'), 'Descrição da habilidade (editar)');

    return card;
}

function removerCard(card) {
    const cardId = card.dataset.cardId;
    const estavaAberto = isAccordionOpen(card);
    const coluna = card.parentElement;
    const proximo = card.nextElementSibling;
    const ids = new Set(linhasDesejadas([fonteDoPoderNoCartao(card)]).map(linha => linha.id));
    const linhas = getIncrementos().filter(linha => ids.has(linha.id));
    const adquirida = card.dataset.herancaPower === 'true' && document.querySelector('[data-field="habilidadeAdquirida"]');

    esquecerCartao('poder:' + cardId);
    card.remove();
    atualizarTotalPt();
    notifyFichaChanged();
    offerUndo('Habilidade removida', () => {
        if (getCards().some(outro => outro.dataset.cardId === cardId)) return;
        lembrarCartao('poder:' + cardId, estavaAberto);
        if (adquirida) adquirida.checked = true;
        coluna.insertBefore(card, proximo?.parentElement === coluna ? proximo : null);
        atualizarTotalPt();
        document.dispatchEvent(new CustomEvent('poderes:desfeito', { detail: linhas }));
        notifyFichaChanged();
    });
    // o poder da Herança também desmarca "Habilidade" na aba Geral
    if (adquirida?.checked) {
        adquirida.checked = false;
        adquirida.dispatchEvent(new Event('change', { bubbles: true }));
    }
}

export function getPoderesCatalogo() {
    return poderesLoader.getData();
}

function pintarCorDaBusca() {
    btnCategorySearch?.style.setProperty('--amostra', corVisivel(corDaBusca));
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

export function adicionarPoderCatalogo(powerData, cor = '') {
    if (!containerCards || !powerData) return null;
    const chave = chaveRepeticaoPoder(powerData.nome);
    if (chave && Array.from(containerCards.querySelectorAll('.card-power'))
        .some(card => chaveRepeticaoPoder(nomeDoPoderNoCartao(card)) === chave)) {
        atualizarStatusAdicao(`${powerData.nome} já está na ficha.`);
        return null;
    }
    atualizarStatusAdicao();
    const nomeCatalogo = localizarPoderCatalogo(powerData.nome)?.nome;
    // `cor` do catálogo separa os poderes por origem; o cartão usa só a cor que o jogador escolher
    const card = criarCardPower({ ...powerData, nomeCatalogo, cor });
    adicionarNaColuna(card);
    atualizarTotalPt();
    notifyFichaChanged();
    return card;
}

function limparBusca() {
    corDaBusca = '';
    pintarCorDaBusca();
    inputBusca.value = '';
    fecharAutocomplete();
    inputBusca.focus();
}

function adicionarPoderDoBusca() {
    if (!inputBusca) return;
    const nome = inputBusca.value.trim();
    const doCatalogo = nome && !poderesLoader.hasError() && !poderesLoader.isLoading() && localizarPoderCatalogo(nome);
    if (doCatalogo) {
        adicionarPoderCatalogo(doCatalogo, corDaBusca);
    } else {
        adicionarNaColuna(criarCardPower({ nome, cor: corDaBusca }));
        atualizarTotalPt();
        notifyFichaChanged();
    }
    limparBusca();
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
        item.innerHTML = `<strong>${escapeHtml(p.nome)}</strong><span>PT: ${p.ptCost}</span>`;
        // mousedown prevents blur; click fills the input (user presses Enter to add)
        item.addEventListener('mousedown', e => e.preventDefault());
        item.addEventListener('click', () => {
            adicionarPoderCatalogo(p, corDaBusca);
            limparBusca();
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
        btnCategorySearch.addEventListener('click', () => abrirPaleta(btnCategorySearch, corDaBusca, nova => {
            corDaBusca = nova;
            pintarCorDaBusca();
        }));
        pintarCorDaBusca();
    }

    ligarArrasteCards(containerCards, {
        card: '.card-power',
        alca: '.ataque-alca',
        coluna: '.powers-coluna',
        criarSombra: () => Object.assign(document.createElement('div'), { className: 'ataque-sombra' }),
        // a coluna e a ordem no DOM são o que getPowersState grava
        aoMudar: notifyFichaChanged,
    });

    // o tom de cada cor depende do papel do tema
    document.addEventListener('ficha:tema-mudou', () => {
        getCards().forEach(card => pintarCard(card, card.dataset.cor));
        pintarCorDaBusca();
    });

    inputBusca.addEventListener('input', (e) => {
        atualizarStatusAdicao();
        mostrarAutocomplete(e.target.value);
    });
    inputBusca.addEventListener('blur', () => setTimeout(fecharAutocomplete, 200));
    setupAutocompleteKeyboard();

    bindEmptyHint(containerCards, '.card-power', 'Nenhuma habilidade ainda.');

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
    const colunas = getColunas();
    return getCards().map(card => ({
        id: card.dataset.cardId,
        coluna: colunas.indexOf(card.parentElement),
        ptCost: parseInt(card.querySelector('.pt-cost-input')?.value, 10) || 0,
        nome: card.querySelector('.power-name-input')?.value || '',
        subtitulo: card.querySelector('.power-origem')?.value ?? '',
        otherCosts: completarCusto(card.querySelector('.other-costs-input')?.value),
        descricao: card.querySelector('.power-desc-textarea')?.value || '',
        cor: card.dataset.cor,
        icone: card.dataset.icone,
        herancaPower: card.dataset.herancaPower === 'true',
        escolha: card.dataset.escolha || '',
        ...(card.dataset.nomeCatalogo ? { nomeCatalogo: card.dataset.nomeCatalogo } : {}),
    }));
}

export function setPowersState(data) {
    if (!containerCards || !Array.isArray(data)) return;
    getCards().forEach(card => card.remove());
    const colunas = getColunas();
    // ficha salva antes das colunas: metade de cada lado
    const semColunas = !data.some(p => Number.isInteger(p.coluna));
    data.forEach((p, i) => {
        const card = criarCardPower({
            nome: p.nome, ptCost: p.ptCost, otherCosts: p.otherCosts,
            descricao: p.descricao, cor: normalizarCor(p.cor), icone: p.icone,
            subtitulo: p.subtitulo, // ficha antiga não tem: sai do livro
            nomeCatalogo: p.nomeCatalogo || localizarPoderCatalogo(p.nome)?.nome,
        }, p.id, typeof p.collapsed === 'boolean' ? !p.collapsed : undefined);
        if (p.herancaPower) card.dataset.herancaPower = 'true';
        if (p.escolha) card.dataset.escolha = p.escolha;
        (colunas[semColunas ? +(i >= data.length / 2) : p.coluna] || colunas[0]).appendChild(card);
    });
    atualizarTotalPt();
}

// ---------- Herança power ----------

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
    const card = criarCardPower({ ...poderData, nomeCatalogo, origem: 'heranca' });
    card.dataset.herancaPower = 'true';
    adicionarNaColuna(card);
    atualizarTotalPt();
}
