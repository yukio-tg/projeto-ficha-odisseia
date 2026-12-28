// ui/besta.js — Besta (Companion Creature) Tab
'use strict';

import { normalizar, escapeHtml, uid } from '../core/utils.js';
import { setupAccordion, notifyFichaChanged } from '../core/dom-helpers.js';
import { INERTIDAO_TAMANHO } from '../core/calculation.js';
import { periciasData, buildD20Html } from './skills.js';
import { createDataLoader } from '../core/data-loader.js';
import { showCatalogWarning } from './escrita-ui.js';
import { createAutocomplete } from '../core/autocomplete.js';
import { updateBestaBar, attachCalcMode } from './vitals.js';
import { ONUS_LISTA } from '../config/onus.js';
import { enfeitarLinha } from '../core/descricao.js';
import { REACOES_PRESET, normalizarDescricaoReacao, popularReacoesPreset, ligarVistaDescricao } from './combat.js';
import { seletor } from './controles-poder.js';
import { CONDICOES_LISTA } from '../config/condicoes.js';
import { ASPECTOS_BIO, ASPECTOS_TREINO } from '../config/aspectos-besta.js';
import { calcPmMax, calcPvAnimal, basesBesta, derivadosBesta, bonusPericiaBesta, ataquesDosAspectos, casosDaBesta, custoTreino, ajustePtTreino, custoDaHabilidade, extrasDoAtaque } from '../core/besta-regras.js';
import {
    linhasAspectosBesta, reconciliarLinhas, grauDoAspecto, vagasDeMembro, membrosEscolhidos, fontesDaCondicao, MEMBROS_EXTRAS, ASPECTOS_DA_FORMA, PERICIAS,
} from '../core/efeitos-passivos.js';
import { normalizarLog, calcularFlatManual, aplicarAjusteManual, getEfeitoAtivo, bonusPericiaEm, vantagemEm, argumentosEm, somarIncrementos, somarNaExpressao } from '../core/incrementos.js';
import { isModoLivre, isHydrating } from '../core/state.js';
import { cartaoAberto, lembrarCartao } from '../core/card-state.js';

// ── Shared constants ───────────────────────────────────────────────────────

const D20IMG_B = '<span class="d20-icon" role="img" aria-label="d20"></span>';

// ── Constants ──────────────────────────────────────────────────────────────

const TITULO_TABLE = [
    [1,1,'Vassallus Inferior'],[2,3,'Vassallus'],[4,4,'Vassallus Superior'],
    [5,5,'Baronia Inferior'],[6,7,'Baronia'],[8,8,'Baronia Superior'],
    [9,9,'Dominius Inferior'],[10,11,'Dominius'],[12,12,'Dominius Superior'],
    [13,13,'Imperator Inferior'],[14,15,'Imperator'],[16,16,'Imperator Superior'],
    [17,17,'Tyrannus Inferior'],[18,19,'Tyrannus'],[20,20,'Tyrannus Superior'],
];

const TAMANHO_OPTIONS = [
    {label:'Minúsculo',key:'tam-minusculo'},{label:'Pequeno',key:'tam-pequeno'},
    {label:'Médio',key:'tam-medio'},{label:'Grande',key:'tam-grande'},
    {label:'Enorme',key:'tam-enorme'},{label:'Colossal',key:'tam-colossal'},
];

const ATTRS = ['FOR','DES','CON','INT','SAB','CAR'];

const ATTR_COLORS = { FOR:'#b52418',DES:'#4a7cb5',CON:'#d4620a',INT:'#d4a800',SAB:'#3a8a5c',CAR:'#8a4ab5' };

const MAGIC_TYPES = ['arcanismo','feromancia','teurgia'];

const poderesLoader = createDataLoader('/ficha/data/poderes.json', 'Besta-Poderes', null, {
    onError() {
        showCatalogWarning('tab-besta', 'Não foi possível carregar o catálogo de poderes.');
    },
});
const magiasLoader = createDataLoader('/ficha/data/magias.json', 'Besta-Magias', 'magias', {
    onError() {
        showCatalogWarning('tab-besta', 'Não foi possível carregar o catálogo de magias.');
    },
});

// ── State ──────────────────────────────────────────────────────────────────

let bestas = [];
const bestaRadars = new Map();
let _bestaPtTotal = 0;

// ── Pure helpers ───────────────────────────────────────────────────────────

function getTitulo(n) {
    for (const [a,b,t] of TITULO_TABLE) if (n>=a && n<=b) return t;
    return 'Vassallus Inferior';
}

function attrBase(nivel) { return 13 + parseInt(nivel,10); }

function calcInertia(nivel, tamanhoLabel) {
    const entry = TAMANHO_OPTIONS.find(t => t.label === tamanhoLabel);
    const key   = entry ? entry.key : 'tam-medio';
    return parseInt(nivel,10) + (INERTIDAO_TAMANHO[key] ?? 7);
}


function getOwnerName() {
    return document.querySelector('[data-field="personagem-nome"]')?.value?.trim() || '—';
}

/** Animal aliado da Parceria Animal: usa a ficha da Besta, só com PV (guardado em pmAtual). */
const ehAnimal = b => b.tipo === 'animal';
/** Há uma Besta na aba? O animal da Parceria Animal não é vínculo. */
export const temBestaVinculada = () => bestas.some(b => !ehAnimal(b));
const temAnimalAliado = () => getEfeitoAtivo('animal:aliado');
/** Sem o poder, o animal some da aba, mas fica no save: se o poder voltar, ele volta como estava. */
const bestasVisiveis = () => bestas.filter(b => !ehAnimal(b) || temAnimalAliado());
const tituloDaBesta = b => b.nome || (ehAnimal(b) ? 'Animal aliado' : 'Nova Besta');

function newBesta(tipo) {
    const startPm = tipo === 'animal' ? calcPvAnimal(1, 0) : calcPmMax(1, 0, 0);
    return {
        ...(tipo ? { tipo } : {}),
        id: uid(), nome:'', nivel:1, tamanho:'Médio', individualidade:'', retrato:'',
        attrs: { FOR:0, DES:0, CON:0, INT:0, SAB:0, CAR:0 },
        pmAtual:startPm, pmTempAtual:0, pmTempMax:0, periciaBonus:{},
        rd:0, rdTipo1:'', rdVal1:'', rdTipo2:'', rdVal2:'',
        defesaTipo1:'', defesaVal1:'', defesaTipo2:'', defesaVal2:'',
        deslocamento:6, deslocExtra:[{label:'',val:''},{label:'',val:''}],
        anotacoes:'',
        pericias: {},
        ataques: [], reacoes: [],
        condicoes: [], bonusOnus: [],
        hab: { bio:[], treino:[], indiv:[] },
        magias: [],
        itens: [], invMax:0,
        expandMagias:false, expandInv:false, expandSkills:false,
        defesaManual: null,   // null = auto-calc; number = user override
        pmMaxManual:  null,   // null = auto-calc; number = user override
        incrementos: [],
    };
}

// ── Persistence ────────────────────────────────────────────────────────────

function saveBestas() { /* localStorage desativado para fase de testes */ }
function loadBestas() { /* localStorage desativado para fase de testes */ }

// ── Visibility ─────────────────────────────────────────────────────────────

export function checkBestaTabVisibility() {
    const classe  = (document.querySelector('[data-field="classe-nome"]')?.value || '').trim().toLowerCase();
    const vinculo = (document.querySelector('[data-field="besta-nome"]')?.value  || '').trim().toLowerCase();
    const show    = classe === 'treinador' || (vinculo !== '' && vinculo !== 'nenhum') || temAnimalAliado();

    document.querySelectorAll('#tabs li[data-tab="besta"], #mobile-tabs [data-tab="besta"], #mobile-more-sheet [data-tab="besta"]')
        .forEach(li => { li.style.display = show ? '' : 'none'; });
}

// ── Derived values ──────────────────────────────────────────────────────────

function derivedFor(b) {
    const n  = parseInt(b.nivel,10) || 1;
    const ba = attrBase(n);
    const { pmMax, defesa, tetoAttr, profLim, bioLim } = derivadosBesta(b);
    const inertia = calcInertia(n, b.tamanho);
    const titulo  = getTitulo(n);
    return { n, ba, pmMax, defesa, inertia, profLim, bioLim, tetoAttr, titulo };
}

// ── HTML builders ──────────────────────────────────────────────────────────

function tamanhoOptions(current) {
    return TAMANHO_OPTIONS.map(t =>
        `<option value="${t.label}" ${current===t.label?'selected':''}>${t.label}</option>`
    ).join('');
}

function buildIdentityHTML(b, d) {
    const indivDisplay = d.n >= 5 ? '' : 'display:none';
    const hasImg = !!b.retrato;
    return `
<div class="besta-section besta-identity">
    <div class="portrait-column">
        <div class="info-img">
            <div class="portrait-corner portrait-corner-tl"></div>
            <div class="portrait-corner portrait-corner-tr"></div>
            <div class="portrait-corner portrait-corner-bl"></div>
            <div class="portrait-corner portrait-corner-br"></div>
            <div class="centralize-y">
                <img id="besta-img-${b.id}" src="${escapeHtml(b.retrato)}" alt="Retrato"
                    class="besta-portrait-img"
                    style="${hasImg ? 'display:block' : 'display:none'}">
                <div id="besta-ph-${b.id}" style="${hasImg ? 'display:none' : 'display:flex'};width:100%;flex:1;flex-direction:column;align-items:center;justify-content:center;padding:16px 12px">
                    <div class="portrait-placeholder-icon">🐾</div>
                    <p class="portrait-placeholder-text">Retrato da Besta</p>
                    <div style="width:100%">
                        <input type="text" data-besta-field="retrato"
                            class="besta-retrato-url"
                            placeholder="Insira URL da imagem" value="${escapeHtml(b.retrato)}">
                    </div>
                </div>
            </div>
            <button type="button" class="besta-clear-portrait"
                    data-besta-clear-portrait="${b.id}"
                    style="${hasImg ? 'display:inline-flex' : 'display:none'}">
                <span class="material-symbols-outlined">remove</span>
            </button>
        </div>
    </div>
    <div class="identity-column">
        <div class="identity-name-block">
            <div>
                <label class="ifl">Nome da Besta</label>
                <input type="text" data-besta-field="nome" class="ifinput-name"
                    value="${escapeHtml(b.nome)}" placeholder="…" autocomplete="off">
            </div>
            <div>
                <label class="ifl">Título</label>
                <input type="text" class="ifinput-title besta-input-title"
                    value="${escapeHtml(d.titulo)}" readonly>
            </div>
        </div>
        <div class="identity-fields-grid">
            <fieldset><legend>Vínculo</legend>
                ${ehAnimal(b)
                    ? '<input type="text" value="Animal aliado" title="Parceria Animal: não conta como vínculo" readonly>'
                    : `<input type="text" class="besta-vinculo-input" value="${escapeHtml(getOwnerName())}" readonly>`}
            </fieldset>
            <fieldset><legend>Tamanho</legend>
                <select data-besta-field="tamanho">${tamanhoOptions(b.tamanho)}</select>
            </fieldset>
            <fieldset><legend>Inertidão</legend>
                <input type="number" class="besta-inertia-display" value="${d.inertia}" readonly>
            </fieldset>
            <fieldset class="besta-indiv-fs" style="${indivDisplay}"><legend>Individualidade</legend>
                <input type="text" data-besta-field="individualidade"
                    value="${escapeHtml(b.individualidade)}" placeholder="…">
            </fieldset>
        </div>
    </div>
</div>`;
}

function buildAttrsHTML(b, d) {
    return `<div class="radar-column">
        <div class="radar-column-title">Atributos</div>
        <div id="besta-radar-${b.id}" style="width:100%;max-width:360px;margin:0 auto"></div>
    </div>`;
}

