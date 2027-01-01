// A imagem do item, com a mesma edição do retrato da aba Geral: ver inteira, trocar, remover, moldura, arredondamento, zoom e foco.
// shortcut: cópia adaptada de ficha/js/ui/retrato-viewer.js, porque o protótipo não mexe na ficha; na fase 1 o próprio retrato-viewer.js passa a receber alvo e estado.
import { enquadrar, moldura, MOLDURAS, ZOOM_MIN, ZOOM_MAX } from '/ficha/js/core/retrato-estado.js';

const NOMES = { raridade: 'Da raridade', nenhuma: 'Sem moldura', classica: 'Clássica', dupla: 'Filigrana', contas: 'Folhagem', reliquia: 'Relíquia', arcana: 'Arcana' };
const TIPOS = ['raridade', ...MOLDURAS];
const CANTOS = ['tl', 'tr', 'bl', 'br'].map(c => `<span class="portrait-corner portrait-corner-${c}" aria-hidden="true"></span>`).join('') + '<span class="mold"></span>';

/** Só link http(s) que abre de verdade. Devolve o recado do erro, ou '' se a imagem serve. */
export const provarLink = url => new Promise(pronto => {
    if (!/^https?:\/\/./i.test(url)) return pronto('O link precisa começar com https://');
    const prova = new Image(); prova.referrerPolicy = 'no-referrer';
    prova.onload = () => pronto('');
    prova.onerror = () => pronto('Não consegui abrir essa imagem. Confira o link.');
    prova.src = url;
});

