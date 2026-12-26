import { getRadarAttrWrap, getAtributoBase } from '../core/radar-service.js';
import { periciasEstado, getTotalPericia, grauEfetivo } from './skills.js';
import { getBonusAtaque, getVantagem, somarDadosNaExpressao, incrementar } from '../core/incrementos.js';
import { CONDICOES_LISTA } from '../config/condicoes.js';
import { EFEITOS_CONDICOES, combinarEfeitos } from '../config/efeitos-condicoes.js';
import { uid, normalizar, escapeHtml } from '../core/utils.js';
import { setupAccordion, isAccordionOpen, setAccordionOpen } from '../core/dom-helpers.js';
import { cartaoAberto, lembrarCartao, esquecerCartao } from '../core/card-state.js';
import { ONUS_LISTA } from '../config/onus.js';
import { isHydrating, shouldWriteLevelAction } from '../core/state.js';
import { bindEmptyHint, offerUndo } from './escrita-ui.js';
import { formatarRolagem, formatarRolagemAtaque, compactarRolagem } from '../core/rolagem.js';
import { ligarArrasteCards } from './arraste-cards.js';
import { formatarDescricao } from '../core/descricao.js';

function normalizePresetClass(nome) {
    if (!nome) return '';
    return 'reacao--' + nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '') // remove acentos
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
}

function getPericiaMaxDice(nomePericia) {
    const pericia = periciasEstado.find(p => p.nome === nomePericia);
    if (!pericia) return 0;
    const mapaDice = { 0: 0, 1: 4, 2: 6, 3: 8, 4: 10, 5: 12 };
    return mapaDice[grauEfetivo(pericia)] || 0;
}
// ============================================================
// CARTÕES: abrir/fechar lembrado por pessoa e botão "Excluir" com desfazer
// ============================================================

/** Abre/fecha sem acender "não salvo": só guarda o estado desta pessoa (core/card-state.js). */
function aoAbrirFechar(chave) {
    return (aberto) => lembrarCartao(chave, aberto);
}

/** Estado inicial do cartão. `legado`: fichas antigas gravavam `collapsed` no próprio cartão. */
function abertoSalvo(chave, entrada) {
    const legado = typeof entrada?.collapsed === 'boolean' ? !entrada.collapsed : undefined;
    return cartaoAberto(chave, false, legado);
}

/**
 * Põe o botão "Excluir" (lixeira + texto) no fim do corpo do cartão aberto.
 * Excluir tira o cartão, avisa com "Desfazer" e, se desfeito, devolve o mesmo cartão (mesmos dados) à mesma posição.
 */
function ligarExcluir(card, { chave, rotulo, aviso, depois }) {
    const linha = document.createElement('div');
    linha.className = 'combat-card__acoes';
    linha.innerHTML = `<button type="button" class="combat-card__excluir" aria-label="Excluir ${rotulo}" title="Excluir ${rotulo}">
            <span class="material-symbols-outlined" aria-hidden="true">delete</span>Excluir
        </button>`;
    (card.querySelector('.combat-card__body') || card).appendChild(linha);

    // Dois cliques para excluir: o primeiro só arma o botão, que desarma sozinho depois de 3 s.
    const botao = linha.querySelector('button');
    const icone = botao.querySelector('.material-symbols-outlined');
    let desarmar = null;
    function armar(ligado) {
        clearTimeout(desarmar);
        botao.classList.toggle('is-confirmando', ligado);
        icone.textContent = ligado ? 'delete_forever' : 'delete';
        const texto = [...botao.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
        if (texto) texto.textContent = ligado ? 'Confirmar?' : 'Excluir';
        const rotuloBotao = ligado ? `Clique de novo para excluir ${rotulo}` : `Excluir ${rotulo}`;
        botao.title = rotuloBotao;
        botao.setAttribute('aria-label', rotuloBotao);
        if (ligado) desarmar = setTimeout(() => armar(false), 3000);
    }
    botao.addEventListener('blur', () => armar(false));

    botao.addEventListener('click', () => {
        if (!botao.classList.contains('is-confirmando')) { armar(true); return; }
        armar(false);
        const pai = card.parentNode;
        const proximo = card.nextSibling;
        const estavaAberto = chave ? cartaoAberto(chave, true) : true;
        if (chave) esquecerCartao(chave);
        card.remove();
        if (depois) depois();
        document.dispatchEvent(new Event('ficha:changed'));
        offerUndo(aviso, () => {
            if (!pai?.isConnected) return;
            if (proximo && proximo.parentNode === pai) pai.insertBefore(card, proximo);
            else pai.appendChild(card);
            if (chave) lembrarCartao(chave, estavaAberto);
            if (depois) depois();
            document.dispatchEvent(new Event('ficha:changed'));
        });
    });
}

/** Bônus/Ônus e Condição: a lixeira, só com o ícone, vai ao lado da descrição. */
function lixeiraAoLadoDaDescricao(card) {
    const excluir = card.querySelector('.combat-card__acoes');
    excluir.classList.add('combat-card__acoes--ataque');
    [...excluir.querySelector('.combat-card__excluir').childNodes].forEach(n => { if (n.nodeType === Node.TEXT_NODE) n.remove(); });
    card.querySelector('.ataque-notas__linha').append(excluir);
}

// --- Presets de Reações Complexas ---
const REACAO_PLACEHOLDER = /\{(inteligencia|sabedoria|carisma|gastoPM|rd|bonusDefesa|brecha)\}|\[(INT|SAB|CAR|PM gastos|RD calculado|bônus DEF|pontos de Brecha)\]|metade do dano da sua arma principal/;

export const REACOES_PRESET = {
    "Brecha": {
        tipo: "recurso",
        template: "Quando for alvo de um ataque, você recebe um valor igual à sua Inteligência em pontos de Brecha. Pontos de Brecha podem ser gastos para ganhar vantagens em combate:\n- Você pode gastar uma quantidade de Brecha para receber o mesmo valor em RD a dano contra um inimigo até o fim da rodada.\n- Você pode gastar uma quantidade de Brecha para receber o mesmo valor em dano extra ou bônus de ataque no seu próximo ataque ou em qualquer outro método de dano.",
        templateValor: "BRECHA: {brecha}",
        formatters: { inteligencia: () => getAtributoBase('INT') }
    },
    "Proteção Mágica": {
        tipo: "gasto-mana",
        template: "Quando é alvo de um ataque, você pode gastar uma Reação e pontos de Mana para conjurar uma proteção mágica. Para cada 1 ponto de Mana gasto, você ganha +5 de RD contra aquele ataque. Você pode gastar um número de pontos de Mana até o seu valor de Sabedoria com esta reação.",
        templateValor: "RD: {rd}",
        formatters: {
            sabedoria: () => getAtributoBase('SAB'),
            gastoPM: (val) => val || 0,
            rd: (val) => (val || 0) * 5
        }
    },
    "Dramatizar": {
        tipo: "static",
        template: "Quando for alvo de um ataque, você pode usar uma reação para impressionar o inimigo, seja intimidando, dramatizando ou assustando. O inimigo fica impressionado e sofre desvantagem em testes de ataque até o início do seu próximo turno. Caso você utilize essa mesma reação contra um mesmo inimigo mais de duas vezes na mesma rodada, você recebe RD igual ao seu Carisma para resistir ao dano e fica imune a crítico.",
        templateValor: "RD: {rd}",
        formatters: { carisma: () => getAtributoBase('CAR') }
    },
    "Bloquear": {
        tipo: "calculo",
        template: "Quando é alvo de um ataque, você pode gastar uma Reação para erguer sua guarda e absorver o impacto. Você ganha RD contra aquele ataque igual a: (sua Constituição × 2) + o valor máximo do seu dado de Esforço.",
        templateValor: "RD: {rd}",
        formatters: {
            rd: () => {
                const con = getAtributoBase('CON');
                const maxEsforco = getPericiaMaxDice('Esforço');
                return (con * 2) + maxEsforco;
            }
        }
    },
    "Esquivar": {
        tipo: "calculo",
        template: "Quando for alvo de um ataque, você pode usar uma reação para esquivar. Você ganha um bônus de Defesa contra aquele ataque igual a: sua Destreza + o valor máximo do seu dado de Reflexos.",
        templateValor: "DEF: {def}",
        formatters: {
            bonusDefesa: () => {
                const des = getAtributoBase('DES');
                const maxReflexos = getPericiaMaxDice('Reflexos');
                return des + maxReflexos;
            }
        }
    },
    "Contra-atacar": {
        tipo: "calculo",
        template: "Quando é alvo de um ataque corpo a corpo, você pode gastar uma Reação Complexa para revidar imediatamente. Faça um teste de ataque contra o oponente. Se acertar, causa apenas metade do seu dano normal.",
        formatters: {}
    },
    "Ataque de Oportunidade": {
        tipo: "static",
        template: "Quando um inimigo se move de forma que seu caminho passe por um espaço adjacente a você (entrando, saindo ou cruzando), você pode usar uma reação complexa para atacá-lo. Você só pode usar esta reação contra inimigos que não o tenham atacado em nenhum momento durante o turno atual deles. Um inimigo que já o ataca e se move no mesmo turno pode se mover livremente por seus espaços adjacentes sem provocar este ataque."
    }
};

export function normalizarDescricaoReacao(nome, desc) {
    const preset = REACOES_PRESET[nome];
    if (!preset) return desc || '';
    if (!desc || !desc.trim() || REACAO_PLACEHOLDER.test(desc)) return preset.template;
    return desc;
}

// Datalist global para autocomplete
let datalistReacoes = null;

function garantirDatalistReacoes() {
    if (!datalistReacoes) {
        datalistReacoes = document.createElement('datalist');
        datalistReacoes.id = 'reacoes-preset-list';
        document.body.appendChild(datalistReacoes);
    }
    return datalistReacoes;
}

// Popula o datalist com os nomes dos presets
export function popularReacoesPreset() {
    const datalist = garantirDatalistReacoes();
    datalist.innerHTML = '';
    for (const nome of Object.keys(REACOES_PRESET)) {
        const option = document.createElement('option');
        option.value = nome;
        datalist.appendChild(option);
    }
}

// Gera a descrição substituindo placeholders pelos valores calculados
function gerarDescricaoPreset(nome, valoresInput = {}) {
    const preset = REACOES_PRESET[nome];
    if (!preset) return '';
    let template = preset.template;
    for (const [key, fn] of Object.entries(preset.formatters)) {
        let valor = typeof fn === 'function' ? fn(valoresInput[key]) : fn;
        if (valor === undefined) valor = '';
        template = template.replace(new RegExp(`\\{${key}\\}`, 'g'), valor);
    }
    return template;
}

// Gera a descrição textual do preset SEM os valores calculados embutidos inline
// (os valores ficam no setor de stats separado)
function gerarDescricaoLimpa(nome) {
    const preset = REACOES_PRESET[nome];
    return preset ? preset.template : '';
}

// Gera os chips de estatísticas calculadas para o setor de stats do card de reação
function gerarStatsChips(nome, valoresInput = {}) {
    const preset = REACOES_PRESET[nome];
    if (!preset || !preset.templateValor) return null;

    // Resolve os valores dos formatters para montar os chips.
    // A ordem é a de importância: sem espaço, o trilho esconde do último para o primeiro (ajustarTrilho).
    const chips = [];

    if (nome === 'Bloquear') {
        const con = getAtributoBase('CON');
        const maxEsforco = getPericiaMaxDice('Esforço');
        const rd = (con * 2) + maxEsforco;
        chips.push({ label: 'RD', valor: rd });
        chips.push({ label: 'CON×2', valor: con * 2, sub: true });
        chips.push({ label: 'Dado Esforço', valor: `d${maxEsforco}`, sub: true });
    } else if (nome === 'Esquivar') {
        const des = getAtributoBase('DES');
        const maxReflexos = getPericiaMaxDice('Reflexos');
        const bonus = des + maxReflexos;
        chips.push({ label: 'DEF +', valor: bonus });
        chips.push({ label: 'DES', valor: des, sub: true });
        chips.push({ label: 'Dado Reflexos', valor: `d${maxReflexos}`, sub: true });
    } else if (nome === 'Brecha') {
        const int = getAtributoBase('INT');
        chips.push({ label: 'Brecha/ataque', valor: int });
    } else if (nome === 'Proteção Mágica') {
        const sab = getAtributoBase('SAB');
        chips.push({ label: 'RD/PM', valor: 5 });
        chips.push({ label: 'Máx. PM', valor: sab, sub: true });
        chips.push({ label: 'Máx. RD', valor: sab * 5, sub: true });
    } else if (nome === 'Dramatizar') {
        const car = getAtributoBase('CAR');
        chips.push({ label: 'RD extra', valor: car });
    } else {
        // Fallback genérico via templateValor
        let valorTemplate = preset.templateValor;
        for (const [key, fn] of Object.entries(preset.formatters)) {
            const val = typeof fn === 'function' ? fn(valoresInput[key]) : fn;
            valorTemplate = valorTemplate.replace(new RegExp(`\\{${key}\\}`, 'g'), val ?? '');
        }
        chips.push({ label: valorTemplate, valor: '' });
    }

    return chips;
}

/** Sem espaço na linha, esconde os nós do fim (os menos importantes) até caber; o primeiro sempre fica. */
function ajustarTrilho(trilho) {
    const nos = [...trilho.querySelectorAll('.reacao-stat-chip')];
    nos.forEach(n => { n.hidden = false; });
    for (let i = nos.length - 1; i > 0 && trilho.scrollWidth > trilho.clientWidth; i--) nos[i].hidden = true;
    // o que sumiu continua no título do trilho
    const escondidos = nos.some(n => n.hidden);
    trilho.title = escondidos ? nos.map(n => n.textContent.trim().replace(/\s+/g, ' ')).join(' · ') : '';
}

// Renderiza os chips no setor de stats do card de reação
function renderizarStatsChips(container, chips) {
    container.innerHTML = '';
    if (!chips || chips.length === 0) return;

    chips.forEach(chip => {
        const el = document.createElement('div');
        el.className = chip.sub ? 'reacao-stat-chip reacao-stat-chip--sub' : 'reacao-stat-chip';
        if (chip.valor !== '') {
            el.innerHTML = `<span class="reacao-stat-chip__label">${chip.label}</span><span class="reacao-stat-chip__valor">${chip.valor}</span>`;
        } else {
            el.innerHTML = `<span class="reacao-stat-chip__label reacao-stat-chip__label--full">${chip.label}</span>`;
        }
        container.appendChild(el);
    });
}

// Tema (ícone em image/reacoes/<tema>.svg e cor) de cada reação do livro; as que o jogador inventa usam o padrão.
const ICONES_REACAO = new Set(['bloquear', 'esquivar', 'contra-atacar', 'ataque-de-oportunidade', 'brecha', 'protecao-magica', 'dramatizar']);
function temaReacao(nome) {
    const k = normalizar(nome || '').trim().replace(/\s+/g, '-');
    return ICONES_REACAO.has(k) ? k : 'padrao';
}

/** Reação no quadro: alça, ícone, nome, trilho com os valores e minimizar, como o ataque; a lixeira vai ao lado da descrição. */
function vestirReacao(card) {
    const header = card.querySelector('.combat-card__header');
    const esquerda = header.querySelector('.combat-card__header-left');
    // os valores da reação viram nós na linha ao lado do nome, no lugar do divisor
    const trilho = card.querySelector('.reacao-stats-bar') || document.createElement('span');
    trilho.classList.add('reacao-trilho');
    esquerda.after(trilho);
    // reajusta quando o quadro muda de largura ou os valores mudam
    const reajustar = () => ajustarTrilho(trilho);
    new ResizeObserver(reajustar).observe(trilho);
    new MutationObserver(reajustar).observe(trilho, { childList: true, subtree: true, characterData: true });
    card.querySelector('.combat-card__chevron').classList.add('ataque-minimizar');
    const icone = Object.assign(document.createElement('span'), { className: 'reacao-ico' });
    icone.setAttribute('aria-hidden', 'true');
    esquerda.prepend(icone);
    const nome = card.querySelector('.combat-card__name-input');
    // o tema dá o ícone e a cor da reação (combate.css, [data-tema])
    const mostrarIcone = () => {
        card.dataset.tema = temaReacao(nome?.value || card.dataset.preset);
        icone.style.setProperty('--ico', `url(/image/reacoes/${card.dataset.tema}.svg)`);
    };
    nome?.addEventListener('input', mostrarIcone);
    nome?.addEventListener('change', mostrarIcone);
    mostrarIcone();
    {
        const alca = document.createElement('button');
        alca.type = 'button';
        alca.className = 'ataque-alca material-symbols-outlined';
        alca.textContent = 'drag_indicator';
        alca.title = 'Arraste para mover';
        alca.setAttribute('aria-label', 'Mover reação (setas)');
        // a alça não abre nem fecha o cartão
        alca.addEventListener('click', e => e.stopPropagation());
        alca.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });
        header.prepend(alca);
    }
    const excluir = card.querySelector('.combat-card__acoes');
    const desc = card.querySelector('[data-field^="reacao-desc-"]');
    if (excluir && desc) {
        const linha = Object.assign(document.createElement('div'), { className: 'ataque-notas__linha' });
        desc.before(linha);
        linha.append(desc, excluir);
        excluir.classList.add('combat-card__acoes--ataque');
        [...excluir.querySelector('.combat-card__excluir').childNodes].forEach(n => { if (n.nodeType === Node.TEXT_NODE) n.remove(); });
    }
    if (desc) ligarVistaDescricao(desc);
    // renomear para outra reação do livro troca a definição inteira (descrição, valores, campos extras)
    if (nome && !card.dataset.oportunidade) {
        nome.addEventListener('change', () => {
            const novo = nome.value.trim();
            const atual = card.dataset.preset || '';
            if (novo === atual || (!REACOES_PRESET[novo] && !atual)) return;
            redefinirReacao(card, novo, atual);
        });
    }
    return card;
}

