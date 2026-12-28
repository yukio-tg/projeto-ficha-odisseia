// Vista de jogo no celular: espelha PV/PM, condições e ataques.
// Os nós usam data-mirror (não data-field) para ficar fora do serializeFields.

import { formatarDescricao } from '../core/descricao.js';

const MIRROR_FIELDS = ['pv-atual', 'pv-total', 'mana-atual', 'mana-total', 'fe-atual', 'fe-total'];

function fieldValue(field) {
    const el = document.querySelector(`[data-field="${field}"]`);
    if (!el || !('value' in el)) return '';
    return String(el.value ?? '').trim();
}

function syncMirrors() {
    MIRROR_FIELDS.forEach(field => {
        const value = fieldValue(field);
        document.querySelectorAll(`[data-mirror="${field}"]`).forEach(node => {
            if (node === document.activeElement) return; // não atropela quem está digitando
            node.value = value === '' ? '0' : value;
        });
    });
}

// Mostra na mesa só as barras que a aba Geral mostra (Monstro sem Vida, Fé só com divindade).
function syncVitals() {
    const vitals = document.querySelector('.play-vitals');
    if (!vitals) return;
    const aparece = (sel) => { const card = document.querySelector(sel); return !!card && card.style.display !== 'none'; };
    const pv = aparece('.vital-card-hp'), fe = aparece('.vital-card-fe');
    vitals.querySelector('.play-vital--hp').hidden = !pv;
    vitals.querySelector('.play-vital--fe').hidden = !fe;
    vitals.classList.toggle('sem-pv', !pv);
    vitals.classList.toggle('com-fe', fe);
}

// Copia os cards de atributo da aba Perícias, sem os ids.
function syncAttributes() {
    const src = document.querySelector('#tab-pericias .atributos-resumo');
    const row = document.querySelector('.play-atributos');
    if (!src || !row) return;
    const copy = src.cloneNode(true);
    copy.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
    row.replaceChildren(...copy.children);
}

function emptyItem(text) {
    const li = document.createElement('li');
    li.className = 'play-empty';
    li.textContent = text;
    return li;
}

function syncConditions() {
    const root = document.getElementById('play-condicoes');
    if (!root) return;
    const cards = document.querySelectorAll('#condicoes-container .combat-card--condicao');
    const items = [];
    cards.forEach(card => {
        const id = card.dataset.condicaoId;
        if (!id) return;
        const nome = fieldValue(`condicao-nome-${id}`);
        const qtd = fieldValue(`condicao-duracao-qtd-${id}`);
        const tipo = fieldValue(`condicao-duracao-tipo-${id}`);
        const desc = fieldValue(`condicao-desc-${id}`);
        if (!nome && !desc) return;

        const li = document.createElement('li');
        li.className = 'play-condition';

        const title = document.createElement('div');
        title.className = 'play-condition-name';
        title.textContent = nome || 'Condição';

        const meta = document.createElement('div');
        meta.className = 'play-condition-meta';
        if (tipo === 'indefinido') meta.textContent = 'Indefinido';
        else if (qtd || tipo) meta.textContent = [qtd, tipo].filter(Boolean).join(' ');

        li.append(title, meta);
        if (desc) {
            const note = document.createElement('div');
            note.className = 'play-condition-desc texto-formatado';
            note.innerHTML = formatarDescricao(desc);
            li.appendChild(note);
        }
        items.push(li);
    });
    root.replaceChildren(...(items.length ? items : [emptyItem('Nenhuma condição ativa.')]));
}

