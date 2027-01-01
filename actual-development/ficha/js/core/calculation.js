import { getNivel, getNivelEvolucao, getAtributoComBonus } from './radar-service.js';
import { autoCalcEnabled, isHydrating, isExplicitRecalc, isScopedRecalc, isModoRegras, podeSobrescrever } from './state.js';
import { refreshAllBars } from '../ui/vitals.js';
import { aplicarIncremento, getEfeitoAtivo, getIncrementos, incrementar, somarIncrementos, getTroca, CAMPOS_DE_TROCA } from './incrementos.js';
import { getGrauPericia } from '../ui/skills.js';

export const INERTIDAO_TAMANHO = {
    'tam-minusculo': 0,
    'tam-pequeno': 4,
    'tam-medio': 7,
    'tam-grande': 10,
    'tam-enorme': 13,
    'tam-colossal': 17
};

export function sincronizarTamanhoPassivo() {
    const campo = document.querySelector('[data-field="tamanho"]');
    if (!campo) return;
    if (getEfeitoAtivo('tamanho:grande')) {
        campo.dataset.tamanhoBase ??= campo.value;
        campo.value = 'tam-grande';
        campo.title = 'Grande por um poder da ficha (Fisiculturismo ou Parede de Carne). Desative o efeito para voltar ao tamanho escolhido.';
    } else if (campo.dataset.tamanhoBase !== undefined) {
        campo.value = campo.dataset.tamanhoBase;
        delete campo.dataset.tamanhoBase;
        campo.removeAttribute('title');
    }
}

function calculoPodeEscrever() {
    if (isHydrating()) return false;
    return autoCalcEnabled || isExplicitRecalc();
}

export function atualizarAvisoFormulaClasse() {
    const input = document.querySelector('[data-field="classe-nome"]');
    if (!input) return;
    const nome = input.value.trim().toLowerCase();
    const semFormula = !!nome && !Object.prototype.hasOwnProperty.call(FORMULAS, nome);
    const mostrar = semFormula && (isModoRegras() || isExplicitRecalc());
    let note = document.getElementById('classe-sem-formula');
    if (!mostrar) {
        note?.remove();
        return;
    }
    if (!note) {
        note = document.createElement('p');
        note.id = 'classe-sem-formula';
        note.style.cssText = 'margin:4px 0 0;font-size:11px;line-height:1.3;color:var(--blood2,#8a2a2a);';
        input.insertAdjacentElement('afterend', note);
    }
    note.textContent = 'Esta classe não tem fórmula.';
}

export function atualizarInertidao() {
    if (!calculoPodeEscrever()) return;
    if (!podeSobrescrever('inertidao-base')) return;
    const nivel = getNivel();
    const tamanho = document.querySelector('[data-field="tamanho"]')?.value || 'tam-medio';
    const bonus = INERTIDAO_TAMANHO[tamanho] ?? 7;
    const input = document.querySelector('[data-field="inertidao-base"]');
    if (input) input.value = nivel + bonus;
}

export function atualizarDtSab() {
    if (!calculoPodeEscrever()) return;
    if (!podeSobrescrever('dt-sab')) return;
    const nivel = getNivel();
    const sab = getAtributoComBonus('SAB');
    const valor = incrementar('dt', 10 + Math.floor(nivel / 2) + sab);
    const input = document.querySelector('[data-field="dt-sab"]');
    if (!input || Number(input.value) === valor) return;
    input.value = valor;
    input.dispatchEvent(new Event('input', { bubbles: true })); // as magias mostram a DT delas a partir desta
}

const FORMULAS = {
    'coração': { pv: { base: 23, per: 4 }, pm: { base: 2, per: 1 }, pt: { base: 2, per: 1 }, inv: (f) => 7 + f, la: (s) => s, laPer: 0 },
    'arcanista': { pv: { base: 13, per: 2 }, pm: { base: 8, per: 3 }, pt: { base: 6, per: 3 }, inv: (f) => 2 + f, la: (s) => 3 + s, laPer: (s) => 2 + (s / 2) },
    'certeiro': { pv: { base: 13, per: 2 }, pm: { base: 5, per: 2 }, pt: { base: 6, per: 3 }, inv: (f) => 2 + f, la: (s) => s, laPer: (s) => s / 2 },
    'terrível': { pv: { base: 18, per: 3 }, pm: { base: 5, per: 2 }, pt: { base: 4, per: 2 }, inv: (f) => 5 + f, la: (s) => s, laPer: (s) => s / 2 },
    'feromântico': { pv: { base: 18, per: 3 }, pm: { base: 8, per: 3 }, pt: { base: 4, per: 2 }, inv: (f) => 5 + f, la: (s) => 3 + s, laPer: (s) => 1 + (s / 2) },
    'teurgista': { pv: { base: 13, per: 2 }, pm: { base: 8, per: 3 }, pt: { base: 4, per: 2 }, inv: (f) => 2 + f, la: (s) => 3 + s, laPer: (s) => 1 + (s / 2) },
    'engenhoso': { pv: { base: 13, per: 2 }, pm: { base: 5, per: 2 }, pt: { base: 6, per: 3 }, inv: (f) => 7 + f, la: (s) => s, laPer: (s) => s / 2 },
    'treinador': { pv: { base: 13, per: 2 }, pm: { base: 5, per: 2 }, pt: { base: 6, per: 3 }, inv: (f) => 5 + f, la: (s) => s, laPer: (s) => s / 2 }
};