function buildVitalsHTML(b, d) {
    const deslExtra = (b.deslocExtra||[]);
    const vida = ehAnimal(b) ? 'Pontos de Vida' : 'Pontos de Mana';
    const corDaBarra = ehAnimal(b) ? '' : 'mana';
    return `<div class="vitals-column besta-vitals-section" id="besta-vitals-col-${b.id}">
        <div class="vital-card ${ehAnimal(b) ? 'vital-card-hp' : 'vital-card-mana'}">
            <div class="vital-card-header">
                <div class="vital-card-label">
                    <span class="vital-card-icon">${ehAnimal(b) ? '♥' : '✦'}</span>
                    ${vida}
                </div>
                <button type="button" class="vital-temp-toggle besta-pm-temp-toggle" data-besta-pm-temp="${b.id}"
                    title="${vida} Temporários">
                    <span class="material-symbols-outlined toggle-arrow" style="font-size:14px;line-height:1">arrow_right</span>
                    temp.
                </button>
            </div>
            <div class="vital-bar">
                <div class="vital-bar-fill ${corDaBarra}" id="besta-mana-fill-${b.id}"></div>
                <div class="vital-bar-inputs">
                    <input type="number" data-besta-field="pmAtual" value="${b.pmAtual||0}" min="-999">
                    <span class="separator">/</span>
                    <input type="number" class="besta-pm-max-display" data-besta-field="pmMaxManual" value="${d.pmMax}" title="${vida} Máximos (editável)">
                </div>
            </div>
            <div class="vital-temp-wrapper" id="besta-pm-temp-${b.id}">
                <div class="vital-temp-label">${vida} Temporários</div>
                <div class="vital-bar vital-bar--temp">
                    <div class="vital-bar-fill ${corDaBarra}" id="besta-mana-temp-fill-${b.id}"></div>
                    <div class="vital-bar-inputs">
                        <input type="number" data-besta-field="pmTempAtual" value="${b.pmTempAtual||0}" min="0">
                        <span class="separator">/</span>
                        <input type="number" data-besta-field="pmTempMax" value="${b.pmTempMax||0}" min="0">
                    </div>
                </div>
            </div>
        </div>
        <div class="combat-stats-row">
            <div class="cstat-block cstat-defesa">
                <div class="cstat-accent"></div>
                <div class="cstat-label">Defesa</div>
                <div class="cstat-main-value">
                    <input type="number" data-besta-field="defesa" value="${d.defesa}" class="cstat-main-input">
                </div>
                <div class="cstat-divider"><span class="cstat-divider-text">casos especiais</span></div>
                <div class="cstat-special-list">
                    <div class="cstat-special-row">
                        <input type="text" class="cstat-type-input" data-besta-field="defesaTipo1" placeholder="ex: de 4"
                            value="${escapeHtml(b.defesaTipo1||'')}">
                        <input type="number" class="cstat-val-input" data-besta-field="defesaVal1" placeholder="—"
                            value="${b.defesaVal1||''}">
                    </div>
                    <div class="cstat-special-row">
                        <input type="text" class="cstat-type-input" data-besta-field="defesaTipo2" placeholder="ex: esquiva"
                            value="${escapeHtml(b.defesaTipo2||'')}">
                        <input type="number" class="cstat-val-input" data-besta-field="defesaVal2" placeholder="—"
                            value="${b.defesaVal2||''}">
                    </div>
                </div>
            </div>
            <div class="cstat-block cstat-rd">
                <div class="cstat-accent"></div>
                <div class="cstat-label">Red. de Dano</div>
                <div class="cstat-main-value">
                    <input type="number" data-besta-field="rd" value="${derivadosBesta(b).rd}" class="cstat-main-input">
                </div>
                <div class="cstat-divider"><span class="cstat-divider-text">casos especiais</span></div>
                <div class="cstat-special-list">
                    <div class="cstat-special-row">
                        <input type="text" class="cstat-type-input" data-besta-field="rdTipo1" placeholder="ex: impacto"
                            value="${escapeHtml(b.rdTipo1||'')}">
                        <input type="number" class="cstat-val-input" data-besta-field="rdVal1" placeholder="—"
                            value="${b.rdVal1||''}">
                    </div>
                    <div class="cstat-special-row">
                        <input type="text" class="cstat-type-input" data-besta-field="rdTipo2" placeholder="ex: mágico"
                            value="${escapeHtml(b.rdTipo2||'')}">
                        <input type="number" class="cstat-val-input" data-besta-field="rdVal2" placeholder="—"
                            value="${b.rdVal2||''}">
                    </div>
                </div>
            </div>
            <div class="cstat-block cstat-desl">
                <div class="cstat-accent"></div>
                <div class="cstat-label">Deslocamento</div>
                <div class="cstat-main-value">
                    <input type="number" data-besta-field="deslocamento" value="${derivadosBesta(b).desl}"
                        class="cstat-main-input cstat-main-input--sm">
                    <span class="cstat-unit">m</span>
                </div>
                <div class="desl-modes">
                    ${deslExtra.map((e,i) => `<div class="desl-mode-row">
                        <input type="text" class="desl-mode-label-input" data-besta-desl-label="${i}"
                            value="${escapeHtml(e.label||'')}" placeholder="ex: Voo">
                        <input type="number" class="desl-mode-val" data-besta-desl-val="${i}"
                            value="${e.val||''}" placeholder="—">
                        <span class="desl-mode-unit">m</span>
                    </div>`).join('')}
                </div>
            </div>
        </div>
        <div class="total-pt besta-la" title="Automático (Adepto de Magia). Veja o painel de incrementos." hidden>
            <h1>Limite Arcano</h1>
            <div><input type="number" value="0" readonly aria-label="Limite Arcano da Besta"></div>
            <p>Teurgia custa o dobro em PM</p>
        </div>
        <div id="besta-skills-mount-${b.id}" class="besta-skills-inner-mount"></div>
    </div>`;
}

function buildTotalStr(diceStr, bonusNum, baseVal) {
    const n = baseVal + bonusNum;
    if (diceStr) {
        return diceStr + (n !== 0 ? (n > 0 ? '+' : '') + n : '');
    }
    return n !== 0 ? String(n) : '—';
}

function buildSkillsSection(b, d, container) {
    const DICE = ['','1d4','1d6','1d8','1d10','1d12'];

    const wrap = document.createElement('div');
    wrap.className = 'besta-section besta-skills-section';

    // Header row: counter + expand button inline
    const header = document.createElement('div');
    header.className = 'besta-skills-header';

    const counter = document.createElement('div');
    counter.className = 'besta-proficiencia-counter';
    const counterLabel = document.createElement('span');
    counterLabel.className = 'counter-label';
    counterLabel.textContent = 'Proficiência';
    const counterFrac = document.createElement('div');
    counterFrac.className = 'counter-fraction';
    const cUsed = document.createElement('span');
    cUsed.className = 'counter-value';
    const cSep = document.createElement('span');
    cSep.className = 'counter-sep';
    cSep.textContent = '/';
    const cMax = document.createElement('span');
    cMax.className = 'counter-max';
    const cWarn = document.createElement('span');
    cWarn.className = 'counter-warning';
    cWarn.style.display = 'none';
    cWarn.innerHTML = '<span class="material-symbols-outlined" style="font-size:12px">warning</span> Excesso';
    counterFrac.append(cUsed, cSep, cMax);
    counter.append(counterLabel, counterFrac, cWarn);

    const expandBtn = document.createElement('button');
    expandBtn.type = 'button';
    expandBtn.className = 'besta-expand-btn';
    expandBtn.setAttribute('aria-expanded', b.expandSkills ? 'true' : 'false');
    expandBtn.innerHTML = `<span class="material-symbols-outlined besta-skills-chevron">${b.expandSkills ? 'expand_less' : 'expand_more'}</span>
        ${b.expandSkills ? 'Recolher' : 'Perícias'}`;

    header.append(counter, expandBtn);
    wrap.appendChild(header);

    function refreshCounter() {
        const totalGasto = periciasData.reduce((s, p) => s + (b.pericias[p.nome] || 0), 0);
        const maxPts = derivedFor(b).profLim;
        cUsed.textContent = totalGasto;
        cMax.textContent = maxPts;
        cUsed.style.color = totalGasto > maxPts ? 'var(--blood2)' : 'var(--gold3)';
        cWarn.style.display = totalGasto > maxPts ? 'flex' : 'none';
    }

    // "Janela" de perícias: altura fixa (definida no CSS), com rolagem interna.
    // Abrir/fechar só troca quais linhas aparecem; nada abaixo da janela se mexe.
    const tableWrap = document.createElement('div');
    tableWrap.className = 'besta-skills-table-wrap';

    const hint = document.createElement('div');
    hint.className = 'besta-skills-hint';

    // Perícia "relevante" = com treino, com bônus escrito ou com bônus dos aspectos.
    const attrDe = (nome) => periciasData.find(p => p.nome === nome).attr;
    const bonusDoLog = (nome) => bonusPericiaEm(normalizarLog(b.incrementos), nome, attrDe(nome));
    const vantagemDoLog = (nome) => vantagemEm(normalizarLog(b.incrementos), nome, attrDe(nome));
    const relevante = (nome) => (b.pericias[nome] || 0) > 0 || (b.periciaBonus?.[nome] || '') !== '' || bonusDoLog(nome) !== 0 || vantagemDoLog(nome) !== 0;

    function refreshEstado() {
        const aberto = !!b.expandSkills;
        const n = periciasData.filter(p => relevante(p.nome)).length;
        tbody.querySelectorAll('tr[data-skill-row]').forEach(tr => {
            tr.toggleAttribute('data-untrained', !relevante(tr.dataset.skillRow));
        });
        wrap.classList.toggle('is-open', aberto);
        // Sem nenhuma perícia relevante e fechada: a tabela some e fica só o aviso.
        wrap.classList.toggle('is-vazio', n === 0 && !aberto);
        hint.textContent = n === 0
            ? 'Nenhuma perícia treinada ainda. Clique em “Perícias” para treinar.'
            : `${n} perícia${n > 1 ? 's' : ''} com treino ou bônus. Clique em “Perícias” para ver as ${periciasData.length - n} restantes.`;
        expandBtn.setAttribute('aria-expanded', aberto ? 'true' : 'false');
        expandBtn.innerHTML = `<span class="material-symbols-outlined besta-skills-chevron">${aberto ? 'expand_less' : 'expand_more'}</span>
            ${aberto ? 'Recolher' : 'Perícias'}`;
    }

    expandBtn.addEventListener('click', () => {
        b.expandSkills = !b.expandSkills;
        refreshEstado();
        saveBestas();
        notifyFichaChanged();
    });

    // Table
    const table = document.createElement('table');
    table.className = 'besta-skill-table';
    const thead = document.createElement('thead');
    thead.innerHTML = `<tr>
        <th class="col-nome">Perícia</th>
        <th class="col-prof">Treino</th>
        <th class="col-bonus">Bônus</th>
        <th class="col-total">Total</th>
    </tr>`;
    table.appendChild(thead);
    const tbody = document.createElement('tbody');

    const atualizadores = [];
    periciasData.forEach(p => {
        const color = ATTR_COLORS[p.attr] || '#7a5c28';
        const prof  = b.pericias[p.nome] || 0;
        const bonus = b.periciaBonus?.[p.nome] || '';
        const baseVal = b.attrs[p.attr] || 0;
        const diceStr = DICE[prof] || '';
        const totalStr = buildTotalStr(diceStr, bonusPericiaBesta(b, p.nome, p.attr), baseVal);

        const tr = document.createElement('tr');
        tr.dataset.skillRow = p.nome;
        if (prof === 0) tr.classList.add('pericia-row-grau0');
        tr.style.setProperty('--row-attr-color', color);
        tr.style.borderLeft = `2.5px solid ${color}30`;

        // Nome
        const nomeTd = document.createElement('td');
        nomeTd.className = 'col-nome';
        const nomeSpan = document.createElement('span');
        nomeSpan.textContent = p.nome;
        nomeSpan.style.cssText = 'font-size:12.5px';
        nomeTd.appendChild(nomeSpan);
        tr.appendChild(nomeTd);

        // Pips
        const profTd = document.createElement('td');
        profTd.className = 'col-prof';
        profTd.style.textAlign = 'center';
        const pipsDiv = document.createElement('div');
        pipsDiv.className = 'prof-pips';
        const labelSpan = document.createElement('span');
        labelSpan.className = 'prof-label';
        const DICE_LABEL = ['—','1d4','1d6','1d8','1d10','1d12'];
        labelSpan.textContent = DICE_LABEL[prof] || '—';
        for (let lvl = 1; lvl <= 5; lvl++) {
            const pip = document.createElement('button');
            pip.type = 'button';
            pip.className = 'prof-pip' + (prof >= lvl ? ' active' : '');
            pip.dataset.level = lvl;
            pip.title = `Grau ${lvl} — ${DICE_LABEL[lvl]}`;
            pip.addEventListener('click', () => {
                const cur = b.pericias[p.nome] || 0;
                const nv  = cur === lvl ? lvl - 1 : lvl;
                b.pericias[p.nome] = nv;
                pipsDiv.querySelectorAll('.prof-pip').forEach(pp => {
                    pp.classList.toggle('active', parseInt(pp.dataset.level) <= nv);
                });
                labelSpan.textContent = nv === 0 ? '—' : DICE_LABEL[nv];
                tr.classList.toggle('pericia-row-grau0', nv === 0);
                recalcTotal();
                refreshCounter();
                refreshEstado();
                sincronizarAtaquesDaBesta(b);
                saveBestas();
            });
            pipsDiv.appendChild(pip);
        }
        pipsDiv.appendChild(labelSpan);
        profTd.appendChild(pipsDiv);
        tr.appendChild(profTd);

        // Bônus input
        const bonusTd = document.createElement('td');
        bonusTd.className = 'col-bonus';
        const bonusInp = document.createElement('input');
        bonusInp.type = 'text';
        bonusInp.className = 'besta-pericia-bonus';
        bonusInp.placeholder = 'ex: +1';
        bonusInp.value = bonus;
        bonusInp.addEventListener('input', () => {
            if (!b.periciaBonus) b.periciaBonus = {};
            b.periciaBonus[p.nome] = bonusInp.value;
            recalcTotal();
            refreshEstado();
            sincronizarAtaquesDaBesta(b);
            saveBestas();
        });
        const chip = document.createElement('span');
        chip.className = 'besta-pericia-auto';
        chip.title = 'Automático (aspectos). Veja o painel de incrementos.';
        const pintarChip = () => {
            const auto = bonusDoLog(p.nome);
            const vantagem = vantagemDoLog(p.nome);
            chip.textContent = [auto && `${auto > 0 ? '+' : ''}${auto}`, vantagem && (vantagem > 0 ? 'Vantagem' : 'Desvantagem')].filter(Boolean).join(' · ');
        };
        pintarChip();
        bonusTd.append(bonusInp, chip);
        tr.appendChild(bonusTd);

        // Total
        const totalTd = document.createElement('td');
        totalTd.className = 'col-total pericia-total';
        totalTd.style.cssText = `text-align:center;font-family:'Cinzel Decorative',serif;color:${color};font-size:13px;font-weight:700;`;
        totalTd.innerHTML = buildD20Html(totalStr);
        tr.appendChild(totalTd);

        tbody.appendChild(tr);

        function recalcTotal() {
            const curProf = b.pericias[p.nome] || 0;
            const curBase = b.attrs[p.attr] || 0;
            const ds = DICE[curProf] || '';
            totalTd.innerHTML = buildD20Html(buildTotalStr(ds, bonusPericiaBesta(b, p.nome, p.attr), curBase));
            pintarChip();
        }
        atualizadores.push({ attr: p.attr, recalcTotal });
    });

    // Expose refresh function for external callers (e.g. attr input changes)
    container.refreshSkillTotals = (attrKey) => {
        atualizadores.filter(a => !attrKey || a.attr === attrKey).forEach(a => a.recalcTotal());
        refreshEstado();
    };
    container.refreshProfCounter = refreshCounter;

    table.appendChild(tbody);
    tableWrap.append(table, hint);
    wrap.appendChild(tableWrap);
    container.appendChild(wrap);
    refreshCounter();
    refreshEstado();
}

function buildCombatHTML(b, d) {
    return `<div class="besta-section besta-combat-section">
        <div class="sh">Ataques</div>
        <div class="besta-ataques-list" data-besta-ataque-list="${b.id}"></div>
        <button type="button" class="besta-add-btn" data-besta-add="ataque">
            <span class="material-symbols-outlined" style="font-size:14px">add</span> Adicionar Ataque
        </button>
        <div class="sh">Reações Complexas</div>
        <div class="besta-reacoes-list" data-besta-reacao-list="${b.id}"></div>
        <button type="button" class="besta-add-btn" data-besta-add="reacao">
            <span class="material-symbols-outlined" style="font-size:14px">add</span> Adicionar Reação Complexa
        </button>
    </div>`;
}

function buildConditionsHTML(b) {
    return `<div class="besta-section besta-conditions-section">
        <div class="sh">Bônus &amp; Ônus</div>
        <div class="besta-bonus-cards-list" data-besta-bonus-list="${b.id}"></div>
        <button type="button" class="besta-add-btn" data-besta-add="bonusOnus" style="margin-bottom:10px">
            <span class="material-symbols-outlined" style="font-size:14px">add</span> Bônus / Ônus
        </button>
        <div class="sh">Condições</div>
        <div class="besta-condicoes-list" data-besta-condicao-list="${b.id}"></div>
        <button type="button" class="besta-add-btn" data-besta-add="condicao">
            <span class="material-symbols-outlined" style="font-size:14px">add</span> Condição
        </button>
    </div>`;
}