/** Troca o cartão por um da nova definição, no mesmo lugar e com o mesmo id. */
function redefinirReacao(card, novo, antigo) {
    const id = card.dataset.reacaoId;
    const open = isAccordionOpen(card);
    let novoCard;
    if (REACOES_PRESET[novo]) {
        novoCard = criarCardReacaoPreset(novo, id, { open });
    } else {
        // virou reação do jogador: a descrição fica, a não ser que ainda seja o texto do livro da antiga
        const desc = card.querySelector('[data-field^="reacao-desc-"]')?.value || '';
        const manter = desc.trim() !== gerarDescricaoLimpa(antigo).trim();
        novoCard = criarCardReacao(id, novo, manter ? desc : '', false, { open });
    }
    card.replaceWith(novoCard);
    atualizarAvisoReacoes();
    document.dispatchEvent(new Event('ficha:changed'));
}

/**
 * Lendo, a descrição aparece formatada (formatarDescricao); ao clicar ou focar, volta a ser o campo de texto.
 * O valor continua no textarea, que é o que se salva.
 */
function ligarVistaDescricao(desc, rotulo = 'Descrição da reação (editar)') {
    const vista = Object.assign(document.createElement('div'), { className: 'reacao-desc-vista', tabIndex: 0 });
    vista.setAttribute('role', 'button');
    vista.setAttribute('aria-label', rotulo);
    const mostrar = () => {
        vista.innerHTML = formatarDescricao(desc.value) || `<p class="reacao-desc-vazia">${escapeHtml(desc.placeholder || '')}</p>`;
    };
    // o valor também muda por código (preset, restauração): o setter avisa a vista
    const proto = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
    Object.defineProperty(desc, 'value', { configurable: true, get() { return proto.get.call(this); }, set(v) { proto.set.call(this, v); mostrar(); } });
    const ler = () => { mostrar(); desc.hidden = true; vista.hidden = false; };
    const editar = () => {
        vista.hidden = true;
        desc.hidden = false;
        desc.focus();
        if (document.activeElement !== desc) ler(); // sem foco (cartão fechado), não há blur para voltar
    };
    vista.addEventListener('click', e => { if (!e.target.closest('a')) editar(); });
    vista.addEventListener('focus', editar);
    desc.addEventListener('blur', ler);
    desc.before(vista);
    desc.hidden = true;
    mostrar();
}

// Cria um card de reação especial (preset)
function criarCardReacaoPreset(nome, id, { open } = {}) {
    const preset = REACOES_PRESET[nome];
    const card = document.createElement('div');
    card.className = 'combat-card combat-card--reacao';
    card.dataset.reacaoId = id;
    card.dataset.preset = nome;
    const presetClass = normalizePresetClass(nome);
    if (presetClass) card.classList.add(presetClass);

    // Cabeçalho
    const headerHtml = `
        <div class="combat-card__header" data-action="toggle-accordion" role="button" tabindex="0" aria-expanded="false">
            <div class="combat-card__header-left">
                <input type="text" class="combat-card__name-input" data-field="reacao-nome-${id}" value="${nome}" placeholder="Nome da Reação" list="reacoes-preset-list">
            </div>
            <span class="combat-card__chevron material-symbols-outlined" aria-hidden="true">expand_more</span>
        </div>`;

    // Setor de estatísticas calculadas (sempre visível, fora do accordion)
    const statsHtml = `<div class="reacao-stats-bar" data-stats-bar="reacao-${id}"></div>`;

    let corpoHtml = `<div class="combat-card__body" hidden>`;

    // Brecha: um losango para os pontos atuais e um campo de notas
    if (nome === 'Brecha') {
        corpoHtml += `
            <div class="reacao-brecha">
                <div class="reacao-pontos">
                    <span class="reacao-losango"><input type="text" inputmode="numeric" maxlength="3" class="reacao-losango__valor" data-field="brecha-pontos-${id}" value="0" aria-label="Pontos de Brecha atuais"></span>
                    <span class="reacao-pontos__rotulo">Pontos<br>de Brecha</span>
                </div>
                <div class="reacao-notas__bloco">
                    <label class="combat-label reacao-notas__rotulo" for="brecha-notas-${id}">Notas da Brecha</label>
                    <textarea class="combat-textarea combat-textarea--sm reacao-notas" id="brecha-notas-${id}" data-field="brecha-notas-${id}" rows="1" placeholder="Alvos, gastos, lembretes…"></textarea>
                </div>
            </div>`;
    }

    // Descrição: apenas texto descritivo, sem valores calculados embutidos
    const descricaoLimpa = gerarDescricaoLimpa(nome);
    corpoHtml += `
        <textarea class="combat-textarea combat-textarea--sm" data-field="reacao-desc-${id}" rows="4" placeholder="Descrição da reação…" aria-label="Descrição da reação">${descricaoLimpa}</textarea>
    </div>`;

    card.innerHTML = headerHtml + statsHtml + corpoHtml;

    // Renderiza chips de stats
    const statsBar = card.querySelector(`[data-stats-bar="reacao-${id}"]`);
    function atualizarStats(valoresInput = {}) {
        const chips = gerarStatsChips(nome, valoresInput);
        renderizarStatsChips(statsBar, chips);
    }
    atualizarStats();

    const chave = 'reacao:' + id;
    setupAccordion(card, { open: open ?? cartaoAberto(chave, false), onUserToggle: aoAbrirFechar(chave) });
    ligarExcluir(card, { chave, rotulo: 'reação', aviso: 'Reação excluída', depois: atualizarAvisoReacoes });

    // o losango só aceita número
    card.querySelector('.reacao-losango__valor')?.addEventListener('input', e => {
        const limpo = e.target.value.replace(/\D/g, '');
        if (limpo !== e.target.value) e.target.value = limpo;
    });

    return vestirReacao(card);
}