export const calculatedLimits = { pt: 0, inv: 0, la: 0 };

function getClasseNormalizada() {
    const input = document.querySelector('[data-field="classe-nome"]');
    return input ? input.value.trim().toLowerCase() : '';
}

// ========== FUNÇÃO ATUALIZAR VITAL MODIFICADA ==========
// skipAtualUpdate: quando true, não sobrescreve o campo "atual"
function atualizarVital(prefix, maxVal, skipAtualUpdate = false) {
    const atualInput = document.querySelector(`[data-field="${prefix}-atual"]`);
    const maxInput = document.querySelector(`[data-field="${prefix}-total"]`);
    if (!atualInput || !maxInput) return;
    const oldMax = parseInt(maxInput.value) || 0;
    const oldAtual = parseInt(atualInput.value) || 0;

    const totalManual = !podeSobrescrever(`${prefix}-total`);
    const atualManual = !podeSobrescrever(`${prefix}-atual`);

    // Effective max: use manually-set value if overridden, otherwise the computed one
    const effectiveMax = totalManual ? oldMax : maxVal;

    if (!atualManual) {
        if (!skipAtualUpdate) {
            // Comportamento original: se estava cheio ou zerado, atualiza para o novo máximo
            if (oldAtual === oldMax) {
                atualInput.value = effectiveMax;
            } else if (isScopedRecalc() && oldMax > 0) {
                // Preserva o dano inclusive abaixo de zero, para a troca ser reversível.
                atualInput.value = effectiveMax - Math.max(0, oldMax - oldAtual);
            } else if (oldAtual > effectiveMax) {
                atualInput.value = effectiveMax;
            }
        } else {
            // Para PT: só assegura que atual não seja negativo e não ultrapasse novo máximo
            if (oldAtual > effectiveMax) atualInput.value = effectiveMax;
            if (oldAtual < 0) atualInput.value = 0;
        }
    }

    if (!totalManual) {
        maxInput.value = maxVal;
    }
}

// ---------- Controle de classe de overflow do PT ----------
function verificarPtOverflow() {
    const container = document.querySelector('.total-pt');
    if (!container) return;
    const atualInput = document.querySelector('[data-field="pt-atual"]');
    const totalInput = document.querySelector('[data-field="pt-total"]');
    if (!atualInput || !totalInput) return;
    const atual = parseInt(atualInput.value) || 0;
    const total = parseInt(totalInput.value) || 0;
    if (atual > total) {
        container.classList.add('pt-over-limit');
    } else {
        container.classList.remove('pt-over-limit');
    }
}

// Configura observadores para mudanças nos campos de PT
function bindPtOverflowWatcher() {
    const atualInput = document.querySelector('[data-field="pt-atual"]');
    const totalInput = document.querySelector('[data-field="pt-total"]');
    if (atualInput) {
        atualInput.addEventListener('input', verificarPtOverflow);
        // Para caso o valor seja alterado programaticamente, disparar manualmente
        const observer = new MutationObserver(() => verificarPtOverflow());
        observer.observe(atualInput, { attributes: true, attributeFilter: ['value'] });
    }
    if (totalInput) {
        totalInput.addEventListener('input', verificarPtOverflow);
        const observer = new MutationObserver(() => verificarPtOverflow());
        observer.observe(totalInput, { attributes: true, attributeFilter: ['value'] });
    }
    verificarPtOverflow(); // executa uma vez no início
}

// ========== FUNÇÕES DE VISIBILIDADE ==========
export function updateVisibilityByLevel() {
    const nivel = getNivelEvolucao();
    const ramoFieldset = document.querySelector('fieldset:has([data-field="ramo-nome"])');
    const indivFieldset = document.querySelector('fieldset:has([data-field="individualidade-nome"])');
    if (ramoFieldset) ramoFieldset.style.display = nivel >= 2 ? '' : 'none';
    if (indivFieldset) indivFieldset.style.display = nivel >= 3 ? '' : 'none';
}