// ── DOM-based attack card (combat.js style) ─────────────────────────────────

/** Accordion whose open state lives on the data object as `collapsed` (missing = closed). */
function bindBestaAccordion(card, data) {
    setupAccordion(card, {
        open: data.collapsed === false,
        onUserToggle: (isOpen) => {
            data.collapsed = !isOpen;
            saveBestas();
            notifyFichaChanged();
        },
    });
}

function criarBestaCardAtaque(b, atk, instEl) {
    if (!atk.id) atk.id = uid();
    const card = document.createElement('div');
    card.className = 'combat-card combat-card--ataque';
    card.dataset.bestaAtkId = atk.id;

    card.innerHTML = `
        <div class="combat-card__header" data-action="toggle-accordion" role="button" tabindex="0" aria-expanded="false">
            <div class="combat-card__header-left">
                <input type="text" class="combat-card__name-input besta-atk-nome"
                    placeholder="Nome do Ataque" value="${escapeHtml(atk.nome||'')}" aria-label="Nome do ataque">
            </div>
            <div class="combat-card__header-summary" aria-hidden="true">
                <span data-summary="acerto">—</span>
                <span class="combat-card__summary-sep">·</span>
                <span data-summary="dano">—</span>
            </div>
            <button type="button" class="combat-card__delete-btn" title="Remover ataque" aria-label="Remover ataque">
                <span>x</span>
            </button>
            <span class="combat-card__chevron material-symbols-outlined" aria-hidden="true">expand_more</span>
        </div>
        <div class="combat-card__body" hidden>
            <div class="ataque-fields-grid">
                <div class="ataque-field-group">
                    <label class="combat-label">Acerto</label>
                    <input type="text" class="ataque-acerto combat-input besta-atk-acerto"
                        placeholder="+6" value="${escapeHtml(atk.acerto||'')}" aria-label="Bônus de acerto">
                </div>
                <div class="ataque-field-group">
                    <label class="combat-label">Dano</label>
                    <input type="text" class="combat-input ataque-dano besta-atk-dano"
                        placeholder="1d8+4" value="${escapeHtml(atk.dano||'')}" aria-label="Expressão de dano">
                    <span class="besta-atk-nota texto-formatado"></span>
                </div>
                <div class="ataque-field-group">
                    <label class="combat-label">Crítico</label>
                    <input type="text" class="combat-input besta-atk-critico"
                        placeholder="20/x2" value="${escapeHtml(atk.critico||'')}" aria-label="Crítico">
                </div>
                <div class="ataque-field-group">
                    <label class="combat-label">Tipo</label>
                    <input type="text" class="combat-input besta-atk-tipo"
                        placeholder="Cortante" value="${escapeHtml(atk.tipo||'')}" aria-label="Tipo de dano">
                </div>
                <div class="ataque-field-group ataque-field-group--alcance">
                    <label class="combat-label">Alcance</label>
                    <input type="text" class="combat-input besta-atk-alcance"
                        placeholder="CaC / 30 m" value="${escapeHtml(atk.alcance||'')}" aria-label="Alcance">
                </div>
            </div>
            <div class="ataque-desc-row">
                <label class="combat-label">Notas</label>
                <textarea class="combat-textarea besta-atk-desc" rows="2"
                    placeholder="Efeitos especiais, condições, notas…">${escapeHtml(atk.desc||'')}</textarea>
            </div>
        </div>`;

    bindBestaAccordion(card, atk);

    const summaryAcerto = card.querySelector('[data-summary="acerto"]');
    const summaryDano   = card.querySelector('[data-summary="dano"]');
    const acertoInp     = card.querySelector('.besta-atk-acerto');
    const danoInp       = card.querySelector('.besta-atk-dano');

    function buildAcertoHtml(v) {
        if (!v || v === '—') return '—';
        if (v === '0' || v === '+0') return D20IMG_B;
        const sep = (v.startsWith('+') || v.startsWith('-')) ? '' : '+';
        return D20IMG_B + sep + escapeHtml(v);
    }
    /** O campo mostra o dano com os aspectos; `atk.dano` guarda o escrito, sem eles. */
    const somarDano = extra => (atk.dano?.trim() ? somarNaExpressao(atk.dano.trim(), extra) : '');
    function atualizarSummary() {
        const acertoVal = acertoInp.value.trim();
        summaryAcerto.innerHTML = buildAcertoHtml(acertoVal || '—');
        const { dano, notas } = extrasDoAtaque(b, atk);
        const final = somarDano(dano);
        summaryDano.textContent = final || '—';
        if (danoInp !== document.activeElement && danoInp.value !== final) danoInp.value = final;
        card.querySelector('.besta-atk-nota').innerHTML = enfeitarLinha([atk.nota, ...notas].filter(Boolean).join(' · '));
    }

    function bind(sel, field) {
        const el2 = card.querySelector(sel);
        if (!el2) return;
        el2.addEventListener('input', () => { atk[field] = el2.value; atualizarSummary(); saveBestas(); });
    }
    bind('.besta-atk-nome',   'nome');
    card.querySelector('.besta-atk-nome').addEventListener('input', () => pintarAspectos(b)); // o Option do Cruel
    bind('.besta-atk-acerto', 'acerto');
    let danoVazio = false; // no campo vazio escreve-se a base, e o aspecto soma nela
    danoInp.addEventListener('focus', () => { danoVazio = !atk.dano; });
    danoInp.addEventListener('blur', atualizarSummary);
    danoInp.addEventListener('input', () => {
        const { dano } = extrasDoAtaque(b, atk);
        atk.dano = dano && !danoVazio ? somarNaExpressao(danoInp.value.trim(), -dano) : danoInp.value;
        atualizarSummary();
        saveBestas();
    });
    bind('.besta-atk-critico','critico');
    bind('.besta-atk-tipo',   'tipo');
    bind('.besta-atk-alcance','alcance');
    bind('.besta-atk-desc',   'desc');
    ligarVistaDescricao(card.querySelector('.besta-atk-desc'), 'Notas do ataque (editar)');

    const excluir = card.querySelector('.combat-card__delete-btn');
    excluir.hidden = Boolean(atk.aspecto); // sai com o aspecto
    excluir.addEventListener('click', () => {
        const idx = b.ataques.indexOf(atk);
        if (idx !== -1) b.ataques.splice(idx, 1);
        card.remove();
        saveBestas();
        sincronizarAspectosBesta(b);
    });

    /** Repõe na tela o que o aspecto mudou no ataque. */
    card._pintar = () => {
        CAMPOS_DO_ATAQUE.filter(campo => campo !== 'dano').forEach(campo => {
            const campoEl = card.querySelector(`.besta-atk-${campo}`);
            if (campoEl.value !== (atk[campo] || '')) campoEl.value = atk[campo] || '';
        });
        atualizarSummary();
    };
    card._pintar();
    return card;
}

const CAMPOS_DO_ATAQUE = ['acerto', 'dano', 'critico', 'tipo', 'alcance'];

/**
 * Um ataque por Aspecto Biológico ofensivo: entra e sai com ele, e acompanha a Besta nos campos que o
 * jogador não reescreveu (`auto` guarda o último valor que a ficha pôs).
 */
function sincronizarAtaquesDaBesta(b) {
    const lista = bestaEl(b.id)?.querySelector('[data-besta-ataque-list]');
    if (!lista) return;
    const cardDe = atk => lista.querySelector(`[data-besta-atk-id="${atk.id}"]`);
    const pedidos = ataquesDosAspectos(b);
    b.ataques.filter(a => a.aspecto && !pedidos.some(p => p.aspecto === a.aspecto)).forEach(a => {
        cardDe(a)?.remove();
        b.ataques.splice(b.ataques.indexOf(a), 1);
    });
    pedidos.forEach(pedido => {
        let atk = b.ataques.find(a => a.aspecto === pedido.aspecto);
        if (!atk) {
            // ficha antiga: o jogador já tinha escrito este ataque à mão, e ele fica como está
            if (b.ataques.some(a => normalizar(a.nome || '') === normalizar(pedido.aspecto))) return;
            atk = { id: uid(), nome: pedido.aspecto, desc: '', aspecto: pedido.aspecto, auto: {} };
            b.ataques.push(atk);
        }
        CAMPOS_DO_ATAQUE.forEach(campo => {
            if ((atk[campo] || '') === (atk.auto[campo] || '')) atk[campo] = pedido[campo];
            atk.auto[campo] = pedido[campo];
        });
        atk.nota = pedido.nota;
        const card = cardDe(atk);
        if (!card) lista.appendChild(criarBestaCardAtaque(b, atk));
    });
    // todos: o dano do Cruel e os textos curtos valem em qualquer ataque
    b.ataques.forEach(a => cardDe(a)?._pintar());
}

// ── Porrada base attack for Besta ────────────────────────────────────────────

/** Creates/returns a Porrada data object and adds it to b.ataques if not present. */
function ensureBestaPorrada(b) {
    let existing = b.ataques.find(a => a.isPorrada);
    if (!existing) {
        existing = { id: uid(), nome:'Porrada', acerto:'', dano:'', critico:'20/×1.5', tipo:'Impacto', alcance:'Corpo-a-corpo', desc:'Golpe desarmado', isPorrada: true };
        b.ataques.unshift(existing);
        saveBestas();
    }
    return existing;
}

/** Syncs the Porrada card's dano and acerto fields based on Lutar + best(FOR, DES). */
function syncBestaPorradaCard(card, b, atk) {
    const forVal = b.attrs['FOR'] || 0;
    const desVal = b.attrs['DES'] || 0;
    const melhorAttr = forVal >= desVal ? 'FOR' : 'DES';
    const melhorVal = Math.max(forVal, desVal);

    const acertoInp = card.querySelector('.besta-atk-acerto');
    const danoInp   = card.querySelector('.besta-atk-dano');

    if (danoInp) {
        const dano = melhorVal > 0 ? `1d8+${melhorVal}` : '1d8';
        atk.dano = dano; // o _pintar abaixo põe no campo
    }
    if (acertoInp) {
        const diceMap = { 0:'', 1:'1d4', 2:'1d6', 3:'1d8', 4:'1d10', 5:'1d12' };
        const prof = b.pericias['Lutar'] || 0;
        const dice = diceMap[prof] || '';
        const base = b.attrs[melhorAttr] || 0;
        const n = base + bonusPericiaBesta(b, 'Lutar', 'FOR');
        let total = dice;
        if (dice) total += n !== 0 ? (n >= 0 ? '+' : '') + n : '';
        else total = n !== 0 ? (n >= 0 ? '+' : '') + n : '0';
        acertoInp.value = total; atk.acerto = total;
    }
    card._pintar();
}

// ── DOM-based bonus/ônus card (combat.js style) ──────────────────────────────

function criarBestaCardBonus(b, bo) {
    if (!bo.id) bo.id = uid();
    const card = document.createElement('div');
    card.className = 'combat-card combat-card--bonus';
    card.dataset.bonusTipo = bo.tipo || 'bonus';

    card.innerHTML = `
        <div class="combat-card__header" data-action="toggle-accordion" role="button" tabindex="0" aria-expanded="false">
            <div class="combat-card__header-left">
                <select class="bonus-tipo-select combat-select combat-select--tipo" aria-label="Tipo">
                    <option value="bonus" ${(bo.tipo||'bonus')==='bonus'?'selected':''}>Bônus</option>
                    <option value="onus"  ${(bo.tipo)==='onus'?'selected':''}>Ônus</option>
                </select>
                <input type="text" class="combat-card__name-input besta-bonus-nome"
                    placeholder="Nome do bônus / ônus" value="${escapeHtml(bo.nome||'')}"
                    list="onus-sugestoes" aria-label="Nome">
            </div>
            <button type="button" class="combat-card__delete-btn" title="Remover" aria-label="Remover bônus/ônus">
                <span class="material-symbols-outlined" style="font-size:16px">remove</span>
            </button>
            <span class="combat-card__chevron material-symbols-outlined" aria-hidden="true">expand_more</span>
        </div>
        <div class="combat-card__body" hidden>
            <label class="combat-label">Descrição</label>
            <textarea class="combat-textarea besta-bonus-desc" rows="2"
                placeholder="Efeito do bônus ou ônus…">${escapeHtml(bo.desc||'')}</textarea>
        </div>`;

    const tipoSel = card.querySelector('.bonus-tipo-select');
    const nomeInp = card.querySelector('.besta-bonus-nome');
    const descTA  = card.querySelector('.besta-bonus-desc');

    nomeInp.addEventListener('input',  e => { bo.nome = e.target.value; saveBestas(); });
    nomeInp.addEventListener('change', () => {
        if (tipoSel.value !== 'onus') return;
        const found = ONUS_LISTA.find(o => o.nome.toLowerCase() === nomeInp.value.trim().toLowerCase());
        if (found && descTA && !descTA.value.trim()) { descTA.value = found.desc; bo.desc = found.desc; saveBestas(); }
    });
    tipoSel.addEventListener('change', () => { bo.tipo = tipoSel.value; card.dataset.bonusTipo = bo.tipo; saveBestas(); });
    descTA.addEventListener('input', e => { bo.desc = e.target.value; saveBestas(); });
    ligarVistaDescricao(descTA, 'Descrição do bônus ou ônus (editar)');

    bindBestaAccordion(card, bo);

    card.querySelector('.combat-card__delete-btn').addEventListener('click', () => {
        const idx = b.bonusOnus.indexOf(bo);
        if (idx !== -1) b.bonusOnus.splice(idx, 1);
        card.remove();
        saveBestas();
    });

    return card;
}

// ── DOM-based condition card (no screen effects) ─────────────────────────────