// Gera a descrição textual do preset SEM os valores calculados embutidos inline
// (os valores ficam no setor de stats separado)

// ============================================================
// UTILITIES
// ============================================================

/** Reads the character level from the radar input. */
function getNivelAtual() {
    const el = document.querySelector('#secao-radar .level-input');
    return el ? (parseInt(el.value, 10) || 1) : 1;
}

// ============================================================
// EVENT DELEGATION — replaces window.addSpecialRow + inline onclick
// ============================================================

function initDelegatedEvents() {
    // All dynamic "add special row" buttons use data-action="add-special-row"
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action="add-special-row"]');
        if (btn) {
            const listId = btn.dataset.target;
            addSpecialRow(listId);
        }
    });
}

function addSpecialRow(listId) {
    const list = document.getElementById(listId);
    if (!list) return;
    const prefix = listId === 'defesa-specials' ? 'defesa' : 'rd';
    const id = uid();
    const row = document.createElement('div');
    row.className = 'cstat-special-row';
    row.innerHTML = `
        <input type="text"   class="cstat-type-input" placeholder="caso especial"  data-field="${prefix}-tipo-${id}">
        <input type="number" class="cstat-val-input"  placeholder="—"              data-field="${prefix}-val-${id}">
        <button class="cstat-row-remove-btn" title="Remover" aria-label="Remover linha">
            <span class="material-symbols-outlined" style="font-size:14px;">remove</span>
        </button>`;
    row.querySelector('.cstat-row-remove-btn').addEventListener('click', () => row.remove());
    list.appendChild(row);
}

// ============================================================
// AÇÕES POR NÍVEL
// ============================================================

// Campo da ficha → campo do log de incrementos.
export const CAMPO_ACAO = {
    'acoes-protagonistas': 'acao-prot',
    'acoes-coesao': 'acao-coesao',
    'acoes-reacoes': 'acao-reacao',
};

/** Ações por rodada da tabela de nível, sem incrementos. */
export function baseAcoesPorNivel(nivel = getNivelAtual()) {
    return {
        'acao-prot': nivel >= 19 ? 2 : 1,
        'acao-coesao': nivel >= 13 ? 2 : 1,
        'acao-reacao': nivel >= 8 ? 2 : 1,
    };
}

export function atualizarAcoesPorNivel() {
    if (isHydrating()) return;

    // Tabela de nível + incrementos; não escreve se o jogador fixou o valor à mão.
    const base = baseAcoesPorNivel();
    Object.entries(CAMPO_ACAO).forEach(([field, campo]) => {
        if (!shouldWriteLevelAction(field)) return;
        const el = document.querySelector(`[data-field="${field}"]`);
        if (el) el.value = Math.max(0, incrementar(campo, base[campo])); // duas condições que zeram dariam negativo
    });
}

// ============================================================
// AVISO DE REAÇÕES
// ============================================================

export function atualizarAvisoReacoes() {
    const nivel = getNivelAtual();
    const avisoDiv = document.getElementById('reacoes-aviso');
    if (!avisoDiv) return;

    // Conta apenas reações personalizadas (cards sem atributo data-oportunidade)
    const todosCards = document.querySelectorAll('#reacoes-container .combat-card');
    const personalizadas = Array.from(todosCards).filter(card => !card.hasAttribute('data-oportunidade')).length;

    // Define os checkpoints: [nivelMinimo, quantidadeNecessaria, mensagem]
    const checkpoints = [
        { nivelMin: 1, necessario: 1, texto: 'Você pode adicionar 1 reação complexa (nível 1).' },
        { nivelMin: 5, necessario: 2, texto: 'Você pode adicionar mais 1 reação complexa (nível 5).' },
        { nivelMin: 13, necessario: 3, texto: 'Você pode adicionar mais 1 reação complexa (nível 13).' }
    ];

    // Filtra os checkpoints que devem ser exibidos
    const avisosAtivos = checkpoints.filter(cp =>
        nivel >= cp.nivelMin && personalizadas < cp.necessario
    );

    // Preenche o container com os avisos (ou esconde se não houver)
    if (avisosAtivos.length === 0) {
        avisoDiv.innerHTML = '';
        avisoDiv.hidden = true;
    } else {
        avisoDiv.hidden = false;
        avisoDiv.innerHTML = avisosAtivos.map(aviso =>
            `<span class="reacoes-aviso-line">${aviso.texto}</span>`
        ).join('');
    }

    console.log(`[DEBUG] Nível ${nivel}, Reações personalizadas: ${personalizadas}, Avisos ativos: ${avisosAtivos.length}`);
}

// ============================================================
// ATTACK CARDS — accordion, UUID-keyed, no inline styles
// ============================================================

// ── Bônus automáticos no cartão de ataque (vêm do log de incrementos) ──────

/** Categoria do ataque: pela perícia vinculada; sem perícia, pelo texto do alcance. */
function categoriaAtaque(card) {
    const pericia = card.querySelector('.ataque-pericia')?.value || '';
    if (pericia === 'Magia') return 'magia';
    if (pericia === 'Atirar') return 'distancia';
    if (pericia === 'Lutar') return 'corpo';
    return categoriaAlcance(card.querySelector('[data-field^="ataque-alcance-"]')?.value);
}

// ── Tipos de dano do sistema; texto antigo ("Cortante", "trevas") vira o tipo certo ──
export const TIPOS_DANO = [
    { nome: 'Corte', re: /^cort/ },
    { nome: 'Impacto', re: /^(impact|contund|esmag)/ },
    { nome: 'Perfurante', re: /^perfur/ },
    { nome: 'Terra', re: /^terr/ },
    { nome: 'Água', re: /^agua/ },
    { nome: 'Fogo', re: /^fog/ },
    { nome: 'Vento', re: /^(ar$|vento)/ },
    { nome: 'Radiante', re: /^(radia|luz|sagrad)/ },
    { nome: 'Sombrio', re: /^(sombr|trev)/ },
];

const letraTipo = (t) => normalizar(t.nome)[0].toUpperCase();

function tipoDano(valor) {
    const v = normalizar(String(valor ?? '').trim());
    return v ? TIPOS_DANO.find(t => t.re.test(v)) || null : null;
}

// ── Alcance: lista fixa; texto antigo ("4.5m", "toque") vira a opção mais próxima ou fica como opção extra ──
export const ALCANCES = ['Corpo-a-corpo', 'Curto', 'Médio', 'Longo', 'Extremo'];

function categoriaAlcance(alcance) {
    const a = (alcance || '').trim();
    return !a || /corpo|adjacente|toque/i.test(a) ? 'corpo' : 'distancia';
}

/** Põe `valor` no select de alcance sem perder o que a ficha antiga guardava. */
export function definirAlcance(select, valor) {
    const v = String(valor ?? '').trim();
    if (!v) { select.value = ALCANCES[0]; return; }
    const igual = ALCANCES.find(a => normalizar(a) === normalizar(v));
    if (igual) { select.value = igual; return; }
    if (categoriaAlcance(v) === 'corpo') { select.value = ALCANCES[0]; return; }
    if (![...select.options].some(o => o.value === v)) select.add(new Option(v, v));
    select.value = v;
}

/** Soma `extra` ao número que fecha a expressão ("1d8+4" + 2 = "1d8+6"; "1d8+FOR" + 2 = "1d8+FOR+2"). */
function somarNaExpressao(expr, extra) {
    if (!extra) return expr;
    const sinal = (n) => (n >= 0 ? `+${n}` : `${n}`);
    const m = expr.match(/^(.*?)([+-]\d+)$/);
    if (m) {
        const soma = parseInt(m[2], 10) + extra;
        return soma === 0 ? (m[1] || '0') : `${m[1]}${sinal(soma)}`;
    }
    return /^\d+$/.test(expr) ? String(parseInt(expr, 10) + extra) : `${expr}${sinal(extra)}`;
}


/** Linha de texto no corpo do cartão: o que o log está somando neste ataque. */
function atualizarLinhaAuto(card, auto) {
    const corpo = card.querySelector('.combat-card__body');
    if (!corpo) return;
    let linha = corpo.querySelector('.ataque-auto');
    const partes = [];
    const s = (n) => (n > 0 ? `+${n}` : `${n}`);
    if (auto.dano) partes.push(`dano ${s(auto.dano)}`);
    if (auto.dados) partes.push(`dano ${auto.dados > 0 ? '+' : '-'}${Math.abs(auto.dados)}d`);
    if (auto.acerto) partes.push(`acerto ${s(auto.acerto)}`);
    if (auto.margem) partes.push(`margem de ameaça ${auto.margem > 0 ? '-' : '+'}${Math.abs(auto.margem)}`);
    if (auto.multi) partes.push(`multiplicador ${s(auto.multi)}`);
    if (auto.alcance) partes.push(`alcance ${s(auto.alcance)} passo${Math.abs(auto.alcance) > 1 ? 's' : ''}`);
    if (auto.vantagem) partes.push(auto.vantagem > 0 ? 'vantagem' : 'desvantagem');
    if (!partes.length) { linha?.remove(); return; }
    if (!linha) {
        linha = document.createElement('div');
        linha.className = 'ataque-auto';
        linha.style.cssText = 'margin:6px 0;padding:4px 8px;font-size:12px;border-left:3px solid var(--gold1);opacity:.9;';
        corpo.querySelector('.ataque-corpo')?.after(linha);
    }
    linha.textContent = `Automático: ${partes.join(' · ')}`;
    linha.title = 'Vem do painel de incrementos (poderes, itens, aspectos e condições). Os campos acima não mudam.';
}

/** Refaz o resumo de todos os ataques. Chamado quando o log muda. */
export function atualizarAtaquesAuto() {
    document.querySelectorAll('#ataques-container .combat-card--ataque').forEach(card => {
        if (typeof card._atualizarSummary === 'function') card._atualizarSummary();
    });
}