export function abrirImagem({ url, estado, proporcao, moldRaridade, canto, nome, volta, aoEnquadrar, aoTrocar, aoRemover }) {
    const fim = new AbortController(), painel = document.createElement('div'), $ = s => painel.querySelector(s);
    let edicao = null, arrasto = null, desarmar = null;
    painel.className = 'retrato-visualizador do-item';
    Object.entries({ role: 'dialog', 'aria-modal': 'true', 'aria-label': `Imagem de ${nome}` }).forEach(([a, v]) => painel.setAttribute(a, v));
    painel.style.setProperty('--mold', moldRaridade); painel.style.setProperty('--canto', canto);
    painel.innerHTML = `<div class="rv-palco"><div class="rv-quadro moldura-retrato"><span class="recorte"><img class="rv-img" alt="" draggable="false" referrerpolicy="no-referrer"></span>${CANTOS}</div></div>
        <div class="rv-barra"><button type="button" class="rv-btn rv-editar">Editar</button><button type="button" class="rv-btn rv-trocar">Trocar imagem</button><button type="button" class="rv-btn rv-remover">Remover</button><button type="button" class="rv-btn rv-fechar">Fechar</button></div>
        <form class="rv-troca" hidden><input type="text" class="rv-url" inputmode="url" spellcheck="false" placeholder="Cole o link da nova imagem" aria-label="Link da nova imagem"><button type="button" class="rv-btn rv-troca-cancelar">Cancelar</button><button type="submit" class="rv-btn rv-concluir">Aplicar</button><p class="rv-dica" role="alert"></p></form>
        <div class="rv-edicao" hidden><div class="rv-molduras" role="radiogroup" aria-label="Moldura">${TIPOS.map(m => `<button type="button" class="rv-moldura" role="radio" aria-checked="false" data-m="${m}"><span class="rv-amostra moldura-retrato" data-moldura="${m}">${CANTOS}</span>${NOMES[m]}</button>`).join('')}</div>
        <div class="rv-controles"><label class="rv-campo rv-campo-raio">Arredondamento <input type="range" class="rv-raio" min="0" max="100" step="1"><output class="rv-raio-valor"></output></label><label class="rv-campo">Zoom <input type="range" class="rv-zoom" min="${ZOOM_MIN}" max="${ZOOM_MAX}" step="0.05"><output class="rv-zoom-valor"></output></label></div>
        <p class="rv-dica">Arraste a imagem para escolher o foco.</p>
        <div class="rv-acoes"><button type="button" class="rv-btn rv-cancelar">Cancelar</button><button type="button" class="rv-btn rv-concluir">Concluir</button></div></div>`;
    document.body.append(painel);
    const quadro = $('.rv-quadro'), img = $('.rv-img');
    img.src = url;

    const modo = qual => { $('.rv-barra').hidden = qual !== 'barra'; $('.rv-troca').hidden = qual !== 'troca'; $('.rv-edicao').hidden = qual !== 'edicao'; painel.classList.toggle('editando', qual === 'edicao'); };
    const fechar = () => { fim.abort(); clearTimeout(desarmar); painel.remove(); volta(); };
    const barra = foco => { edicao = null; modo('barra'); quadro.removeAttribute('style'); pintar(); $(foco).focus(); };

    function pintar() {
        if (!edicao) { delete quadro.dataset.moldura; img.style.transform = img.style.transformOrigin = img.style.objectPosition = ''; return; }
        const { z, fx, fy, r, m } = edicao, raio = m === 'raridade' ? '0%' : `${r / 2}%`;
        quadro.dataset.moldura = m; quadro.style.setProperty('--retrato-raio', raio);
        img.style.objectPosition = img.style.transformOrigin = `${fx}% ${fy}%`; img.style.transform = `scale(${z})`;
        painel.querySelectorAll('.rv-moldura').forEach(b => {
            const meu = b.dataset.m === m, amostra = b.firstElementChild;
            b.setAttribute('aria-checked', meu); b.tabIndex = meu ? 0 : -1;
            amostra.style.setProperty('--retrato-raio', b.dataset.m === 'raridade' ? '0%' : `${r / 2}%`); amostra.style.backgroundPosition = `${fx}% ${fy}%`;
        });
        $('.rv-raio').disabled = m === 'raridade'; // o canto já vem do desenho da raridade
        $('.rv-zoom').value = z; $('.rv-raio').value = r;
        $('.rv-zoom-valor').textContent = `${z.toFixed(2).replace('.', ',')}×`; $('.rv-raio-valor').textContent = `${Math.round(r)}%`;
    }
    const atualizar = mudanca => { const e = { ...edicao, ...mudanca }; edicao = { ...enquadrar(e), r: moldura(e.r), m: TIPOS.includes(e.m) ? e.m : 'raridade' }; pintar(); };
    function editar() {
        edicao = { ...estado }; modo('edicao');
        painel.querySelectorAll('.rv-amostra').forEach(a => { a.style.backgroundImage = `url("${img.src}")`; });
        const larg = Math.min(innerWidth * .9, innerHeight * .5 * proporcao);
        quadro.style.width = `${larg}px`; quadro.style.height = `${larg / proporcao}px`;
        pintar(); $(`.rv-moldura[data-m="${edicao.m}"]`).focus();
    }
    function remover(b) {
        if (b.classList.contains('armado')) { aoRemover(); return fechar(); }
        b.classList.add('armado'); b.textContent = 'Confirmar remoção';
        desarmar = setTimeout(() => { b.classList.remove('armado'); b.textContent = 'Remover'; }, 4000);
    }
    painel.addEventListener('click', e => {
        const t = e.target, m = t.closest('.rv-moldura');
        if (t.closest('.rv-fechar') || (!edicao && t.classList.contains('rv-palco'))) fechar();
        else if (t.closest('.rv-editar')) editar();
        else if (t.closest('.rv-trocar')) { modo('troca'); $('.rv-url').value = url; $('.rv-url').select(); }
        else if (t.closest('.rv-remover')) remover(t.closest('.rv-remover'));
        else if (t.closest('.rv-troca-cancelar')) barra('.rv-trocar');
        else if (m) atualizar({ m: m.dataset.m });
        else if (t.closest('.rv-cancelar')) barra('.rv-editar');
        else if (edicao && t.closest('.rv-acoes .rv-concluir')) { estado = edicao; aoEnquadrar(edicao); barra('.rv-editar'); }
    });
    painel.addEventListener('submit', async e => {
        e.preventDefault();
        const novo = $('.rv-url').value.trim(), erro = novo ? await provarLink(novo) : 'Cole um link primeiro.';
        $('.rv-troca .rv-dica').textContent = erro; if (erro) return;
        if (novo !== url) { url = novo; img.src = url; estado = { ...estado, z: 1, fx: 50, fy: 50 }; aoTrocar(url); }
        fechar();
    });
    painel.addEventListener('input', e => { if (!edicao) return; if (e.target.matches('.rv-zoom')) atualizar({ z: +e.target.value }); if (e.target.matches('.rv-raio')) atualizar({ r: +e.target.value }); });
    painel.addEventListener('wheel', e => { if (!edicao || !e.target.closest('.rv-quadro')) return; e.preventDefault(); atualizar({ z: edicao.z - e.deltaY * .002 }); }, { passive: false });
    /* arrastar a sobra inteira leva o foco de uma borda da imagem à outra */
    quadro.addEventListener('pointerdown', e => {
        if (!edicao) return;
        e.preventDefault();
        const L = quadro.clientWidth, A = quadro.clientHeight, iw = img.naturalWidth || L, ih = img.naturalHeight || A, capa = Math.max(L / iw, A / ih) * edicao.z;
        arrasto = { px: e.clientX, py: e.clientY, fx: edicao.fx, fy: edicao.fy, sx: iw * capa - L, sy: ih * capa - A };
        quadro.setPointerCapture(e.pointerId);
    });
    quadro.addEventListener('pointermove', e => {
        if (!arrasto || !edicao) return;
        const passo = (d, sobra) => sobra > .5 ? -d / sobra * 100 : 0;
        atualizar({ fx: arrasto.fx + passo(e.clientX - arrasto.px, arrasto.sx), fy: arrasto.fy + passo(e.clientY - arrasto.py, arrasto.sy) });
    });
    for (const f of ['pointerup', 'pointercancel']) quadro.addEventListener(f, () => { arrasto = null; });
    document.addEventListener('keydown', e => {
        const m = e.target.closest?.('.rv-moldura'), d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
        if (m && d) { e.preventDefault(); atualizar({ m: TIPOS[(TIPOS.indexOf(m.dataset.m) + d + TIPOS.length) % TIPOS.length] }); $(`.rv-moldura[data-m="${edicao.m}"]`).focus(); return; }
        if (e.key === 'Tab') { // o foco não sai da janela
            const f = [...painel.querySelectorAll('button, input')].filter(x => x.tabIndex >= 0 && !x.disabled && x.offsetParent), k = f.indexOf(document.activeElement);
            if (e.shiftKey ? k <= 0 : k === f.length - 1) { e.preventDefault(); f.at(e.shiftKey ? -1 : 0).focus(); }
            return;
        }
        if (e.key !== 'Escape') return;
        e.preventDefault(); e.stopPropagation();
        if (edicao) barra('.rv-editar'); else if (!$('.rv-troca').hidden) barra('.rv-trocar'); else fechar();
    }, { capture: true, signal: fim.signal });
    $('.rv-editar').focus();
}