function criarBestaCardCondicao(b, cond) {
    if (!cond.id) cond.id = uid();
    const card = document.createElement('div');
    card.className = 'combat-card combat-card--condicao besta-cond-card';

    card.innerHTML = `
        <div class="condicao-header-row">
            <input type="text" class="combat-card__name-input condicao-nome besta-cond-nome"
                placeholder="Nome da Condição" value="${escapeHtml(cond.nome||'')}" list="condicoes-sugestoes" autocomplete="off" aria-label="Nome da condição">
            <div class="condicao-duracao-row" role="group">
                <input type="number" class="condicao-duracao-qtd combat-input combat-input--sm besta-cond-qtd"
                    value="${cond.duracaoQtd||1}" min="1" aria-label="Duração">
                <select class="condicao-duracao-tipo combat-select combat-select--sm besta-cond-tipo"
                    aria-label="Tipo de duração">
                    <option value="rodadas"  ${(cond.duracaoTipo||'rodadas')==='rodadas'?'selected':''}>Rod.</option>
                    <option value="cenas"    ${cond.duracaoTipo==='cenas'?'selected':''}>Cena(s)</option>
                    <option value="descanso" ${cond.duracaoTipo==='descanso'?'selected':''}>Descanso</option>
                    <option value="indefinido" ${cond.duracaoTipo==='indefinido'?'selected':''}>Indefinido</option>
                </select>
                <button type="button" class="condicao-tick-btn besta-cond-tick" title="−1 na duração">
                    <span class="material-symbols-outlined" style="font-size:14px">remove</span>
                </button>
            </div>
            <button type="button" class="combat-card__delete-btn" title="Remover condição">
                <span class="material-symbols-outlined" style="font-size:16px">close</span>
            </button>
        </div>
        <textarea class="condicao-desc combat-textarea combat-textarea--sm besta-cond-desc" rows="2"
            placeholder="Efeito da condição…">${escapeHtml(cond.desc||'')}</textarea>
        <div class="besta-cond-imune" role="status"></div>`;

    const qtdInp  = card.querySelector('.besta-cond-qtd');
    const tipoSel = card.querySelector('.besta-cond-tipo');
    const tickBtn = card.querySelector('.besta-cond-tick');

    function syncDuracaoVis() {
        const hide = tipoSel.value === 'indefinido' || tipoSel.value === 'descanso';
        qtdInp.hidden = hide; qtdInp.disabled = hide;
        tickBtn.hidden = hide;
    }
    tipoSel.addEventListener('change', () => { cond.duracaoTipo = tipoSel.value; syncDuracaoVis(); saveBestas(); });
    qtdInp.addEventListener('input', () => { cond.duracaoQtd = parseInt(qtdInp.value,10)||1; saveBestas(); });
    const nomeCondInp = card.querySelector('.besta-cond-nome');
    const descCondTA  = card.querySelector('.besta-cond-desc');
    card._pintar = () => {
        const imune = argumentosEm(normalizarLog(b.incrementos), 'imune').includes('Desprevenido');
        const [propria, ...juntas] = fontesDaCondicao(cond.nome).map(c => c.nome);
        card.querySelector('.besta-cond-imune').textContent = !imune ? ''
            : propria === 'Desprevenido' ? 'Sem efeito: a Besta é imune (Sentidos Aguçados III).'
                : juntas.includes('Desprevenido') ? 'O Desprevenido que vem junto não se aplica (Sentidos Aguçados III).' : '';
    };
    card._pintar();
    nomeCondInp.addEventListener('input', e => { cond.nome = e.target.value; card._pintar(); saveBestas(); });
    nomeCondInp.addEventListener('change', e => {
        const found = CONDICOES_LISTA.find(c => c.nome.toLowerCase() === e.target.value.trim().toLowerCase());
        if (found && descCondTA && !descCondTA.value.trim()) { descCondTA.value = found.desc; cond.desc = found.desc; saveBestas(); }
    });
    descCondTA.addEventListener('input', e => { cond.desc = e.target.value; saveBestas(); });
    ligarVistaDescricao(descCondTA, 'Descrição da condição (editar)');
    syncDuracaoVis();

    tickBtn.addEventListener('click', () => {
        const val = parseInt(qtdInp.value,10)||1;
        if (val <= 1) {
            const idx = b.condicoes.indexOf(cond);
            if (idx !== -1) b.condicoes.splice(idx, 1);
            card.classList.add('combat-card--expiring');
            setTimeout(() => card.remove(), 350);
        } else {
            qtdInp.value = val - 1; cond.duracaoQtd = val - 1;
            qtdInp.classList.add('combat-input--flash');
            setTimeout(() => qtdInp.classList.remove('combat-input--flash'), 300);
        }
        saveBestas();
    });

    card.querySelector('.combat-card__delete-btn').addEventListener('click', () => {
        const idx = b.condicoes.indexOf(cond);
        if (idx !== -1) b.condicoes.splice(idx, 1);
        card.remove();
        saveBestas();
    });

    return card;
}

function criarBestaCardReacao(b, r, idx) {
    if (!r.id) r.id = uid();
    const card = document.createElement('div');
    card.className = 'combat-card combat-card--reacao';
    card.dataset.bestaReacaoId = r.id;

    card.innerHTML = `
        <div class="combat-card__header" data-action="toggle-accordion" role="button" tabindex="0" aria-expanded="false">
            <div class="combat-card__header-left">
                <input type="text" class="combat-card__name-input besta-reacao-nome"
                    placeholder="Nome da Reação" value="${escapeHtml(r.nome||'')}" list="reacoes-preset-list" autocomplete="off" aria-label="Nome da reação" style="background:var(--p0);color:var(--mana1)">
            </div>
            <button type="button" class="combat-card__delete-btn" title="Remover reação" aria-label="Remover reação">
                <span>x</span>
            </button>
            <span class="combat-card__chevron material-symbols-outlined" aria-hidden="true">expand_more</span>
        </div>
        <div class="combat-card__body" hidden>
            <label class="combat-label">Descrição</label>
            <textarea class="combat-textarea besta-reacao-desc" rows="3"
                placeholder="Descrição da reação…">${escapeHtml(r.desc||'')}</textarea>
        </div>`;

    bindBestaAccordion(card, r);

    const reacaoNomeInp = card.querySelector('.besta-reacao-nome');
    const reacaoDescTA  = card.querySelector('.besta-reacao-desc');
    reacaoNomeInp.addEventListener('input', e => { r.nome = e.target.value; saveBestas(); });
    reacaoNomeInp.addEventListener('change', e => {
        const nome = e.target.value.trim();
        const preset = REACOES_PRESET[nome];
        if (preset && reacaoDescTA) {
            const texto = normalizarDescricaoReacao(nome, reacaoDescTA.value);
            if (texto !== reacaoDescTA.value) {
                reacaoDescTA.value = texto;
                r.desc = texto;
                saveBestas();
            }
        }
    });
    reacaoDescTA.addEventListener('input', e => { r.desc = e.target.value; saveBestas(); });
    ligarVistaDescricao(reacaoDescTA);

    card.querySelector('.combat-card__delete-btn').addEventListener('click', () => {
        const i = b.reacoes.indexOf(r);
        if (i !== -1) b.reacoes.splice(i, 1);
        card.remove();
        saveBestas();
    });

    return card;
}


function sumBioNiveis(b) {
    const NIVEL_MAP = {I:1, II:2, III:3};
    // o aspecto emprestado pelo Alterar Forma III não gasta o limite
    return (b.hab.bio || []).filter(h => !h.dependeDe).reduce((s, h) => s + (NIVEL_MAP[h.nivel] || 1), 0);
}

function sumTreinoPt(b) {
    return (b.hab.treino || []).reduce((s, h) => s + custoTreino(b, h), 0);
}

function calcAllBestasPt() {
    return bestasVisiveis().reduce((s, b) => s + sumTreinoPt(b), 0);
}

function atualizarPtBesta() {
    mostrarPtBesta();
    const anyPtInput = document.querySelector('.card-power .pt-cost-input');
    if (anyPtInput) {
        anyPtInput.dispatchEvent(new Event('input', {bubbles:true}));
    } else {
        const ptInp = document.querySelector('[data-field="pt-atual"]');
        if (ptInp) { ptInp.value = _bestaPtTotal; ptInp.dispatchEvent(new Event('input', {bubbles:true})); }
    }
}

/** O PT da Besta que o total da ficha soma, e o aviso dele. Não mexe no total: serve também ao abrir a ficha. */
function mostrarPtBesta() {
    _bestaPtTotal = calcAllBestasPt();
    document.body.dataset.bestaPt = _bestaPtTotal;
    let disc = document.getElementById('besta-pt-disclaimer');
    if (_bestaPtTotal > 0) {
        if (!disc) {
            disc = document.createElement('div');
            disc.id = 'besta-pt-disclaimer';
            disc.className = 'besta-pt-disclaimer';
            const anchor = document.querySelector('.powers-container');
            if (anchor) anchor.after(disc);
        }
        disc.textContent = `\u2022 Sua Besta possui Aspectos de Treino (+${_bestaPtTotal} PT)`;
    } else if (disc) {
        disc.remove();
    }
}

function refreshBioCounter(el, b) {
    const span = el.querySelector(`[data-bio-counter="${b.id}"]`);
    if (!span) return;
    const used = sumBioNiveis(b);
    const max  = derivedFor(b).bioLim;
    const usedEl = span.querySelector('.besta-bio-used');
    const maxEl  = span.querySelector('.besta-bio-max');
    // warnEl might not exist in new design - just use the counter container
    if (usedEl) { usedEl.textContent = used; usedEl.style.color = used > max ? 'var(--blood2)' : 'inherit'; }
    if (maxEl)  maxEl.textContent = max;
    // Show/hide overflow indicator
    let warnEl = span.querySelector('.besta-bio-warn');
    if (!warnEl) {
        warnEl = document.createElement('span');
        warnEl.className = 'besta-bio-warn material-symbols-outlined';
        warnEl.style.cssText = 'font-size:11px;vertical-align:middle';
        warnEl.textContent = 'warning';
        span.appendChild(warnEl);
    }
    warnEl.style.display = used > max ? 'inline' : 'none';
}

function refreshTreinoCounter(el, b) {
    const span = el.querySelector(`[data-treino-counter="${b.id}"]`);
    if (!span) return;
    span.textContent = `${sumTreinoPt(b)} PT`;
}

/** Abre o cartão do grupo (se estiver fechado) ao acrescentar um aspecto, para o novo item aparecer. */
function abrirCartaoAspecto(el, tipo) {
    const card = el.querySelector(`[data-asp-card="${tipo}"]`);
    if (card?.querySelector('.combat-card__body')?.hidden) card.querySelector('.combat-card__header').click();
}

function refreshIndivCounter(el, b) {
    const span = el.querySelector(`[data-indiv-counter="${b.id}"]`);
    if (span) span.textContent = (b.hab.indiv || []).length || '—';
}

/** Cartão dobrável de um grupo de aspectos (mesmo cabeçalho dos cartões do Combate; a cor do tipo é só a fita). */
function buildAspectoCard(tipo, titulo, resumoHtml, corpoHtml) {
    return `<div class="combat-card asp-card g-${tipo}" data-asp-card="${tipo}">
        <div class="combat-card__header" role="button" tabindex="0" aria-expanded="false">
            <div class="combat-card__header-left"><span class="asp-card-title">${titulo}</span></div>
            <div class="combat-card__header-summary">${resumoHtml}</div>
            <span class="combat-card__chevron material-symbols-outlined" aria-hidden="true">expand_more</span>
        </div>
        <div class="combat-card__body" hidden>${corpoHtml}</div>
    </div>`;
}

function buildAbilitiesHTML(b) {
    const indivCards = (b.hab.indiv || []).map((h, i) => buildIndivCard(h, i)).join('');

    const bioUsed = sumBioNiveis(b);
    const bioMax  = derivedFor(b).bioLim;
    const bioOver = bioUsed > bioMax;
    const ptUsado = sumTreinoPt(b);
    const nIndiv  = (b.hab.indiv || []).length;

    const addBtn = (attr, rotulo) => `<button type="button" class="besta-add-btn asp-add" ${attr}>
        <span class="material-symbols-outlined" style="font-size:14px">add</span> ${rotulo}
    </button>`;

    return `<div class="besta-section besta-abilities-section">
        <div class="besta-aspects-searcher" data-aspects-searcher="${b.id}">
            <input type="text" class="combat-input besta-aspects-search-input" placeholder="Buscar aspecto…" autocomplete="off"
                data-aspects-search="${b.id}" aria-label="Buscar aspecto de besta">
            <button type="button" class="besta-add-btn" data-besta-add="aspecto-search" title="Adicionar aspecto em branco ou o buscado">
                <span class="material-symbols-outlined" style="font-size:14px">add</span>
            </button>
            <div class="besta-aspects-dropdown" id="besta-aspects-dd-${b.id}"></div>
        </div>
        <div class="asp-cards">
            ${buildAspectoCard('bio', 'Aspectos Biológicos',
                `<span class="besta-aspect-sub-counter" data-bio-counter="${b.id}"><span class="besta-bio-used" style="color:${bioOver?'var(--blood2)':'inherit'}">${bioUsed}</span>/<span class="besta-bio-max">${bioMax}</span>${bioOver?'<span class="besta-bio-warn material-symbols-outlined" style="font-size:11px;vertical-align:middle">warning</span>':''}</span>`,
                `<div class="besta-hab-list" data-besta-hab-list="bio"></div>
                 ${addBtn('data-besta-add-hab="bio"', 'Aspecto Biológico')}`)}
            ${buildAspectoCard('treino', 'Aspectos de Treino',
                `<span class="besta-aspect-sub-counter" data-treino-counter="${b.id}">${ptUsado} PT</span>`,
                `<div class="besta-hab-list" data-besta-hab-list="treino"></div>
                 ${addBtn('data-besta-add-hab="treino"', 'Aspecto de Treino')}`)}
            ${buildAspectoCard('indiv', 'Aspectos Individuais',
                `<span class="besta-aspect-sub-counter" data-indiv-counter="${b.id}">${nIndiv || '—'}</span>`,
                `<div class="besta-indiv-list" data-besta-indiv-list="${b.id}">${indivCards}</div>
                 ${addBtn('data-besta-add="indiv"', 'Aspecto Individual')}`)}
        </div>
    </div>`;
}

function buildIndivCard(h, i) {
    return `<div class="besta-indiv-card" data-indiv-idx="${i}">
        <div class="besta-indiv-card-header">
            <input type="text" class="besta-indiv-titulo" placeholder="Título do Aspecto" value="${escapeHtml(h.titulo||'')}">
            <button type="button" class="besta-del-btn" data-besta-del="indiv" data-idx="${i}" title="Remover">
                <span class="material-symbols-outlined" style="font-size:13px">delete</span>
            </button>
        </div>
        <textarea class="besta-indiv-desc" placeholder="Descrição livre…" rows="2">${escapeHtml(h.desc||'')}</textarea>
        <div class="besta-indiv-values">
            <div class="besta-indiv-value-group">
                <label class="besta-indiv-value-label">Valor 1</label>
                <input type="text" class="besta-indiv-val1" placeholder="ex: +2 FOR" value="${escapeHtml(h.val1||'')}">
            </div>
            <div class="besta-indiv-value-group">
                <label class="besta-indiv-value-label">Valor 2</label>
                <input type="text" class="besta-indiv-val2" placeholder="ex: 1d6 fogo" value="${escapeHtml(h.val2||'')}">
            </div>
        </div>
    </div>`;
}

