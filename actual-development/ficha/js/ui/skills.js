import { getNivel, getRadarAttrWrap } from '../core/radar-service.js';
import { ligarArrasteCards } from './arraste-cards.js';
import { autoCalcEnabled, manualOverrides, isHydrating } from '../core/state.js';
import { atualizarInertidao, calcStats } from '../core/calculation.js';
import { incrementar, getBonusAtributo, getBonusPericia, getGrauExtra, getVantagem, getEfeitoAtivo, getAvisosPericia, origensDe } from '../core/incrementos.js';
let afterSkillsUpdate = null;

const D20_TEXT = 'd20';

/** Returns HTML string: "d20" prefix + modifier (e.g. "d20+5", "d20-3") */
export function buildD20Html(val) {
    if (!val || val === '—') return val || '—';
    // Bare zero: show just d20
    if (val === '0' || val === '+0') return D20_TEXT;
    // val may already start with + or - (e.g. "+5"), or be a bare number ("5")
    const sep = (val.startsWith('+') || val.startsWith('-')) ? '' : '+';
    return D20_TEXT + sep + val;
}
export function setAfterSkillsUpdate(fn) {
    afterSkillsUpdate = fn;
}

// Dados das perícias
export const periciasData = [
    { nome: "Lutar", attr: "FOR", desc: "Representa sua habilidade em combate corpo-a-corpo, capacidade de desferir golpes precisos ou se defender." },
    { nome: "Trabalho", attr: "FOR", desc: "Representa sua habilidade em esforçar-se fisicamente, capacidade de entregar força explosiva e aplicar tensão nos músculos." },
    { nome: "Esforço", attr: "CON", desc: "Representa sua fortitude e saúde, capacidade de se manter vivo contra doenças e em situações inóspitas." },
    { nome: "Acrobacia", attr: "DES", desc: "Representa sua habilidade em se movimentar e elasticidade corporal, capacidade de entregar saltos ou realizar performances corporais." },
    { nome: "Atirar", attr: "DES", desc: "Representa sua mira, capacidade de arremesso ou disparos à longa distância." },
    { nome: "Quietude", attr: "DES", desc: "Representa sua habilidade de ser imperceptível, capacidade de ser furtivo e realizar surpresas." },
    { nome: "Reflexos", attr: "DES", desc: "Representa sua agilidade mental, capacidade de desviar e preparação." },
    { nome: "Ameaçar", attr: "CAR", desc: "Representa sua habilidade de intimidar, capacidade de se mostrar mais forte e forçar outras pessoas sob sua vontade." },
    { nome: "Convencer", attr: "CAR", desc: "Representa sua persuasividade, capacidade de convencer outros e diplomacia." },
    { nome: "Mentir", attr: "CAR", desc: "Representa sua habilidade de enganar, capacidade de falsificar e ser dissimulado." },
    { nome: "Cuidar", attr: "INT", desc: "Representa suas habilidades médicas, sua capacidade de tratar ferimentos e oferecer diagnósticos." },
    { nome: "Cultura", attr: "INT", desc: "Representa seus conhecimentos gerais sobre o mundo, capacidade de entender relações entre países, curiosidades e outras ciências." },
    { nome: "Engenhosidade", attr: "INT", desc: "Representa sua habilidade de engenharia, sua capacidade de reparar, criar e desconstruir construtos." },
    { nome: "Perspicácia", attr: "INT", desc: "Representa sua atenção, sua capacidade de perceber intenções e investigação." },
    { nome: "Magia", attr: "SAB", desc: "Representa sua habilidade mágica, conhecimentos da Mana e sua afinidade com a mesma." },
    { nome: "Poder", attr: "SAB", desc: "Representa sua força de vontade, sua capacidade de reafirmação e seu ego." }
];

export const attrColors = {
    FOR: '#b52418', DES: '#4a7cb5', CON: '#d4620a', INT: '#d4a800', SAB: '#3a8a5c', CAR: '#8a4ab5'
};

const diceLabels = ['—', '1d4', '1d6', '1d8', '1d10', '1d12'];

export const periciasEstado = periciasData.map((p, idx) => ({
    ...p,
    proficiencia: 0,
    bonus: "",
    idx
}));

const NOMES_ATTR = { FOR: 'Força', DES: 'Destreza', CON: 'Constituição', INT: 'Inteligência', SAB: 'Sabedoria', CAR: 'Carisma' };
const ORDEM_PADRAO = ['FOR', 'CON', 'DES', 'CAR', 'INT', 'SAB'];