export function criarCardAtaque(id, { open } = {}) {
    const card = document.createElement('div');
    card.className = 'combat-card combat-card--ataque';
    card.dataset.ataqueId = id;

    const periciasOpts = periciasEstado
        .map(p => `<option value="${p.nome}">${p.nome}</option>`)
        .join('');

    // Resumo escondido: a vista de mesa (play.js) lê acerto e dano daqui.
    card.innerHTML = `
        <div class="combat-card__header" data-action="toggle-accordion" role="button" tabindex="0" aria-expanded="false">
            <button type="button" class="ataque-alca material-symbols-outlined"
                aria-label="Mover ataque (setas do teclado também movem)" title="Arraste para mover">drag_indicator</button>
            <input type="text"
                class="combat-card__name-input"
                data-field="ataque-nome-${id}"
                placeholder="Nome do Ataque"
                aria-label="Nome do ataque">
            <span class="ataque-divisor" aria-hidden="true"></span>
            <div class="combat-card__header-summary" hidden>
                <span class="combat-card__summary-acerto" data-summary="acerto">—</span>
                <span class="combat-card__summary-dano" data-summary="dano">—</span>
            </div>
            <span class="combat-card__chevron ataque-minimizar material-symbols-outlined" title="Minimizar / expandir" aria-hidden="true">expand_more</span>
        </div>

        <div class="combat-card__body" hidden>
            <div class="ataque-corpo">
                <div class="ataque-principal">
                    <div class="ataque-linha">
                        <label class="ataque-rotulo" for="ataque-acerto-${id}"><span class="campo-ico" style="--ico: url(/image/campos/ataque.svg)" aria-hidden="true"></span>Ataque</label>
                        <div class="acerto-input-wrap ataque-caixa">
                            <input type="text" id="ataque-acerto-${id}"
                                class="ataque-acerto combat-input campo-rolagem"
                                data-field="ataque-acerto-${id}"
                                value="d20"
                                placeholder="d20 + 6"
                                aria-label="Rolagem de ataque">
                        </div>
                    </div>

                    <div class="ataque-linha">
                        <label class="ataque-rotulo" for="ataque-dano-${id}"><span class="campo-ico" style="--ico: url(/image/campos/dano.svg)" aria-hidden="true"></span>Dano</label>
                        <input type="text" id="ataque-dano-${id}"
                            class="combat-input ataque-dano ataque-caixa campo-rolagem"
                            data-field="ataque-dano-${id}"
                            placeholder="d8 + 4"
                            aria-label="Expressão de dano">
                        <input type="hidden" class="ataque-tipo" data-field="ataque-tipo-${id}">
                        <button type="button" class="ataque-tipo-btn" aria-haspopup="listbox" popovertarget="ataque-tipos-${id}">
                            <span class="ataque-tipo-letra" aria-hidden="true"></span>
                        </button>
                        <div class="ataque-tipo-lista" id="ataque-tipos-${id}" popover role="listbox" aria-label="Tipo de dano">
                            ${TIPOS_DANO.map(t => `<button type="button" role="option" data-tipo="${t.nome}">
                                <span class="ataque-tipo-letra" aria-hidden="true">${letraTipo(t)}</span>${t.nome}
                            </button>`).join('')}
                        </div>
                    </div>

                    <div class="ataque-linha ataque-linha--critico">
                        <span class="ataque-rotulo"><span class="campo-ico" style="--ico: url(/image/campos/critico.svg)" aria-hidden="true"></span>Crítico</span>
                        <div class="ataque-critico-parte" data-dica="Margem de ameaça">
                        <div class="ataque-passo">
                            <input type="number" class="combat-input" data-field="ataque-ameaca-${id}" value="20" min="1" max="20" aria-label="Margem de ameaça">
                            <div class="ataque-setas">
                                <button type="button" data-action="inc-ameaca" aria-label="Aumentar margem"><span class="material-symbols-outlined" aria-hidden="true">arrow_drop_up</span></button>
                                <button type="button" data-action="dec-ameaca" aria-label="Diminuir margem"><span class="material-symbols-outlined" aria-hidden="true">arrow_drop_down</span></button>
                            </div>
                        </div>
                        </div>
                        <div class="ataque-critico-parte" data-dica="Multiplicador de crítico">
                        <div class="ataque-passo">
                            <span class="ataque-x" aria-hidden="true">×</span>
                            <input type="number" step="0.5" class="combat-input" data-field="ataque-multi-${id}" value="1.5" min="1" aria-label="Multiplicador de crítico">
                            <div class="ataque-setas">
                                <button type="button" data-action="inc-multi" aria-label="Aumentar multiplicador"><span class="material-symbols-outlined" aria-hidden="true">arrow_drop_up</span></button>
                                <button type="button" data-action="dec-multi" aria-label="Diminuir multiplicador"><span class="material-symbols-outlined" aria-hidden="true">arrow_drop_down</span></button>
                            </div>
                        </div>
                        </div>
                        <!-- munição divide a linha do crítico; some no corpo a corpo -->
                        <label class="ataque-critico-parte ataque-municao" data-dica="Munição">
                            <span class="campo-ico" style="--ico: url(/image/campos/municao.svg)" aria-hidden="true"></span>
                            <input type="number" class="combat-input ataque-municao__valor" data-field="ataque-municao-atual-${id}" value="0" min="0" aria-label="Munição">
                        </label>
                    </div>
                </div>

                <div class="ataque-lateral">
                    <div class="ataque-lateral__campo">
                        <span class="ataque-mini-rotulo"><span class="campo-ico" style="--ico: url(/image/campos/pericia.svg)" aria-hidden="true"></span>Perícia</span>
                        <div class="ataque-pericia-par">
                            <select class="ataque-pericia combat-select" data-field="ataque-pericia-${id}" aria-label="Perícia vinculada">
                                <option value="">— livre —</option>
                                ${periciasOpts}
                            </select>
                            <select class="ataque-attr combat-select" data-field="ataque-attr-${id}" aria-label="Atributo base">
                                <option value="FOR">FOR</option>
                                <option value="DES">DES</option>
                                <option value="CON">CON</option>
                                <option value="INT">INT</option>
                                <option value="SAB">SAB</option>
                                <option value="CAR">CAR</option>
                            </select>
                        </div>
                    </div>
                    <div class="ataque-lateral__campo">
                        <label class="ataque-mini-rotulo" for="ataque-alcance-${id}"><span class="campo-ico" style="--ico: url(/image/campos/alcance.svg)" aria-hidden="true"></span>Alcance</label>
                        <select id="ataque-alcance-${id}" class="combat-select ataque-alcance" data-field="ataque-alcance-${id}" aria-label="Alcance">
                            ${ALCANCES.map(a => `<option value="${a}">${a}</option>`).join('')}
                        </select>
                    </div>
                </div>

                <div class="ataque-notas">
                    <label class="ataque-mini-rotulo" for="ataque-desc-${id}"><span class="campo-ico" style="--ico: url(/image/campos/notas.svg)" aria-hidden="true"></span>Notas</label>
                    <div class="ataque-notas__linha">
                        <textarea id="ataque-desc-${id}"
                            class="combat-textarea"
                            data-field="ataque-desc-${id}"
                            placeholder="Efeitos especiais, condições, notas…"
                            rows="2"
                            aria-label="Notas do ataque"></textarea>
                    </div>
                </div>
            </div>
        </div>`;

    const chave = 'ataque:' + id;
    setupAccordion(card, {
        open: open ?? cartaoAberto(chave, false),
        onUserToggle: aoAbrirFechar(chave),
        ignoreSelectors: ['.combat-card__name-input', '.ataque-alca'],
    });
    ligarExcluir(card, { chave, rotulo: 'ataque', aviso: 'Ataque excluído', depois: atualizarAvisoReacoes });
    // No ataque, a lixeira divide a linha com as notas e fica só com o ícone.
    const excluir = card.querySelector('.combat-card__acoes');
    excluir.classList.add('combat-card__acoes--ataque');
    [...excluir.querySelector('.combat-card__excluir').childNodes].forEach(n => { if (n.nodeType === Node.TEXT_NODE) n.remove(); });
    card.querySelector('.ataque-notas__linha').append(excluir);

    // --- Live summary update ---
    const acertoInput = card.querySelector('.ataque-acerto');
    const danoInput = card.querySelector('.ataque-dano');
    const ameacaInput = card.querySelector(`[data-field="ataque-ameaca-${id}"]`);
    const multiInput = card.querySelector(`[data-field="ataque-multi-${id}"]`);
    const summaryAcerto = card.querySelector('[data-summary="acerto"]');
    const summaryDano = card.querySelector('[data-summary="dano"]');

    function atualizarSummary() {
        const acerto = compactarRolagem(acertoInput.value) || '—';
        const dano = compactarRolagem(danoInput.value) || '—';

        // Bônus automáticos do log de incrementos (poderes, itens, aspectos). Os campos do jogador não mudam.
        const auto = getBonusAtaque(categoriaAtaque(card));
        const pericia = periciasEstado.find(p => p.nome === card.querySelector('.ataque-pericia').value);
        auto.vantagem = Math.sign(auto.vantagem + getVantagem(pericia?.nome, pericia?.attr));
        const acertoFinal = acerto === '—' ? acerto : somarNaExpressao(acerto, auto.acerto);
        let danoFinal = dano === '—' ? dano : somarNaExpressao(dano, auto.dano);
        if (dano !== '—' && auto.dados) danoFinal = somarDadosNaExpressao(danoFinal, auto.dados);

        summaryAcerto.textContent = acertoFinal === '—' ? acertoFinal : formatarRolagem(acertoFinal);
        summaryDano.textContent = danoFinal === '—' ? danoFinal : formatarRolagem(danoFinal);

        atualizarLinhaAuto(card, auto);
        // Munição só faz sentido fora do corpo a corpo; sem ela, o espaço fica em branco.
        const corpo = categoriaAlcance(alcanceSelect.value) === 'corpo';
        card.querySelector('.ataque-municao').hidden = corpo;
        mostrarTipo();
    }
    card._atualizarSummary = atualizarSummary;

    acertoInput.addEventListener('input', atualizarSummary);
    danoInput.addEventListener('input', atualizarSummary);
    ameacaInput.addEventListener('input', atualizarSummary);
    multiInput.addEventListener('input', atualizarSummary);
    const alcanceSelect = card.querySelector('.ataque-alcance');

    // — Tipo de dano: botão com o ícone; a lista abre como popover (não fica presa na rolagem do quadro)
    const tipoInput = card.querySelector('.ataque-tipo');
    const tipoBtn = card.querySelector('.ataque-tipo-btn');
    const tipoLista = card.querySelector('.ataque-tipo-lista');
    function mostrarTipo() {
        const tipo = tipoDano(tipoInput.value);
        if (tipoInput.value !== (tipo?.nome || '')) tipoInput.value = tipo?.nome || '';
        tipoBtn.querySelector('.ataque-tipo-letra').textContent = tipo ? letraTipo(tipo) : '?';
        tipoBtn.classList.toggle('is-vazio', !tipo);
        const rotulo = `Tipo de dano: ${tipo?.nome || 'escolher'}`;
        tipoBtn.title = rotulo;
        tipoBtn.setAttribute('aria-label', rotulo);
        tipoLista.querySelectorAll('[data-tipo]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tipo === tipo?.nome)));
    }
    tipoLista.addEventListener('toggle', (e) => {
        if (e.newState !== 'open') return;
        const r = tipoBtn.getBoundingClientRect();
        tipoLista.style.top = `${Math.min(r.bottom + 4, innerHeight - tipoLista.offsetHeight - 8)}px`;
        tipoLista.style.left = `${Math.max(8, Math.min(r.left, innerWidth - tipoLista.offsetWidth - 8))}px`;
        tipoLista.querySelector('[aria-selected="true"]')?.focus();
    });
    tipoLista.addEventListener('click', (e) => {
        const opcao = e.target.closest('[data-tipo]');
        if (!opcao) return;
        tipoInput.value = opcao.dataset.tipo;
        mostrarTipo();
        tipoLista.hidePopover();
        tipoBtn.focus();
        document.dispatchEvent(new Event('ficha:changed'));
    });
    alcanceSelect.addEventListener('change', atualizarSummary);
    card.querySelector('[data-action="inc-ameaca"]').addEventListener('click', () => {
        let val = parseInt(ameacaInput.value, 10) || 20;
        if (val < 20) ameacaInput.value = val + 1;
        atualizarSummary();
    });
    card.querySelector('[data-action="dec-ameaca"]').addEventListener('click', () => {
        let val = parseInt(ameacaInput.value, 10) || 20;
        if (val > 1) ameacaInput.value = val - 1;
        atualizarSummary();
    });

    // Botões multiplicador
    card.querySelector('[data-action="inc-multi"]').addEventListener('click', () => {
        let val = parseFloat(multiInput.value) || 1.5;
        multiInput.value = val + 0.5;
        atualizarSummary();
    });
    card.querySelector('[data-action="dec-multi"]').addEventListener('click', () => {
        let val = parseFloat(multiInput.value) || 1.5;
        if (val > 1) multiInput.value = val - 0.5;
        atualizarSummary();
    });

    // — Pericia → auto-fill attr + acerto
    const periciaSelect = card.querySelector('.ataque-pericia');
    const attrSelect = card.querySelector('.ataque-attr');

    // Com perícia, a ficha preenche a rolagem; o jogador pode reescrevê-la, e aí o ataque passa a livre.
    function sincronizarAcerto() {
        if (periciaSelect.value) {
            const total = getTotalPericia(periciaSelect.value, attrSelect.value || 'FOR');
            acertoInput.value = total != null ? formatarRolagemAtaque(String(total)) : '';
        }
        atualizarSummary();
    }
    acertoInput.addEventListener('input', () => {
        if (!periciaSelect.value) return;
        periciaSelect.value = '';
        periciaSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });

    periciaSelect.addEventListener('change', () => {
        const p = periciasEstado.find(p => p.nome === periciaSelect.value);
        if (p) attrSelect.value = p.attr;
        sincronizarAcerto();
    });
    attrSelect.addEventListener('change', sincronizarAcerto);

    // Expose sync for external calls
    card._sincronizarAcerto = sincronizarAcerto;

    atualizarSummary();

    return card;
}

function adicionarAtaque() {
    const id = uid();
    document.getElementById('ataques-container').appendChild(criarCardAtaque(id));
}

// ============================================================
// PORRADA — Ataque padrão dinâmico (desarmado)
// ============================================================

/** Cria um card de ataque "Porrada" com cálculos dinâmicos de Lutar + max(FOR,DES). */
export function criarCardPorrada(id, opts = {}) {
    const card = criarCardAtaque(id, opts);
    card.dataset.isPorrada = 'true';

    // Campos estáticos
    const nomeInput = card.querySelector('.combat-card__name-input');
    if (nomeInput) nomeInput.value = 'Porrada';

    const ameacaInput = card.querySelector(`[data-field="ataque-ameaca-${id}"]`);
    if (ameacaInput) ameacaInput.value = '20';

    const multiInput = card.querySelector(`[data-field="ataque-multi-${id}"]`);
    if (multiInput) multiInput.value = '1.5';

    const tipoInput = card.querySelector(`[data-field="ataque-tipo-${id}"]`);
    if (tipoInput) tipoInput.value = 'Impacto';

    const alcanceInput = card.querySelector(`[data-field="ataque-alcance-${id}"]`);
    if (alcanceInput) definirAlcance(alcanceInput, 'Corpo-a-corpo');

    const descInput = card.querySelector(`[data-field="ataque-desc-${id}"]`);
    if (descInput) descInput.value = 'Golpe desarmado';

    // Seleciona a perícia Lutar
    const periciaSelect = card.querySelector('.ataque-pericia');
    if (periciaSelect) {
        periciaSelect.value = 'Lutar';
    }

    // Override de _sincronizarAcerto para calcular dinamicamente
    const acertoInput = card.querySelector('.ataque-acerto');
    const danoInput = card.querySelector('.ataque-dano');
    const attrSelect = card.querySelector('.ataque-attr');

    card._sincronizarAcerto = function syncPorrada() {
        const forVal = getAtributoBase('FOR');
        const desVal = getAtributoBase('DES');
        const melhorAttr = forVal >= desVal ? 'FOR' : 'DES';
        const melhorVal = Math.max(forVal, desVal);

        // Atualiza o atributo selecionado
        if (attrSelect) attrSelect.value = melhorAttr;

        // Acerto: Lutar + melhor atributo, enquanto o jogador não reescrever a rolagem
        if (acertoInput && periciaSelect?.value) {
            const total = getTotalPericia('Lutar', melhorAttr);
            acertoInput.value = total != null ? formatarRolagemAtaque(String(total)) : '';
        }

        // Dano base do ataque desarmado, antes dos bônus do log.
        if (danoInput) {
            danoInput.value = formatarRolagem(melhorVal > 0 ? `1d4+${melhorVal}` : '1d4');
        }

        card._atualizarSummary();
    };

    // Calcula imediatamente
    card._sincronizarAcerto();

    return card;
}

function adicionarPorrada() {
    const id = uid();
    document.getElementById('ataques-container').appendChild(criarCardPorrada(id));
}

// ============================================================
// REACTION CARDS
// ============================================================

function criarCardReacao(id, nome = '', desc = '', isOportunidade = false, { open } = {}) {
    const card = document.createElement('div');
    card.className = 'combat-card combat-card--reacao';
    card.dataset.reacaoId = id;
    if (isOportunidade) {
        card.dataset.oportunidade = 'true';
        card.classList.add('combat-card--oportunidade');
    }

    card.innerHTML = `
        <div class="combat-card__header" data-action="toggle-accordion" role="button" tabindex="0" aria-expanded="false">
            <div class="combat-card__header-left">
                <input type="text"
                    class="combat-card__name-input"
                    data-field="reacao-nome-${id}"
                    placeholder="Nome da Reação"
                    value="${nome.replace(/"/g, '&quot;')}"
                    list="reacoes-preset-list"
                    aria-label="Nome da reação"
                    ${isOportunidade ? 'readonly' : ''}>
            </div>
            <span class="combat-card__chevron material-symbols-outlined" aria-hidden="true">expand_more</span>
        </div>
        <div class="reacao-stats-bar" data-stats-bar="reacao-${id}"></div>
        <div class="combat-card__body" hidden>
            <textarea
                class="combat-textarea"
                data-field="reacao-desc-${id}"
                placeholder="Descrição da reação…"
                rows="3"
                aria-label="Descrição da reação">${desc.replace(/</g, '&lt;')}</textarea>
        </div>`;

    const chave = isOportunidade ? 'reacao:oportunidade' : 'reacao:' + id;
    setupAccordion(card, { open: open ?? cartaoAberto(chave, false), onUserToggle: aoAbrirFechar(chave) });

    const nomeInput = card.querySelector('.combat-card__name-input');

    if (!isOportunidade) {
        ligarExcluir(card, { chave, rotulo: 'reação', aviso: 'Reação excluída', depois: atualizarAvisoReacoes });
    }

    // --- Autocomplete: preenche descrição limpa e atualiza stats bar ---
    if (!isOportunidade && nomeInput) {
        function updatePresetClass() {
            const val = nomeInput.value.trim();
            const className = normalizePresetClass(val);
            // Remove qualquer classe existente que comece com 'reacao--'
            card.classList.forEach(cls => {
                if (cls.startsWith('reacao--')) card.classList.remove(cls);
            });
            if (className && REACOES_PRESET[val]) {
                card.classList.add(className);
            }
        }

        nomeInput.addEventListener('change', () => {
            const val = nomeInput.value.trim();
            if (REACOES_PRESET[val]) {
                const descTextarea = card.querySelector(`[data-field="reacao-desc-${id}"]`);
                if (descTextarea && !descTextarea.value.trim()) {
                    descTextarea.value = gerarDescricaoLimpa(val);
                }
                const statsBar = card.querySelector(`[data-stats-bar="reacao-${id}"]`);
                if (statsBar) {
                    const chips = gerarStatsChips(val);
                    renderizarStatsChips(statsBar, chips);
                }
            }
            updatePresetClass();
        });

        // Também dispara na criação, caso o nome já venha preenchido (ex: quando for carregado do storage)
        updatePresetClass();

        // Se o card é criado com um nome de preset já preenchido, renderiza os chips imediatamente
        if (nome && REACOES_PRESET[nome]) {
            const statsBar = card.querySelector(`[data-stats-bar="reacao-${id}"]`);
            if (statsBar) {
                const chips = gerarStatsChips(nome);
                renderizarStatsChips(statsBar, chips);
            }
        }
    }
    // ... dentro de criarCardReacao, após a criação do innerHTML e antes do return

    // --- Adicionar campo extra para Brecha (apenas se o nome for "Brecha") ---
    const bodyDiv = card.querySelector('.combat-card__body');
    let campoExtra = null;

    function adicionarCampoBrecha() {
        if (!bodyDiv) return;
        // Verifica se já existe um campo com data-brecha-notes
        if (bodyDiv.querySelector('[data-brecha-notes]')) return;

        const extraDiv = document.createElement('div');
        extraDiv.setAttribute('data-brecha-notes', 'true');
        extraDiv.style.marginTop = '12px';
        extraDiv.style.marginBottom = '4px';
        extraDiv.innerHTML = `
        <label class="combat-label">Notas de Brecha</label>
        <textarea class="combat-textarea combat-textarea--sm" 
                  data-field="brecha-notas-${id}" 
                  rows="2" 
                  placeholder="Registre aqui os pontos de Brecha recebidos e gastos, ou outras anotações..."></textarea>
    `;
        bodyDiv.append(extraDiv); // a lixeira mora na linha da descrição (vestirReacao)
        campoExtra = extraDiv;
    }

    // Verifica o nome atual e, se for "Brecha", adiciona o campo
    function verificarNomeBrecha() {
        const nomeAtual = nomeInput ? nomeInput.value.trim() : '';
        if (nomeAtual.toLowerCase() === 'brecha') {
            adicionarCampoBrecha();
        }
    }

    // Observa mudanças no nome
    if (nomeInput && !isOportunidade) {
        nomeInput.addEventListener('change', verificarNomeBrecha);
        // Também chama uma vez na criação, caso o nome já venha como "Brecha"
        verificarNomeBrecha();
    }

    return vestirReacao(card);
}

function adicionarReacao() {
    const id = uid();
    document.getElementById('reacoes-container').appendChild(criarCardReacao(id));
    atualizarAvisoReacoes();
}

function inicializarReacoes() {
    const container = document.getElementById('reacoes-container');
    container.innerHTML = '';
    container.appendChild(criarCardReacao(
        uid(),
        'Ataque de Oportunidade',
        'Quando um inimigo se move de forma que seu caminho passe por um espaço adjacente a você (entrando, saindo ou cruzando), você pode usar uma reação complexa para atacá-lo. Você só pode usar esta reação contra inimigos que não o tenham atacado em nenhum momento durante o turno atual deles. Um inimigo que já o ataca e se move no mesmo turno, pode se mover livremente por seus espaços adjacentes sem provocar este ataque.',
        true
    ));
    atualizarAvisoReacoes();
}

// ============================================================
// CONDITION CARDS
// ============================================================

// Estado global: efeitos visuais de condição ativados (padrão: true)
let _conditionEffectsEnabled = true;

/** Retorna se os efeitos visuais de condição estão ativos. */
export function getConditionEffectsEnabled() { return _conditionEffectsEnabled; }

/** Define o estado do toggle de efeitos visuais de condição e atualiza a UI. */
export function setConditionEffectsEnabled(enabled) {
    _conditionEffectsEnabled = !!enabled;
    atualizarEfeitoGlobal();
    // Sincroniza o botão de toggle se existir
    const btn = document.getElementById('btn-toggle-condition-effects');
    if (btn) {
        btn.classList.toggle('active', _conditionEffectsEnabled);
        btn.setAttribute('aria-pressed', String(_conditionEffectsEnabled));
        btn.title = _conditionEffectsEnabled ? 'Efeitos visuais de condição: ligado' : 'Efeitos visuais de condição: desligado';
    }
}

const CONDICOES_DATA = CONDICOES_LISTA;

function getCondicaoDesc(nome) {
    const c = CONDICOES_DATA.find(c => c.nome.toLowerCase() === nome.trim().toLowerCase());
    return c ? c.desc : '';
}

/** Condição no quadro, como o bônus/ônus: alça, ícone, nome, trilho com a duração e minimizar. */
function criarCardCondicao(id, { open } = {}) {
    const card = document.createElement('div');
    card.className = 'combat-card combat-card--condicao';
    card.dataset.condicaoId = id;

    card.innerHTML = `
        <div class="combat-card__header" data-action="toggle-accordion" role="button" tabindex="0" aria-expanded="false">
            <button type="button" class="ataque-alca material-symbols-outlined" title="Arraste para mover" aria-label="Mover condição (setas)">drag_indicator</button>
            <div class="combat-card__header-left">
                <span class="reacao-ico" aria-hidden="true"></span>
                <input type="text"
                    class="combat-card__name-input condicao-nome"
                    data-field="condicao-nome-${id}"
                    list="condicoes-sugestoes"
                    placeholder="Nome da condição"
                    aria-label="Nome da condição">
            </div>
            <span class="reacao-trilho">
                <button type="button" class="reacao-stat-chip condicao-tick-btn"></button>
                <span class="reacao-stat-chip reacao-stat-chip--sub bonus-auto condicao-auto" title="Aplica efeitos no bloco de incrementos" hidden>Automático</span>
            </span>
            <span class="combat-card__chevron ataque-minimizar material-symbols-outlined" aria-hidden="true">expand_more</span>
        </div>
        <div class="combat-card__body" hidden>
            <div class="ataque-notas__linha">
                <textarea
                    class="combat-textarea condicao-desc"
                    data-field="condicao-desc-${id}"
                    placeholder="Efeito da condição…"
                    rows="2"
                    aria-label="Descrição da condição"></textarea>
            </div>
            <div class="condicao-auto-linha" hidden></div>
            <div class="condicao-duracao-row" role="group" aria-label="Duração da condição">
                <span class="condicao-duracao-rotulo" aria-hidden="true">Duração</span>
                <input type="number"
                    class="condicao-duracao-qtd combat-input combat-input--sm"
                    data-field="condicao-duracao-qtd-${id}"
                    value="1" min="1"
                    aria-label="Quantidade de duração">
                <select class="condicao-duracao-tipo combat-select combat-select--sm"
                    data-field="condicao-duracao-tipo-${id}"
                    aria-label="Tipo de duração">
                    <option value="rodadas">Rodada(s)</option>
                    <option value="cenas">Cena(s)</option>
                    <option value="descanso">Descanso</option>
                    <option value="indefinido">Indefinido</option>
                </select>
            </div>
        </div>`;

    const nomeInput = card.querySelector('.condicao-nome');
    const descTA = card.querySelector('.condicao-desc');
    const qtdInput = card.querySelector('.condicao-duracao-qtd');
    const tipoSelect = card.querySelector('.condicao-duracao-tipo');
    const tickBtn = card.querySelector('.condicao-tick-btn');

    // Como no bônus/ônus: a descrição do livro acompanha o nome; o texto escrito pelo jogador fica.
    function preencherDescricao() {
        const atual = descTA.value.trim();
        if (!atual || CONDICOES_DATA.some(c => c.desc.trim() === atual)) descTA.value = getCondicaoDesc(nomeInput.value);
    }
    nomeInput.addEventListener('change', () => {
        preencherDescricao();
        onCondicaoChange();
        document.dispatchEvent(new Event('ficha:changed'));
    });
    nomeInput.addEventListener('input', onCondicaoChange);

    // O nome também muda por código (Morrendo, ônus, restauração): o setter troca o ícone junto.
    const mostrarIcone = () => {
        const c = CONDICOES_DATA.find(c => c.nome.toLowerCase() === nomeInput.value.trim().toLowerCase());
        const arquivo = c && normalizar(c.nome).replace(/[^a-z0-9]+/g, '-');
        card.querySelector('.reacao-ico').style.setProperty('--ico', `url(/image/${arquivo ? `condicoes/${arquivo}` : 'quadros/condicoes'}.svg)`);
    };
    const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    Object.defineProperty(nomeInput, 'value', { configurable: true, get() { return proto.get.call(this); }, set(v) { proto.set.call(this, v); mostrarIcone(); } });
    nomeInput.addEventListener('input', mostrarIcone);
    mostrarIcone();

    // O chip mostra a duração; contada em rodadas ou cenas, clicar nele tira 1.
    card._sincronizarDuracao = () => {
        const conta = tipoSelect.value === 'rodadas' || tipoSelect.value === 'cenas';
        const qtd = parseInt(qtdInput.value, 10) || 1;
        qtdInput.hidden = qtdInput.disabled = !conta;
        tickBtn.disabled = !conta;
        const texto = {
            rodadas: `${qtd} rod.`, cenas: `${qtd} cena${qtd > 1 ? 's' : ''}`, descanso: 'Descanso', indefinido: 'Indefinido',
        }[tipoSelect.value];
        tickBtn.textContent = conta ? `${texto} −` : texto;
        tickBtn.title = conta ? '−1 na duração' : 'Duração';
        tickBtn.setAttribute('aria-label', conta ? `Duração: ${texto} Reduzir em 1` : `Duração: ${texto}`);
    };
    qtdInput.addEventListener('input', () => { card._sincronizarDuracao(); atualizarPopupCondicao(); });
    tipoSelect.addEventListener('change', () => { card._sincronizarDuracao(); atualizarPopupCondicao(); });
    card._sincronizarDuracao();

    const chave = 'condicao:' + id;
    // Na última rodada, clicar tira o cartão.
    tickBtn.addEventListener('click', () => {
        const val = parseInt(qtdInput.value, 10) || 1;
        if (val <= 1) {
            card.classList.add('combat-card--expiring');
            setTimeout(() => {
                card.remove();
                esquecerCartao(chave);
                atualizarEfeitoGlobal();
                document.dispatchEvent(new Event('ficha:changed'));
            }, 350);
        } else {
            qtdInput.value = val - 1;
            card._sincronizarDuracao();
            atualizarEfeitoGlobal();
            document.dispatchEvent(new Event('ficha:changed'));
        }
    });
    // o chip e a alça não abrem nem fecham o cartão
    for (const el of [tickBtn, card.querySelector('.ataque-alca')]) {
        el.addEventListener('click', e => e.stopPropagation());
        el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });
    }

    setupAccordion(card, { open: open ?? cartaoAberto(chave, false), onUserToggle: aoAbrirFechar(chave) });
    ligarExcluir(card, { chave, rotulo: 'condição', aviso: 'Condição excluída', depois: onCondicaoChange });
    lixeiraAoLadoDaDescricao(card);
    ligarVistaDescricao(descTA, 'Descrição da condição (editar)');

    return card;
}