function indivCardDOM(h, i) {
    const tmp = document.createElement('div');
    tmp.innerHTML = buildIndivCard(h, i);
    ligarVistaDescricao(tmp.querySelector('.besta-indiv-desc'), 'Descrição do aspecto (editar)');
    return tmp.firstElementChild;
}

const BIO_SUBTIPOS = ['Ofensivo','Defensivo','Movimentacional','Temperamental','Optativo'];

function criarBestaCardBio(b, h, instEl) {
    if (!h.id)     h.id     = uid();
    if (!h.nivel)  h.nivel  = 'I';
    if (!h.subtipo) h.subtipo = 'Ofensivo';
    const card = document.createElement('div');
    card.className = 'besta-hab-card besta-hab-card--bio';
    card.dataset.bestaHabBioId = h.id;

    card.innerHTML = `
        <div class="besta-hab-card-header">
            <select class="besta-bio-tipo-select" title="Tipo do Aspecto">
                ${BIO_SUBTIPOS.map(s => `<option value="${s}" ${h.subtipo===s?'selected':''}>${s}</option>`).join('')}
            </select>
            <input type="text" class="besta-hab-nome" placeholder="Nome do Aspecto" value="${escapeHtml(h.nome||'')}">
            <div class="besta-bio-nivel-group">
                ${['I','II','III'].map(n =>
                    `<button type="button" class="besta-nivel-btn${h.nivel===n?' active':''}" data-nivel="${n}">${n}</button>`
                ).join('')}
            </div>
            <button type="button" class="besta-del-btn besta-del-bio" title="Remover">
                <span class="material-symbols-outlined" style="font-size:13px">delete</span>
            </button>
        </div>
        <div class="poder-controle" hidden></div>
        <textarea class="besta-hab-desc" placeholder="Descrição do Aspecto Biológico…" rows="2">${escapeHtml(h.desc||'')}</textarea>`;

    card.querySelector('.besta-bio-tipo-select').addEventListener('change', e => { h.subtipo = e.target.value; saveBestas(); });
    card.querySelector('.besta-hab-nome').addEventListener('input', e => { h.nome = e.target.value; saveBestas(); sincronizarAspectosBesta(b); });
    card.querySelector('.besta-hab-desc').addEventListener('input', e => { h.desc = e.target.value; card._pintar(); saveBestas(); });
    ligarVistaDescricao(card.querySelector('.besta-hab-desc'), 'Descrição do aspecto (editar)', texto => comCustoFinal(b, texto));

    if (h.dependeDe) { // entra e sai pela escolha do Alterar Forma III
        card.querySelectorAll('.besta-hab-nome, .besta-bio-tipo-select, .besta-nivel-btn').forEach(campo => { campo.disabled = true; });
        card.querySelector('.besta-del-bio').hidden = true;
    }
    const controle = card.querySelector('.poder-controle');
    card._pintar = () => {
        repintarDescricao(card);
        const html = controleDoAspecto(b, h);
        controle.hidden = !html;
        if (controle._html === html) return; // não refaz: o foco do teclado fica no seletor
        const campo = controle.contains(document.activeElement) && document.activeElement.dataset.campo;
        controle._html = html;
        controle.innerHTML = html;
        if (campo) controle.querySelector(`[data-campo="${campo}"]`)?.focus();
    };
    controle.addEventListener('change', () => {
        const lido = campo => controle.querySelector(`[data-campo="${campo}"]`)?.value || '';
        if (controle.querySelector('[data-campo="escolha"]')) h.escolha = lido('escolha');
        else h.membros = Array.from({ length: vagasDeMembro(b.hab.bio, h) }, (_, i) => ({ membro: lido(`membro${i}`), pericia: lido(`pericia${i}`) }));
        saveBestas();
        sincronizarAspectosBesta(b);
        notifyFichaChanged();
    });
    card._pintar();

    card.querySelectorAll('.besta-nivel-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            h.nivel = btn.dataset.nivel;
            card.querySelectorAll('.besta-nivel-btn').forEach(b2 => b2.classList.toggle('active', b2.dataset.nivel === h.nivel));
            saveBestas();
            sincronizarAspectosBesta(b);
            if (instEl) refreshBioCounter(instEl, b);
        });
    });

    card.querySelector('.besta-del-bio').addEventListener('click', () => {
        const i = b.hab.bio.indexOf(h);
        if (i !== -1) b.hab.bio.splice(i, 1);
        card.remove();
        saveBestas();
        sincronizarAspectosBesta(b);
        if (instEl) refreshBioCounter(instEl, b);
    });

    return card;
}

/** "(-4 PM) Texto" com o custo que o Apaixonado deixa. O texto salvo não muda. */
const comCustoFinal = (b, texto) => {
    const custo = custoDaHabilidade(b, texto);
    return custo ? texto.replace(/\d+/, custo.para) : texto;
};

/** A descrição fechada é refeita quando o texto muda; aqui o que mudou foi o custo. */
function repintarDescricao(card) {
    const desc = card.querySelector('.besta-hab-desc');
    if (desc !== document.activeElement) desc.value = desc.value;
}

/** Seletores do aspecto que pede escolha; vazio para os outros. */
function controleDoAspecto(b, h) {
    if (h.dependeDe) return '';
    const meuGrau = nome => grauDoAspecto([h], nome);
    if (meuGrau('Cruel') && grauDoAspecto(b.hab.bio, 'Cruel') === 1) {
        return seletor('escolha', 'Ataque que soma o nível', b.ataques.map(a => [a.id, a.nome || 'Ataque sem nome']), h.escolha);
    }
    if (meuGrau('Curioso') === 3) {
        const treinos = b.hab.treino.map(t => [t.id, t.nome || 'Aspecto sem nome']);
        return seletor('escolha', 'Aspecto de Treino com −20 PT', treinos, h.escolha, treinos.length ? undefined : '— adicione um Aspecto de Treino —');
    }
    if (meuGrau('Alterar Forma') === 3) {
        const jaTem = ASPECTOS_DA_FORMA.filter(a => grauDoAspecto(b.hab.bio.filter(x => !x.dependeDe), a.nome)).map(a => a.nome);
        return seletor('escolha', 'Aspecto enquanto transformada', ASPECTOS_DA_FORMA.map(a => a.nome).filter(n => !jaTem.includes(n)), h.escolha, '— fora da forma —');
    }
    const usados = membrosEscolhidos(b.hab.bio).map(m => m.membro);
    return Array.from({ length: vagasDeMembro(b.hab.bio, h) }, (_, i) => {
        const { membro = '', pericia = '' } = h.membros?.[i] || {};
        return seletor(`membro${i}`, 'Membro extra', MEMBROS_EXTRAS.filter(m => m === membro || !usados.includes(m)), membro)
            + (membro === 'Auxiliares extras' ? seletor(`pericia${i}`, 'Perícia com +2', PERICIAS.map(([n]) => n), pericia) : '');
    }).join('');
}

/** Alterar Forma III: o aspecto escolhido entra na Besta como outro cartão e sai quando a escolha é limpa. */
function sincronizarAspectoDaForma(b) {
    const lista = bestaEl(b.id)?.querySelector('[data-besta-hab-list="bio"]');
    if (!lista) return;
    const cardDe = h => lista.querySelector(`[data-besta-hab-bio-id="${h.id}"]`);
    const donos = b.hab.bio.filter(h => !h.dependeDe && h.escolha && grauDoAspecto([h], 'Alterar Forma') === 3);
    b.hab.bio.filter(h => h.dependeDe && !donos.some(d => d.id === h.dependeDe && d.escolha === h.nome)).forEach(h => {
        cardDe(h)?.remove();
        b.hab.bio.splice(b.hab.bio.indexOf(h), 1);
    });
    donos.filter(d => !b.hab.bio.some(h => h.dependeDe === d.id)).forEach(dono => {
        const aspecto = ASPECTOS_DA_FORMA.find(a => a.nome === dono.escolha);
        if (!aspecto) return;
        const h = { id: uid(), nome: aspecto.nome, nivel: 'I', desc: aspecto.desc, subtipo: aspecto.subtipo, dependeDe: dono.id };
        b.hab.bio.splice(b.hab.bio.indexOf(dono) + 1, 0, h);
        const card = criarBestaCardBio(b, h, bestaEl(b.id));
        if (cardDe(dono)) cardDe(dono).after(card); else lista.appendChild(card);
    });
}

/** Escolhas, custos e avisos dos cartões de aspecto e de condição. */
function pintarAspectos(b) {
    bestaEl(b.id)?.querySelectorAll('.besta-hab-card, .besta-cond-card').forEach(card => card._pintar?.());
}

function criarBestaCardTreino(b, h, instEl) {
    if (!h.id) h.id = uid();
    const card = document.createElement('div');
    card.className = 'besta-hab-card besta-hab-card--treino';
    card.dataset.bestaHabTreinoId = h.id;

    card.innerHTML = `
        <div class="besta-hab-card-header">
            <div class="besta-treino-pt-group">
                <input type="number" class="besta-hab-custo besta-treino-pt-input" placeholder="0" value="${parseInt(h.custo,10)||0}" min="0" style="width:46px">
            </div>
            <input type="text" class="besta-hab-nome" placeholder="Nome do Poder" value="${escapeHtml(h.nome||'')}">
            <button type="button" class="besta-del-btn besta-del-treino" title="Remover">
                <span class="material-symbols-outlined" style="font-size:13px">delete</span>
            </button>
        </div>
        <textarea class="besta-hab-desc" placeholder="Descrição do Poder de Treino…" rows="2">${escapeHtml(h.desc||'')}</textarea>`;

    card._pintar = () => {
        const pt = card.querySelector('.besta-treino-pt-input');
        if (pt !== document.activeElement) pt.value = custoTreino(b, h);
        repintarDescricao(card);
    };
    card._pintar();
    card.querySelector('.besta-hab-nome').addEventListener('input', e => { h.nome = e.target.value; pintarAspectos(b); saveBestas(); });
    card.querySelector('.besta-hab-desc').addEventListener('input', e => { h.desc = e.target.value; card._pintar(); saveBestas(); });
    ligarVistaDescricao(card.querySelector('.besta-hab-desc'), 'Descrição do aspecto (editar)', texto => comCustoFinal(b, texto));
    let ptVazio = false;
    card.querySelector('.besta-treino-pt-input').addEventListener('focus', () => { ptVazio = !parseInt(h.custo, 10); });
    card.querySelector('.besta-treino-pt-input').addEventListener('blur', () => card._pintar());
    card.querySelector('.besta-treino-pt-input').addEventListener('input', e => {
        // o campo mostra o PT com o Curioso; `h.custo` guarda o preço cheio, que é o que se escreve num aspecto ainda sem preço
        h.custo = !e.target.value || ptVazio ? e.target.value : String(Number(e.target.value) - ajustePtTreino(b, h));
        card._pintar();
        saveBestas();
        if (instEl) refreshTreinoCounter(instEl, b);
        atualizarPtBesta();
    });

    card.querySelector('.besta-del-treino').addEventListener('click', () => {
        const i = b.hab.treino.indexOf(h);
        if (i !== -1) b.hab.treino.splice(i, 1);
        card.remove();
        saveBestas();
        sincronizarAspectosBesta(b);
        if (instEl) refreshTreinoCounter(instEl, b);
        atualizarPtBesta();
    });

    return card;
}

function buildHabCard(h, key, i, color) {
    return '';
}

function buildMagiasHTML(b) {
    const expanded = b.expandMagias;
    const content = expanded ? buildMagiasContent(b) : '';
    return `<div class="besta-section besta-magias-section">
        <button type="button" class="besta-collapse-toggle" data-besta-toggle="magias">
            <span class="material-symbols-outlined" style="font-size:14px">${expanded?'expand_less':'expand_more'}</span>
            Magias (${b.magias.length})
        </button>
        <div class="besta-magias-body" style="${expanded?'':'display:none'}">${content}</div>
    </div>`;
}

function buildMagiasContent(b) {
    const searcher = `<div class="besta-searcher" data-searcher="magias">
        <input type="text" class="besta-search-input" placeholder="Buscar magia…" data-besta-search="magias">
        <button type="button" class="besta-add-btn" data-besta-add="magia">
            <span class="material-symbols-outlined" style="font-size:14px">add</span>
        </button>
        <div class="besta-dropdown" data-besta-dropdown="magias" style="display:none"></div>
    </div>`;
    const byType = {};
    b.magias.forEach(m => {
        const t = m.tipo || 'arcanismo';
        (byType[t] = byType[t] || []).push(m);
    });
    const typeSections = MAGIC_TYPES.map(t => {
        const list = byType[t] || [];
        if (!list.length) return '';
        const cards = list.map((m,i) => buildMagiaCard(m, i)).join('');
        const label = { arcanismo:'de Arcanismo', feromancia:'de Feromancia', teurgia:'de Teurgia' }[t];
        return `<div class="besta-magic-school"><div class="besta-magic-school-lbl">${label}</div>${cards}</div>`;
    }).join('');
    return `${searcher}<div class="besta-magic-list">${typeSections || '<p class="besta-empty">Nenhuma magia adicionada.</p>'}</div>`;
}

function buildMagiaCard(m, i) {
    return `<div class="besta-magia-card" data-magia-idx="${i}">
        <div class="besta-ataque-header">
            <span class="besta-magia-nome">${escapeHtml(m.nome||'—')}</span>
            <span class="besta-magia-custo">${escapeHtml(m.custo||'')}</span>
            <button type="button" class="besta-del-btn" data-besta-del="magia" data-idx="${i}">
                <span class="material-symbols-outlined" style="font-size:13px">delete</span>
            </button>
        </div>
        <p class="besta-magia-desc">${escapeHtml(m.desc||'')}</p>
    </div>`;
}

function buildInventarioHTML(b) {
    const expanded = b.expandInv;
    const content = expanded ? buildInventarioContent(b) : '';
    return `<div class="besta-section besta-inv-section">
        <button type="button" class="besta-collapse-toggle" data-besta-toggle="inventario">
            <span class="material-symbols-outlined" style="font-size:14px">${expanded?'expand_less':'expand_more'}</span>
            Inventário (${b.itens.length} itens &nbsp;|&nbsp; espaço:
            <input type="number" class="besta-inv-atual" data-besta-field="invAtual" value="${b.invAtual||0}" min="0" style="width:36px"> /
            <input type="number" class="besta-inv-max"   data-besta-field="invMax"   value="${b.invMax||0}"   min="0" style="width:36px">)
        </button>
        <div class="besta-inv-body" style="${expanded?'':'display:none'}">${content}</div>
    </div>`;
}

