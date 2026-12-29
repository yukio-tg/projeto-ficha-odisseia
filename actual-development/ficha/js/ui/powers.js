// ui/powers.js
'use strict';

import { normalizar, escapeHtml, marcarTrecho, buscarPorNome } from '../core/utils.js';
import { createDataLoader } from '../core/data-loader.js';
import { comPmAMais, completarCusto, recursoDoCusto } from '../core/custo-poder.js';
import { isHydrating } from '../core/state.js';
import { getIncrementos, getEfeitoAtivo } from '../core/incrementos.js';
import { chaveRepeticaoPoder, normalizarNomePoder, partesDoAspecto, PREFIXO_ASPECTO } from '../core/efeitos-passivos.js';
import { offerUndo, bindEmptyHint, showCatalogWarning } from './escrita-ui.js';
import { cartaoAberto, lembrarCartao, esquecerCartao } from '../core/card-state.js';
import { setupAccordion, isAccordionOpen, notifyFichaChanged } from '../core/dom-helpers.js';
import { criarVisor, criarBotaoExcluir, lixeiraAoLadoDaDescricao, ligarVistaDescricao } from './combat.js';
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

// `origem` do catálogo → subtítulo do cartão, que o jogador pode reescrever. MIGRAÇÃO HABILIDADES: a partir de 15/01/2027, tirar o `export`
export const ORIGENS = { classe: 'Classe', ramo: 'Ramo', geral: 'Geral', habito: 'Hábito', heranca: 'Herança', aspecto: 'Aspecto', mal: 'Mal' };
// Cor de cada tipo de poder. Vale enquanto o jogador não escolher outra para o cartão.
const COR_DO_TIPO = { classe: 'Vermelho', ramo: 'Vermelho escuro', geral: 'Laranja', habito: 'Azul', heranca: 'Verde', aspecto: 'Roxo', mal: 'Roxo' };
const corDoTipo = tipo => normalizarCor(COR_DO_TIPO[tipo] || 'Vermelho');

let containerCards;
let inputBusca;
let ptAtualInput;
let btnAdicionar;
let btnCategorySearch;
let corDaBusca = ''; // cor do próximo cartão; '' segue o tipo do poder
let cardCounter = 0;

// ---------- Funções auxiliares ----------

export function nomeDoPoderNoCartao(card) {
    return card.dataset.nomeCatalogo || card.querySelector('.power-name-input')?.value || '';
}

/** Linhas do log que este cartão pôs: o id delas começa pelo id dele. */
export function linhasDoCartao(card) {
    return getIncrementos().filter(linha => linha.id.startsWith(`poder_${card.dataset.cardId}_`));
}

/** Poder de monstro nesta aba é do personagem, venha do livro, do Grimório ou da Marca da Maldição; os da Besta ficam na aba dela. */
export function ehAspectoDoPersonagem(card) {
    return Boolean(partesDoAspecto(nomeDoPoderNoCartao(card)));
}