function adicionarCondicao() {
    const id = uid();
    document.getElementById('condicoes-container').appendChild(criarCardCondicao(id));
    onCondicaoChange()
}

// ── Condições permanentes de ônus (Impedido de Sentidos, Sem Membros) ─────────

const idCondicaoAuto = nome => 'auto-' + nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Deixa um cartão por condição pedida. Eles saem pelo ônus ou pelo painel de Incrementos, não pela lixeira. */
export function sincronizarCondicoesAuto(nomes) {
    const container = document.getElementById('condicoes-container');
    if (!container) return;
    const pedidas = new Map(nomes.map(nome => [idCondicaoAuto(nome), nome]));
    let mudou = false;
    container.querySelectorAll('[data-condicao-id^="auto-"]').forEach(card => {
        if (pedidas.has(card.dataset.condicaoId)) return;
        card.remove();
        mudou = true;
    });
    pedidas.forEach((nome, id) => {
        let card = container.querySelector(`[data-condicao-id="${id}"]`);
        if (!card) {
            card = criarCardCondicao(id);
            card.querySelector('.condicao-nome').value = nome;
            card.querySelector('.condicao-desc').value = getCondicaoDesc(nome);
            container.appendChild(card);
            mudou = true;
        }
        const nomeInput = card.querySelector('.condicao-nome');
        nomeInput.readOnly = true;
        nomeInput.title = 'Condição permanente de um ônus. Para tirar, mude o ônus ou desligue em Incrementos.';
        const tipo = card.querySelector('.condicao-duracao-tipo');
        tipo.value = 'indefinido';
        tipo.disabled = true;
        tipo.dispatchEvent(new Event('change'));
        card.querySelector('.combat-card__acoes')?.remove();
    });
    if (mudou) atualizarEfeitoGlobal();
}