function buildInventarioContent(b) {
    const searcher = `<div class="besta-searcher" data-searcher="itens">
        <input type="text" class="besta-search-input" placeholder="Buscar item…" data-besta-search="itens">
        <button type="button" class="besta-add-btn" data-besta-add="item">
            <span class="material-symbols-outlined" style="font-size:14px">add</span>
        </button>
        <div class="besta-dropdown" data-besta-dropdown="itens" style="display:none"></div>
    </div>`;
    const items = b.itens.map((it,i) => `<div class="besta-item-card">
        <input type="text" class="besta-item-nome" placeholder="Nome do item" value="${escapeHtml(it.nome||'')}">
        <input type="number" class="besta-item-peso" placeholder="Peso" value="${it.peso||0}" min="0" style="width:44px">
        <input type="text" class="besta-item-desc" placeholder="Descrição" value="${escapeHtml(it.desc||'')}">
        <button type="button" class="besta-del-btn" data-besta-del="item" data-idx="${i}">
            <span class="material-symbols-outlined" style="font-size:13px">delete</span>
        </button>
    </div>`).join('');
    return `${searcher}<div class="besta-item-list">${items || '<p class="besta-empty">Nenhum item.</p>'}</div>`;
}

function buildAnotacoesHTML(b) {
    return `<div class="besta-section besta-anotacoes-section">
        <div class="notes-header">
            <span class="notes-quill">✒</span>
            <span class="notes-title">Anotações da Besta</span>
        </div>
        <textarea class="besta-anotacoes" data-besta-field="anotacoes" placeholder="Anotações livres sobre esta Besta…">${escapeHtml(b.anotacoes||'')}</textarea>
    </div>`;
}

// ── Main instance builder ──────────────────────────────────────────────────

function buildBestaHTML(b) {
    const d = derivedFor(b);
    return `
        <div class="besta-instance-toolbar">
            <h2 class="besta-instance-title">${escapeHtml(tituloDaBesta(b))}</h2>
            ${ehAnimal(b) ? '' : `<button type="button" class="besta-remove-btn" data-besta-remove="${b.id}" title="Remover besta">
                <span class="material-symbols-outlined" style="font-size:14px">delete</span> Remover Besta
            </button>`}
        </div>
        ${buildIdentityHTML(b, d)}
        <div class="sh besta-sub-sh">Vitalidade &amp; Atributos</div>
        <div class="vitals-attrs-grid">
            ${buildVitalsHTML(b, d)}
            ${buildAttrsHTML(b, d)}
        </div>
        ${buildCombatHTML(b, d)}
        <div class="sh">Aspectos</div>
        ${buildAbilitiesHTML(b)}
        ${buildConditionsHTML(b)}
        ${buildAnotacoesHTML(b)}
    `;
}

// ── Render & bind ──────────────────────────────────────────────────────────

function initBestaRadar(el, b) {
    const container = el.querySelector(`#besta-radar-${b.id}`);
    if (!container || typeof RadarRPG === 'undefined') return;
    const d = derivedFor(b);
    const rootStyles = getComputedStyle(document.documentElement);
    const instance = RadarRPG.create(container, {
        theme: {
            gold:         rootStyles.getPropertyValue('--gold1').trim()  || '#c4892a',
            goldLight:    rootStyles.getPropertyValue('--gold3').trim()  || '#f5d878',
            goldDim:      rootStyles.getPropertyValue('--gold0').trim()  || '#8a5e10',
            crimson:      rootStyles.getPropertyValue('--blood2').trim() || '#b52418',
            ink:          rootStyles.getPropertyValue('--ink1').trim()   || '#2a1e08',
            inkDim:       rootStyles.getPropertyValue('--ink3').trim()   || '#7a5c28',
            levelColor:   rootStyles.getPropertyValue('--blood2').trim() || '#b52418',
            parchment:    rootStyles.getPropertyValue('--p0').trim()     || '#f7ecd4',
            parchmentDark:rootStyles.getPropertyValue('--p1').trim()     || '#eedcb2',
        },
        level:  b.nivel,
        values: ATTRS.map(a => b.attrs[a] || 0),
        attrs:  ATTRS.map(a => ({ abbr: a, color: ATTR_COLORS[a] || '#7a5c28' })),
        max: 20,
    });
    // Besta formula: 13 + nivel (vendor defaults to 10 + nivel)
    instance.maxPoints = d.tetoAttr;
    instance.updateTotal();
    bestaRadars.set(b.id, instance);
    // Caixas de modificador livre: sem traço no lugar do valor, para não parecerem caixas pretas quebradas
    container.querySelectorAll('.mod-input').forEach(inp => { inp.placeholder = '—'; });

    // Sync nivel changes from radar level-input → b.nivel
    const levelInp = container.querySelector('.level-input');
    if (levelInp) {
        levelInp.addEventListener('input', () => {
            const oldPmMax = derivedFor(b).pmMax;
            const wasFullPm = b.pmAtual !== 0 && b.pmAtual === oldPmMax;
            b.nivel = Math.max(1, Math.min(20, parseInt(levelInp.value,10)||1));
            sincronizarAspectosBesta(b);
            const d2 = derivedFor(b);
            instance.maxPoints = d2.tetoAttr;
            instance.updateTotal();
            if (wasFullPm) { b.pmAtual = d2.pmMax; const pi = el.querySelector('[data-besta-field="pmAtual"]'); if (pi) pi.value = d2.pmMax; }
            const inertDisp = el.querySelector('.besta-inertia-display');
            if (inertDisp) inertDisp.value = d2.inertia;
            const titleInp = el.querySelector('.besta-input-title');
            if (titleInp) titleInp.value = d2.titulo;
            const pmDisp = el.querySelector('.besta-pm-max-display');
            if (pmDisp) pmDisp.value = d2.pmMax;
            updateBestaBar(b.pmAtual || 0, d2.pmMax, el.querySelector(`#besta-mana-fill-${b.id}`));
            // Refresh proficiency counter
            const sm = el.querySelector(`#besta-skills-mount-${b.id}`);
            if (sm?.refreshProfCounter) sm.refreshProfCounter();
            refreshBioCounter(el, b);
            saveBestas();
        });
    }

    // Sync attr-input changes → b.attrs (inputs hold the modifier, base = 13+nivel)
    const attrInputs = container.querySelectorAll('.attr-input');
    ATTRS.forEach((a, i) => {
        const inp = attrInputs[i];
        if (!inp) return;
        inp.addEventListener('input', () => {
            const oldPmMaxPre = (a === 'CON' || a === 'CAR') ? derivedFor(b).pmMax : 0;
            const wasFullPmPre = oldPmMaxPre !== 0 && b.pmAtual !== 0 && b.pmAtual === oldPmMaxPre;
            b.attrs[a] = parseInt(inp.value, 10) || 0;
            // Update defesa when DES changes (only if not manually overridden)
            if (a === 'DES' && b.defesaManual == null) {
                const d2 = derivedFor(b);
                const defField = el.querySelector('[data-besta-field="defesa"]');
                if (defField) defField.value = d2.defesa;
            }
            // Update PM when CON or CAR changes
            if (a === 'CON' || a === 'CAR') {
                const d2 = derivedFor(b);
                const wasFullPm2 = wasFullPmPre;
                if (wasFullPm2) { b.pmAtual = d2.pmMax; const pi2 = el.querySelector('[data-besta-field="pmAtual"]'); if (pi2) pi2.value = d2.pmMax; }
                const pmDisp = el.querySelector('.besta-pm-max-display');
                if (pmDisp) pmDisp.value = d2.pmMax;
                updateBestaBar(b.pmAtual || 0, d2.pmMax, el.querySelector(`#besta-mana-fill-${b.id}`));
            }
            // Refresh skill totals that depend on this attribute
            const sm = el.querySelector(`#besta-skills-mount-${b.id}`);
            if (sm?.refreshSkillTotals) sm.refreshSkillTotals(a);
            // Sync Porrada when FOR or DES changes
            if (a === 'FOR' || a === 'DES') {
                el.querySelectorAll('[data-is-porrada="true"]').forEach(pCard => {
                    const pAtk = b.ataques.find(x => x.isPorrada);
                    if (pAtk) syncBestaPorradaCard(pCard, b, pAtk);
                });
            }
            sincronizarAtaquesDaBesta(b);
            saveBestas();
        });
    });
}

function refreshBestaRadar(el, b) {
    const instance = bestaRadars.get(b.id);
    if (!instance) return;
    ATTRS.forEach((a, i) => { instance.values[i] = b.attrs[a] || 0; });
    instance.draw();
    instance.updateTotal();
    const container = el.querySelector(`#besta-radar-${b.id}`);
    if (!container) return;
    const inputs = container.querySelectorAll('.attr-input');
    ATTRS.forEach((a, i) => { if (inputs[i]) inputs[i].value = b.attrs[a] || 0; });
}

function renderBestaInstance(b, container) {
    const old = container.querySelector(`[data-besta-id="${b.id}"]`);
    const el = document.createElement('div');
    el.className = 'besta-instance';
    el.dataset.bestaId = b.id;
    el.innerHTML = buildBestaHTML(b);
    el.querySelectorAll('.besta-indiv-desc').forEach(desc => ligarVistaDescricao(desc, 'Descrição do aspecto (editar)'));
    ligarVistaDescricao(el.querySelector('.besta-anotacoes'), 'Anotações da Besta (editar)');
    if (old) container.replaceChild(el, old);
    else container.insertBefore(el, container.querySelector('.besta-add-bar'));
    // Inject DOM-built skills section into its mount point
    const skillsMount = el.querySelector(`#besta-skills-mount-${b.id}`);
    if (skillsMount) buildSkillsSection(b, derivedFor(b), skillsMount);
    // Populate DOM-based combat cards
    const bioList = el.querySelector('[data-besta-hab-list="bio"]');
    if (bioList) { bioList.innerHTML = ''; b.hab.bio.forEach(h => bioList.appendChild(criarBestaCardBio(b, h, el))); }
    const treinoList = el.querySelector('[data-besta-hab-list="treino"]');
    if (treinoList) { treinoList.innerHTML = ''; b.hab.treino.forEach(h => treinoList.appendChild(criarBestaCardTreino(b, h, el))); }
    // Cartões de aspectos: lembram aberto/fechado por pessoa (não marca a ficha como alterada)
    el.querySelectorAll('[data-asp-card]').forEach(card => {
        const chave = `besta:${b.id}:${card.dataset.aspCard}`;
        setupAccordion(card, { open: cartaoAberto(chave, true), onUserToggle: (aberto) => lembrarCartao(chave, aberto) });
    });
    const ataqueList = el.querySelector(`[data-besta-ataque-list="${b.id}"]`);
    if (ataqueList) {
        // Ensure a Porrada base attack exists in state
        ensureBestaPorrada(b);
        // Render all attacks
        b.ataques.forEach(a => {
            const atkCard = criarBestaCardAtaque(b, a, el);
            if (a.isPorrada) {
                atkCard.dataset.isPorrada = 'true';
                syncBestaPorradaCard(atkCard, b, a);
                // re-sync when Porrada name input is touched (lock it)
                const nameInp = atkCard.querySelector('.besta-atk-nome');
                if (nameInp) { nameInp.value = 'Porrada'; nameInp.readOnly = true; }
            }
            ataqueList.appendChild(atkCard);
        });
    }
    const reacaoList = el.querySelector(`[data-besta-reacao-list="${b.id}"]`);
    if (reacaoList) {
        b.reacoes.forEach(r => {
            if (r.nome && REACOES_PRESET[r.nome]) {
                const texto = normalizarDescricaoReacao(r.nome, r.desc);
                if (texto !== (r.desc || '')) r.desc = texto;
            }
        });
        b.reacoes.forEach(r => reacaoList.appendChild(criarBestaCardReacao(b, r)));
    }
    const bonusList = el.querySelector(`[data-besta-bonus-list="${b.id}"]`);
    if (bonusList) b.bonusOnus.forEach(bo => bonusList.appendChild(criarBestaCardBonus(b, bo)));
    const condList = el.querySelector(`[data-besta-condicao-list="${b.id}"]`);
    if (condList) b.condicoes.forEach(c => condList.appendChild(criarBestaCardCondicao(b, c)));
    bindBestaEvents(el, b);
    initBestaRadar(el, b);
    bindBestaVitalToggles(el, b);
    sincronizarAspectosBesta(b);
    updateBestaBar(b.pmAtual || 0, derivedFor(b).pmMax, el.querySelector(`#besta-mana-fill-${b.id}`));
    // Apply calc mode to besta PM actual input
    const pmAtualInp = el.querySelector('[data-besta-field="pmAtual"]');
    if (pmAtualInp) attachCalcMode(pmAtualInp);
}

function renderAllBestas(container) {
    const addBar = container.querySelector('.besta-add-bar');
    container.querySelectorAll('.besta-instance').forEach(el => el.remove());
    bestasVisiveis().forEach(b => renderBestaInstance(b, container));
    if (!addBar) {
        const bar = document.createElement('div');
        bar.className = 'besta-add-bar';
        bar.innerHTML = `<button type="button" class="besta-add-new-btn" id="besta-add-new">
            <span class="material-symbols-outlined" style="font-size:15px">add</span> Adicionar Nova Besta
        </button>`;
        container.appendChild(bar);
        bar.querySelector('#besta-add-new').addEventListener('click', () => {
            const nb = newBesta();
            bestas.push(nb);
            saveBestas();
            renderBestaInstance(nb, container);
            document.dispatchEvent(new CustomEvent('incrementos:mudou')); // Confiança Cordial
        });
    }
}

function refreshBestaDisplay(el, b) {
    const d = derivedFor(b);
    const titleInput = el.querySelector('.besta-input-title');
    if (titleInput) titleInput.value = d.titulo;
    // Only update pmMax display if not manually overridden (user is not actively editing)
    if (b.pmMaxManual == null) {
        const pmDisp = el.querySelector('.besta-pm-max-display');
        if (pmDisp && document.activeElement !== pmDisp) pmDisp.value = d.pmMax;
    }
    const inertDisp = el.querySelector('.besta-inertia-display');
    if (inertDisp) inertDisp.value = d.inertia;
    const instTitle = el.querySelector('.besta-instance-title');
    if (instTitle) instTitle.textContent = tituloDaBesta(b);
    const indivFs = el.querySelector('.besta-indiv-fs');
    if (indivFs) indivFs.style.display = d.n >= 5 ? '' : 'none';
    // Only update defesa if not manually overridden
    if (b.defesaManual == null) {
        const defField = el.querySelector('[data-besta-field="defesa"]');
        if (defField && document.activeElement !== defField) defField.value = d.defesa;
    }
    const desl = el.querySelector('[data-besta-field="deslocamento"]');
    if (desl && document.activeElement !== desl) desl.value = derivadosBesta(b).desl;
    const rd = el.querySelector('[data-besta-field="rd"]');
    if (rd && document.activeElement !== rd) rd.value = derivadosBesta(b).rd;
    const la = el.querySelector('.besta-la');
    if (la) {
        const total = derivadosBesta(b).la;
        la.hidden = !total;
        la.querySelector('input').value = total;
    }
    pintarCasosDaBesta(el, b);
    pintarAspectos(b);
    sincronizarAtaquesDaBesta(b);
    updateBestaBar(b.pmAtual || 0, d.pmMax, el.querySelector(`#besta-mana-fill-${b.id}`));
    refreshBestaRadar(el, b);
}