export function updateFeVisibility() {
    const alinhamento = document.querySelector('[data-field="alinhamento-nome"]')?.value.trim().toLowerCase() || 'nenhum';
    const feCard = document.querySelector('.vital-card-fe');
    if (!feCard) return;
    if (alinhamento === 'nenhum') {
        feCard.style.display = 'none';
    } else {
        feCard.style.display = '';
    }
    calcStats();
}

// ========== CÁLCULO PRINCIPAL ==========

function invBaseDaClasse(classe, forca) {
    if (classe === 'coração' || classe === 'engenhoso') return 7 + forca;
    if (classe === 'terrível' || classe === 'teurgista' || classe === 'feromântico') return 5 + forca;
    if (classe === 'treinador' || classe === 'arcanista' || classe === 'certeiro') return 2 + forca;
    // fallback (caso classe não reconhecida) – usa o antigo ou 5+FOR
    return 5 + forca;
}

/**
 * Vitais do livro para a classe atual, sem escrever na ficha.
 * `base` é o valor antes da camada de incrementos de cada campo; `final`, depois.
 * No Monstro, a base do PM já leva o PV com os incrementos de PV.
 * Sem fórmula para a classe, devolve null.
 */
export function calcularVitais() {
    const classe = getClasseNormalizada();
    const formulas = FORMULAS[classe];
    if (!formulas) return null;

    const nivel = getNivel();
    // O MOD vale só nos testes: não entra em nenhum status.
    const con = getAtributoComBonus(getEfeitoAtivo('formula-pv:SAB') ? 'SAB' : 'CON');
    const car = getAtributoComBonus('CAR');
    const int = getAtributoComBonus('INT');
    const sab = getAtributoComBonus('SAB');
    const forca = getAtributoComBonus('FOR');

    const base = {};
    const final = {};

    base.pv = Math.floor(formulas.pv.base + con + nivel * (formulas.pv.per + con / 2));
    const pmBase = Math.floor(formulas.pm.base + car + nivel * (formulas.pm.per + car / 2));
    base.pt = Math.floor(formulas.pt.base + int + nivel * (formulas.pt.per + int / 2));

    if (typeof formulas.la === 'function') {
        const baseLa = formulas.la(sab, nivel);
        const perLa = typeof formulas.laPer === 'function' ? formulas.laPer(sab, nivel) : (formulas.laPer || 0);
        base.la = Math.floor(baseLa + nivel * perLa);
    } else {
        base.la = Math.floor(formulas.la + nivel * (formulas.laPer || 0));
    }
    const laSemRequintes = incrementar('la', base.la);
    if (getEfeitoAtivo('la-pericia:Magia')) base.la += getGrauPericia('Magia');
    base.inv = invBaseDaClasse(classe, getEfeitoAtivo('formula-inv:SAB') ? sab : forca);

    // Incrementos do modo Livre: camada sobre a base do livro, campo a campo.
    final.pv = incrementar('pv', base.pv);
    final.pt = incrementar('pt', base.pt);
    final.la = incrementar('la', base.la);
    final.inv = incrementar('inv', base.inv);

    const alinhamento = document.querySelector('[data-field="alinhamento-nome"]')?.value.trim().toLowerCase() || 'nenhum';
    const feAtivo = alinhamento !== 'nenhum';
    const isMonstro = document.querySelector('[data-field="monstro"]')?.checked ?? false;

    let feLivro;
    if (isMonstro) {
        // Novo PM = PV do livro + floor(pmBase / 2), menos a Fé se ela estiver ativa.
        // O PM é a vida do Monstro: os incrementos de PV entram aqui, e a % (Malformado) pega o PM inteiro.
        const metadePm = Math.floor(pmBase / 2);
        feLivro = feAtivo ? pmBase - metadePm : 0;
        const vida = somarIncrementos(getIncrementos(), 'pv');
        base.pm = aplicarIncremento(base.pv + metadePm - feLivro, vida.flat, vida.pct);
    } else if (feAtivo) {
        base.pm = Math.floor(pmBase / 2);
        feLivro = pmBase - base.pm;
    } else {
        base.pm = pmBase;
        feLivro = 0;
    }
    final.pm = incrementar('pm', base.pm);

    if (feAtivo) {
        base.fe = feLivro;
        final.fe = incrementar('fe', feLivro);
    } else {
        base.fe = null;
        final.fe = 0;
    }

    const laExtraArcanismo = Math.max(0, final.la - laSemRequintes);

    // Troca 1 por 1 (Fé Saudável, Ecleticidade, Arcabouço): depois das porcentagens, para nenhum ponto se perder.
    // `antesDaTroca` é o que há para trocar; Fé null = sem deusa.
    const antesDaTroca = { ...final, fe: feAtivo ? final.fe : null };
    CAMPOS_DE_TROCA.forEach(campo => {
        const pontos = getTroca(campo);
        if (pontos && antesDaTroca[campo] !== null) final[campo] = Math.max(0, final[campo] + pontos);
    });

    return { base, final, antesDaTroca, feAtivo, isMonstro, laExtraArcanismo };
}