// ── Auto-Morrendo (sistema de condição de morte automática) ──────────────────

// Flag para suprimir re-entrada durante a própria adição/remoção automática
let _morrendoSuppressed = false;

/**
 * Verifica os valores de pv-atual / mana-atual e adiciona ou remove
 * automaticamente a condição "Morrendo":
 *  - personagem normal: baseado em pv-atual
 *  - monstro (checkbox monstro=true): baseado em mana-atual
 * Deve ser chamada sempre que pv-atual, mana-atual ou monstro mudar.
 */
export function checkMorrendoCondition() {
    if (_morrendoSuppressed) return;

    const pvAtual   = parseInt(document.querySelector('[data-field="pv-atual"]')?.value,   10);
    const manaAtual = parseInt(document.querySelector('[data-field="mana-atual"]')?.value, 10);
    const isMonstro = document.querySelector('[data-field="monstro"]')?.checked ?? false;
    const classeEscolhida = document.querySelector('[data-field="classe-nome"]')?.value.trim() || '';

    // Valor relevante de acordo com o tipo de personagem
    const triggerVal     = isMonstro ? manaAtual : pvAtual;
    const shouldMorrendo = Number.isFinite(triggerVal) && triggerVal < 1 && Boolean(classeEscolhida);

    const container = document.getElementById('condicoes-container');
    if (!container) return;

    // Procura condição "Morrendo" existente (qualquer origem)
    const existingCard = Array.from(container.querySelectorAll('.combat-card--condicao'))
        .find(card => card.querySelector('.condicao-nome')?.value.trim().toLowerCase() === 'morrendo');

    if (shouldMorrendo && !existingCard) {
        // Adiciona a condição Morrendo com duração indefinida
        _morrendoSuppressed = true;
        try {
            const id = uid();
            const card = criarCardCondicao(id);
            card.dataset.autoMorrendo = 'true';

            const nomeInput = card.querySelector('.condicao-nome');
            if (nomeInput) nomeInput.value = 'Morrendo';

            const descTA = card.querySelector('.condicao-desc');
            if (descTA) {
                const desc = getCondicaoDesc('Morrendo');
                if (desc) descTA.value = desc;
            }

            const tipoSelect = card.querySelector('.condicao-duracao-tipo');
            if (tipoSelect) {
                tipoSelect.value = 'indefinido';
                // bubbles:false so this internal setup doesn't reach document-level listeners
                tipoSelect.dispatchEvent(new Event('change', { bubbles: false }));
            }

            container.appendChild(card);
            atualizarEfeitoGlobal();
        } finally {
            _morrendoSuppressed = false;
        }
    } else if (!shouldMorrendo && existingCard) {
        // Remove a condição Morrendo
        _morrendoSuppressed = true;
        try {
            existingCard.remove();
            atualizarEfeitoGlobal();
        } finally {
            _morrendoSuppressed = false;
        }
    }
}

// Cria ou retorna o overlay global
function getGlobalOverlay() {
    let overlay = document.getElementById('global-effect-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'global-effect-overlay';
        overlay.style.position = 'fixed';
        overlay.style.top = 0;
        overlay.style.left = 0;
        overlay.style.width = '100%';
        overlay.style.height = '100%';
        overlay.style.pointerEvents = 'none'; // para não bloquear cliques
        overlay.style.zIndex = '1001';
        overlay.style.transition = 'all 0.3s ease';
        document.body.appendChild(overlay);
    }
    return overlay;
}

// Coleta as condições ativas a partir dos cards
function getCondicoesAtivas() {
    const cards = document.querySelectorAll('#condicoes-container .combat-card--condicao');
    const nomes = [];
    cards.forEach(card => {
        // Caído permanente (Sem pernas) não mexe no visual da ficha.
        if (card.dataset.condicaoId === 'auto-caido') return;
        const nomeInput = card.querySelector('.condicao-nome');
        if (nomeInput && nomeInput.value.trim()) {
            nomes.push(nomeInput.value.trim());
        }
    });
    return nomes;
}

// Aplica o efeito combinado ao overlay
function atualizarEfeitoGlobal() {
    const overlay = getGlobalOverlay();

    if (!_conditionEffectsEnabled) {
        // Efeitos desligados: limpa overlay completamente
        overlay.style.background = '';
        overlay.style.backdropFilter = '';
        atualizarPopupCondicao();
        return;
    }

    const condicoesAtivas = getCondicoesAtivas();
    const efeitos = condicoesAtivas
        .map(nome => EFEITOS_CONDICOES[nome])
        .filter(e => e !== undefined);

    const { background, filter } = combinarEfeitos(efeitos);
    overlay.style.background = background;
    overlay.style.backdropFilter = filter;
    atualizarPopupCondicao();
}