/**
 * Casos especiais dos aspectos, nas mesmas caixas que o jogador preenche: cada um ocupa um espaço
 * ainda vazio da Defesa, da RD ou do deslocamento. O último vazio fica livre para o jogador.
 */
function pintarCasosDaBesta(el, b) {
    el.querySelectorAll('.besta-caso-auto').forEach(linha => linha.remove());
    const casos = casosDaBesta(b);
    [['.cstat-defesa .cstat-special-list', casos.defesa], ['.cstat-rd .cstat-special-list', casos.rd], ['.desl-modes', casos.desl]].forEach(([alvo, linhas]) => {
        const lista = el.querySelector(alvo);
        if (!lista) return;
        const doJogador = [...lista.children];
        const vazias = doJogador.filter(l => !l.contains(document.activeElement) && [...l.querySelectorAll('input')].every(i => !i.value));
        doJogador.forEach(l => { l.hidden = false; });
        vazias.slice(0, -1).slice(0, linhas.length).forEach(l => { l.hidden = true; });
        linhas.forEach(([caso, valor]) => {
            const linha = doJogador[0].cloneNode(true);
            linha.hidden = false;
            linha.classList.add('besta-caso-auto');
            linha.title = 'Automático (aspectos). Veja o painel de incrementos.';
            linha.querySelectorAll('input').forEach((campo, i) => {
                [...campo.attributes].filter(a => a.name.startsWith('data-')).forEach(a => campo.removeAttribute(a.name)); // não é salvo
                campo.type = 'text';
                campo.readOnly = true;
                campo.value = [caso, valor][i];
                campo.setAttribute('aria-label', i ? `Valor: ${caso}` : 'Caso especial automático');
            });
            lista.insertBefore(linha, vazias.at(-1) || null);
        });
    });
}

/** Reaplica os derivados que dependem do modo e do log de incrementos. */
function refreshBestaDerivados(el, b) {
    refreshBestaDisplay(el, b);
    const d = derivedFor(b);
    const inst = bestaRadars.get(b.id);
    if (inst) { inst.maxPoints = d.tetoAttr; inst.updateTotal(); }
    const pericias = el.querySelector(`#besta-skills-mount-${b.id}`);
    pericias?.refreshProfCounter?.();
    pericias?.refreshSkillTotals?.();
    refreshBioCounter(el, b);
}

const OVERRIDE_BESTA = { pm: 'pmMaxManual', def: 'defesaManual' };

/** Aspectos com bônus fixo (Volátil, Ágil...) viram linhas no log da besta; os ofensivos viram ataques. Idempotente. */
function sincronizarAspectosBesta(b) {
    sincronizarAspectoDaForma(b);
    sincronizarAtaquesDaBesta(b);
    const { log, campos } = reconciliarLinhas(
        normalizarLog(b.incrementos),
        linhasAspectosBesta(b.hab?.bio, parseInt(b.nivel, 10) || 1, {
            ataques: b.ataques.map(a => a.id), treinos: (b.hab?.treino || []).map(t => t.id),
        }),
    );
    pintarAspectos(b);
    if (!campos.length) return;
    aplicarLogBesta(b, log, campos);
    document.dispatchEvent(new CustomEvent('incrementos:mudou'));
}

function bestaEl(id) {
    return document.querySelector(`#tab-besta .besta-instance[data-besta-id="${id}"]`);
}

/**
 * Troca o log da besta e recalcula os campos tocados. O override antigo do campo
 * sai, para a camada valer; o PM atual cheio acompanha o novo máximo.
 */
function aplicarLogBesta(b, log, campos = []) {
    const pmAntes = derivedFor(b).pmMax;
    b.incrementos = normalizarLog(log);
    campos.forEach(c => { if (OVERRIDE_BESTA[c]) b[OVERRIDE_BESTA[c]] = null; });
    const pmDepois = derivedFor(b).pmMax;
    const el = bestaEl(b.id);
    if (b.pmAtual === pmAntes && pmAntes !== pmDepois) {
        b.pmAtual = pmDepois;
        const pi = el?.querySelector('[data-besta-field="pmAtual"]');
        if (pi) pi.value = pmDepois;
    }
    if (el) refreshBestaDerivados(el, b);
    if (el && campos.some(c => c.startsWith('pt-treino:'))) {
        refreshTreinoCounter(el, b);
        atualizarPtBesta();
    }
}

function registrarAjusteManualBesta(b, campo, raw) {
    const log = normalizarLog(b.incrementos);
    const texto = String(raw ?? '').trim();
    const flat = texto === ''
        ? 0
        : calcularFlatManual(parseFloat(texto), basesBesta(b)[campo], log, campo);
    if (flat === null) return false;
    aplicarLogBesta(b, aplicarAjusteManual(log, campo, flat), [campo]);
    document.dispatchEvent(new CustomEvent('incrementos:mudou'));
    return true;
}

export function listarBestasIncrementos() {
    return bestasVisiveis().map(b => ({
        id: b.id,
        nome: b.nome || (ehAnimal(b) ? 'Animal aliado' : 'Besta'),
        incrementos: normalizarLog(b.incrementos),
    }));
}

export function atualizarIncrementosBesta(id, log, campos) {
    const b = bestas.find(x => x.id === id);
    if (!b) return false;
    aplicarLogBesta(b, log, campos);
    return true;
}

// ── Event binding ──────────────────────────────────────────────────────────

function bindBestaEvents(el, b) {
    // Livre: o número digitado no PM máximo ou na defesa vira o ajuste manual do log.
    el.addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        const campo = { pmMaxManual: 'pm', defesa: 'def' }[e.target.dataset.bestaField];
        if (!campo || !isModoLivre()) return;
        e.preventDefault();
        e.target.blur();
    });

    el.addEventListener('change', e => {
        const campo = { pmMaxManual: 'pm', defesa: 'def' }[e.target.dataset.bestaField];
        if (!campo || !isModoLivre()) return;
        if (registrarAjusteManualBesta(b, campo, e.target.value)) notifyFichaChanged();
    });

    el.addEventListener('input', e => {
        const t = e.target;
        const field = t.dataset.bestaField;

        if (field) {
            if (field === 'nome') b.nome = t.value;
            else if (field === 'tamanho') b.tamanho = t.value;
            else if (field === 'individualidade') b.individualidade = t.value;
            else if (field === 'retrato') {
                b.retrato = t.value.trim();
                const img      = el.querySelector(`#besta-img-${b.id}`);
                const ph       = el.querySelector(`#besta-ph-${b.id}`);
                const clearBtn = el.querySelector('[data-besta-clear-portrait]');
                if (!img) return;
                if (b.retrato) {
                    img.onload  = () => { img.style.display = 'block'; if (ph) ph.style.display = 'none'; if (clearBtn) clearBtn.style.display = 'inline-flex'; };
                    img.onerror = () => { img.style.display = 'none';  if (ph) ph.style.display = 'flex'; if (clearBtn) clearBtn.style.display = 'none'; };
                    img.src = b.retrato;
                } else {
                    img.src = ''; img.style.display = 'none';
                    if (ph) ph.style.display = 'flex';
                    const urlInp2 = ph?.querySelector('[data-besta-field="retrato"]');
                    if (urlInp2) urlInp2.value = '';
                    if (clearBtn) clearBtn.style.display = 'none';
                }
            }
            else if (['pmAtual','pmTempAtual','pmTempMax','rd','deslocamento','anotacoes','invAtual','invMax'].includes(field)) {
                b[field] = field === 'anotacoes' ? t.value : (parseFloat(t.value)||0);
                // o número digitado é o total: guarda só a parte que não vem dos aspectos
                const dosAspectos = { deslocamento: 'desl', rd: 'rd' }[field];
                if (dosAspectos) b[field] -= somarIncrementos(normalizarLog(b.incrementos), dosAspectos).flat;
                if (field === 'pmTempAtual' || field === 'pmTempMax') {
                    updateBestaBar(b.pmTempAtual||0, b.pmTempMax||0, el.querySelector(`#besta-mana-temp-fill-${b.id}`));
                }
            }
            else if (field === 'pmMaxManual') {
                b.pmMaxManual = t.value !== '' ? (parseFloat(t.value) || 0) : null;
                updateBestaBar(b.pmAtual || 0, b.pmMaxManual ?? derivedFor(b).pmMax, el.querySelector(`#besta-mana-fill-${b.id}`));
            }
            else if (field === 'defesa') {
                b.defesaManual = t.value !== '' ? (parseFloat(t.value) || 0) : null;
            }
            else if (['defesaTipo1','defesaTipo2','rdTipo1','rdTipo2'].includes(field)) { b[field] = t.value; }
            else if (['defesaVal1','defesaVal2','rdVal1','rdVal2'].includes(field)) { b[field] = parseFloat(t.value)||0; }
            refreshBestaDisplay(el, b);
            saveBestas();
            return;
        }

        const attrKey = t.dataset.bestaAttr;
        if (attrKey) {
            b.attrs[attrKey] = parseInt(t.value,10)||0;
            refreshBestaDisplay(el, b);
            const sm2 = el.querySelector(`#besta-skills-mount-${b.id}`);
            if (sm2?.refreshSkillTotals) sm2.refreshSkillTotals(attrKey);
            saveBestas();
            return;
        }

        const deslLabelIdx = t.dataset.bestaDeslLabel;
        if (deslLabelIdx !== undefined) {
            b.deslocExtra[parseInt(deslLabelIdx,10)].label = t.value;
            saveBestas(); return;
        }
        const deslValIdx = t.dataset.bestaDeslVal;
        if (deslValIdx !== undefined) {
            b.deslocExtra[parseInt(deslValIdx,10)].val = t.value;
            saveBestas(); return;
        }

        // besta-reacao handled by card closures
        const habCard = t.closest('.besta-hab-card');
        if (habCard) {
            const htype = habCard.dataset.habType;
            const idx   = parseInt(habCard.dataset.habIdx,10);
            if (!isNaN(idx) && b.hab[htype]?.[idx]) {
                if (t.classList.contains('besta-hab-nome'))  b.hab[htype][idx].nome  = t.value;
                if (t.classList.contains('besta-hab-custo')) b.hab[htype][idx].custo = t.value;
                if (t.classList.contains('besta-hab-desc'))  b.hab[htype][idx].desc  = t.value;
                saveBestas();
            } return;
        }
        const indivCard = t.closest('.besta-indiv-card');
        if (indivCard) {
            const idx = parseInt(indivCard.dataset.indivIdx, 10);
            if (!isNaN(idx) && b.hab.indiv[idx]) {
                if (t.classList.contains('besta-indiv-titulo')) b.hab.indiv[idx].titulo = t.value;
                if (t.classList.contains('besta-indiv-desc'))   b.hab.indiv[idx].desc   = t.value;
                if (t.classList.contains('besta-indiv-val1'))   b.hab.indiv[idx].val1   = t.value;
                if (t.classList.contains('besta-indiv-val2'))   b.hab.indiv[idx].val2   = t.value;
                saveBestas();
            } return;
        }
    });

    el.addEventListener('click', e => {
        const t = e.target.closest('[data-besta-add],[data-besta-del],[data-besta-del-hab],[data-besta-add-hab],[data-besta-toggle],[data-besta-remove],[data-besta-clear-portrait]');
        if (!t) return;
        const container = el.closest('#tab-besta');

        if (t.dataset.bestaAdd) {
            const type = t.dataset.bestaAdd;
            if (type === 'ataque') {
                const atk = {id:uid(), nome:'', acerto:'', dano:'', critico:'', tipo:'', alcance:'', desc:''};
                b.ataques.push(atk);
                saveBestas();
                const list = el.querySelector(`[data-besta-ataque-list="${b.id}"]`);
                if (list) list.appendChild(criarBestaCardAtaque(b, atk, el));
                pintarAspectos(b);
                return;
            }
            if (type === 'condicao') {
                const cond = {id:uid(), nome:'', desc:'', duracaoQtd:1, duracaoTipo:'rodadas'};
                b.condicoes.push(cond);
                saveBestas();
                const list = el.querySelector(`[data-besta-condicao-list="${b.id}"]`);
                if (list) list.appendChild(criarBestaCardCondicao(b, cond));
                return;
            }
            if (type === 'bonusOnus') {
                const bo = {id:uid(), tipo:'bonus', nome:'', desc:''};
                b.bonusOnus.push(bo);
                saveBestas();
                const list = el.querySelector(`[data-besta-bonus-list="${b.id}"]`);
                if (list) list.appendChild(criarBestaCardBonus(b, bo));
                return;
            }
            if (type === 'reacao') {
                const r = {id:uid(), nome:'', desc:''};
                b.reacoes.push(r);
                saveBestas();
                const list = el.querySelector(`[data-besta-reacao-list="${b.id}"]`);
                if (list) list.appendChild(criarBestaCardReacao(b, r));
                return;
            }
            if (type === 'indiv') {
                if (!b.hab.indiv) b.hab.indiv = [];
                const h = {titulo:'', desc:'', val1:'', val2:''};
                b.hab.indiv.push(h);
                saveBestas();
                const list = el.querySelector(`[data-besta-indiv-list="${b.id}"]`);
                if (list) list.appendChild(indivCardDOM(h, b.hab.indiv.length - 1));
                refreshIndivCounter(el, b);
                abrirCartaoAspecto(el, 'indiv');
                return;
            }
            if (type === 'aspecto-search') return; // handled by setupAspectosSearcher
            saveBestas();
            renderBestaInstance(b, container);
            return;
        }

        if (t.dataset.bestaAddHab) {
            const key = t.dataset.bestaAddHab;
            if (key === 'bio') {
                const h = {id:uid(), nome:'', nivel:'I', desc:''};
                b.hab.bio.push(h);
                saveBestas();
                const list = el.querySelector('[data-besta-hab-list="bio"]');
                if (list) list.appendChild(criarBestaCardBio(b, h, el));
                refreshBioCounter(el, b);
                abrirCartaoAspecto(el, 'bio');
            } else if (key === 'treino') {
                const h = {id:uid(), nome:'', custo:'0', desc:''};
                b.hab.treino.push(h);
                saveBestas();
                const list = el.querySelector('[data-besta-hab-list="treino"]');
                if (list) list.appendChild(criarBestaCardTreino(b, h, el));
                sincronizarAspectosBesta(b);
                refreshTreinoCounter(el, b);
                atualizarPtBesta();
                abrirCartaoAspecto(el, 'treino');
            }
            return;
        }


        if (t.dataset.bestaDel) {
            const type = t.dataset.bestaDel;
            const idx  = parseInt(t.dataset.idx,10);
            if (type === 'indiv') {
                b.hab.indiv.splice(idx,1);
                saveBestas();
                const list = el.querySelector(`[data-besta-indiv-list="${b.id}"]`);
                if (list) {
                    list.innerHTML = '';
                    (b.hab.indiv || []).forEach((h2, i2) => list.appendChild(indivCardDOM(h2, i2)));
                }
                refreshIndivCounter(el, b);
            }
            return;
        }

        if (t.dataset.bestaToggle) {
            const target = t.dataset.bestaToggle;
            if (target === 'magias')     { b.expandMagias    = !b.expandMagias; }
            if (target === 'inventario') { b.expandInv        = !b.expandInv; }
            if (target === 'skills')     { b.expandSkills     = !b.expandSkills; }
            saveBestas();
            notifyFichaChanged();
            renderBestaInstance(b, container);
            return;
        }

        if (t.dataset.bestaRemove) {
            if (!confirm('Remover esta Besta permanentemente?')) return;
            const removeId = t.dataset.bestaRemove;
            bestaRadars.delete(removeId);
            bestas = bestas.filter(x => x.id !== removeId);
            saveBestas();
            el.remove();
            document.dispatchEvent(new CustomEvent('incrementos:mudou')); // Confiança Cordial
            return;
        }

        if (t.dataset.bestaClearPortrait) {
            b.retrato = '';
            const img = el.querySelector(`#besta-img-${b.id}`);
            const ph  = el.querySelector(`#besta-ph-${b.id}`);
            if (img) { img.src = ''; img.style.display = 'none'; }
            if (ph)  { ph.style.display = 'flex'; const u = ph.querySelector('[data-besta-field="retrato"]'); if (u) u.value = ''; }
            t.style.display = 'none';
            saveBestas();
            return;
        }
    });

    setupBestaSearchers(el, b);
}

