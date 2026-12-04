// ui/retrato-viewer.js
// Clicar no retrato abre a imagem em tela cheia. O botão "Editar" mostra o quadro
// da moldura com dois controles: zoom e arredondamento (a imagem também se
// arrasta para enquadrar). O estado vive em ui/geral-blocos.js (getRetrato/setRetrato).

import { getRetrato, setRetrato } from './geral-blocos.js';
import { enquadramento, moldura, ZOOM_MIN, ZOOM_MAX } from '../core/geral-layout-state.js';

let img = null;
let painel = null;       // overlay aberto (ou null)
let edicao = null;       // { z, x, y, r } em edição (ou null)
let quadro = null;       // elemento .rv-quadro
let arrasto = null;
let observador = null;

export function initRetratoViewer() {
    img = document.getElementById('retrato-img');
    if (!img) return;
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', 'Abrir retrato em tela cheia');
    img.addEventListener('click', abrir);
    img.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); }
    });
}

const visivel = () => img && img.style.display !== 'none' && img.getAttribute('src');

function abrir() {
    if (painel || !visivel()) return; // sem imagem não há o que abrir
    painel = document.createElement('div');
    painel.className = 'retrato-visualizador';
    painel.setAttribute('role', 'dialog');
    painel.setAttribute('aria-modal', 'true');
    painel.setAttribute('aria-label', 'Retrato do personagem');
    painel.innerHTML =
        `<div class="rv-palco"><div class="rv-quadro"><img class="rv-img" alt="Retrato" draggable="false"></div></div>` +
        `<div class="rv-barra">` +
        `<button type="button" class="rv-btn rv-editar">Editar</button>` +
        `<button type="button" class="rv-btn rv-fechar" aria-label="Fechar">Fechar</button></div>` +
        `<div class="rv-edicao" hidden>` +
        `<label class="rv-campo">Zoom <input type="range" class="rv-zoom" min="${ZOOM_MIN}" max="${ZOOM_MAX}" step="0.05"><output class="rv-zoom-valor"></output></label>` +
        `<label class="rv-campo">Arredondamento da moldura <input type="range" class="rv-raio" min="0" max="100" step="1"><output class="rv-raio-valor"></output></label>` +
        `<div class="rv-acoes"><button type="button" class="rv-btn rv-cancelar">Cancelar</button>` +
        `<button type="button" class="rv-btn rv-concluir">Concluir</button></div></div>`;
    document.body.appendChild(painel);
    quadro = painel.querySelector('.rv-quadro');
    painel.querySelector('.rv-img').src = img.src;

    painel.addEventListener('click', onClick);
    painel.addEventListener('input', onInput);
    painel.addEventListener('pointerdown', onPointerDown);
    painel.addEventListener('wheel', onWheel, { passive: false });
    document.addEventListener('keydown', onKeyDown, true);
    // Se a imagem some (URL falhou, retrato limpo) com o visualizador aberto, ele fecha
    observador = new MutationObserver(() => { if (!visivel()) fechar(); });
    observador.observe(img, { attributes: true, attributeFilter: ['style', 'src'] });
    painel.querySelector('.rv-editar').focus();
}

function fechar() {
    if (!painel) return;
    observador?.disconnect();
    document.removeEventListener('keydown', onKeyDown, true);
    painel.remove();
    painel = quadro = edicao = arrasto = null;
    img?.focus({ preventScroll: true });
}

// ── Edição ──────────────────────────────────────────────────────

function entrarEdicao() {
    edicao = getRetrato();
    painel.classList.add('editando');
    painel.querySelector('.rv-edicao').hidden = false;
    painel.querySelector('.rv-barra').hidden = true;
    painel.querySelector('.rv-zoom').value = String(edicao.z);
    painel.querySelector('.rv-raio').value = String(edicao.r);
    dimensionarQuadro();
    pintar();
    painel.querySelector('.rv-zoom').focus();
}

