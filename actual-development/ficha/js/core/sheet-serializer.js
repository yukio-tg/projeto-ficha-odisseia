// core/sheet-serializer.js
// Coleta todo o estado da ficha em um objeto plano e restaura a partir dele.

import {
    herancaAttrBonusAplicado,
    getBonusAprendizadoFlag,
    getCaixasAntes,
    setCaixasAntes,
    setBonusAprendizadoRestaurado,
    notarHerancaDinheiroRestaurada,
} from './heranca-logic.js';
import { getSkillsState, setSkillsState, getOrdemCardsPericias, setOrdemCardsPericias } from '../ui/skills.js';
import { getPowersState, setPowersState, getPoderesCatalogo, ORIGENS } from '../ui/powers.js';
import { migrarHabilidades } from './migracao-habilidades.js'; // MIGRAÇÃO HABILIDADES: remover a partir de 15/01/2027
import { getCoresCriadas, setCoresCriadas } from '../ui/cores-cartao.js';
import { getMagiasState, setMagiasState } from '../ui/magias.js';
import { getCombatState, setCombatState, restaurarCasosEspeciais } from '../ui/combat.js';
import { getInventarioState, setInventarioState, getQuadros, syncMirroredFields } from '../ui/inventory.js';
import { getItemEffectsState, setItemEffectsState } from './item-effects.js';
import { getAnotacoesState, setAnotacoesState, adoptLegacyNotes } from '../ui/anotacoes.js';
import { getBestasState, setBestasState } from '../ui/besta.js';
import { getRadarAttrWrap, getModDigitado, sincronizarModsAuto, sincronizarBonusAtributos, adoptRadarInputs, setRadarMaxPoints, getNivel } from './radar-service.js';
import { getIncrementos, setIncrementos, migrarIncrementosLegados, incrementar } from './incrementos.js';
import { refreshAllBars } from '../ui/vitals.js';
import { sincronizarTamanhoPassivo } from './calculation.js';
import {
    manualOverrides,
    autoCalcEnabled,
    sheetMode,
    restoreSheetMode,
    setSheetMode,
    isModoLivre,
    MODO_LIVRE,
    beginHydration,
    endHydration,
    isHydrating,
    noteSheetRestored,
    setStableSnapshot,
    getStableSnapshot,
} from './state.js';
import { syncModoUi } from '../ui/header.js';
import { serializarCartoes, restaurarCartoes } from './card-state.js';
import { serializarAlturasTexto, restaurarAlturasTexto } from './alturas-texto.js';
import { getGeralLayoutState, setGeralLayoutState } from '../ui/retrato-estado.js';

const ATTRS = ['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'];

// ─── Campos simples (data-field) ─────────────────────────────────────────────

function serializeFields() {
    const fields = {};
    document.querySelectorAll('input[data-field], select[data-field], textarea[data-field]').forEach(el => {
        const key = el.dataset.field;
        if (!key) return;
        if (el.type === 'checkbox') {
            fields[key] = el.checked;
        } else {
            fields[key] = key === 'tamanho' ? el.dataset.tamanhoBase ?? el.value : el.value;
        }
    });
    return fields;
}

function deserializeFields(fields) {
    if (!fields) return;
    restaurarCasosEspeciais(fields);
    Object.entries(fields).forEach(([key, val]) => {
        document.querySelectorAll(`[data-field="${key}"]`).forEach(el => {
            if (el.type === 'checkbox') {
                el.checked = !!val;
            } else {
                if (key === 'tamanho' && el.dataset.tamanhoBase !== undefined) {
                    delete el.dataset.tamanhoBase;
                    el.removeAttribute('title');
                }
                el.value = val ?? '';
            }
        });
    });
    // A bolsa mostra dinheiro, hierarquia e carga, que acabam de ser preenchidos sem evento.
    syncMirroredFields();
}

// ─── Radar (nível + atributos) ───────────────────────────────────────────────

function serializeRadar() {
    const radarDiv = document.getElementById('secao-radar');
    if (!radarDiv) return {};
    const levelInput = radarDiv.querySelector('.level-input');
    const radar = { level: levelInput ? levelInput.value : '1', attrs: {}, mods: {} };
    ATTRS.forEach(attr => {
        const wrap = getRadarAttrWrap(attr);
        if (!wrap) return;
        radar.attrs[attr] = wrap.querySelector('.attr-input')?.value ?? '0';
        radar.mods[attr] = getModDigitado(wrap.querySelector('.mod-input')) ?? '+0';
    });
    return radar;
}