export function calcStats() {
    if (!calculoPodeEscrever()) return;
    atualizarAvisoFormulaClasse();
    const vitais = calcularVitais();
    // Sem fórmula: não sobrescreve PV/PM/etc. O aviso acima diz que não calculou.
    if (!vitais) return;
    const { final, feAtivo, isMonstro } = vitais;
    const ptMax = final.pt;
    const laMax = final.la;
    const invMax = final.inv;
    const pvMax = final.pv;
    const pmMax = final.pm;
    const feMax = final.fe;

    // Atualiza o campo total na interface e dispara evento
    const invTotalInput = document.querySelector('[data-field="inv-total"]');
    if (invTotalInput && podeSobrescrever('inv-total')) {
        invTotalInput.value = invMax;
        invTotalInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    // Exporta o limite para outros módulos (ex: inventory.js) — sempre atualiza o limite interno
    calculatedLimits.inv = invMax;

    const feCard = document.querySelector('.vital-card-fe');
    if (feCard) feCard.style.display = feAtivo ? '' : 'none';

    const pvCard = document.querySelector('.vital-card-hp');
    if (pvCard) pvCard.style.display = isMonstro ? 'none' : '';

    // No Monstro o PV fica nos campos (ocultos) para preservar o valor
    atualizarVital('pv', pvMax);
    atualizarVital('mana', pmMax);

    // ===== TRATAMENTO ESPECIAL PARA PT =====
    // Só atualiza o total e garante que o atual não ultrapasse o novo máximo
    // mas NÃO sobrescreve o atual com o máximo (o atual é controlado pelos cards de poder)
    const ptTotalInput = document.querySelector('[data-field="pt-total"]');
    if (ptTotalInput && podeSobrescrever('pt-total')) {
        ptTotalInput.value = ptMax;
    }
    calculatedLimits.pt = ptMax;
    calculatedLimits.inv = invMax;
    calculatedLimits.la = laMax;

    // ===== TRATAMENTO ESPECIAL PARA LA =====
    const laTotalInput = document.querySelector('[data-field="la-total"]');
    if (laTotalInput && podeSobrescrever('la-total')) {
        laTotalInput.value = laMax;
        // Dispara evento 'input' para que o watcher de magias.js reaja ao novo total
        laTotalInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    // O LA já gasto pertence aos cartões de magia e continua visível quando passa do máximo.

    // Fé (se ativo)
    if (feAtivo) {
        const feAtualInput = document.querySelector('[data-field="fe-atual"]');
        const feMaxInput = document.querySelector('[data-field="fe-total"]');
        if (feMaxInput) {
            const oldMax = parseInt(feMaxInput.value) || 0;
            const oldAtual = feAtualInput ? parseInt(feAtualInput.value) || 0 : 0;
            if (podeSobrescrever('fe-atual') && feAtualInput) {
                if (oldAtual === oldMax || oldMax === 0) {
                    feAtualInput.value = feMax;
                } else if (oldAtual > feMax) {
                    feAtualInput.value = feMax;
                }
            }
            if (podeSobrescrever('fe-total')) feMaxInput.value = feMax;
        }
    } else {
        const feMaxInput = document.querySelector('[data-field="fe-total"]');
        if (feMaxInput && podeSobrescrever('fe-total')) feMaxInput.value = 0;
    }

    // Reaplica classe de overflow (caso pt-total tenha mudado)
    verificarPtOverflow();
    refreshAllBars();
    document.dispatchEvent(new Event('vitais:recalculados'));

    // DT SAB
    atualizarDtSab();
}

// ========== INICIALIZAÇÃO ==========
// Chame esta função após o DOM estar pronto (ex: no final do arquivo ou via event listener)
export function initPtOverflowControl() {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bindPtOverflowWatcher);
    } else {
        bindPtOverflowWatcher();
    }
}

// Inicializa automaticamente
initPtOverflowControl();
