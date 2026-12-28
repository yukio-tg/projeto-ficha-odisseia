import { getRadarAttrWrap, resolverAtributos, getAtributoComBonus, getNivelEvolucao } from '../core/radar-service.js';
import { periciasEstado, getTotalPericia, grauEfetivo } from './skills.js';
import { getBonusAtaque, getVantagem, somarDadosNaExpressao, somarNaExpressao, baseDaRolagem, incrementar, getEfeitoAtivo, getBonusReacao, getDefCasosEspeciais, getRdPorTipo, getRdCasosEspeciais, getDeslCasosEspeciais, getDadoPorrada, getDanoCoronhar, getDanoDoAtaque } from '../core/incrementos.js';
import { CONDICOES_LISTA } from '../config/condicoes.js';
import { EFEITOS_CONDICOES, combinarEfeitos } from '../config/efeitos-condicoes.js';
import { uid, normalizar, escapeHtml, capitalize } from '../core/utils.js';
import { setupAccordion, isAccordionOpen, setAccordionOpen } from '../core/dom-helpers.js';
import { cartaoAberto, lembrarCartao, esquecerCartao } from '../core/card-state.js';
import { ONUS_LISTA } from '../config/onus.js';
import { isHydrating, shouldWriteLevelAction } from '../core/state.js';
import { bindEmptyHint, offerUndo } from './escrita-ui.js';
import { formatarRolagem, formatarRolagemAtaque, formatarRolagemPericia, compactarRolagem } from '../core/rolagem.js';
import { ATAQUES_DE_ASPECTO, notaDoVeneno } from '../core/besta-regras.js';
import { ligarArrasteCards } from './arraste-cards.js';
import { formatarDescricao, enfeitarLinha } from '../core/descricao.js';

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

/** Põe o botão "Excluir" (lixeira + texto) no fim do corpo do cartão aberto; o segundo clique chama `excluir`. */
export function criarBotaoExcluir(card, rotulo, excluir) {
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
        excluir();
    });
}

