import { getBonusAtributo, getBonusMod, getEfeitoAtivo } from './incrementos.js';

export let radarInstance = null;

export function initRadar(containerId) {
    const rootStyles = getComputedStyle(document.documentElement);
    const theme = {
        gold: rootStyles.getPropertyValue('--gold1').trim() || '#c4892a',
        goldLight: rootStyles.getPropertyValue('--gold3').trim() || '#f5d878',
        goldDim: rootStyles.getPropertyValue('--gold0').trim() || '#8a5e10',
        crimson: rootStyles.getPropertyValue('--blood2').trim() || '#b52418',
        ink: rootStyles.getPropertyValue('--ink1').trim() || '#2a1e08',
        inkDim: rootStyles.getPropertyValue('--ink3').trim() || '#7a5c28',
        levelColor: rootStyles.getPropertyValue('--blood2').trim() || '#b52418',
        parchment: rootStyles.getPropertyValue('--p0').trim() || '#f7ecd4',
        parchmentDark: rootStyles.getPropertyValue('--p1').trim() || '#eedcb2',
    };
    radarInstance = RadarRPG.create(document.getElementById(containerId), {
        theme: theme,
        level: 1,
        values: [0, 0, 0, 0, 0, 0],
    });
    // O tema salvo já está aplicado em hsl()/hex; o radar só desenha com hex, então converte já na criação.
    radarInstance.updateTheme();
    // Independe do callback do theme.js: relê as cores quando o tema muda e de novo no quadro seguinte,
    // já com o estilo recalculado (troca claro/escuro deixava o radar com as cores antigas).
    document.addEventListener('ficha:tema-mudou', () => {
        updateRadarTheme();
        requestAnimationFrame(updateRadarTheme);
    });
    return radarInstance;
}

export function getNivel() {
    const levelInput = document.querySelector('#secao-radar .level-input');
    return levelInput ? parseInt(levelInput.value, 10) || 1 : 1;
}

/** Nível para o que a evolução de Classe libera: um à frente com Evolução Consagrada. PV, PM e o resto usam getNivel. */
export function getNivelEvolucao() {
    return Math.min(20, getNivel() + (getEfeitoAtivo('evolucao:adiantada') ? 1 : 0));
}

export function getAtributoBase(attr) {
    const wrap = getRadarAttrWrap(attr);
    if (!wrap) return 0;
    const input = wrap.querySelector('.attr-input');
    return input ? parseInt(input.value, 10) || 0 : 0;
}

export function setAtributoBase(attr, valor) {
    const wrap = getRadarAttrWrap(attr);
    if (!wrap) return;
    const input = wrap.querySelector('.attr-input');
    if (input) {
        input.value = valor;
        input.dispatchEvent(new Event('input', { bubbles: true }));
    }
}

export function getRadarAttrWrap(attr) {
    const wraps = document.querySelectorAll('#secao-radar .attr-wrap');
    for (const wrap of wraps) {
        const label = wrap.querySelector('.attr-label');
        if (label && label.textContent.trim() === attr) return wrap;
    }
    return null;
}

/**
 * Atualiza as cores do radar lendo as variáveis CSS atuais.
 * Deve ser chamado sempre que o tema da ficha for alterado.
 */
export function updateRadarTheme() {
    if (!radarInstance) return;
    radarInstance.updateTheme();
}

/**
 * Ajusta o maxPoints do radarInstance em `delta` unidades.
 * Usado para refletir bônus de herança (Aprendizado da Vida) no contador.
 */
export function adjustRadarMaxPoints(delta) {
    if (!radarInstance) return;
    radarInstance.maxPoints = Math.max(0, radarInstance.maxPoints + delta);
    radarInstance.updateTotal();
}

/** Teto absoluto de pontos de atributo (livro + herança + incrementos). */
export function setRadarMaxPoints(total) {
    if (!radarInstance) return;
    radarInstance.maxPoints = Math.max(0, Math.floor(Number(total) || 0));
    radarInstance.updateTotal();
}