// Disparar sempre que uma condição for alterada (adicione nos eventos relevantes)
function onCondicaoChange() {
    atualizarEfeitoGlobal();
}

// Mapa de cores para cada condição (usado no pop-up)
const COR_PADRAO = '#6b1616';

// Cria ou retorna o pop-up de condição ativa
function getPopupCondicao() {
    let popup = document.getElementById('popup-condicao');
    if (!popup) {
        popup = document.createElement('div');
        popup.id = 'popup-condicao';
        // Posicionado em relação ao .page-wrap (área de conteúdo) usando sticky/fixed com offset correto
        popup.style.position = 'fixed';
        popup.style.bottom = '16px';
        popup.style.left = '50%';
        popup.style.transform = 'translateX(-50%)';
        popup.style.maxWidth = 'min(320px, 90vw)';
        popup.style.zIndex = '1002';
        popup.style.backgroundColor = 'rgba(0,0,0,0.80)';
        popup.style.color = '#ffdede';
        popup.style.padding = '8px 16px';
        popup.style.borderRadius = '8px';
        popup.style.fontFamily = 'IM Fell English, serif';
        popup.style.fontSize = '13px';
        popup.style.backdropFilter = 'blur(4px)';
        popup.style.transition = 'opacity 0.2s';
        popup.style.opacity = '0.85';
        popup.style.pointerEvents = 'auto';
        popup.style.border = '1px solid rgba(255, 255, 255, 0.2)';
        popup.style.cursor = 'default';
        popup.style.textAlign = 'center';
        // Hover: fica mais transparente para não obstruir conteúdo
        popup.addEventListener('mouseenter', () => { popup.style.opacity = '0.2'; });
        popup.addEventListener('mouseleave', () => { popup.style.opacity = '0.85'; });
        document.body.appendChild(popup);
    }
    return popup;
}

// Extrai a duração restante de um card de condição (em rodadas, como número)
function getDuracaoRestante(card) {
    const qtdInput = card.querySelector('.condicao-duracao-qtd');
    const tipoSelect = card.querySelector('.condicao-duracao-tipo');
    if (!qtdInput || !tipoSelect) return Infinity;
    const tipo = tipoSelect.value;
    if (tipo === 'indefinido' || tipo === 'descanso') return Infinity;
    let qtd = parseInt(qtdInput.value, 10);
    if (isNaN(qtd)) return Infinity;
    if (tipo === 'cenas') return qtd * 10; // cena ≈ 10 rodadas (aproximação)
    if (tipo === 'rodadas') return qtd;
    return Infinity;
}

// Obtém a condição ativa com menor duração restante
function getCondicaoMaisCurta() {
    const cards = document.querySelectorAll('#condicoes-container .combat-card--condicao');
    let melhorCard = null;
    let melhorDuracao = Infinity;
    cards.forEach(card => {
        const nomeInput = card.querySelector('.condicao-nome');
        if (!nomeInput || !nomeInput.value.trim()) return;
        const duracao = getDuracaoRestante(card);
        if (duracao < melhorDuracao) {
            melhorDuracao = duracao;
            melhorCard = card;
        }
    });
    if (!melhorCard) return null;
    const nome = melhorCard.querySelector('.condicao-nome').value.trim();
    const tipoSelect = melhorCard.querySelector('.condicao-duracao-tipo');
    const qtdInput = melhorCard.querySelector('.condicao-duracao-qtd');
    let textoDuracao = '';
    if (tipoSelect && qtdInput) {
        const tipo = tipoSelect.value;
        const qtd = qtdInput.value;
        if (tipo === 'rodadas') textoDuracao = `${qtd} rodada${qtd != 1 ? 's' : ''}`;
        else if (tipo === 'cenas') textoDuracao = `${qtd} cena${qtd != 1 ? 's' : ''}`;
        else if (tipo === 'descanso') textoDuracao = 'até descanso';
        else textoDuracao = 'indefinido';
    }
    return { nome, duracaoTexto: textoDuracao };
}

// Atualiza o pop-up (texto e cor de fundo)
function atualizarPopupCondicao() {
    const popup = getPopupCondicao();
    const cond = getCondicaoMaisCurta();
    if (!cond) {
        popup.style.display = 'none';
        return;
    }
    popup.style.display = 'block';
    const cor = COR_PADRAO;
    popup.style.backgroundColor = cor + 'cc'; // adiciona transparência
    popup.innerHTML = `<strong><span class="material-symbols-outlined" style="font-variation-settings: 'FILL' 1; font-size: 12px;">earthquake</span> ${escapeHtml(cond.nome)}</strong><br><small>${cond.duracaoTexto}</small>`;
}

// ============================================================
// BONUS / ÔNUS CARDS — dedicated class, not .ac
// ============================================================

/** Bônus/Ônus no quadro, como a reação: alça, ícone, nome, trilho com o tipo e minimizar; a lixeira vai ao lado da descrição. */
function criarCardBonus(id, { open } = {}) {
    const card = document.createElement('div');
    card.className = 'combat-card combat-card--bonus';
    card.dataset.bonusId = id;

    card.innerHTML = `
        <div class="combat-card__header" data-action="toggle-accordion" role="button" tabindex="0" aria-expanded="false">
            <button type="button" class="ataque-alca material-symbols-outlined" title="Arraste para mover" aria-label="Mover bônus ou ônus (setas)">drag_indicator</button>
            <div class="combat-card__header-left">
                <span class="reacao-ico" aria-hidden="true"></span>
                <input type="text"
                    class="combat-card__name-input bonus-nome-input"
                    data-field="bonus-nome-${id}"
                    list="onus-sugestoes"
                    placeholder="Nome do bônus / ônus"
                    aria-label="Nome do bônus ou ônus">
            </div>
            <span class="reacao-trilho">
                <button type="button" class="reacao-stat-chip bonus-tipo-chip"></button>
                <input type="hidden" class="bonus-tipo-select" data-field="bonus-tipo-${id}" value="bonus">
                <span class="reacao-stat-chip reacao-stat-chip--sub bonus-auto" title="Aplica efeitos no bloco de incrementos" hidden>Automático</span>
            </span>
            <span class="combat-card__chevron ataque-minimizar material-symbols-outlined" aria-hidden="true">expand_more</span>
        </div>
        <label class="bonus-escolha-linha" hidden>Escolha
            <select class="bonus-escolha combat-select combat-select--sm" data-field="bonus-escolha-${id}">
                <option value="">— escolha —</option>
                <option>Cego</option>
                <option>Surdo</option>
                <option>Sem braços</option>
                <option>Sem pernas</option>
            </select>
        </label>
        <div class="combat-card__body" hidden>
            <div class="ataque-notas__linha">
                <textarea
                    class="combat-textarea"
                    data-field="bonus-desc-${id}"
                    placeholder="Efeito do bônus ou ônus…"
                    rows="2"
                    aria-label="Descrição do bônus ou ônus"></textarea>
            </div>
        </div>`;

    const tipoSel = card.querySelector('.bonus-tipo-select');
    const nomeInp = card.querySelector('.bonus-nome-input');
    const descTA  = card.querySelector(`[data-field="bonus-desc-${id}"]`);

    // Renomear troca a descrição, como na reação: a do livro (ou vazia) vira a do novo nome;
    // o texto escrito pelo jogador fica. Escolher um ônus do livro também marca o tipo.
    nomeInp.addEventListener('change', () => {
        const found = ONUS_LISTA.find(o => o.nome.toLowerCase() === nomeInp.value.trim().toLowerCase());
        const atual = descTA.value.trim();
        const doLivro = !atual || ONUS_LISTA.some(o => o.desc.trim() === atual);
        if (found && tipoSel.value !== 'onus') tipoSel.value = 'onus';
        if (doLivro) descTA.value = found ? found.desc : '';
        document.dispatchEvent(new Event('ficha:changed'));
    });

    // o tipo dá o ícone, a cor (combate.css, [data-bonus-tipo]) e o texto do chip; a restauração muda o valor sem evento
    const chip = card.querySelector('.bonus-tipo-chip');
    function mostrarTipo() {
        const onus = tipoSel.value === 'onus';
        card.dataset.bonusTipo = onus ? 'onus' : 'bonus';
        card.querySelector('.reacao-ico').style.setProperty('--ico', `url(/image/bonus-onus/${card.dataset.bonusTipo}.svg)`);
        chip.textContent = onus ? 'Ônus' : 'Bônus';
        chip.title = `Trocar para ${onus ? 'Bônus' : 'Ônus'}`;
        chip.setAttribute('aria-label', `Tipo: ${chip.textContent}. ${chip.title}`);
    }
    const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    Object.defineProperty(tipoSel, 'value', { configurable: true, get() { return proto.get.call(this); }, set(v) { proto.set.call(this, v); mostrarTipo(); } });
    // só dois tipos: o chip alterna, e o "change" avisa os efeitos passivos e o salvamento
    chip.addEventListener('click', () => {
        tipoSel.value = tipoSel.value === 'onus' ? 'bonus' : 'onus';
        tipoSel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    // o chip e a alça não abrem nem fecham o cartão
    for (const el of [chip, card.querySelector('.ataque-alca')]) {
        el.addEventListener('click', e => e.stopPropagation());
        el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });
    }
    mostrarTipo();

    const chave = 'bonus:' + id;
    setupAccordion(card, { open: open ?? cartaoAberto(chave, false), onUserToggle: aoAbrirFechar(chave) });
    ligarExcluir(card, { chave, rotulo: 'bônus ou ônus', aviso: 'Bônus/Ônus excluído', depois: atualizarEfeitoGlobal });
    lixeiraAoLadoDaDescricao(card);
    ligarVistaDescricao(descTA, 'Descrição do bônus ou ônus (editar)');

    return card;
}

function adicionarBonus() {
    const id = uid();
    document.getElementById('bonus-onus-container').appendChild(criarCardBonus(id));
}

// ============================================================
// GLOBAL ACERTO SYNC
// ============================================================

export function atualizarAtaquesAcerto(respeitarFoco = true) {
    if (isHydrating()) return;
    document.querySelectorAll('#ataques-container .combat-card--ataque').forEach(card => {
        if (typeof card._sincronizarAcerto === 'function') {
            const acertoInput = card.querySelector('.ataque-acerto');
            if (respeitarFoco && document.activeElement === acertoInput) return;
            card._sincronizarAcerto();
        }
    });
}

// ============================================================
// DEFESA / RD extras (static rows from HTML, no window pollution)
// ============================================================

function initCombatExtras() {
    // Notes char counter (if present on another tab)
    const notesTA = document.getElementById('notes-textarea');
    const notesCount = document.getElementById('notes-char-count');
    if (notesTA && notesCount && !notesTA.readOnly) {
        notesTA.addEventListener('input', () => {
            const n = notesTA.value.length;
            notesCount.textContent = `${n} caractere${n !== 1 ? 's' : ''}`;
        });
    }
}

// ============================================================
// INITIALISATION
// ============================================================

function atualizarTodasStatsBars() {
    document.querySelectorAll('#reacoes-container .combat-card').forEach(card => {
        const id = card.dataset.reacaoId;
        if (!id) return;
        const statsBar = card.querySelector(`[data-stats-bar="reacao-${id}"]`);
        if (!statsBar) return;

        // Obtém o nome: de data-preset (cards preset) ou do input de nome (cards comuns)
        const nome = card.dataset.preset
            || card.querySelector(`[data-field="reacao-nome-${id}"]`)?.value?.trim()
            || '';
        if (!nome || !REACOES_PRESET[nome]) return;

        renderizarStatsChips(statsBar, gerarStatsChips(nome));
    });
}