// Silhuetas do game-icons.net (CC BY 3.0, ver image/atributos/LICENCA.txt), mesma fonte das abas.
const ICONES_ATTR = {
    FOR: 'biceps', CON: 'heart-organ', DES: 'sprint', CAR: 'public-speaker', INT: 'brain', SAB: 'meditation'
};
const iconeAttr = attr => `<span class="pericia-card-icone" aria-hidden="true"><span style="--ico:url(/image/atributos/${ICONES_ATTR[attr]}.svg)"></span></span>`;

// Dados de proficiência: d4 pirâmide, d6 quadrado, d8 losango, d10 pipa, d12 pentágono.
const FORMAS_DADO = {
    1: { forma: '<polygon points="12,2.5 22,20.5 2,20.5"/>', n: 4, y: 17.5, fs: 8.5 },
    2: { forma: '<rect x="3" y="3" width="18" height="18" rx="2.5"/>', n: 6, y: 16, fs: 10 },
    3: { forma: '<polygon points="12,1.5 22.5,12 12,22.5 1.5,12"/>', n: 8, y: 15.5, fs: 9.5 },
    4: { forma: '<polygon points="12,1.5 22,10 12,22.5 2,10"/>', n: 10, y: 14, fs: 7.5 },
    5: { forma: '<polygon points="12,1.8 22,9.2 18.2,21 5.8,21 2,9.2"/>', n: 12, y: 16, fs: 7.5 }
};
const svgDado = lvl => {
    const d = FORMAS_DADO[lvl];
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${d.forma}<text x="12" y="${d.y}" font-size="${d.fs}">${d.n}</text></svg>`;
};
let ordemCards = [...ORDEM_PADRAO];

/** Ordem dos cards de perícia escolhida pelo jogador (vai no save da ficha). */
export const getOrdemCardsPericias = () => [...ordemCards];

export function setOrdemCardsPericias(raw) {
    const valida = Array.isArray(raw) ? raw.filter(a => ORDEM_PADRAO.includes(a)) : [];
    ordemCards = [...new Set([...valida, ...ORDEM_PADRAO])];
    renderizarTabelaPericias();
    if (autoCalcEnabled) atualizarPericias(true, { somenteTabela: true });
}

function criarCard(attr) {
    const card = document.createElement('section');
    card.className = 'pericia-card';
    card.dataset.attr = attr;
    card.innerHTML = `
        <header class="pericia-card-topo">
            <button type="button" class="pericia-card-alca material-symbols-outlined"
                aria-label="Mover card de ${NOMES_ATTR[attr]} (setas do teclado também movem)">drag_indicator</button>
            ${iconeAttr(attr)}
            <h3 class="pericia-card-titulo">${NOMES_ATTR[attr]}</h3>
        </header>
        <table class="pericia-card-tbl">
            <thead><tr><th>Perícia</th><th>Prof.</th><th>Bônus</th><th>Total</th></tr></thead>
            <tbody></tbody>
        </table>`;
    return card;
}

export function renderizarTabelaPericias() {
    const container = document.getElementById('pericias-cards');
    container.innerHTML = '';
    const tbodies = {};
    ordemCards.forEach(attr => {
        const card = criarCard(attr);
        container.appendChild(card);
        tbodies[attr] = card.querySelector('tbody');
    });

    periciasEstado.forEach(pericia => {
        const attrColor = attrColors[pericia.attr] || '#7a5c28';
        const tbody = tbodies[pericia.attr];

        const tr = document.createElement('tr');
        tr.dataset.idx = pericia.idx;
        tr.style.setProperty('--row-attr-color', attrColor);

        // Nome
        const nomeTd = document.createElement('td');
        nomeTd.style.cssText = 'white-space:nowrap; overflow:hidden; text-overflow:ellipsis; border-left: 2.5px solid ' + attrColor + '30;';
        const infoBtn = document.createElement('button');
        infoBtn.className = 'pericia-info-btn material-symbols-outlined';
        infoBtn.textContent = 'arrow_right';
        infoBtn.title = 'Ver descrição';
        infoBtn.type = 'button';
        infoBtn.style.color = attrColor;
        const nomeSpan = document.createElement('span');
        nomeSpan.textContent = pericia.nome;
        nomeTd.appendChild(infoBtn);
        nomeTd.appendChild(nomeSpan);
        tr.appendChild(nomeTd);

        // Proficiência - pips
        const profTd = document.createElement('td');
        profTd.style.textAlign = 'center';
        const pipsDiv = document.createElement('div');
        pipsDiv.className = 'prof-pips';

        const setGrau = (newVal) => {
            pericia.proficiencia = Math.max(0, Math.min(5, newVal));
            const par = parDoMultiAlcance(pericia);
            if (par) par.proficiencia = Math.min(par.proficiencia, pericia.proficiencia); // só desce junto: sem o poder, ela volta ao que tinha
            pintarGraus();
            atualizarPericias();
        };
        tr._pintarGrau = () => {
            const pontos = pontosComprados(pericia);
            pipsDiv.querySelectorAll('.prof-pip').forEach(p => {
                const pl = parseInt(p.dataset.level);
                p.classList.toggle('active', pl > 0 && pl <= pontos);
            });
            pintarLabel();
            menosBtn.disabled = pontos <= 0;
            maisBtn.disabled = pontos >= 5;
        };

        // Celular: botões − / + no lugar das bolinhas (CSS escolhe qual aparece)
        const menosBtn = document.createElement('button');
        menosBtn.type = 'button';
        menosBtn.className = 'prof-step prof-step-menos material-symbols-outlined';
        menosBtn.textContent = 'chevron_left';
        menosBtn.setAttribute('aria-label', `Diminuir grau de ${pericia.nome}`);
        menosBtn.addEventListener('click', () => setGrau(pontosComprados(pericia) - 1));
        const maisBtn = document.createElement('button');
        maisBtn.type = 'button';
        maisBtn.className = 'prof-step prof-step-mais material-symbols-outlined';
        maisBtn.textContent = 'chevron_right';
        maisBtn.setAttribute('aria-label', `Aumentar grau de ${pericia.nome}`);
        maisBtn.addEventListener('click', () => setGrau(pontosComprados(pericia) + 1));

        for (let lvl = 0; lvl <= 5; lvl++) {
            const pip = document.createElement('button');
            pip.type = 'button';
            pip.className = 'prof-pip';
            pip.dataset.level = lvl;
            pip.title = lvl === 0 ? 'Sem proficiência' : `Grau ${lvl} — ${diceLabels[lvl]}`;
            if (lvl === 0) pip.style.display = 'none';
            else {
                pip.classList.add('prof-dado');
                pip.innerHTML = svgDado(lvl);
                pip.setAttribute('aria-label', `${pericia.nome}: ${pip.title}`);
            }
            pip.addEventListener('click', () => setGrau(pontosComprados(pericia) === lvl ? 0 : lvl));
            pipsDiv.appendChild(pip);
        }
        const labelSpan = document.createElement('span');
        labelSpan.className = 'prof-label';
        // Celular: o grau atual aparece como o mesmo dado das bolinhas
        const pintarLabel = () => {
            const g = pontosComprados(pericia);
            labelSpan.classList.toggle('prof-dado', g > 0);
            labelSpan.classList.toggle('active', g > 0);
            labelSpan.dataset.level = g;
            labelSpan.innerHTML = g > 0 ? svgDado(g) : '—';
            labelSpan.setAttribute('aria-label', g > 0 ? diceLabels[g] : 'Sem proficiência');
        };
        tr._pintarGrau();
        pipsDiv.appendChild(menosBtn);
        pipsDiv.appendChild(labelSpan);
        pipsDiv.appendChild(maisBtn);

        profTd.appendChild(pipsDiv);
        tr.appendChild(profTd);

        // Bônus
        const bonusTd = document.createElement('td');
        const bonusInput = document.createElement('input');
        bonusInput.type = 'text';
        bonusInput.className = 'pericia-bonus';
        bonusInput.placeholder = '+0';
        bonusInput.value = pericia.bonus;
        bonusInput.addEventListener('input', (e) => {
            pericia.bonus = e.target.value;
            atualizarPericias();
        });
        bonusTd.appendChild(bonusInput);
        tr.appendChild(bonusTd);

        // Total
        const totalTd = document.createElement('td');
        totalTd.className = 'pericia-total';
        totalTd.style.cssText = `text-align:center;font-family:'Cinzel Decorative',serif;color:${attrColor};font-size:13px;font-weight:700;`;
        totalTd.textContent = '0';
        tr.appendChild(totalTd);

        tbody.appendChild(tr);

        // Linha de descrição
        const descTr = document.createElement('tr');
        descTr.className = 'pericia-desc-row';
        descTr.style.setProperty('--row-attr-color', attrColor);
        const descTd = document.createElement('td');
        descTd.colSpan = 4;
        const descContent = document.createElement('div');
        descContent.className = 'pericia-desc-content';
        const descInner = document.createElement('div');
        descInner.className = 'pericia-desc-inner';
        descInner.style.borderLeftColor = attrColor;
        descInner.textContent = pericia.desc;
        descContent.appendChild(descInner);
        descTd.appendChild(descContent);
        descTr.appendChild(descTd);
        tbody.appendChild(descTr);

        // Toggle da descrição
        infoBtn.addEventListener('click', () => {
            const isOpen = descContent.classList.contains('open');
            descContent.classList.toggle('open', !isOpen);
            infoBtn.classList.toggle('open', !isOpen);
            infoBtn.textContent = isOpen ? 'arrow_right' : 'arrow_drop_down';
        });
    });
}

/** Teto do livro (o nível) com a camada de incrementos do modo Livre. */
export function getTetoPericias() {
    return Math.max(0, incrementar('skill', getNivel()));
}

/** Com Multi Alcance, Lutar e Atirar têm sempre os mesmos pontos: devolve a outra perícia do par. */
function parDoMultiAlcance(pericia) {
    if (!['Lutar', 'Atirar'].includes(pericia.nome) || !getEfeitoAtivo('vinculo-grau:Lutar-Atirar')) return null;
    return periciasEstado.find(p => p.nome === (pericia.nome === 'Lutar' ? 'Atirar' : 'Lutar'));
}

/** Pontos de proficiência que a perícia mostra e cobra. */
function pontosComprados(pericia) {
    return Math.max(pericia.proficiencia, parDoMultiAlcance(pericia)?.proficiencia || 0);
}

function pintarGraus() {
    document.querySelectorAll('#pericias-cards tr[data-idx]').forEach(tr => tr._pintarGrau?.());
}

export function atualizarContadorProficiencia() {
    // Multi Alcance: Lutar e Atirar custam um valor só, então Atirar fica de fora da soma
    const totalGasto = periciasEstado.reduce((sum, p) => sum + (p.nome === 'Atirar' && parDoMultiAlcance(p) ? 0 : pontosComprados(p)), 0);
    const maxPontos = getTetoPericias();

    const gastoEl = document.getElementById('proficiencia-gasto');
    const maxEl = document.getElementById('proficiencia-max');
    const warningEl = document.getElementById('proficiencia-warning');
    const pipsPreview = document.getElementById('counter-pips-preview');

    if (gastoEl) {
        gastoEl.textContent = totalGasto;
        gastoEl.style.color = totalGasto > maxPontos ? 'var(--blood2)' : 'var(--gold3)';
    }
    if (maxEl) maxEl.textContent = maxPontos;
    if (warningEl) warningEl.style.display = totalGasto > maxPontos ? 'flex' : 'none';

    if (pipsPreview) {
        pipsPreview.innerHTML = '';
        for (let i = 0; i < maxPontos; i++) {
            const dot = document.createElement('div');
            dot.className = 'counter-pip-dot' + (i < totalGasto ? ' used' : '');
            pipsPreview.appendChild(dot);
        }
    }
}

export function atualizarPericias(force = false, { somenteTabela = false } = {}) {
    if (!autoCalcEnabled && !force) return;

    const radarDiv = document.getElementById('secao-radar');
    if (!radarDiv) return;

    // Obter valores e modificadores
    const valoresAttr = {};
    const modsAttr = {};
    const wraps = radarDiv.querySelectorAll('.attr-wrap');
    wraps.forEach(wrap => {
        const label = wrap.querySelector('.attr-label');
        const attrInput = wrap.querySelector('.attr-input');
        const modInput = wrap.querySelector('.mod-input');
        if (label && attrInput && modInput) {
            const attr = label.textContent;
            valoresAttr[attr] = parseInt(attrInput.value, 10) || 0;
            let modVal = 0;
            const modText = modInput.value.trim();
            const match = modText.match(/^[-+]?\d+/);
            if (match) modVal = parseInt(match[0], 10);
            modsAttr[attr] = modVal + getBonusAtributo(attr);
        }
    });

    // Atualizar Defesa (Destreza + 10) — respeita override manual
    const defesaInput = document.querySelector('[data-field="defesa"]');
    if (!somenteTabela && defesaInput && !manualOverrides.has('defesa') && !isHydrating()) {
        const destrezaVal = (valoresAttr['DES'] || 0) + getBonusAtributo('DES');
        const protBonus = parseInt(defesaInput.dataset.protBonus, 10) || 0;
        defesaInput.value = incrementar('def', destrezaVal + 10 + protBonus);
    }

    // Blocos de atributos (na aba perícias)
    for (const attr of ['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR']) {
        const totalEl = document.getElementById(`total-${attr.toLowerCase()}`);
        if (totalEl) totalEl.textContent = (valoresAttr[attr] || 0) + (modsAttr[attr] || 0);
    }

    // Tabela de perícias
    pintarGraus();
    const diceMap = { 0: '', 1: '1d4', 2: '1d6', 3: '1d8', 4: '1d10', 5: '1d12' };

    periciasEstado.forEach(pericia => {
        const row = document.querySelector(`#pericias-cards tr[data-idx='${pericia.idx}']`);
        if (!row) return;

        const baseAttr = valoresAttr[pericia.attr] || 0;
        const modAttr = modsAttr[pericia.attr] || 0;
        const baseTotal = baseAttr + modAttr;

        let bonusNum = 0;
        if (pericia.bonus) {
            const match = pericia.bonus.trim().match(/^[-+]?\d+/);
            if (match) bonusNum = parseInt(match[0], 10);
        }
        const bonusAuto = getBonusPericia(pericia.nome, pericia.attr);
        const somaBonusBase = bonusNum + bonusAuto + baseTotal;
        const grauEf = grauEfetivo(pericia);

        // Total em ícones: o d20, o dado da proficiência ao lado e a soma em número
        const totalCell = row.querySelector('.pericia-total');
        if (totalCell) {
            // Fonte Odisseia Dados: o texto "d20", "d4"... vira o ícone do dado (ligadura)
            const dadoProf = grauEf > 0 ? `<span class="dado-fonte" data-level="${grauEf}">${diceMap[grauEf].slice(1)}</span>` : '';
            // "d20 + d4 + 2": cada parte separada pelo sinal, como dados jogados juntos
            const partes = [`<span class="dado-fonte">d20</span>`, dadoProf].filter(Boolean)
                .join('<span class="total-sinal">+</span>');
            const resto = somaBonusBase === 0 ? ''
                : `<span class="total-sinal">${somaBonusBase > 0 ? '+' : '−'}</span><span class="total-soma">${Math.abs(somaBonusBase)}</span>`;
            totalCell.innerHTML = `<span class="total-dados">${partes}${resto}</span>`;
            const ac = attrColors[pericia.attr];
            if (ac) totalCell.style.color = ac;
        }

        const bonusCell = row.querySelector('.pericia-bonus')?.parentElement;
        if (bonusCell) atualizarChipAuto(bonusCell, bonusAuto, getGrauExtra(pericia.nome), getVantagem(pericia.nome, pericia.attr), getAvisosPericia(pericia.nome),
            origensDe(['pericia', 'grau', 'vantagem', 'pericias'].flatMap(p => [`${p}:${pericia.nome}`, `${p}:${pericia.attr}`, `${p}:todas`])));

        // Opacidade para não treinadas
        if (grauEf === 0) {
            row.classList.add('pericia-row-grau0');
        } else {
            row.classList.remove('pericia-row-grau0');
        }
    });

    // Durante a hidratação os totais da tabela acompanham os atributos restaurados,
    // mas PV/defesa/inércia ficam como foram salvos.
    if (isHydrating() || somenteTabela) {
        atualizarContadorProficiencia();
        return;
    }
    atualizarInertidao();
    atualizarContadorProficiencia();
    calcStats();
    if (afterSkillsUpdate) afterSkillsUpdate();
}