export function fonteDoPoderNoCartao(card) {
    return {
        id: card.dataset.cardId,
        nome: (ehAspectoDoPersonagem(card) ? PREFIXO_ASPECTO : '') + nomeDoPoderNoCartao(card),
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

/** Cor do tipo: vale a origem escrita sob o nome; sem ela, a do livro. */
function corDoTipoNoCartao(card) {
    const escrito = normalizar(card.querySelector('.power-origem').value).trim().split(/\W/)[0];
    return corDoTipo(COR_DO_TIPO[escrito] ? escrito
        : ehAspectoDoPersonagem(card) ? 'aspecto' : localizarPoderCatalogo(nomeDoPoderNoCartao(card))?.origem);
}

function pintarCard(card, cor) {
    card.dataset.cor = cor;
    card.style.setProperty('--reacao-cor', corVisivel(cor || corDoTipoNoCartao(card)));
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
                <span class="reacao-stat-chip power-auto-badge" role="img" title="Automático: já entra nas contas da ficha" aria-label="Automático: já entra nas contas da ficha" hidden><span class="material-symbols-outlined" aria-hidden="true">auto_awesome</span></span>
                <span class="reacao-stat-chip power-falta" role="img" title="Falta uma escolha neste poder" aria-label="Falta uma escolha neste poder" hidden><span class="material-symbols-outlined" aria-hidden="true">warning</span></span>
            </span>
            <span class="combat-card__chevron ataque-minimizar btn-summarize material-symbols-outlined" aria-hidden="true">expand_more</span>
        </div>
        <div class="combat-card__body body-power" hidden>
            <div class="ataque-notas__linha">
                <textarea class="combat-textarea power-desc-textarea" data-field="${cardId}_desc" placeholder="Descrição da habilidade…" rows="2" aria-label="Descrição da habilidade">${escapeHtml(descricao)}</textarea>
            </div>
            <p class="power-situacao texto-formatado" role="status" hidden></p>
        </div>`;

    pintarCard(card, cor);
    ligarPt(card.querySelector('.power-pt'));
    const custo = card.querySelector('.other-costs-input');
    const corDoCusto = () => { custo.parentElement.dataset.recurso = recursoDoCusto(custo.value); };
    const visor = criarVisor(custo, {
        nome: 'custo', classe: 'other-costs-input',
        aoEditar(texto) { custo.value = texto; corDoCusto(); },
        aoSair() { custo.value = completarCusto(custo.value); corDoCusto(); pintarCustoDoPoder(card); },
    });
    visor.addEventListener('focus', () => { visor.value = custo.value; }); // edita-se o custo escrito, sem o Alquebrado
    visor.addEventListener('keydown', e => { if (e.key === 'Enter') visor.blur(); });
    corDoCusto();
    pintarCustoDoPoder(card);
    // o nome é textarea só para quebrar em duas linhas: Enter confirma e texto colado perde as quebras
    const campoNome = card.querySelector('.power-name-input');
    campoNome.addEventListener('input', () => { if (campoNome.value.includes('\n')) campoNome.value = campoNome.value.replace(/\s*\n\s*/g, ' '); });
    card.querySelectorAll('.power-titulo > *').forEach(campo => {
        campo.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); campo.blur(); }
        });
        campo.addEventListener('input', () => pintarCard(card, card.dataset.cor)); // o nome e a origem dizem o tipo
    });
    mostrarIcone(card, iconeValido(icone) ? icone : iconeDoLivro(nomeCatalogo || nome));
    const btnIcone = card.querySelector('.power-icone');
    btnIcone.addEventListener('click', () => abrirPaleta(btnIcone, card.dataset.cor, nova => {
        pintarCard(card, nova);
        notifyFichaChanged();
    }, card.dataset.icone, novo => {
        mostrarIcone(card, novo);
        notifyFichaChanged();
    }, corDoTipoNoCartao(card)));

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
    // o que o cartão trouxe (Hábito Forçado) sai e volta com ele
    const cartoes = [card, ...getCards().filter(outro => outro.dataset.dependeDe === cardId)];
    const linhas = cartoes.flatMap(linhasDoCartao);
    // apagar o hábito trazido limpa a escolha de quem o trouxe; senão ele voltaria na mesma hora
    const dono = getCards().find(outro => outro.dataset.cardId === card.dataset.dependeDe);
    const escolhaDoDono = dono?.dataset.escolha;
    if (escolhaDoDono) dono.dataset.escolha = '';
    const adquirida = cartoes.some(c => c.dataset.herancaPower === 'true') && document.querySelector('[data-field="habilidadeAdquirida"]');

    const lugares = cartoes.map(c => {
        const lugar = { c, coluna: c.parentElement, proximo: c.nextElementSibling, aberto: isAccordionOpen(c) };
        esquecerCartao('poder:' + c.dataset.cardId);
        c.remove();
        return lugar;
    });
    atualizarTotalPt();
    notifyFichaChanged();
    const outras = cartoes.slice(1).map(nomeDoPoderNoCartao);
    offerUndo(outras.length ? `${nomeDoPoderNoCartao(card)} e ${outras.join(', ')} removidas` : 'Habilidade removida', () => {
        if (getCards().some(outro => outro.dataset.cardId === cardId)) return;
        if (adquirida) adquirida.checked = true;
        if (escolhaDoDono) dono.dataset.escolha = escolhaDoDono;
        // de trás para a frente: o vizinho de um pode ser o outro que saiu
        lugares.reverse().forEach(({ c, coluna, proximo, aberto }) => {
            lembrarCartao('poder:' + c.dataset.cardId, aberto);
            coluna.insertBefore(c, proximo?.parentElement === coluna ? proximo : null);
        });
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
    // sem cor escolhida, o cartão segue a do tipo do poder (COR_DO_TIPO)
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
        dropdown.setAttribute('role', 'listbox');
        dropdown.setAttribute('aria-label', 'Poderes encontrados');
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

/** "Ramo · Mão Ampla", "Classe · Certeiro", "Hábito · luta" */
function origemPorExtenso(poder) {
    return [ORIGENS[poder.origem], poder.ramo || poder.classe || poder.habito].filter(Boolean).join(' · ');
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
    
    const resultados = buscarPorNome(poderesLoader.getData(), query);
    if (resultados.length === 0) {
        fecharAutocomplete();
        return;
    }

    dropdown.innerHTML = '';
    resultados.forEach(p => {
        const item = document.createElement('div');
        item.className = 'autocomplete-item-power';
        item.setAttribute('role', 'option');
        item.style.setProperty('--reacao-cor', corVisivel(corDaBusca || corDoTipo(p.origem))); // o ícone já sai na cor que o cartão vai ter
        item.innerHTML = `
            <span class="power-pt" title="Pontos de Treino"><b>${Number(p.ptCost) || 0}</b></span>
            <span class="power-icone">${svgIcone(iconeValido(p.icone) ? p.icone : ICONE_PADRAO)}</span>
            <span class="autocomplete-power__texto">
                <strong>${marcarTrecho(p.nome, query)}</strong>
                <small>${escapeHtml(origemPorExtenso(p))}</small>
            </span>`;
        // mousedown prevents blur; click fills the input (user presses Enter to add)
        item.addEventListener('mousedown', e => e.preventDefault());
        item.addEventListener('click', () => {
            adicionarPoderCatalogo(p, corDaBusca);
            limparBusca();
        });
        dropdown.appendChild(item);
    });
    dropdown.style.display = 'block';
    dropdown.scrollTop = 0;
}

function setupAutocompleteKeyboard() {
    let currentIndex = -1;
    const marcar = items => items.forEach((item, i) => {
        item.classList.toggle('autocomplete-item-power--active', i === currentIndex);
        item.setAttribute('aria-selected', i === currentIndex);
        if (i === currentIndex) item.scrollIntoView({ block: 'nearest' });
    });
    inputBusca.addEventListener('input', () => { currentIndex = -1; }); // a lista mudou
    inputBusca.addEventListener('keydown', (e) => {
        const dropdown = document.querySelector('.autocomplete-powers-dropdown');
        const isDropdownVisible = dropdown && dropdown.style.display === 'block';
        const items = isDropdownVisible ? dropdown.querySelectorAll('.autocomplete-item-power') : [];

        if (isDropdownVisible && items.length) {
            // Navegação com setas ou Tab quando dropdown está visível
            if (e.key === 'ArrowDown' || e.key === 'Tab') {
                e.preventDefault();
                currentIndex = (currentIndex + 1) % items.length;
                marcar(items);
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                currentIndex = (Math.max(currentIndex, 0) - 1 + items.length) % items.length;
                marcar(items);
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
        ...(card.dataset.dependeDe ? { dependeDe: card.dataset.dependeDe } : {}),
        ...(card.dataset.ptCheio ? { ptCheio: card.dataset.ptCheio } : {}),
        ...(card.dataset.nomeCatalogo ? { nomeCatalogo: card.dataset.nomeCatalogo } : {}),
    }));
}

// Erros do catálogo já corrigidos: a ficha salva guarda o texto antigo. Só troca o que está igual ao original.
const CORRECOES_CATALOGO = [
    { nome: 'Disparo Pesado', campo: 'descricao', de: 'Recebe +1d de dano extra em todos os seus golpes.', para: 'Recebe +1d de dano extra em todos os seus ataques à distância.' },
    { nome: 'Provocar', campo: 'descricao', de: 'Gastando 5 PM como ação de coesão pode fazer um teste de Convencer contra um teste de Perspicácia de um inimigo em até alcance curto. Se tiver sucesso, o inimigo não pode atacar ninguém, exceto você. O efeito cessa após o inimigo te atacar.', para: 'Gastando 5 PM como ação de coesão pode fazer um teste de Convencer contra um teste de Perspicácia de um inimigo em até alcance curto. Se tiver sucesso, o inimigo não pode atacar ninguém antes de você, ou seja, toda rodada de combate o inimigo precisa te atacar antes de qualquer outro alvo. O efeito cessa após o inimigo te atacar.' },
    { nome: 'Falar da Mãe', campo: 'descricao', de: 'Gastando 7 PM como ação de coesão pode fazer um teste de Convencer contra um teste de Perspicácia de um inimigo em até alcance curto. Se tiver sucesso, o inimigo não pode atacar ninguém, exceto você. O efeito cessa após o inimigo te atacar por duas rodadas seguidas.', para: 'Gastando 7 PM como ação de coesão pode fazer um teste de Convencer contra um teste de Perspicácia de um inimigo em até alcance curto. Se tiver sucesso, o inimigo não pode atacar ninguém antes de você, ou seja, toda rodada de combate o inimigo precisa te atacar antes de qualquer outro alvo. O efeito cessa após o inimigo te atacar por duas rodadas seguidas.' },
    { nome: 'Munição Mágica', campo: 'otherCosts', de: '-4 PM', para: 'Varia PM' },
    { nome: 'Impacto Inesperado', campo: 'otherCosts', de: '', para: '-8 PM' },
    { nome: 'Espírito Líder', campo: 'otherCosts', de: '-5 PM', para: '' },
    { nome: 'Foco', campo: 'otherCosts', de: '', para: '-10 PM' },
    { nome: 'Homebrew', campo: 'otherCosts', de: '', para: '-6 PM' },
    { nome: 'Invocar Magia Ancestral', campo: 'otherCosts', de: '', para: '-1 FÉ e -1 PM' },
    { nome: 'Entregar Alma ao Corpo', campo: 'otherCosts', de: '', para: 'Varia PM da Besta' },
    { nome: 'Uma Mente, Dois Corpos', campo: 'otherCosts', de: '-4 PM', para: '' },
];

function corrigirPoderSalvo(p) {
    const c = CORRECOES_CATALOGO.find(c => c.nome === (p.nomeCatalogo || p.nome) && p[c.campo] === c.de);
    return c ? { ...p, [c.campo]: c.para } : p;
}

export function setPowersState(data) {
    if (!containerCards || !Array.isArray(data)) return;
    getCards().forEach(card => card.remove());
    const colunas = getColunas();
    // ficha salva antes das colunas: metade de cada lado
    const semColunas = !data.some(p => Number.isInteger(p.coluna));
    data.map(corrigirPoderSalvo).forEach((p, i) => {
        const card = criarCardPower({
            nome: p.nome, ptCost: p.ptCost, otherCosts: p.otherCosts,
            descricao: p.descricao, cor: normalizarCor(p.cor), icone: p.icone,
            subtitulo: p.subtitulo, // ficha antiga não tem: sai do livro
            nomeCatalogo: p.nomeCatalogo || localizarPoderCatalogo(p.nome)?.nome,
        }, p.id, typeof p.collapsed === 'boolean' ? !p.collapsed : undefined);
        if (p.herancaPower) card.dataset.herancaPower = 'true';
        if (p.escolha) card.dataset.escolha = p.escolha;
        if (p.dependeDe) card.dataset.dependeDe = p.dependeDe;
        if (p.ptCheio) card.dataset.ptCheio = p.ptCheio;
        (colunas[semColunas ? +(i >= data.length / 2) : p.coluna] || colunas[0]).appendChild(card);
    });
    getCards().forEach(card => pintarCard(card, card.dataset.cor)); // com todos na ficha, os que dependem de outro acham o dono
    atualizarTotalPt();
}

// ---------- Poderes que trazem outro cartão ----------

const MAO_NO_LEME = 'Mão no Leme';
const PRUDENTE = 'Distribuição Prudente';
const temNomeDe = (card, nome) => normalizarNomePoder(nomeDoPoderNoCartao(card)) === normalizarNomePoder(nome);

/**
 * Mão no Leme com Distribuição Prudente já comprada: o PT dela cai pela metade e a dependência inverte
 * (Mão no Leme passa a sair com ela). Sem o par, o PT cheio volta.
 */
function inverterMaoNoLeme(cards) {
    const leme = cards.find(c => temNomeDe(c, MAO_NO_LEME));
    const prudente = cards.find(c => temNomeDe(c, PRUDENTE) && !c.dataset.dependeDe);
    const metade = cheio => Math.floor(cheio / 2);
    let mudou = false;
    if (leme) {
        if (prudente) leme.dataset.dependeDe = prudente.dataset.cardId;
        else delete leme.dataset.dependeDe;
    }
    cards.filter(c => c.dataset.ptCheio && !(leme && c === prudente)).forEach(c => {
        const pt = c.querySelector('.pt-cost-input');
        if (Number(pt.value) === metade(Number(c.dataset.ptCheio))) { pt.value = c.dataset.ptCheio; mudou = true; }
        delete c.dataset.ptCheio;
    });
    if (leme && prudente && !prudente.dataset.ptCheio) {
        const pt = prudente.querySelector('.pt-cost-input');
        if (Number(pt.value)) {
            prudente.dataset.ptCheio = pt.value;
            pt.value = metade(Number(pt.value));
            mudou = true;
        }
    }
    return mudou;
}

/** O custo de uso já com o PM a mais do Alquebrado. */
function pintarCustoDoPoder(card) {
    const visor = card.querySelector('[data-visor="custo"]'), { value } = card.querySelector('.other-costs-input');
    if (visor !== document.activeElement) visor.value = getEfeitoAtivo('custo-pm:mais1') ? comPmAMais(value) : value;
}

/** Uma Mente, Dois Corpos: o Ataque Coordenado mostra a metade do custo. Um custo escrito pelo jogador não muda. */
export function atualizarCustoCoordenado() {
    const [de, para] = getEfeitoAtivo('custo-metade:Ataque Coordenado') ? ['-8 PM', '-4 PM'] : ['-4 PM', '-8 PM'];
    getCards().filter(c => temNomeDe(c, 'Ataque Coordenado')).forEach(card => {
        const custo = card.querySelector('.other-costs-input');
        if (custo.value === de) custo.value = para;
    });
    getCards().forEach(pintarCustoDoPoder);
}

/** Nome do cartão que este poder traz para a ficha; vazio se não traz nenhum. */
function nomeDoDependente(dono) {
    if (temNomeDe(dono, MAO_NO_LEME)) return dono.dataset.dependeDe ? '' : PRUDENTE;
    return ['habito', 'aspecto-bio'].includes(dono.dataset.escolhaTipo) ? dono.dataset.escolha || '' : '';
}

const esconderExcluir = card => { card.querySelector('.combat-card__excluir').style.display = 'none'; };

/** Texto e custo de um aspecto como estão no livro; lá o grau I leva o número ("Ágil I"). */
export function aspectoDoLivro(nome) {
    const { descricao = '', otherCosts = '', icone } = localizarPoderCatalogo(nome) || localizarPoderCatalogo(`${nome} I`) || {};
    return { nome, descricao, otherCosts, icone };
}

function dadosDoDependente(dono) {
    const nome = nomeDoDependente(dono);
    if (!nome) return null;
    if (dono.dataset.escolhaTipo === 'aspecto-bio') {
        return aspectoDoLivro(nome);
    }
    const poder = localizarPoderCatalogo(nome);
    return poder && (nome === PRUDENTE ? { ...poder, ptCost: 0 } : poder);
}

/** O que Hábito Forçado, Marca da Maldição e Mão no Leme trazem é um cartão próprio, que entra, troca e sai com eles. */
export function sincronizarDependentes(notificar = true) {
    if (!containerCards) return;
    const cards = getCards();
    let mudou = inverterMaoNoLeme(cards);
    const donos = new Map(cards.filter(nomeDoDependente).map(c => [c.dataset.cardId, c]));
    const prontos = new Set();
    cards.filter(c => c.dataset.dependeDe && !temNomeDe(c, MAO_NO_LEME)).forEach(card => {
        const dono = donos.get(card.dataset.dependeDe);
        if (dono && !prontos.has(dono) && nomeDoPoderNoCartao(card) === nomeDoDependente(dono)) {
            prontos.add(dono);
            // sem escolha para limpar: este cartão só sai com o Mão no Leme
            if (temNomeDe(dono, MAO_NO_LEME)) esconderExcluir(card);
            return;
        }
        esquecerCartao('poder:' + card.dataset.cardId);
        card.remove();
        mudou = true;
    });
    donos.forEach(dono => {
        const poder = !prontos.has(dono) && dadosDoDependente(dono);
        if (!poder) return;
        const card = criarCardPower({ ...poder, nomeCatalogo: poder.nome, cor: '', subtitulo: nomeDoPoderNoCartao(dono) });
        card.dataset.dependeDe = dono.dataset.cardId;
        if (temNomeDe(dono, MAO_NO_LEME)) esconderExcluir(card);
        dono.after(card);
        pintarCard(card, ''); // já ligado ao dono: o aspecto se reconhece por ele
        mudou = true;
    });
    if (!mudou) return;
    atualizarTotalPt({ notificar });
    if (notificar) notifyFichaChanged();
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