function sairEdicao() {
    edicao = null;
    painel.classList.remove('editando');
    painel.querySelector('.rv-edicao').hidden = true;
    painel.querySelector('.rv-barra').hidden = false;
    quadro.removeAttribute('style');
    pintar();
    painel.querySelector('.rv-editar').focus();
}

// O quadro da edição tem a proporção da moldura do card, ampliada para caber na tela.
function dimensionarQuadro() {
    const area = document.getElementById('retrato-area');
    const proporcao = area && area.clientHeight ? area.clientWidth / area.clientHeight : 3 / 4;
    const maxL = window.innerWidth * 0.9;
    const maxA = window.innerHeight * 0.62;
    const largura = Math.min(maxL, maxA * proporcao);
    quadro.style.width = `${largura}px`;
    quadro.style.height = `${largura / proporcao}px`;
}

function pintar() {
    const el = painel.querySelector('.rv-img');
    if (!edicao) { // visualização: imagem inteira, sem corte
        quadro.style.removeProperty('border-radius');
        el.style.transform = '';
        return;
    }
    const { z, x, y, r } = edicao;
    quadro.style.borderRadius = `${r / 2}%`;
    el.style.transform = `translate(${x}%, ${y}%) scale(${z})`;
    painel.querySelector('.rv-zoom-valor').textContent = `${z.toFixed(2).replace('.', ',')}×`;
    painel.querySelector('.rv-raio-valor').textContent = `${Math.round(r)}%`;
}

function atualizar(z, x, y, r) {
    edicao = { ...enquadramento(z, x, y), r: moldura(r) };
    painel.querySelector('.rv-zoom').value = String(edicao.z);
    pintar();
}

// ── Eventos ─────────────────────────────────────────────────────

function onClick(e) {
    if (e.target.closest('.rv-fechar') || e.target.classList.contains('rv-palco')) return fechar();
    if (e.target.closest('.rv-editar')) return entrarEdicao();
    if (e.target.closest('.rv-cancelar')) return sairEdicao();
    if (e.target.closest('.rv-concluir')) {
        setRetrato(edicao);
        sairEdicao();
    }
}

function onInput(e) {
    if (!edicao) return;
    const { z, x, y, r } = edicao;
    if (e.target.matches('.rv-zoom')) atualizar(Number(e.target.value), x, y, r);
    if (e.target.matches('.rv-raio')) atualizar(z, x, y, Number(e.target.value));
}

function onWheel(e) {
    if (!edicao) return;
    e.preventDefault();
    const { z, x, y, r } = edicao;
    atualizar(z - e.deltaY * 0.002, x, y, r);
}

function onPointerDown(e) {
    if (!edicao || !e.target.closest('.rv-quadro')) return;
    e.preventDefault();
    arrasto = { px: e.clientX, py: e.clientY, ...edicao, larg: quadro.clientWidth, alt: quadro.clientHeight };
    try { quadro.setPointerCapture(e.pointerId); } catch { /* sem ponteiro ativo (teste sintético) */ }
    quadro.addEventListener('pointermove', onArrastar);
    quadro.addEventListener('pointerup', fimArrasto);
    quadro.addEventListener('pointercancel', fimArrasto);
}

function onArrastar(e) {
    if (!arrasto) return;
    const x = arrasto.x + ((e.clientX - arrasto.px) / arrasto.larg) * 100;
    const y = arrasto.y + ((e.clientY - arrasto.py) / arrasto.alt) * 100;
    atualizar(arrasto.z, x, y, edicao.r);
}

function fimArrasto() {
    arrasto = null;
    quadro?.removeEventListener('pointermove', onArrastar);
    quadro?.removeEventListener('pointerup', fimArrasto);
    quadro?.removeEventListener('pointercancel', fimArrasto);
}

function onKeyDown(e) {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation(); // não deixa o Esc chegar a outros painéis
    edicao ? sairEdicao() : fechar();
}