function deserializeRadar(radar) {
    if (!radar) return;
    const radarDiv = document.getElementById('secao-radar');
    if (!radarDiv) return;
    const levelInput = radarDiv.querySelector('.level-input');
    if (levelInput && radar.level !== undefined) levelInput.value = radar.level;
    ATTRS.forEach(attr => {
        const wrap = getRadarAttrWrap(attr);
        if (!wrap) return;
        const attrInput = wrap.querySelector('.attr-input');
        const modInput = wrap.querySelector('.mod-input');
        if (attrInput && radar.attrs?.[attr] !== undefined) attrInput.value = radar.attrs[attr];
        if (modInput && radar.mods?.[attr] !== undefined) {
            modInput.value = radar.mods[attr];
            delete modInput.dataset.modAuto;
        }
    });
    sincronizarModsAuto();
    sincronizarBonusAtributos();
    // Não dispara input/change: isso reexecuta o autocalc e reescreve o save.
    // O modelo interno do radar é alinhado aos inputs, com o teto de herança já restaurado.
    const bonusTeto = Object.values(herancaAttrBonusAplicado).reduce((a, b) => a + (Number(b) || 0), 0);
    try {
        adoptRadarInputs({ maxPointsBonus: bonusTeto });
        setRadarMaxPoints(Math.max(0, incrementar('attr', 10 + getNivel() + bonusTeto)));
    } catch (e) {
        console.warn('[Serializer] Não foi possível alinhar o radar sem recalcular:', e);
    }
}

// ─── Base values para campos modificados por armadura ────────────────────────
// rd e deslocamento armazenam um dataset.baseValue em memória (o valor antes do
// bônus de proteção). Sem persistência, a cada reload o bônus é aplicado sobre
// si mesmo, causando drift. Serializamos e restauramos esses valores.

const PROT_BASE_FIELDS = ['rd', 'deslocamento'];

function serializeProtectionBases() {
    const bases = {};
    PROT_BASE_FIELDS.forEach(field => {
        const el = document.querySelector(`[data-field="${field}"]`);
        if (el?.dataset.baseValue != null && el.dataset.baseValue !== '') {
            bases[field] = el.dataset.baseValue;
        }
    });
    return Object.keys(bases).length ? bases : null;
}

function deserializeProtectionBases(bases) {
    if (!bases) return;
    PROT_BASE_FIELDS.forEach(field => {
        if (bases[field] != null) {
            const el = document.querySelector(`[data-field="${field}"]`);
            if (el) el.dataset.baseValue = String(bases[field]);
        }
    });
}

// ─── API pública ─────────────────────────────────────────────────────────────

function clonePlain(data) {
    try {
        return JSON.parse(JSON.stringify(data));
    } catch (e) {
        console.warn('[Serializer] Snapshot não clonável, usando a referência original.', e);
        return data;
    }
}

// MIGRAÇÃO HABILIDADES: remover a partir de 15/01/2027 (ver migracao-habilidades.js)
let habilidadesMigradas = true;

export function serializeSheet() {
    // Durante a restauração o DOM ainda está sendo escrito. A cópia carregada
    // é a fonte da verdade — fotografar agora gravaria um meio-cálculo.
    if (isHydrating() && getStableSnapshot()) {
        return clonePlain(getStableSnapshot());
    }
    const snap = {
        fields: serializeFields(),
        radar: serializeRadar(),
        pericias: getSkillsState(),
        periciasOrdem: getOrdemCardsPericias(),
        poderes: getPowersState(),
        habilidadesMigradas, // MIGRAÇÃO HABILIDADES: remover a partir de 15/01/2027
        coresCriadas: getCoresCriadas(),
        magias: getMagiasState(),
        combate: getCombatState(),
        inventario: getInventarioState(),
        inventarioQuadros: getQuadros(),
        itemEffects: getItemEffectsState(),
        anotacoes: getAnotacoesState(),
        bestas: getBestasState(),
        manualOverrides: Array.from(manualOverrides),
        protectionBases: serializeProtectionBases(),
        // Flag que indica se o bônus de Aprendizado de Vida já foi somado
        // ao DOM. Restaurada em deserializeSheet para que atualizarHeranca()
        // possa sair antecipadamente sem somar novamente — evitando empilhamento.
        bonusAprendizadoFlag: getBonusAprendizadoFlag(),
        // Mantido para retrocompatibilidade com versões anteriores do save.
        herancaAttrBonus: { ...herancaAttrBonusAplicado },
        autoCalcEnabled,
        sheetMode,
        caixasHerancaAntes: getCaixasAntes(),
        incrementos: getIncrementos(),
        cartoesAbertos: serializarCartoes(),
        layoutGeral: getGeralLayoutState(),
        alturasTexto: serializarAlturasTexto(),
    };
    setStableSnapshot(clonePlain(snap));
    return snap;
}