/**
 * Copia nível e atributos já escritos nos inputs para o modelo do radar
 * e redesenha, sem disparar input/change (isso recalcularia a ficha).
 * maxPointsBonus preserva o teto do Aprendizado de Vida já salvo.
 */
export function adoptRadarInputs({ maxPointsBonus = 0 } = {}) {
    if (!radarInstance) return;
    const level = getNivel();
    radarInstance.levelVal = level;
    radarInstance.maxPoints = 10 + level + (Number(maxPointsBonus) || 0);
    radarInstance.attrs.forEach((attr, i) => {
        const wrap = getRadarAttrWrap(attr.abbr);
        if (!wrap) return;
        const raw = wrap.querySelector('.attr-input')?.value;
        const n = parseInt(raw, 10);
        if (!Number.isNaN(n)) radarInstance.values[i] = n;
        const mod = wrap.querySelector('.mod-input')?.value;
        if (mod != null) radarInstance.modValues[i] = mod;
    });
    radarInstance.draw();
    radarInstance.updateTotal();
    radarInstance.updateHexGlow();
    radarInstance.updateLegendTiers();
}

/** Texto do MOD com `delta` somado ao número da frente; o que vem depois do número fica. */
export function somarNoTextoMod(texto, delta, manterZero = false) {
    const t = String(texto ?? '').trim();
    const num = t.match(/^[-+]?\d+/)?.[0] || '';
    const n = (parseInt(num, 10) || 0) + delta;
    const resto = t.slice(num.length);
    return n || manterZero ? `${n < 0 ? '' : '+'}${n}${resto}` : resto;
}

/**
 * O campo MOD mostra o que o jogador digitou somado às linhas `mod:` do log.
 * `data-mod-auto` guarda quanto já foi somado, para trocar só a diferença.
 */
export function sincronizarModsAuto() {
    document.querySelectorAll('#secao-radar .attr-wrap').forEach(wrap => {
        const input = wrap.querySelector('.mod-input');
        const attr = wrap.querySelector('.attr-label')?.textContent.trim();
        if (!input || !attr) return;
        const aplicado = Number(input.dataset.modAuto) || 0;
        const novo = getBonusMod(attr);
        if (novo === aplicado) return;
        input.value = somarNoTextoMod(input.value, novo - aplicado, novo !== 0);
        if (novo) input.dataset.modAuto = novo; else delete input.dataset.modAuto;
        input.title = novo ? `Modificador (inclui ${novo > 0 ? '+' : ''}${novo} automático, veja Incrementos)` : 'Modificador (livre)';
    });
}

/** O radar mostra o atributo já com as linhas `atributo:` do log; os pontos gastos seguem sendo os digitados. */
export function sincronizarBonusAtributos() {
    radarInstance?.setBonus(radarInstance.attrs.map(a => getBonusAtributo(a.abbr)));
}

/** MOD só com a parte do jogador: é o que vai para o save. */
export function getModDigitado(input) {
    const auto = Number(input?.dataset.modAuto) || 0;
    return auto ? somarNoTextoMod(input.value, -auto) : input?.value;
}

/** Base digitada mais o bônus automático do log. Usado nos status (PV, PM, Defesa...): o MOD vale só nos testes. */
export function getAtributoComBonus(attr) {
    return getAtributoBase(attr) + getBonusAtributo(attr);
}

/** Troca as siglas de uma rolagem pelo valor do atributo: "1d6+FOR" vira "1d6+3". */
export function resolverAtributos(rolagem) {
    return String(rolagem || '').replace(/([+-])(FOR|DES|CON|INT|SAB|CAR)\b/gi, (_, sinal, attr) => {
        const valor = getAtributoComBonus(attr.toUpperCase()) * (sinal === '-' ? -1 : 1);
        return valor ? `${valor > 0 ? '+' : ''}${valor}` : '';
    });
}