function syncAttacks() {
    const root = document.getElementById('play-ataques');
    if (!root) return;
    const cards = document.querySelectorAll('#ataques-container .combat-card--ataque');
    const items = [];
    cards.forEach(card => {
        const id = card.dataset.ataqueId;
        if (!id) return;
        const nome = fieldValue(`ataque-nome-${id}`);
        // O resumo de Combate já inclui os incrementos. Os campos guardam apenas a base.
        const acerto = card.querySelector('[data-summary="acerto"]')?.textContent;
        const dano = card.querySelector('[data-summary="dano"]')?.textContent;
        const tipo = fieldValue(`ataque-tipo-${id}`);

        const li = document.createElement('li');
        li.className = 'play-attack';

        const title = document.createElement('div');
        title.className = 'play-attack-name';
        title.textContent = nome || 'Ataque';

        const nums = document.createElement('div');
        nums.className = 'play-attack-nums';

        const hit = document.createElement('span');
        hit.className = 'play-attack-acerto';
        hit.textContent = acerto || '—';

        const dmg = document.createElement('span');
        dmg.className = 'play-attack-dano';
        dmg.textContent = dano || '—';

        nums.append(hit, dmg);
        li.append(title, nums);
        if (tipo) {
            const kind = document.createElement('div');
            kind.className = 'play-attack-tipo';
            kind.textContent = tipo;
            li.appendChild(kind);
        }
        items.push(li);
    });
    root.replaceChildren(...(items.length ? items : [emptyItem('Nenhum ataque na ficha.')]));
}

function refreshPlayView() {
    syncMirrors();
    syncVitals();
    syncAttributes();
    syncConditions();
    syncAttacks();
}

function watchSources() {
    let frame = 0;
    const schedule = () => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            refreshPlayView();
        });
    };

    const onField = (event) => {
        const field = event.target?.getAttribute?.('data-field');
        if (!field) return;
        if (field.startsWith('ataque-') || field.startsWith('condicao-') || MIRROR_FIELDS.includes(field)) {
            schedule();
        }
    };
    document.addEventListener('input', onField);
    document.addEventListener('change', onField);
    document.addEventListener('ficha:loaded', refreshPlayView);

    ['ataques-container', 'condicoes-container'].forEach(id => {
        const node = document.getElementById(id);
        if (!node) return;
        new MutationObserver(schedule).observe(node, { childList: true, subtree: true });
    });
    // Valores dos atributos e cards de Vida/Fé que o cálculo mostra ou esconde.
    const attrs = document.querySelector('#tab-pericias .atributos-resumo');
    if (attrs) new MutationObserver(schedule).observe(attrs, { childList: true, subtree: true, characterData: true });
    document.querySelectorAll('.vital-card-hp, .vital-card-fe').forEach(card =>
        new MutationObserver(schedule).observe(card, { attributes: true, attributeFilter: ['style'] }));
}

function disableCrestShortcut() {
    const crest = document.querySelector('.header-crest');
    if (!crest) return;
    crest.addEventListener('click', (event) => {
        if (!window.matchMedia('(max-width: 600px)').matches) return;
        event.preventDefault();
        event.stopImmediatePropagation();
    }, true);
}

// Botões rápidos: mexem no campo real da ficha e disparam os eventos que salvam e atualizam as barras.
// Digitar no número da mesa escreve no campo real da ficha.
function initFrameInputs() {
    document.querySelectorAll('.play-frame input[data-mirror]').forEach(node => {
        node.addEventListener('input', () => {
            const input = document.querySelector(`[data-field="${node.dataset.mirror}"]`);
            if (!input || node.value === '') return;
            input.value = node.value;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
        });
        node.addEventListener('focus', () => node.select());
        node.addEventListener('blur', syncMirrors);
        node.addEventListener('keydown', (event) => { if (event.key === 'Enter') node.blur(); });
    });
}

function initQuickSteps() {
    document.querySelectorAll('.play-steps').forEach(group => {
        group.addEventListener('click', (event) => {
            const btn = event.target.closest('[data-step]');
            const input = document.querySelector(`[data-field="${group.dataset.target}"]`);
            if (!btn || !input) return;
            const max = Number(document.querySelector(`[data-field="${group.dataset.target.replace('atual', 'total')}"]`)?.value) || 0;
            let next = (Number(input.value) || 0) + Number(btn.dataset.step);
            if (max > 0) next = Math.min(next, max);
            input.value = Math.max(next, Number(input.min) || -999);
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
        });
    });
}

export function initPlayView({ openTab }) {
    watchSources();
    initQuickSteps();
    initFrameInputs();
    disableCrestShortcut();
    document.getElementById('play-open-geral')?.addEventListener('click', () => openTab('geral'));
    document.getElementById('geral-open-mesa')?.addEventListener('click', () => openTab('mesa'));
    refreshPlayView();
    return { refresh: refreshPlayView };
}