export function deserializeSheet(data) {
    if (!data) return;
    // MIGRAÇÃO HABILIDADES: remover a partir de 15/01/2027
    data = migrarHabilidades(data, getPoderesCatalogo(), ORIGENS);
    habilidadesMigradas = data.habilidadesMigradas === true;
    beginHydration();
    try {
        noteSheetRestored();

        // Incrementos: saves antigos trazem incr-* em fields. Viram linhas do log
        // uma vez e saem de fields, para o bônus (já somado no total salvo) não
        // entrar duas vezes. Esses saves aplicavam o bônus no modo Regras; a ficha
        // abre em Livre para a camada continuar valendo.
        const migracao = migrarIncrementosLegados(data);
        restoreSheetMode(data);
        setIncrementos(migracao.incrementos);
        if (migracao.migrou && !isModoLivre()) setSheetMode(MODO_LIVRE);
        const fields = data.fields ? migracao.fields : data.fields;
        setStableSnapshot(clonePlain({
            ...data,
            fields,
            sheetMode,
            incrementos: getIncrementos(),
        }));

        // Cartões abertos/fechados: restaura antes dos módulos de UI desenharem os cartões.
        restaurarCartoes(data.cartoesAbertos);
        setGeralLayoutState(data.layoutGeral);

        // ── RESTAURA A FLAG DE BÔNUS ──────────────────────────────────────────────
        // Deve ocorrer ANTES de qualquer evento que dispare atualizarHeranca().
        // setBonusAprendizadoRestaurado aceita:
        //   • bonusAprendizadoFlag explícito (saves novos)
        //   • undefined → inferência automática via campos heranca-nome / aprendizadoDaVida
        //     (retrocompatibilidade com saves antigos que não possuem o campo)
        // Também sincroniza herancaAttrBonusAplicado para que mudanças de herança
        // após o reload possam remover o bônus antigo corretamente.
        setBonusAprendizadoRestaurado(data.bonusAprendizadoFlag, data.fields);

        // Restore manual overrides FIRST so calc functions respect them during deserialization
        manualOverrides.clear();
        if (Array.isArray(data.manualOverrides)) {
            data.manualOverrides.forEach(f => manualOverrides.add(f));
        }
        deserializeFields(fields);
        setCaixasAntes(data.caixasHerancaAntes);
        sincronizarTamanhoPassivo();
        notarHerancaDinheiroRestaurada();
        deserializeRadar(data.radar);
        setOrdemCardsPericias(data.periciasOrdem);
        if (data.pericias) setSkillsState(data.pericias);
        if (data.inventario) setInventarioState(data.inventario, { itemEffects: data.itemEffects, quadros: data.inventarioQuadros });
        // Bases antes dos efeitos. Com base restaurada, recalcProtectionBonuses
        // sai cedo na hidratação e não soma o bônus de novo.
        deserializeProtectionBases(data.protectionBases);
        if (data.itemEffects) setItemEffectsState(data.itemEffects);
        setCoresCriadas(data.coresCriadas);
        if (data.poderes) setPowersState(data.poderes);
        if (data.magias) setMagiasState(data.magias);
        if (data.combate) setCombatState(data.combate);
        if (data.anotacoes) setAnotacoesState(data.anotacoes);
        adoptLegacyNotes(data.fields?.['anotacoes-geral']);
        if (data.bestas) setBestasState(data.bestas);
        restaurarAlturasTexto(data.alturasTexto);
        syncModoUi();
        // Nenhum input dispara na restauração; as barras leem o atual e o total salvos.
        refreshAllBars();
    } finally {
        endHydration();
    }
}