// ── PM Temp toggle ─────────────────────────────────────────────────────────

function bindBestaVitalToggles(el, b) {
    el.querySelector(`[data-besta-pm-temp="${b.id}"]`)?.addEventListener('click', function() {
        const wrapper = el.querySelector(`#besta-pm-temp-${b.id}`);
        if (wrapper) {
            wrapper.classList.toggle('open');
            this.classList.toggle('active');
            updateBestaBar(
                b.pmTempAtual || 0,
                b.pmTempMax   || 0,
                el.querySelector(`#besta-mana-temp-fill-${b.id}`)
            );
        }
    });
}

// ── Autocomplete searchers ─────────────────────────────────────────────────

// ── Aspect search helpers ──────────────────────────────────────────────────

/** Build all searchable aspect items: bio + treino */
function getAllAspectos() {
    // Bio items
    const bio = ASPECTOS_BIO.map(a => ({
        _type: 'bio',
        nome: a.nome,
        desc: a.desc,
        nivel: a.nivel,
        subtipo: a.subtipo,
    }));
    // Treino items
    const treino = ASPECTOS_TREINO.map(a => ({
        _type: 'treino',
        nome: a.nome,
        desc: a.desc,
        custo: a.custo,
    }));
    return [...bio, ...treino];
}

function renderAspectoDdItem(item) {
    if (item._type === 'bio') {
        return `<span class="asp-dd-custo">${escapeHtml(item.nivel || 'I')}</span>` +
               `<span class="besta-aspects-dd-nome">${escapeHtml(item.nome)}</span>` +
               `<span class="asp-dd-tipo">Biológico ${escapeHtml(item.subtipo||'')}</span>`;
    }
    if (item._type === 'treino') {
        return `<span class="asp-dd-custo">${escapeHtml(String(item.custo))} PT</span>` +
               `<span class="besta-aspects-dd-nome">${escapeHtml(item.nome)}</span>` +
               `<span class="asp-dd-tipo">De Treino</span>`;
    }
    return escapeHtml(item.nome);
}

function selectAspecto(item, b, el) {
    const bioList    = el.querySelector('[data-besta-hab-list="bio"]');
    const treinoList = el.querySelector('[data-besta-hab-list="treino"]');
    if (item._type === 'bio') {
        const h = { id:uid(), nome:item.nome, nivel:item.nivel||'I', desc:item.desc, subtipo:item.subtipo||'Ofensivo' };
        b.hab.bio.push(h);
        saveBestas();
        if (bioList) bioList.appendChild(criarBestaCardBio(b, h, el));
        sincronizarAspectosBesta(b);
        refreshBioCounter(el, b);
        abrirCartaoAspecto(el, 'bio');
    } else if (item._type === 'treino') {
        const h = { id:uid(), nome:item.nome, custo:String(item.custo||0), desc:item.desc };
        b.hab.treino.push(h);
        saveBestas();
        if (treinoList) treinoList.appendChild(criarBestaCardTreino(b, h, el));
        sincronizarAspectosBesta(b);
        refreshTreinoCounter(el, b);
        atualizarPtBesta();
        abrirCartaoAspecto(el, 'treino');
    }
}

function setupAspectosSearcher(el, b) {
    const searchInp = el.querySelector(`[data-aspects-search="${b.id}"]`);
    const dropdown  = el.querySelector(`#besta-aspects-dd-${b.id}`);
    if (!searchInp || !dropdown) return;

    let ddItems = [];
    let ddIdx = -1;

    function closeDD() { dropdown.style.display = 'none'; ddIdx = -1; }
    function setActive(i) {
        ddIdx = i;
        dropdown.querySelectorAll('.besta-aspects-dropdown-item').forEach((el2, j) => {
            el2.classList.toggle('besta-aspects-dropdown-item--active', j === i);
        });
    }

    function showDD(query) {
        if (!query || !query.trim()) { closeDD(); return; }
        const q = normalizar(query);
        ddItems = getAllAspectos().filter(a => normalizar(a.nome).includes(q)).slice(0, 10);
        if (!ddItems.length) { closeDD(); return; }
        dropdown.innerHTML = '';
        ddItems.forEach((item, i) => {
            const div = document.createElement('div');
            div.className = `besta-aspects-dropdown-item g-${item._type}`;
            div.innerHTML = renderAspectoDdItem(item);
            div.addEventListener('mouseenter', () => setActive(i));
            div.addEventListener('mousedown', e => { e.preventDefault(); });
            div.addEventListener('click', () => {
                searchInp.value = item.nome;
                closeDD();
                selectAspecto(item, b, el);
                searchInp.value = '';
                searchInp.focus();
            });
            dropdown.appendChild(div);
        });
        dropdown.style.display = 'block';
        ddIdx = -1;
    }

    searchInp.addEventListener('input', e => showDD(e.target.value));
    searchInp.addEventListener('blur', () => setTimeout(closeDD, 180));
    searchInp.addEventListener('keydown', e => {
        const items = dropdown.querySelectorAll('.besta-aspects-dropdown-item');
        const visible = dropdown.style.display !== 'none' && items.length;
        if (visible) {
            if (e.key === 'ArrowDown' || e.key === 'Tab') { e.preventDefault(); setActive((ddIdx+1)%items.length); return; }
            if (e.key === 'ArrowUp') { e.preventDefault(); setActive((ddIdx-1+items.length)%items.length); return; }
            if (e.key === 'Enter' && ddIdx >= 0) {
                e.preventDefault();
                const it = ddItems[ddIdx];
                if (it) { selectAspecto(it, b, el); searchInp.value = ''; closeDD(); searchInp.focus(); }
                return;
            }
            if (e.key === 'Escape') { closeDD(); return; }
        }
        if (e.key === 'Enter') {
            e.preventDefault();
            // Add as bio if name matches, else add as empty bio
            const q = normalizar(searchInp.value);
            const found = getAllAspectos().find(a => normalizar(a.nome) === q);
            if (found) { selectAspecto(found, b, el); }
            else if (searchInp.value.trim()) {
                const h = { id:uid(), nome:searchInp.value.trim(), nivel:'I', desc:'', subtipo:'Ofensivo' };
                b.hab.bio.push(h);
                saveBestas();
                const bioList = el.querySelector('[data-besta-hab-list="bio"]');
                if (bioList) bioList.appendChild(criarBestaCardBio(b, h, el));
                sincronizarAspectosBesta(b);
                refreshBioCounter(el, b);
                abrirCartaoAspecto(el, 'bio');
            }
            searchInp.value = '';
            searchInp.focus();
        }
    });

    // Wire the "add" button next to search
    const addBtn = el.querySelector(`[data-aspects-searcher="${b.id}"] [data-besta-add="aspecto-search"]`);
    // Fallback: find button inside the searcher div
    const searcherDiv = el.querySelector(`[data-aspects-searcher="${b.id}"]`);
    if (searcherDiv) {
        searcherDiv.querySelector('[data-besta-add="aspecto-search"]')?.addEventListener('click', () => {
            const q = normalizar(searchInp.value);
            const found = getAllAspectos().find(a => normalizar(a.nome) === q);
            if (found) { selectAspecto(found, b, el); }
            else if (searchInp.value.trim()) {
                const h = { id:uid(), nome:searchInp.value.trim(), nivel:'I', desc:'', subtipo:'Ofensivo' };
                b.hab.bio.push(h);
                saveBestas();
                const bioList = el.querySelector('[data-besta-hab-list="bio"]');
                if (bioList) bioList.appendChild(criarBestaCardBio(b, h, el));
                sincronizarAspectosBesta(b);
                refreshBioCounter(el, b);
                abrirCartaoAspecto(el, 'bio');
            }
            searchInp.value = '';
            searchInp.focus();
        });
    }
}

function setupBestaSearchers(el, b) {
    const container = el.closest('#tab-besta');

    // Unified aspects searcher
    setupAspectosSearcher(el, b);

    const magiaInput = el.querySelector('[data-besta-search="magias"]');
    if (magiaInput) {
        createAutocomplete({
            input: magiaInput,
            containerSelector: '[data-searcher="magias"]',
            dropdownClass: 'besta-dropdown besta-dropdown--open',
            itemClass: 'besta-dd-item',
            activeClass: 'besta-dd-item--active',
            getItems: () => magiasLoader.getData(),
            filterFn: (item, q) => normalizar(item.nome).includes(q) || normalizar(item.tipo||'').includes(q),
            renderItem: item => `<strong>${escapeHtml(item.nome)}</strong><span style="font-size:9px;opacity:.7"> ${escapeHtml(item.tipo||'')}</span>`,
            onSelect: item => {
                b.magias.push({ nome: item.nome, tipo: item.tipo||'arcanismo', custo: item.custo||'', desc: item.descricao||'' });
                saveBestas();
                renderBestaInstance(b, container);
            },
            maxResults: 8,
        });
    }
}

// ── Init ───────────────────────────────────────────────────────────────────

/** Parceria Animal na ficha: o animal aparece na aba (criado na primeira vez) e a aba fica visível. */
function sincronizarAnimalAliado() {
    const root = document.querySelector('.besta-tab-root');
    if (!root || isHydrating()) return;
    if (temAnimalAliado() && !bestas.some(ehAnimal)) bestas.push(newBesta('animal'));
    bestas.filter(ehAnimal).forEach(b => {
        const el = bestaEl(b.id);
        if (!temAnimalAliado()) el?.remove();
        else if (!el) renderBestaInstance(b, root);
    });
    checkBestaTabVisibility();
    if (calcAllBestasPt() !== _bestaPtTotal) atualizarPtBesta(); // o animal que saiu não gasta PT
}

export async function initBesta() {
    const tabPage = document.getElementById('tab-besta');
    if (!tabPage) return;

    tabPage.innerHTML = '<div class="besta-tab-root"></div>';
    const root = tabPage.querySelector('.besta-tab-root');

    loadBestas();

    await Promise.all([
        poderesLoader.load(),
        magiasLoader.load(),
    ]);

    // Ensure global datalists exist for besta autocompletes
    popularReacoesPreset();

    renderAllBestas(root);
    sincronizarAnimalAliado();
    document.addEventListener('incrementos:mudou', sincronizarAnimalAliado);

    document.addEventListener('ficha:modo-sync', () => {
        bestas.forEach(b => {
            const el = bestaEl(b.id);
            if (el) refreshBestaDerivados(el, b);
        });
    });

    document.querySelector('[data-field="classe-nome"]')?.addEventListener('input', checkBestaTabVisibility);
    document.querySelector('[data-field="besta-nome"]')?.addEventListener('input', checkBestaTabVisibility);

    // Atualiza o campo Vínculo em todas as instâncias quando o nome do personagem muda
    document.querySelector('[data-field="personagem-nome"]')?.addEventListener('input', () => {
        const nome = getOwnerName();
        document.querySelectorAll('#tab-besta .besta-vinculo-input').forEach(inp => {
            inp.value = nome;
        });
    });

    console.log('[Besta] Inicializado —', bestas.length, 'besta(s) carregada(s)');
}

export function listarBestasConsulta() {
    return bestasVisiveis().map(b => {
        const d = derivedFor(b);
        const nomes = [...(b.hab?.bio || []), ...(b.hab?.treino || [])]
            .map(h => h.nome)
            .filter(Boolean);
        return {
            id: b.id,
            nome: b.nome || (ehAnimal(b) ? 'Animal aliado' : 'Besta'),
            nivel: parseInt(b.nivel, 10) || 1,
            bioUsado: sumBioNiveis(b),
            bioLim: d.bioLim,
            nomes,
        };
    });
}

export function adicionarAspectoNaBesta(bestaId, item) {
    const b = bestas.find(x => x.id === bestaId);
    const el = bestaEl(bestaId);
    if (!b || !el || !item) return null;
    selectAspecto(item, b, el);
    document.dispatchEvent(new Event('ficha:changed', { bubbles: true }));
    return true;
}

export function getBestasState() {
    return JSON.parse(JSON.stringify(bestas));
}

export function setBestasState(data) {
    if (!Array.isArray(data)) return;
    bestas.length = 0;
    data.forEach(b => bestas.push(b));
    const root = document.querySelector('.besta-tab-root');
    if (root) renderAllBestas(root);
    checkBestaTabVisibility();
    mostrarPtBesta();
}