export function initCombat() {
    const ataques = document.getElementById('ataques-container');
    if (ataques) {
        ligarArrasteCards(ataques, {
            card: '.combat-card--ataque',
            alca: '.ataque-alca',
            criarSombra: () => Object.assign(document.createElement('div'), { className: 'ataque-sombra' }),
            // a ordem do DOM é a ordem salva (getCombatState)
            aoMudar: () => document.dispatchEvent(new Event('ficha:changed')),
            rolagem: ataques.closest('.combate-quadro__rolagem'),
        });
    }

    for (const [id, card] of [['reacoes-container', '.combat-card--reacao'], ['bonus-onus-container', '.combat-card--bonus'], ['condicoes-container', '.combat-card--condicao']]) {
        const lista = document.getElementById(id);
        if (!lista) continue;
        ligarArrasteCards(lista, {
            card,
            alca: '.ataque-alca',
            criarSombra: () => Object.assign(document.createElement('div'), { className: 'ataque-sombra' }),
            aoMudar: () => document.dispatchEvent(new Event('ficha:changed')),
            rolagem: lista.closest('.combate-quadro__rolagem'),
        });
    }

    // Quadros (Ataques e os que vierem) trocam de lugar pela alça do título; a ordem vai em getCombatState.
    const quadros = document.querySelector('.combate-quadros');
    if (quadros) {
        ligarArrasteCards(quadros, {
            card: '.combate-quadro',
            alca: '.quadro-alca',
            criarSombra: () => Object.assign(document.createElement('div'), { className: 'quadro-sombra' }),
            aoMudar: () => document.dispatchEvent(new Event('ficha:changed')),
        });
    }

    // Rolagem digitada ("1D8+4") vira o formato da ficha ao sair do campo, antes do autosave ler (captura).
    document.addEventListener('change', (e) => {
        const el = e.target;
        if (!el?.classList?.contains('campo-rolagem')) return;
        // O que o jogador escreve é respeitado: se apagar o d20, ele não volta.
        const formatado = formatarRolagem(el.value);
        if (formatado === el.value) return;
        el.value = formatado;
        el.closest('.combat-card--ataque')?._atualizarSummary?.();
    }, true);

    // O Chrome reaproveita o desenho de "d1"/"d2" ao digitar o próximo dígito e não forma a ligadura
    // de d10/d12/d20; regravar o valor obriga a redesenhar o texto inteiro.
    document.addEventListener('input', (e) => {
        const el = e.target;
        if (!el?.classList?.contains('campo-rolagem') || e.isComposing) return;
        if (!/d\d\d/i.test(el.value)) return;
        const { value, selectionStart: ini, selectionEnd: fim, selectionDirection: dir } = el;
        el.value = '';
        el.value = value;
        el.setSelectionRange(ini, fim, dir);
    });

    function popularDatalistCondicoes() {
        const datalist = document.getElementById('condicoes-sugestoes');
        if (!datalist) return;
        datalist.innerHTML = '';
        CONDICOES_LISTA.forEach(cond => {
            const option = document.createElement('option');
            option.value = cond.nome;
            datalist.appendChild(option);
        });
    }
    function popularDatalistOnus() {
        let datalist = document.getElementById('onus-sugestoes');
        if (!datalist) {
            datalist = document.createElement('datalist');
            datalist.id = 'onus-sugestoes';
            document.body.appendChild(datalist);
        }
        datalist.innerHTML = '';
        ONUS_LISTA.forEach(o => {
            const option = document.createElement('option');
            option.value = o.nome;
            datalist.appendChild(option);
        });
    }
    popularDatalistOnus();
    initDelegatedEvents();
    initCombatExtras();
    popularDatalistCondicoes();

    // Guard against double-init
    if (document.getElementById('ataques-container').dataset.initialized) return;
    document.getElementById('ataques-container').dataset.initialized = 'true';

    // Seed initial cards — Porrada como ataque padrão, sem cards vazios de template
    adicionarPorrada();
    inicializarReacoes();
    onCondicaoChange();

    // Wire add buttons
    document.getElementById('add-ataque-btn')?.addEventListener('click', adicionarAtaque);
    document.getElementById('add-reacao-btn')?.addEventListener('click', adicionarReacao);
    document.getElementById('add-condicao-btn')?.addEventListener('click', adicionarCondicao);
    document.getElementById('add-bonus-onus-btn')?.addEventListener('click', adicionarBonus);

    // Wire toggle de efeitos visuais de condição
    const btnToggleEfeitos = document.getElementById('btn-toggle-condition-effects');
    if (btnToggleEfeitos) {
        btnToggleEfeitos.classList.toggle('active', _conditionEffectsEnabled);
        btnToggleEfeitos.setAttribute('aria-pressed', String(_conditionEffectsEnabled));
        btnToggleEfeitos.title = _conditionEffectsEnabled ? 'Efeitos visuais de condição: ligado' : 'Efeitos visuais de condição: desligado';
        btnToggleEfeitos.addEventListener('click', () => {
            setConditionEffectsEnabled(!_conditionEffectsEnabled);
            document.dispatchEvent(new Event('ficha:changed'));
        });
    }

    atualizarAcoesPorNivel();
    atualizarAvisoReacoes();
    atualizarAtaquesAcerto(false);
    bindEmptyHint(document.getElementById('ataques-container'), '.combat-card--ataque', 'Nenhum ataque ainda.');

    document.addEventListener('reacoes:atualizar-stats', atualizarTodasStatsBars);
}

function serializeCardFields(card) {
    const fields = {};
    card.querySelectorAll('[data-field]').forEach(el => {
        const key = el.dataset.field;
        fields[key] = el.tagName === 'SELECT' ? el.value : (el.value ?? '');
    });
    return fields;
}

export function getCombatState() {
    const ataques = Array.from(document.querySelectorAll('#ataques-container .combat-card--ataque')).map(card => ({
        id: card.dataset.ataqueId,
        linkedItemId: card.dataset.linkedItemId || null, // persist weapon→attack link
        isPorrada: card.dataset.isPorrada === 'true' || false,
        fields: serializeCardFields(card),
    }));
    // o Ataque de Oportunidade não é salvo como reação, só a posição dele na lista
    const posicaoOportunidade = [...document.querySelectorAll('#reacoes-container .combat-card--reacao')].findIndex(c => c.dataset.oportunidade);
    const reacoes = Array.from(document.querySelectorAll('#reacoes-container .combat-card--reacao:not([data-oportunidade])')).map(card => ({
        id: card.dataset.reacaoId,
        preset: card.dataset.preset || null,
        fields: serializeCardFields(card),
    }));
    const condicoes = Array.from(document.querySelectorAll('#condicoes-container .combat-card--condicao')).map(card => ({
        id: card.dataset.condicaoId,
        fields: serializeCardFields(card),
    }));
    const bonus = Array.from(document.querySelectorAll('#bonus-onus-container .combat-card--bonus')).map(card => ({
        id: card.dataset.bonusId,
        fields: serializeCardFields(card),
    }));
    // Aberto/fechado não vai aqui: é guardado por pessoa em core/card-state.js.
    const ordemQuadros = [...document.querySelectorAll('.combate-quadros > .combate-quadro')].map(q => q.id);
    return { ataques, reacoes, posicaoOportunidade, condicoes, bonus, ordemQuadros, conditionEffectsEnabled: _conditionEffectsEnabled };
}

// Ao abrir a ficha, ataque salvo só com o bônus ("+6", formato antigo) ganha o d20.
const formatarCampoRolagem = (el, v) => (el.classList.contains('ataque-acerto') ? formatarRolagemAtaque : formatarRolagem)(v);

function restoreFields(card, fields) {
    if (!fields) return;
    Object.entries(fields).forEach(([key, val]) => {
        const el = card.querySelector(`[data-field="${key}"]`);
        if (!el) return;
        if (key.startsWith('ataque-alcance-') && el.tagName === 'SELECT') definirAlcance(el, val);
        else el.value = el.classList.contains('campo-rolagem') ? formatarCampoRolagem(el, val) : val;
    });
}

export function setCombatState(data) {
    if (!data) return;
    const quadros = document.querySelector('.combate-quadros');
    // quadro que não está na ordem salva (novo) fica no fim
    if (data.ordemQuadros && quadros) {
        const lugar = id => (data.ordemQuadros.indexOf(id) + 1) || Infinity;
        [...quadros.children].sort((a, b) => (lugar(a.id) === lugar(b.id) ? 0 : lugar(a.id) - lugar(b.id))).forEach(q => quadros.appendChild(q));
    }
    if (data.ataques) {
        const c = document.getElementById('ataques-container');
        if (c) {
            c.innerHTML = '';
            data.ataques.forEach(a => {
                // Restaura Porrada com seu comportamento dinâmico especial
                const opts = { open: abertoSalvo('ataque:' + a.id, a) };
                const card = a.isPorrada ? criarCardPorrada(a.id, opts) : criarCardAtaque(a.id, opts);
                // Restore the weapon→attack link so DOM-based guards can detect it
                if (a.linkedItemId) card.dataset.linkedItemId = a.linkedItemId;
                restoreFields(card, a.fields);
                card._atualizarSummary();
                c.appendChild(card);
            });
        }
    }
    if (data.reacoes) {
        const c = document.getElementById('reacoes-container');
        if (c) {
            // Remove apenas reações personalizadas; o card de Ataque de Oportunidade é o mesmo de sempre
            Array.from(c.querySelectorAll('.combat-card--reacao:not([data-oportunidade])')).forEach(el => el.remove());
            data.reacoes.forEach(r => {
                const nome = (r.fields && r.fields[`reacao-nome-${r.id}`]) || '';
                const desc = (r.fields && r.fields[`reacao-desc-${r.id}`]) || '';
                // Se a reação foi criada como preset, restaura como preset para preservar as stats chips
                const opts = { open: abertoSalvo('reacao:' + r.id, r) };
                const card = (r.preset && REACOES_PRESET[r.preset])
                    ? criarCardReacaoPreset(r.preset, r.id, opts)
                    : criarCardReacao(r.id, nome, desc, false, opts);
                restoreFields(card, r.fields);
                const nomePreset = r.preset || nome;
                const descEl = card.querySelector('textarea[data-field^="reacao-desc-"]');
                if (descEl && REACOES_PRESET[nomePreset]) {
                    const texto = normalizarDescricaoReacao(nomePreset, descEl.value);
                    if (texto !== descEl.value) descEl.value = texto;
                }
                c.appendChild(card);
            });
            const oportunidadeCard = c.querySelector('.combat-card--reacao[data-oportunidade]');
            const pos = data.posicaoOportunidade;
            if (oportunidadeCard && Number.isInteger(pos) && pos > 0) {
                c.insertBefore(oportunidadeCard, c.querySelectorAll('.combat-card--reacao:not([data-oportunidade])')[pos] || null);
            }
            if (oportunidadeCard) setAccordionOpen(oportunidadeCard, abertoSalvo('reacao:oportunidade', data.reacaoOportunidade));
        }
    }
    if (data.condicoes) {
        const c = document.getElementById('condicoes-container');
        if (c) {
            c.innerHTML = '';
            data.condicoes.forEach(cd => {
                const card = criarCardCondicao(cd.id, { open: abertoSalvo('condicao:' + cd.id, cd) });
                restoreFields(card, cd.fields);
                card._sincronizarDuracao();
                c.appendChild(card);
            });
        }
    }
    if (data.bonus) {
        const c = document.getElementById('bonus-onus-container');
        if (c) {
            c.innerHTML = '';
            data.bonus.forEach(b => {
                const card = criarCardBonus(b.id, { open: abertoSalvo('bonus:' + b.id, b) });
                restoreFields(card, b.fields);
                c.appendChild(card);
            });
        }
    }
    // O efeito depende dos cartões restaurados. Fichas antigas usam o padrão ligado.
    setConditionEffectsEnabled(data.conditionEffectsEnabled !== false);
    atualizarAvisoReacoes();
    atualizarAtaquesAcerto(false);
}