function grauSemVinculo(pericia) {
    return Math.max(0, Math.min(5, (pericia.proficiencia || 0) + getGrauExtra(pericia.nome)));
}

/** Multi Alcance usa o maior grau já obtido nos dois tipos de ataque, sem cobrar pontos duas vezes. */
export function grauEfetivo(pericia) {
    const par = parDoMultiAlcance(pericia);
    return par ? Math.max(grauSemVinculo(pericia), grauSemVinculo(par)) : grauSemVinculo(pericia);
}

export function getGrauPericia(nome) {
    const pericia = periciasEstado.find(p => p.nome === nome);
    return pericia ? grauEfetivo(pericia) : 0;
}

/** Marca ao lado do campo de bônus: o que vem do log, separado do que o jogador digitou. */
function atualizarChipAuto(td, bonus, grau, vantagem = 0, avisos = [], origens = []) {
    let chip = td.querySelector('.pericia-auto');
    if (!bonus && !grau && !vantagem && !avisos.length) { chip?.remove(); return; }
    if (!chip) {
        chip = document.createElement('span');
        chip.className = 'pericia-auto';
        chip.style.cssText = 'margin-left:6px;font-size:11px;opacity:.75;white-space:nowrap;';
        td.appendChild(chip);
    }
    const partes = [];
    if (bonus) partes.push(`${bonus > 0 ? '+' : ''}${bonus}`);
    if (grau) partes.push(`grau ${grau > 0 ? '+' : ''}${grau}`);
    if (vantagem) partes.push(vantagem > 0 ? 'vantagem' : 'desvantagem');
    chip.textContent = partes.join(' · ');
    if (avisos.length) {
        // texto curto embaixo do bônus: não empurra a coluna
        const linha = document.createElement('span');
        linha.className = 'pericia-aviso';
        linha.style.display = 'block';
        linha.textContent = avisos.join(' · ');
        chip.append(linha);
    }
    chip.title = `Automático: ${origens.join(', ') || 'aviso de um poder ou condição'}`;
}