/** Excluir tira o cartão, avisa com "Desfazer" e, se desfeito, devolve o mesmo cartão (mesmos dados) à mesma posição. */
function ligarExcluir(card, { chave, rotulo, aviso, depois }) {
    criarBotaoExcluir(card, rotulo, () => {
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

/** Bônus/Ônus, Condição e Habilidade: a lixeira, só com o ícone, vai ao lado da descrição. */
export function lixeiraAoLadoDaDescricao(card) {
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
        formatters: { inteligencia: () => getAtributoComBonus('INT') }
    },
    "Proteção Mágica": {
        tipo: "gasto-mana",
        template: "Quando é alvo de um ataque, você pode gastar uma Reação e pontos de Mana para conjurar uma proteção mágica. Para cada 1 ponto de Mana gasto, você ganha +5 de RD contra aquele ataque. Você pode gastar um número de pontos de Mana até o seu valor de Sabedoria com esta reação.",
        templateValor: "RD: {rd}",
        formatters: {
            sabedoria: () => getAtributoComBonus('SAB'),
            gastoPM: (val) => val || 0,
            rd: (val) => (val || 0) * rdPorPm()
        }
    },
    "Dramatizar": {
        tipo: "static",
        template: "Quando for alvo de um ataque, você pode usar uma reação para impressionar o inimigo, seja intimidando, dramatizando ou assustando. O inimigo fica impressionado e sofre desvantagem em testes de ataque até o início do seu próximo turno. Caso você utilize essa mesma reação contra um mesmo inimigo mais de duas vezes na mesma rodada, você recebe RD igual ao seu Carisma para resistir ao dano e fica imune a crítico.",
        templateValor: "RD: {rd}",
        formatters: { carisma: () => getAtributoComBonus('CAR') }
    },
    "Bloquear": {
        tipo: "calculo",
        template: "Quando é alvo de um ataque, você pode gastar uma Reação para erguer sua guarda e absorver o impacto. Você ganha RD contra aquele ataque igual a: (sua Constituição × 2) + o valor máximo do seu dado de Esforço.",
        templateValor: "RD: {rd}",
        formatters: {
            rd: () => {
                const con = getAtributoComBonus('CON');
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
                const des = getAtributoComBonus('DES');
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

/** RD que cada PM dá na Proteção Mágica (Proteção Aprimorada soma +2). */
const rdPorPm = () => 5 + getBonusReacao('Proteção Mágica');

// Trecho do texto do livro que um poder muda; sem o poder, `atual` devolve o original.
const TRECHOS_POR_PODER = {
    'Contra-atacar': {
        trecho: /causa apenas metade do seu dano normal|causa seu dano normal completo/,
        atual: () => (getEfeitoAtivo('contra-ataque:completo') ? 'causa seu dano normal completo' : 'causa apenas metade do seu dano normal'),
    },
    'Proteção Mágica': { trecho: /\+\d+ de RD/, atual: () => `+${rdPorPm()} de RD` },
};

/** Texto com o trecho que os poderes da ficha mudam. */
function aplicarTrecho(nome, texto) {
    const t = TRECHOS_POR_PODER[nome];
    return t ? texto.replace(t.trecho, t.atual()) : texto;
}

/** Atualiza as reações que ainda têm o texto do livro; o que o jogador reescreveu fica. */
function atualizarTextosReacoes() {
    document.querySelectorAll('#reacoes-container .combat-card--reacao').forEach(card => {
        const nome = nomeReacao(card);
        const desc = card.querySelector('textarea[data-field^="reacao-desc-"]');
        if (!TRECHOS_POR_PODER[nome] || !desc) return;
        const novo = aplicarTrecho(nome, desc.value);
        if (novo !== desc.value && novo.trim() === gerarDescricaoLimpa(nome)) desc.value = novo;
    });
}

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
    return preset ? aplicarTrecho(nome, preset.template) : '';
}

// Gera os chips de estatísticas calculadas para o setor de stats do card de reação
function gerarStatsChips(nome, valoresInput = {}) {
    const preset = REACOES_PRESET[nome];
    if (!preset || !preset.templateValor) return null;

    // Resolve os valores dos formatters para montar os chips.
    // A ordem é a de importância: sem espaço, o trilho esconde do último para o primeiro (ajustarTrilho).
    const chips = [];

    if (nome === 'Bloquear') {
        const con = getAtributoComBonus('CON');
        const maxEsforco = getPericiaMaxDice('Esforço');
        const rd = (con * 2) + maxEsforco;
        chips.push({ label: 'RD', valor: rd });
        chips.push({ label: 'CON×2', valor: con * 2, sub: true });
        chips.push({ label: 'Dado Esforço', valor: `d${maxEsforco}`, sub: true });
    } else if (nome === 'Esquivar') {
        const des = getAtributoComBonus('DES');
        const maxReflexos = getPericiaMaxDice('Reflexos');
        const bonus = des + maxReflexos;
        chips.push({ label: 'DEF +', valor: bonus });
        chips.push({ label: 'DES', valor: des, sub: true });
        chips.push({ label: 'Dado Reflexos', valor: `d${maxReflexos}`, sub: true });
    } else if (nome === 'Brecha') {
        const int = getAtributoComBonus('INT');
        chips.push({ label: 'Brecha/ataque', valor: int });
    } else if (nome === 'Proteção Mágica') {
        const sab = getAtributoComBonus('SAB');
        chips.push({ label: 'RD/PM', valor: rdPorPm() });
        chips.push({ label: 'Máx. PM', valor: sab, sub: true });
        chips.push({ label: 'Máx. RD', valor: sab * rdPorPm(), sub: true });
    } else if (nome === 'Dramatizar') {
        const car = getAtributoComBonus('CAR');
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
    const notasBrecha = card.querySelector('.reacao-notas');
    if (notasBrecha) ligarVistaDescricao(notasBrecha, 'Notas da Brecha (editar)');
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
    // tirar o cartão com o nome em foco dispara outro "change": a troca só acontece uma vez
    if (card.dataset.trocado) return;
    card.dataset.trocado = 'true';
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
export function ligarVistaDescricao(desc, rotulo = 'Descrição da reação (editar)', pintar = texto => texto) {
    const vista = Object.assign(document.createElement('div'), { className: 'reacao-desc-vista texto-formatado', tabIndex: 0 });
    vista.setAttribute('role', 'button');
    vista.setAttribute('aria-label', rotulo);
    const mostrar = () => {
        vista.innerHTML = formatarDescricao(pintar(desc.value)) || `<p class="reacao-desc-vazia">${escapeHtml(desc.placeholder || '')}</p>`;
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
            document.getElementById(listId)?.lastElementChild.querySelector('input').focus();
            document.dispatchEvent(new Event('ficha:changed'));
        }
    });
}

function addSpecialRow(listId, id = uid()) {
    const list = document.getElementById(listId);
    if (!list) return;
    const prefix = listId === 'defesa-specials' ? 'defesa' : 'rd';
    const row = document.createElement('div');
    row.className = 'cstat-special-row';
    row.innerHTML = `
        <input type="text"   class="cstat-type-input" placeholder="caso especial"  data-field="${prefix}-tipo-${id}">
        <input type="number" class="cstat-val-input"  placeholder="—"              data-field="${prefix}-val-${id}">
        <button class="cstat-row-remove-btn" title="Remover" aria-label="Remover linha">
            <span class="material-symbols-outlined" style="font-size:14px;">remove</span>
        </button>`;
    row.querySelector('.cstat-row-remove-btn').addEventListener('click', () => {
        row.remove();
        document.dispatchEvent(new Event('ficha:changed'));
    });
    list.appendChild(row);
}

/**
 * Casos especiais que vêm dos incrementos: a Defesa ou a RD atual mais o bônus (Proteção da Distância, Em Guarda,
 * RD por tipo de dano) e os modos do deslocamento.
 */
function atualizarCasosEspeciaisAuto() {
    const total = campo => parseInt(document.querySelector(`[data-field="${campo}"]`)?.value, 10) || 0;
    const sinal = bonus => `${bonus > 0 ? '+' : ''}${bonus}`;
    document.querySelectorAll('.cstat-special-row--auto').forEach(row => row.remove());
    const por = (idLista, caso, valor, explicacao) => {
        const row = document.createElement('div');
        row.className = 'cstat-special-row cstat-special-row--auto';
        row.title = `Automático: ${explicacao}. Veja o painel de incrementos.`;
        // sem data-field: não vai para a ficha salva. O nome é textarea para quebrar em duas linhas em vez de cortar.
        row.innerHTML = `
            <textarea class="cstat-type-input" rows="1" readonly aria-label="Caso especial automático">${escapeHtml(capitalize(caso))}</textarea>
            <input type="text" class="cstat-val-input" value="${escapeHtml(String(valor))}" readonly aria-label="${escapeHtml(explicacao)}">`;
        document.getElementById(idLista)?.appendChild(row);
    };

    Object.entries(getDefCasosEspeciais()).forEach(([caso, bonus]) =>
        por('defesa-specials', caso, total('defesa') + bonus, `Defesa ${sinal(bonus)} contra ataques de ${caso}`));

    const imuneQueda = getEfeitoAtivo('imune:queda');
    Object.entries({ ...getRdPorTipo(), ...getRdCasosEspeciais() }).forEach(([caso, bonus]) => {
        if (bonus && !(imuneQueda && caso === 'queda')) por('rd-specials', caso, total('rd') + bonus, `RD ${sinal(bonus)}, ${caso}`);
    });
    if (imuneQueda) por('rd-specials', 'queda', 'imune', 'imune a dano de queda');

    Object.entries(getDeslCasosEspeciais()).forEach(([caso, texto]) =>
        por('desl-specials', caso, texto, `${caso}, deslocamento ${texto}`));
    // Nado e Voo automáticos já têm a linha deles: a linha vazia do mesmo modo some
    document.querySelectorAll('.desl-mode-row').forEach(row => {
        const [modo, metros] = row.querySelectorAll('input');
        row.style.display = !modo.value && !metros.value && getDeslCasosEspeciais()[modo.placeholder] ? 'none' : '';
    });
}

/** Recria as linhas de caso especial que o jogador adicionou; os valores entram depois, com os outros campos. */
export function restaurarCasosEspeciais(fields) {
    document.querySelectorAll('.cstat-special-row:has(.cstat-row-remove-btn)').forEach(row => row.remove());
    Object.keys(fields).forEach(key => {
        const [, prefixo, id] = key.match(/^(defesa|rd)-tipo-(\w+)$/) || [];
        if (!id || document.querySelector(`[data-field="${key}"]`)) return;
        if (fields[key] || fields[`${prefixo}-val-${id}`]) addSpecialRow(`${prefixo}-specials`, id);
    });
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
export function baseAcoesPorNivel(nivel = getNivelEvolucao()) {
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
    const nivel = getNivelEvolucao();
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

/** Alcance tantos passos adiante. Texto de ficha antiga, fora da lista, não tem passo seguinte. */
function alcanceComPassos(alcance, passos) {
    const i = ALCANCES.indexOf(alcance);
    return i < 0 || !passos ? alcance : ALCANCES[Math.max(0, Math.min(ALCANCES.length - 1, i + passos))];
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

/** Linha de texto no corpo do cartão: o que o log dá a este ataque e não cabe em um campo dele. */
function atualizarLinhaAuto(card, auto) {
    const corpo = card.querySelector('.combat-card__body');
    if (!corpo) return;
    let linha = corpo.querySelector('.ataque-auto');
    const partes = [];
    if (auto.vantagem) partes.push(auto.vantagem > 0 ? 'vantagem' : 'desvantagem');
    if (card._cfgAspecto?.nota) partes.push(card._cfgAspecto.nota); // "2 ataques", "Ignora RD"
    if (!partes.length) { linha?.remove(); return; }
    if (!linha) {
        linha = document.createElement('div');
        linha.className = 'ataque-auto texto-formatado';
        linha.style.cssText = 'margin:6px 0;padding:4px 8px;font-size:12px;border-left:3px solid var(--gold1);opacity:.9;';
        corpo.querySelector('.ataque-corpo')?.after(linha);
    }
    linha.innerHTML = enfeitarLinha(`Automático: ${partes.join(' · ')}`);
    linha.title = 'Vem do painel de incrementos (poderes, itens, aspectos e condições).';
}

/** Refaz o resumo de todos os ataques. Chamado quando o log muda. */
export function atualizarAtaquesAuto() {
    document.querySelectorAll('#ataques-container .combat-card--ataque').forEach(card => {
        if (typeof card._atualizarSummary === 'function') card._atualizarSummary();
    });
}

/**
 * O jogador vê e edita o visor, que já traz os incrementos; `base` fica escondida e guarda o valor sem eles, que é o
 * salvo: assim a soma não entra duas vezes e sai junto com o poder. `aoEditar` recebe o texto e se a base estava vazia.
 */
export function criarVisor(base, { nome, classe, aoEditar, aoSair }) {
    const visor = base.cloneNode(true);
    delete visor.dataset.field;
    visor.classList.remove(classe);
    visor.dataset.visor = nome;
    base.removeAttribute('id');
    base.classList.add('campo-base');
    base.before(visor);
    let vazia = null; // como a base estava quando esta edição começou
    visor.addEventListener(base.tagName === 'SELECT' ? 'change' : 'input', () => {
        vazia ??= !base.value.trim();
        aoEditar(visor.value, vazia);
    });
    visor.addEventListener('blur', () => { vazia = null; aoSair(); });
    return visor;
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
                            <label class="combat-input ataque-multi">
                                <span aria-hidden="true">×</span>
                                <input type="number" step="0.5" data-field="ataque-multi-${id}" value="1.5" min="1" aria-label="Multiplicador de crítico">
                            </label>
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

                <label class="ataque-leve" hidden title="Coronhar: arma Leve soma 2 × DES no dano, sem FOR">
                    <input type="checkbox"> Arma Leve
                    <input type="hidden" class="ataque-leve-valor" data-field="ataque-leve-${id}">
                </label>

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
    ligarVistaDescricao(card.querySelector(`[data-field="ataque-desc-${id}"]`), 'Notas do ataque (editar)');

    // --- Live summary update ---
    const acertoInput = card.querySelector('.ataque-acerto');
    const danoInput = card.querySelector('.ataque-dano');
    const ameacaInput = card.querySelector(`[data-field="ataque-ameaca-${id}"]`);
    const multiInput = card.querySelector(`[data-field="ataque-multi-${id}"]`);
    const summaryAcerto = card.querySelector('[data-summary="acerto"]');
    const summaryDano = card.querySelector('[data-summary="dano"]');

    const leve = card.querySelector('.ataque-leve');
    const leveValor = leve.querySelector('.ataque-leve-valor');
    leve.querySelector('[type="checkbox"]').addEventListener('change', e => {
        leveValor.value = e.target.checked ? '1' : '';
        atualizarSummary();
        document.dispatchEvent(new Event('ficha:changed'));
    });

    // Cada campo mostra o valor já com os incrementos; o que o jogador escreve por cima vira a base que dá aquele valor.
    const alcanceSelect = card.querySelector('.ataque-alcance');
    let somado = {}; // o que a última conta pôs sobre as bases
    function guardarBase(base, valor, evento = 'input') {
        base.value = valor;
        base.dispatchEvent(new Event(evento, { bubbles: true }));
    }
    const rolagem = (nome, classe, base, conta) => criarVisor(base, {
        nome, classe,
        aoEditar(texto, vazia) {
            const valor = () => (vazia ? formatarRolagem(texto) : baseDaRolagem(texto, conta()));
            guardarBase(base, valor());
            // reescrever a rolagem pode soltar a perícia ou a sigla do atributo, e aí o que a ficha soma muda
            if (base.value === valor()) return;
            base.value = valor();
            atualizarSummary();
        },
        aoSair: () => atualizarSummary(),
    });
    const visores = {
        acerto: rolagem('acerto', 'ataque-acerto', acertoInput, () => ({ fixo: somado.acerto })),
        dano: rolagem('dano', 'ataque-dano', danoInput, () => ({ fixo: somado.dano, dados: somado.dados, siglas: somado.siglas, valorSiglas: somado.valorSiglas })),
        ameaca: criarVisor(ameacaInput, { nome: 'ameaca', aoSair: () => atualizarSummary(), aoEditar: v => guardarBase(ameacaInput, v && Number(v) + somado.margem) }),
        multi: criarVisor(multiInput, { nome: 'multi', aoSair: () => atualizarSummary(), aoEditar: v => guardarBase(multiInput, v && Number(v) - somado.multi) }),
        alcance: criarVisor(alcanceSelect, {
            nome: 'alcance', classe: 'ataque-alcance', aoSair: () => atualizarSummary(),
            aoEditar(v) {
                definirAlcance(alcanceSelect, ALCANCES.find(a => alcanceComPassos(a, somado.alcance) === v) || v);
                alcanceSelect.dispatchEvent(new Event('change', { bubbles: true }));
            },
        }),
    };
    /** Repinta o campo, menos enquanto o jogador escreve nele. */
    function mostrar(nome, valor) {
        const visor = visores[nome];
        if (visor.tagName === 'SELECT') definirAlcance(visor, valor);
        else if (visor !== document.activeElement && visor.value !== String(valor)) visor.value = valor;
    }

    function atualizarSummary() {
        const acerto = compactarRolagem(acertoInput.value) || '—';
        let dano = compactarRolagem(danoInput.value) || '—';

        // Bônus automáticos do log de incrementos (poderes, itens, aspectos).
        const auto = card.dataset.maquina ? { dano: 0, dados: 0, acerto: 0, margem: 0, multi: 0, alcance: 0, vantagem: 0 } : getBonusAtaque(categoriaAtaque(card));
        if (!card.dataset.maquina) auto.dano += getDanoDoAtaque(card.querySelector('.combat-card__name-input').value.trim());
        const coronhar = categoriaAtaque(card) === 'corpo' ? getDanoCoronhar() : 0;
        leve.hidden = !coronhar;
        leve.querySelector('[type="checkbox"]').checked = leveValor.value === '1';
        if (coronhar && leveValor.value === '1') {
            // shortcut: supõe que o dano escrito em número já soma FOR (é a regra do livro); se o campo diz "FOR" ou "DES", tira a palavra
            const semFor = dano.replace(/\+?(FOR|DES)\b/gi, '');
            const somado = card.dataset.isPorrada ? Math.max(getAtributoComBonus('FOR'), getAtributoComBonus('DES')) : getAtributoComBonus('FOR');
            auto.dano += coronhar - (semFor === dano ? somado : 0);
            dano = semFor;
        }
        const siglas = (dano.match(/[+-](FOR|DES|CON|INT|SAB|CAR)\b/gi) || []).join('');
        if (dano !== '—') dano = resolverAtributos(dano);
        const pericia = periciasEstado.find(p => p.nome === card.querySelector('.ataque-pericia').value);
        auto.vantagem = Math.sign(auto.vantagem + getVantagem(pericia?.nome, pericia?.attr));
        const acertoFinal = acerto === '—' ? acerto : somarNaExpressao(acerto, auto.acerto);
        let danoFinal = dano === '—' ? dano : somarNaExpressao(dano, auto.dano);
        if (dano !== '—' && auto.dados) danoFinal = somarDadosNaExpressao(danoFinal, auto.dados);
        else danoFinal = danoFinal.replace(/^(-\d*|0)(?=d\d)/i, ''); // o poder que dava os dados saiu: fica um
        somado = { ...auto, siglas, valorSiglas: Number(resolverAtributos(siglas).match(/[+-]\d+/g)?.reduce((a, n) => a + Number(n), 0)) || 0 };

        summaryAcerto.textContent = acertoFinal === '—' ? acertoFinal : formatarRolagem(acertoFinal);
        summaryDano.textContent = danoFinal === '—' ? danoFinal : formatarRolagem(danoFinal);
        mostrar('acerto', acerto === '—' ? '' : summaryAcerto.textContent);
        mostrar('dano', dano === '—' ? '' : summaryDano.textContent);
        mostrar('ameaca', ameacaInput.value && Math.max(1, Math.min(20, Number(ameacaInput.value) - auto.margem)));
        mostrar('multi', multiInput.value && Math.max(1, Number(multiInput.value) + auto.multi));
        mostrar('alcance', alcanceComPassos(alcanceSelect.value, auto.alcance));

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
    /** Seta: anda a partir do valor que está na tela. */
    const passo = (acao, visor, padrao, quanto, min, max) => card.querySelector(`[data-action="${acao}"]`).addEventListener('click', () => {
        visor.value = Math.max(min, Math.min(max, (parseFloat(visor.value) || padrao) + quanto));
        visor.dispatchEvent(new Event('input'));
    });
    passo('inc-ameaca', visores.ameaca, 20, 1, 1, 20);
    passo('dec-ameaca', visores.ameaca, 20, -1, 1, 20);
    passo('inc-multi', visores.multi, 1.5, 0.5, 1, Infinity);
    passo('dec-multi', visores.multi, 1.5, -0.5, 1, Infinity);

    // as setas mudam o valor por código, sem "input"
    card.querySelectorAll('.ataque-setas').forEach(s => s.addEventListener('click', () => document.dispatchEvent(new Event('ficha:changed'))));

    // — Pericia → auto-fill attr + acerto
    const periciaSelect = card.querySelector('.ataque-pericia');
    const attrSelect = card.querySelector('.ataque-attr');

    // Com perícia, a ficha preenche a rolagem; o jogador pode reescrevê-la, e aí o ataque passa a livre.
    function sincronizarAcerto() {
        if (periciaSelect.value) {
            const total = getTotalPericia(periciaSelect.value, attrSelect.value || 'FOR');
            acertoInput.value = formatarRolagemPericia(total);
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

    // O que o jogador escreveu fica: só o atributo e o dano que ainda são os da ficha acompanham FOR e DES.
    let attrFicha = attrSelect.value;
    let danoFicha = danoInput.value;

    card._sincronizarAcerto = function syncPorrada() {
        const forVal = getAtributoComBonus('FOR');
        const desVal = getAtributoComBonus('DES');
        const melhorAttr = forVal >= desVal ? 'FOR' : 'DES';
        const melhorVal = Math.max(forVal, desVal);

        if (attrSelect.value === attrFicha) attrSelect.value = melhorAttr;
        attrFicha = melhorAttr;

        // Acerto: perícia (Lutar) + atributo, enquanto o jogador não reescrever a rolagem
        if (acertoInput && periciaSelect?.value) {
            const total = getTotalPericia(periciaSelect.value, attrSelect.value);
            acertoInput.value = formatarRolagemPericia(total);
        }

        // Dano base do ataque desarmado, antes dos bônus do log.
        const dado = `1d${getDadoPorrada()}`; // Arte Marcial troca o d4
        const dano = formatarRolagem(melhorVal > 0 ? `${dado}+${melhorVal}` : dado);
        if (danoInput.value === danoFicha) danoInput.value = dano;
        danoFicha = dano;

        card._atualizarSummary();
    };

    // Calcula imediatamente
    card._sincronizarAcerto();

    return card;
}

// Ataques que um poder dá ao personagem: os poderes de monstro da aba Habilidades e a máquina do Pai da Máquina.
const ATAQUES_DE_PODER = {
    ...ATAQUES_DE_ASPECTO,
    // shortcut: o livro não diz o teste nem o crítico da Torreta; aqui é Engenhosidade e 20/x2
    'Torreta': { pericia: 'Engenhosidade', attr: 'INT', alcance: 'Médio', dado: '1d12', dadoDaPericia: 'Engenhosidade', fixo: 0, soma: ['INT'], tipo: 'Perfurante', ameaca: 20, multi: 2 },
};

/** Um cartão de ataque por poder que traz um; sai com ele. O id é o do aspecto, não o do grau: subir de grau mantém o que o jogador editou.
 *  `aspectos`: [{ id, nome, grau }]; `venenoso`: grau do Venenoso, 0 sem ele. */
export function sincronizarAtaquesDeAspecto(aspectos, venenoso = 0) {
    const container = document.getElementById('ataques-container');
    if (!container) return;
    const pedidos = new Map(aspectos.filter(a => ATAQUES_DE_PODER[a.nome]).map(a => [`aspecto-${a.nome === 'Torreta' ? a.id : normalizar(a.nome)}`, a]));
    container.querySelectorAll('[data-ataque-id^="aspecto-"]').forEach(card => { if (!pedidos.has(card.dataset.ataqueId)) card.remove(); });
    pedidos.forEach(({ nome, grau = 1 }, id) => {
        const base = ATAQUES_DE_PODER[nome];
        const cfg = { ...base, ...base.graus?.[grau - 2] };
        if (nome === 'Ferrão' && venenoso) cfg.dado = '2d8';
        if (ATAQUES_DE_ASPECTO[nome]) cfg.nota = [cfg.nota, notaDoVeneno(nome, venenoso)].filter(Boolean).join(' · ');
        if (nome === 'Garras' && getAtributoComBonus('DES') > getAtributoComBonus('FOR')) cfg.attr = 'DES'; // Lutar com Força ou Destreza
        const campo = (card, chave) => card.querySelector(`[data-field="ataque-${chave}-${id}"]`);
        let card = container.querySelector(`[data-ataque-id="${id}"]`);
        if (!card) {
            card = criarCardAtaque(id);
            card.querySelector('.combat-card__name-input').value = nome;
            card.querySelector('.ataque-pericia').value = cfg.pericia;
            card.querySelector('.ataque-attr').value = cfg.attr;
            card.querySelector('.ataque-dano').value = formatarRolagem(cfg.dado);
            definirAlcance(campo(card, 'alcance'), cfg.alcance);
            campo(card, 'tipo').value = cfg.tipo;
            campo(card, 'ameaca').value = cfg.ameaca;
            campo(card, 'multi').value = cfg.multi;
            container.appendChild(card);
            card._sincronizarAcerto();
        }
        card.querySelector('.combat-card__excluir').style.display = 'none'; // sai com o aspecto
        // o grau mudou com a ficha aberta: troca o que ainda está como o grau anterior deixou
        const antes = card._cfgAspecto;
        card._cfgAspecto = cfg;
        if (antes) {
            ['ameaca', 'multi'].forEach(c => { if (campo(card, c).value === String(antes[c])) campo(card, c).value = cfg[c]; });
            if (campo(card, 'alcance').value === antes.alcance) definirAlcance(campo(card, 'alcance'), cfg.alcance);
            const attr = card.querySelector('.ataque-attr');
            if (attr.value === antes.attr && attr.value !== cfg.attr) { attr.value = cfg.attr; card._sincronizarAcerto(); }
        }
        if (nome === 'Torreta') card.dataset.maquina = '1'; // os bônus dos ataques do personagem não valem nela
        card._atualizarSummary();
        // o dano acompanha o atributo enquanto o jogador não escrever outro
        const danoInput = card.querySelector('.ataque-dano');
        const naFicha = texto => compactarRolagem(formatarRolagem(texto)); // a ficha escreve "1d12" como "d12"
        const escrito = naFicha(danoInput.value);
        const dado = [cfg.dado, antes?.dado].filter(Boolean).map(naFicha).find(d => escrito.startsWith(d));
        const resto = cfg.dadoDaPericia ? /^(\+d\d+)?([+-]\d+)?$/ : /^([+-]\d+)?$/;
        if (!dado || !resto.test(escrito.slice(dado.length))) return;
        const faces = cfg.dadoDaPericia ? getPericiaMaxDice(cfg.dadoDaPericia) : 0;
        const extra = cfg.fixo + (cfg.soma.length ? Math.max(...cfg.soma.map(getAtributoComBonus)) : 0);
        danoInput.value = formatarRolagem(somarNaExpressao(cfg.dado + (faces ? `+1d${faces}` : ''), extra));
        card._atualizarSummary();
    });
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
        ligarVistaDescricao(extraDiv.querySelector('textarea'), 'Notas de Brecha (editar)');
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
    // id fixo: a altura da descrição e os campos continuam os mesmos entre um carregamento e outro
    container.appendChild(criarCardReacao('oportunidade', 'Ataque de Oportunidade', gerarDescricaoLimpa('Ataque de Oportunidade'), true));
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

const acharCondicao = nome => CONDICOES_DATA.find(c => normalizar(c.nome) === normalizar(nome));
const getCondicaoDesc = nome => acharCondicao(nome)?.desc || '';

// Cartões com o efeito visual desligado, por id. Fica à parte do cartão porque os automáticos
// (ônus: `auto-`, vida: `pv-`) saem e voltam sozinhos e devem voltar como o jogador deixou.
const _semEfeitoVisual = new Set();

// Vulnerável à dano: os tipos das armas e os que só aparecem em magias e efeitos.
const TIPOS_VULNERAVEL = [...TIPOS_DANO.map(t => t.nome), 'Mágico', 'Mental', 'Veneno', 'Todos'];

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
                <span class="reacao-stat-chip reacao-stat-chip--sub bonus-auto condicao-auto" title="Aplica efeitos no bloco de incrementos" hidden>Automático</span>
            </span>
            <button type="button" class="condicao-tempo">
                <span class="condicao-tempo__menos material-symbols-outlined" aria-hidden="true">remove</span>
                <span class="condicao-tempo__texto"></span>
            </button>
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
            <div class="condicao-controles">
                <span class="condicao-passos" role="group" aria-label="Duração da condição">
                    <span class="condicao-duracao-rotulo" aria-hidden="true">Duração</span>
                    <input type="number"
                        class="condicao-duracao-qtd combat-input combat-input--sm"
                        data-field="condicao-duracao-qtd-${id}"
                        value="1" min="1"
                        aria-label="Quantidade de duração">
                    <button type="button" class="condicao-mais material-symbols-outlined" title="+1 na duração" aria-label="Aumentar a duração em 1">add</button>
                </span>
                <select class="condicao-duracao-tipo combat-select combat-select--sm"
                    data-field="condicao-duracao-tipo-${id}"
                    aria-label="Tipo de duração">
                    <option value="rodadas">Rodada(s)</option>
                    <option value="cenas">Cena(s)</option>
                    <option value="descanso">Descanso</option>
                    <option value="indefinido">Indefinido</option>
                </select>
                <select class="condicao-tipo-dano combat-select combat-select--sm"
                    data-field="condicao-tipo-dano-${id}"
                    aria-label="Tipo de dano da vulnerabilidade" hidden>
                    <option value="">— tipo de dano —</option>
                    ${TIPOS_VULNERAVEL.map(t => `<option>${t}</option>`).join('')}
                </select>
                <button type="button" class="condicao-efeito-btn">
                    <span class="material-symbols-outlined" aria-hidden="true">auto_awesome</span>
                </button>
            </div>
        </div>`;

    const nomeInput = card.querySelector('.condicao-nome');
    const descTA = card.querySelector('.condicao-desc');
    const qtdInput = card.querySelector('.condicao-duracao-qtd');
    const tipoSelect = card.querySelector('.condicao-duracao-tipo');
    const danoSelect = card.querySelector('.condicao-tipo-dano');
    const efeitoBtn = card.querySelector('.condicao-efeito-btn');
    const chave = 'condicao:' + id;

    // Como no bônus/ônus: a descrição do livro acompanha o nome; o texto escrito pelo jogador fica.
    function preencherDescricao() {
        const atual = descTA.value.trim();
        if (!atual || CONDICOES_DATA.some(c => c.desc.trim() === atual)) descTA.value = getCondicaoDesc(nomeInput.value);
    }

    // Recebida de novo, a condição piora (Fatigado vira Exausto): o cartão novo assume a pior e o antigo sai.
    function agravarSeRepetida() {
        const nomeOriginal = nomeInput.value;
        const saiu = [];
        for (let c = acharCondicao(nomeOriginal); c?.agrava; c = acharCondicao(c.agrava)) {
            const outro = [...document.querySelectorAll('#condicoes-container .combat-card--condicao')]
                .find(o => o !== card && normalizar(o.querySelector('.condicao-nome').value) === normalizar(c.nome));
            if (!outro) break;
            saiu.push(outro);
            outro.remove();
            nomeInput.value = c.agrava;
        }
        if (!saiu.length) return;
        offerUndo(`${saiu[0].querySelector('.condicao-nome').value} de novo: virou ${nomeInput.value}`, () => {
            if (!card.isConnected) return;
            nomeInput.value = nomeOriginal;
            preencherDescricao();
            card.before(...saiu);
            onCondicaoChange();
            document.dispatchEvent(new Event('ficha:changed'));
        });
    }

    nomeInput.addEventListener('change', () => {
        agravarSeRepetida();
        preencherDescricao();
        const padrao = acharCondicao(nomeInput.value)?.duracao;
        if (padrao && tipoSelect.value === 'rodadas' && qtdInput.value === '1') tipoSelect.value = padrao;
        card._sincronizarDuracao();
        onCondicaoChange();
        document.dispatchEvent(new Event('ficha:changed'));
    });

    // O nome também muda por código (Morrendo, ônus, restauração): o setter atualiza ícone e controles junto.
    const aoMudarNome = () => {
        const c = acharCondicao(nomeInput.value);
        const arquivo = c && normalizar(c.nome).replace(/[^a-z0-9]+/g, '-');
        card.querySelector('.reacao-ico').style.setProperty('--ico', `url(/image/${arquivo ? `condicoes/${arquivo}` : 'quadros/condicoes'}.svg)`);
        danoSelect.hidden = c?.nome !== 'Vulnerável à dano';
        efeitoBtn.hidden = !temEfeitoVisual(card);
    };
    const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    Object.defineProperty(nomeInput, 'value', { configurable: true, get() { return proto.get.call(this); }, set(v) { proto.set.call(this, v); aoMudarNome(); } });
    nomeInput.addEventListener('input', () => { aoMudarNome(); onCondicaoChange(); });
    aoMudarNome();
    danoSelect.addEventListener('change', atualizarPopupCondicao);

    const mostrarEfeito = () => {
        const ligado = !_semEfeitoVisual.has(id);
        efeitoBtn.setAttribute('aria-pressed', String(ligado));
        efeitoBtn.title = ligado ? 'Efeito na tela: ligado. Clique para tirar só o desta condição' : 'Efeito na tela: desligado. Clique para ligar';
        efeitoBtn.setAttribute('aria-label', 'Efeito desta condição na tela');
    };
    efeitoBtn.addEventListener('click', () => {
        if (!_semEfeitoVisual.delete(id)) _semEfeitoVisual.add(id);
        mostrarEfeito();
        atualizarEfeitoGlobal();
        document.dispatchEvent(new Event('ficha:changed'));
    });
    mostrarEfeito();

    // No cabeçalho, "− 1 rod." reduz sem abrir o cartão; "até o descanso" e "indefinido" só mostram o texto.
    const tempoBtn = card.querySelector('.condicao-tempo');
    card._sincronizarDuracao = () => {
        const conta = duracaoContada(card);
        card.querySelector('.condicao-passos').hidden = !conta;
        qtdInput.disabled = tempoBtn.disabled = !conta;
        const texto = textoDuracao(card);
        tempoBtn.querySelector('.condicao-tempo__texto').textContent = conta ? texto.replace(/rodadas?/, 'rod.') : { descanso: 'Descanso', indefinido: 'Indef.' }[tipoSelect.value];
        tempoBtn.title = conta ? `Falta ${texto}. Clique para reduzir 1` : `Duração: ${texto}`;
        tempoBtn.setAttribute('aria-label', conta ? `Reduzir a duração em 1 (falta ${texto})` : `Duração: ${texto}`);
    };
    qtdInput.addEventListener('input', () => { card._sincronizarDuracao(); atualizarPopupCondicao(); });
    tipoSelect.addEventListener('change', () => { card._sincronizarDuracao(); atualizarPopupCondicao(); });
    card._sincronizarDuracao();

    // Reduzir na última rodada tira o cartão. O alerta da tela usa a mesma função.
    card._mudarDuracao = (passo) => {
        const nova = (parseInt(qtdInput.value, 10) || 1) + passo;
        if (nova >= 1) {
            qtdInput.value = nova;
            card._sincronizarDuracao();
            atualizarPopupCondicao();
            document.dispatchEvent(new Event('ficha:changed'));
            return;
        }
        if (card.classList.contains('combat-card--expiring')) return;
        card.classList.add('combat-card--expiring');
        setTimeout(() => {
            const pai = card.parentNode;
            const proximo = card.nextSibling;
            card.remove();
            card.classList.remove('combat-card--expiring');
            esquecerCartao(chave);
            onCondicaoChange();
            document.dispatchEvent(new Event('ficha:changed'));
            offerUndo(`${nomeInput.value || 'Condição'}: acabou`, () => {
                if (!pai?.isConnected) return;
                pai.insertBefore(card, proximo?.parentNode === pai ? proximo : null);
                onCondicaoChange();
                document.dispatchEvent(new Event('ficha:changed'));
            });
        }, 350);
    };
    tempoBtn.addEventListener('click', () => card._mudarDuracao(-1));
    card.querySelector('.condicao-mais').addEventListener('click', () => card._mudarDuracao(1));

    // a alça e a duração não abrem nem fecham o cartão
    for (const el of [tempoBtn, card.querySelector('.ataque-alca')]) {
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
        nomeInput.title = 'Condição permanente de um ônus ou poder. Para tirar, mude a escolha dele ou desligue em Incrementos.';
        const tipo = card.querySelector('.condicao-duracao-tipo');
        tipo.value = 'indefinido';
        tipo.disabled = true;
        tipo.dispatchEvent(new Event('change'));
        card.querySelector('.combat-card__acoes')?.remove();
    });
    if (mudou) atualizarEfeitoGlobal();
}

// ── Condições de vida: entram e saem sozinhas conforme PV (PM, no Monstro) ────

const CONDICOES_DE_VIDA = [
    { nome: 'Morrendo', id: 'pv-morrendo', vale: atual => atual < 1 },
    { nome: 'Machucado', id: 'pv-machucado', vale: (atual, total) => atual < total / 2 },
];

/** Deve ser chamada sempre que PV, PM, classe ou monstro mudar. */
export function checkCondicoesDeVida() {
    const container = document.getElementById('condicoes-container');
    if (!container) return;
    const campo = nome => document.querySelector(`[data-field="${nome}"]`);
    const vital = campo('monstro')?.checked ? 'mana' : 'pv';
    const atual = parseInt(campo(`${vital}-atual`)?.value, 10);
    const total = parseInt(campo(`${vital}-total`)?.value, 10) || 0;
    // sem classe a ficha ainda está em branco: 0 de PV não é estar morrendo
    const vale = Number.isFinite(atual) && Boolean(campo('classe-nome')?.value.trim());

    let mudou = false;
    CONDICOES_DE_VIDA.forEach(c => {
        const deve = vale && c.vale(atual, total);
        // procura pelo nome: vale também a que o jogador pôs ou a de ficha antiga
        const existente = [...container.querySelectorAll('.combat-card--condicao')]
            .find(card => normalizar(card.querySelector('.condicao-nome').value) === normalizar(c.nome));
        if (deve === Boolean(existente)) return;
        mudou = true;
        if (existente) { existente.remove(); return; }
        const card = criarCardCondicao(c.id);
        card.querySelector('.condicao-nome').value = c.nome;
        card.querySelector('.condicao-desc').value = getCondicaoDesc(c.nome);
        card.querySelector('.condicao-duracao-tipo').value = 'indefinido';
        card._sincronizarDuracao();
        container.appendChild(card);
    });
    if (mudou) atualizarEfeitoGlobal();
}

/**
 * Quem está Morrendo também fica Inconsciente, em cartão próprio, a não ser com Motor Imóvel.
 * O cartão sai com o Morrendo; o Inconsciente que veio de outra causa fica.
 */
function sincronizarInconsciente() {
    const container = document.getElementById('condicoes-container');
    if (!container || isHydrating()) return;
    const achar = nome => [...container.querySelectorAll('.combat-card--condicao')]
        .find(card => normalizar(card.querySelector('.condicao-nome').value.trim()) === normalizar(nome));
    const morrendo = achar('Morrendo');
    let card = container.querySelector('[data-condicao-id="pv-inconsciente"]');
    if (!morrendo || getEfeitoAtivo('consciente:Morrendo')) { card?.remove(); return; }
    if (!card) {
        if (achar('Inconsciente')) return;
        card = criarCardCondicao('pv-inconsciente');
        card.querySelector('.condicao-nome').value = 'Inconsciente';
        card.querySelector('.condicao-desc').value = getCondicaoDesc('Inconsciente');
        card.querySelector('.condicao-duracao-tipo').value = 'indefinido';
        card._sincronizarDuracao();
        morrendo.after(card);
    }
    const nome = card.querySelector('.condicao-nome');
    nome.readOnly = true;
    nome.title = 'Vem com Morrendo e sai com ele.';
    card.querySelector('.combat-card__acoes')?.remove();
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

/** Cartões com nome. O Caído permanente (Sem pernas) fica fora: ele não aparece na tela. */
function cartoesDeCondicaoAtivos() {
    return [...document.querySelectorAll('#condicoes-container .combat-card--condicao')]
        .filter(card => card.dataset.condicaoId !== 'auto-caido' && card.querySelector('.condicao-nome').value.trim());
}

// Permanentes que não pintam a tela: Caído de Sem Membros; Fraco e Frustrado de Evolução Consagrada.
const temEfeitoVisual = card => !['auto-caido', 'auto-fraco', 'auto-frustrado'].includes(card.dataset.condicaoId)
    && Object.hasOwn(EFEITOS_CONDICOES, card.querySelector('.condicao-nome').value.trim());

// Aplica o efeito combinado ao overlay
function atualizarEfeitoGlobal() {
    sincronizarInconsciente();
    const overlay = getGlobalOverlay();

    if (!_conditionEffectsEnabled) {
        // Efeitos desligados: limpa overlay completamente
        overlay.style.background = '';
        overlay.style.backdropFilter = '';
        atualizarPopupCondicao();
        return;
    }

    const efeitos = cartoesDeCondicaoAtivos()
        .filter(card => temEfeitoVisual(card) && !_semEfeitoVisual.has(card.dataset.condicaoId))
        .map(card => EFEITOS_CONDICOES[card.querySelector('.condicao-nome').value.trim()]);

    const { background, filter } = combinarEfeitos(efeitos);
    overlay.style.background = background;
    overlay.style.backdropFilter = filter;
    atualizarPopupCondicao();
}

// Disparar sempre que uma condição for alterada (adicione nos eventos relevantes)
function onCondicaoChange() {
    atualizarEfeitoGlobal();
}

// ── Alertas no canto da tela: um por condição ativa ───────────────────────────

const duracaoContada = card => ['rodadas', 'cenas'].includes(card.querySelector('.condicao-duracao-tipo').value);

function textoDuracao(card) {
    const tipo = card.querySelector('.condicao-duracao-tipo').value;
    if (tipo === 'descanso') return 'até descanso';
    if (tipo === 'indefinido') return 'indefinido';
    const qtd = parseInt(card.querySelector('.condicao-duracao-qtd').value, 10) || 1;
    return `${qtd} ${tipo === 'cenas' ? 'cena' : 'rodada'}${qtd !== 1 ? 's' : ''}`;
}

function criarAlerta(card) {
    const nome = card.querySelector('.condicao-nome').value.trim();
    const dano = card.querySelector('.condicao-tipo-dano');
    const alerta = document.createElement('div');
    alerta.className = 'condicao-alerta';
    alerta.dataset.alertaId = card.dataset.condicaoId;
    alerta.innerHTML = `<span class="condicao-alerta__ico" aria-hidden="true"></span>
        <span class="condicao-alerta__texto"><strong>${escapeHtml(nome)}${!dano.hidden && dano.value ? ` (${escapeHtml(dano.value)})` : ''}</strong><small>${textoDuracao(card)}</small></span>`;
    alerta.querySelector('.condicao-alerta__ico').style.setProperty('--ico', card.querySelector('.reacao-ico').style.getPropertyValue('--ico'));
    if (duracaoContada(card)) {
        const menos = document.createElement('button');
        menos.type = 'button';
        menos.className = 'condicao-menos material-symbols-outlined';
        menos.textContent = 'remove';
        menos.title = '−1 na duração';
        menos.setAttribute('aria-label', `Reduzir a duração de ${nome} em 1`);
        menos.addEventListener('click', () => card._mudarDuracao(-1));
        alerta.append(menos);
    }
    return alerta;
}

function atualizarPopupCondicao() {
    let pilha = document.getElementById('popup-condicao');
    if (!pilha) {
        pilha = document.createElement('div');
        pilha.id = 'popup-condicao';
        pilha.setAttribute('role', 'group');
        pilha.setAttribute('aria-label', 'Condições ativas');
        document.body.appendChild(pilha);
    }
    // a pilha é refeita a cada mudança: devolve o foco para quem está clicando no − pelo teclado
    const focado = pilha.contains(document.activeElement) && document.activeElement.closest('.condicao-alerta').dataset.alertaId;
    pilha.replaceChildren(...cartoesDeCondicaoAtivos().map(criarAlerta));
    document.body.style.setProperty('--alertas-altura', `${pilha.offsetHeight}px`);
    if (focado) [...pilha.children].find(a => a.dataset.alertaId === focado)?.querySelector('button')?.focus();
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
            if (respeitarFoco && document.activeElement === card.querySelector('[data-visor="acerto"]')) return;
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

/** Nome do livro da reação: de data-preset (cards preset) ou do campo de nome (cards comuns). */
function nomeReacao(card) {
    return card.dataset.preset || card.querySelector('[data-field^="reacao-nome-"]')?.value?.trim() || '';
}

// Quanto cada reação soma na bandeira de Defesa ou RD (aba Geral) se o jogador a usar.
const REACAO_NA_BANDEIRA = {
    'Esquivar': () => ({ campo: 'defesa', bonus: REACOES_PRESET['Esquivar'].formatters.bonusDefesa(), rotulo: 'Esquivando' }),
    'Bloquear': () => ({ campo: 'rd', bonus: REACOES_PRESET['Bloquear'].formatters.rd(), rotulo: 'Bloqueando' }),
    'Proteção Mágica': () => {
        const pm = getAtributoComBonus('SAB');
        return { campo: 'rd', bonus: pm * rdPorPm(), rotulo: `Proteção Mágica gastando ${pm} PM` };
    },
    'Brecha': card => {
        const pontos = parseInt(card.querySelector('[data-field^="brecha-pontos-"]')?.value, 10) || 0;
        return { campo: 'rd', bonus: pontos, rotulo: `Gastando toda a Brecha (${pontos})` };
    },
};

function atualizarReacoesNasBandeiras() {
    const usos = [...document.querySelectorAll('#reacoes-container .combat-card--reacao')]
        .map(card => ({ tema: temaReacao(nomeReacao(card)), ...REACAO_NA_BANDEIRA[nomeReacao(card)]?.(card) }))
        .filter(uso => uso.bonus > 0);
    document.querySelectorAll('.cstat-reacoes').forEach(canto => {
        const { reacoes: campo } = canto.dataset;
        const atual = parseInt(document.querySelector(`[data-field="${campo}"]`).value, 10) || 0;
        canto.replaceChildren(...usos.filter(uso => uso.campo === campo).map(uso => {
            const valor = Object.assign(document.createElement('span'), { textContent: atual + uso.bonus, title: uso.rotulo });
            valor.dataset.tema = uso.tema;
            valor.setAttribute('role', 'img');
            valor.setAttribute('aria-label', `${uso.rotulo}: ${atual + uso.bonus}`);
            return valor;
        }));
    });
}

function atualizarTodasStatsBars() {
    document.querySelectorAll('#reacoes-container .combat-card').forEach(card => {
        const id = card.dataset.reacaoId;
        if (!id) return;
        const statsBar = card.querySelector(`[data-stats-bar="reacao-${id}"]`);
        if (!statsBar) return;

        const nome = nomeReacao(card);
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
        });
    }

    // Quadros (Ataques e os que vierem) trocam de lugar e de coluna pela alça do título; a ordem e a coluna vão em getCombatState.
    const quadros = document.querySelector('.combate-quadros');
    if (quadros) {
        ligarArrasteCards(quadros, {
            card: '.combate-quadro',
            alca: '.quadro-alca',
            coluna: '.combate-coluna',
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
    document.querySelectorAll('.combat-adicionar').forEach(b => b.addEventListener('click', () => document.dispatchEvent(new Event('ficha:changed'))));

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
    document.addEventListener('incrementos:mudou', () => {
        atualizarTextosReacoes();
        atualizarTodasStatsBars();
        atualizarEfeitoGlobal(); // Motor Imóvel entrou ou saiu
    });
    ['input', 'change', 'ficha:loaded', 'ficha:changed', 'reacoes:atualizar-stats', 'incrementos:mudou'].forEach(ev => document.addEventListener(ev, () => {
        atualizarReacoesNasBandeiras();
        atualizarCasosEspeciaisAuto();
    }));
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
    // o Ataque de Oportunidade não é salvo como reação, só a posição na lista e a descrição, se o jogador a mudou
    const posicaoOportunidade = [...document.querySelectorAll('#reacoes-container .combat-card--reacao')].findIndex(c => c.dataset.oportunidade);
    const descAtual = document.querySelector('[data-field="reacao-desc-oportunidade"]')?.value ?? null;
    const descricaoOportunidade = descAtual === gerarDescricaoLimpa('Ataque de Oportunidade') ? null : descAtual;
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
    const ordemQuadros = [...document.querySelectorAll('.combate-coluna > .combate-quadro')].map(q => q.id);
    const colunaDireita = [...document.querySelectorAll('.combate-coluna:last-child > .combate-quadro')].map(q => q.id);
    const idsCondicao = new Set(condicoes.map(cd => cd.id));
    const condicoesSemEfeito = [..._semEfeitoVisual].filter(id => idsCondicao.has(id) || /^(auto|pv)-/.test(id));
    return { ataques, reacoes, posicaoOportunidade, descricaoOportunidade, condicoes, bonus, ordemQuadros, colunaDireita, conditionEffectsEnabled: _conditionEffectsEnabled, condicoesSemEfeito };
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
    const [esquerda, direita] = document.querySelectorAll('.combate-coluna');
    // quadro que não está na ordem salva (novo) fica no fim
    if (data.ordemQuadros && direita) {
        // ficha salva antes das colunas livres: metade de cada lado
        const naDireita = data.colunaDireita ?? data.ordemQuadros.slice(Math.ceil(data.ordemQuadros.length / 2));
        const lugar = id => (data.ordemQuadros.indexOf(id) + 1) || Infinity;
        [...esquerda.children, ...direita.children].sort((a, b) => (lugar(a.id) === lugar(b.id) ? 0 : lugar(a.id) - lugar(b.id))).forEach(q => (naDireita.includes(q.id) ? direita : esquerda).appendChild(q));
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
            const descOportunidade = oportunidadeCard?.querySelector('textarea');
            if (descOportunidade) descOportunidade.value = data.descricaoOportunidade ?? gerarDescricaoLimpa('Ataque de Oportunidade');
            if (oportunidadeCard) setAccordionOpen(oportunidadeCard, abertoSalvo('reacao:oportunidade', data.reacaoOportunidade));
        }
    }
    if (data.condicoes) {
        const c = document.getElementById('condicoes-container');
        if (c) {
            c.innerHTML = '';
            _semEfeitoVisual.clear();
            (data.condicoesSemEfeito || []).forEach(id => _semEfeitoVisual.add(id));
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