export function getTotalPericia(nomePericia, attrOverride = null) {
    const pericia = periciasEstado.find(p => p.nome.toLowerCase() === nomePericia.trim().toLowerCase());
    if (!pericia) return '';

    const attr = attrOverride || pericia.attr;
    const wrap = getRadarAttrWrap(attr);
    if (!wrap) return '0';
    const baseAttrInput = wrap.querySelector('.attr-input');
    const modAttrInput = wrap.querySelector('.mod-input');
    const baseAttr = baseAttrInput ? parseInt(baseAttrInput.value, 10) || 0 : 0;
    const modAttr = modAttrInput ? parseInt(modAttrInput.value, 10) || 0 : 0;
    const baseTotal = baseAttr + modAttr + getBonusAtributo(attr);

    let bonusNum = 0;
    if (pericia.bonus) {
        const match = pericia.bonus.trim().match(/^[-+]?\d+/);
        if (match) bonusNum = parseInt(match[0], 10);
    }
    const soma = bonusNum + getBonusPericia(pericia.nome, pericia.attr) + baseTotal;
    const diceMap = { 0:'', 1:'1d4', 2:'1d6', 3:'1d8', 4:'1d10', 5:'1d12' };
    const dice = diceMap[grauEfetivo(pericia)] || '';

    if (dice) {
        if (soma !== 0) return dice + (soma >= 0 ? '+' : '') + soma;
        else return dice;
    } else {
        return (soma >= 0 ? '+' : '') + soma;
    }
}

export function getSkillsState() {
    return periciasEstado.map(p => ({ idx: p.idx, proficiencia: p.proficiencia, bonus: p.bonus }));
}

export function setSkillsState(data) {
    if (!Array.isArray(data)) return;
    data.forEach(s => {
        const p = periciasEstado.find(x => x.idx === s.idx);
        if (p) {
            p.proficiencia = s.proficiencia || 0;
            p.bonus = s.bonus || '';
        }
    });
    renderizarTabelaPericias();
    if (autoCalcEnabled) atualizarPericias(true);
}

function ligarArrasteCardsPericias(container) {
    ligarArrasteCards(container, {
        card: '.pericia-card',
        alca: '.pericia-card-alca',
        criarSombra: (card) => {
            const sombra = document.createElement('div');
            sombra.className = 'pericia-card-sombra';
            sombra.dataset.attr = card.dataset.attr;
            return sombra;
        },
        aoMudar: () => {
            ordemCards = [...container.querySelectorAll(':scope > .pericia-card')].map(c => c.dataset.attr);
            // mesmo evento de um campo editado: dispara o autosave da ficha
            container.dispatchEvent(new Event('input', { bubbles: true }));
        },
    });
}

export function initSkills() {
    renderizarTabelaPericias();
    ligarArrasteCardsPericias(document.getElementById('pericias-cards'));
    const radarDiv = document.getElementById('secao-radar');
    if (radarDiv) {
        radarDiv.querySelectorAll('.attr-input, .mod-input, .level-input').forEach(input => {
            input.addEventListener('input', () => {
                if (autoCalcEnabled) atualizarPericias();
            });
        });
    }
    // Atualiza uma vez na inicialização
    if (autoCalcEnabled) atualizarPericias();
}
