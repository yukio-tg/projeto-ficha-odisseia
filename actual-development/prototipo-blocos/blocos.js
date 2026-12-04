// Motor dos blocos. Não sabe nada do conteúdo: recebe `tipos` (o que vai dentro de
// cada bloco) e cuida só de posição, largura e altura.
//
// Como o conteúdo não estoura:
//  - A grade tem linhas FINAS (4px). Cada bloco ocupa quantas linhas o seu conteúdo
//    precisar, medido ao vivo por ResizeObserver. Conteúdo cresceu → bloco cresce.
//  - Cada tipo declara uma largura mínima em px. Em qualquer tela, o bloco ocupa ao
//    menos as colunas que dão essa largura (até a largura toda).
//  - O conteúdo se reorganiza pela largura do PRÓPRIO bloco (container queries no CSS),
//    não da janela. Um bloco estreito num monitor grande vira layout de celular.
import {
    colunasPara, spanEfetivo, larguraDeSpan, spanMinimo, linhasPara, alturaFinal,
    planejarEncaixe, mover, normalizar, limitar, PASSO, ALTURA_MAX,
} from './blocos-modelo.js';

const CHAVE = 'prototipo-blocos:v3';
const LIMIAR = 6; // px que o ponteiro precisa andar entre uma troca e outra (evita tremedeira)
const IMA = 14;   // px de distância em que a borda "gruda" num alinhamento
const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; } };

export function iniciarBlocos(raiz, { padrao, tipos, onChange } = {}) {
    const nomesTipos = Object.keys(tipos);
    let lista = normalizar(ler(), padrao, nomesTipos);
    let cols = 12;
    let m = { gap: 12, linha: 4, colPx: 80 };
    let acao = null;
    let seq = Math.max(0, ...lista.map(b => Number(b.id.replace(/\D/g, '')) || 0));

    // ── Medidas ─────────────────────────────────────────────────
    function medir() {
        const cs = getComputedStyle(raiz);
        const gap = parseFloat(cs.columnGap);
        m = { gap, linha: parseFloat(cs.gridAutoRows), colPx: (raiz.clientWidth - gap * (cols - 1)) / cols };
    }
    const minSpan = b => Math.min(cols, spanMinimo(tipos[b.tipo].minPx ?? 0, m.colPx, m.gap));
    const spanDe = b => Math.max(spanEfetivo(b.w, cols), minSpan(b));
    // altura que o conteúdo pede: alça + corpo + bordas do bloco
    const spanEl = n => Number(n.style.gridColumn.replace('span ', '')) || 1;
    // blocos que ocupam a linha horizontal `y` (coordenadas da grade; offsetTop ignora as animações)
    const linhaEm = (y, excluir) => [...raiz.querySelectorAll(':scope > .bloco:not(.flutuando)')]
        .filter(n => !excluir.includes(n) && n.offsetTop <= y && n.offsetTop + n.offsetHeight + m.gap > y);
    const livreNaLinha = (y, excluir) => cols - linhaEm(y, excluir).reduce((s, n) => s + spanEl(n), 0);
    const natural = el => el.querySelector(':scope > .alca').offsetHeight + el.querySelector(':scope > .corpo').offsetHeight
        + el.offsetHeight - el.clientHeight;

    // ── Render ──────────────────────────────────────────────────
    const elDe = id => raiz.querySelector(`.bloco[data-id="${id}"]`);
    const doEl = el => lista.find(b => b.id === el.dataset.id);

    // conteúdo mudou de altura (texto digitado, imagem carregou, largura mudou) → ajusta as linhas
    const observador = new ResizeObserver(entradas => {
        for (const { target } of entradas) {
            const el = target.closest('.bloco');
            if (el && !el.classList.contains('flutuando')) ajustarAltura(el);
        }
    });

    function criar(b) {
        const t = tipos[b.tipo];
        const el = document.createElement('section');
        el.className = `bloco tipo-${b.tipo}`;
        el.dataset.id = b.id;
        el.setAttribute('aria-label', t.nome);
        el.innerHTML = `<div class="alca" tabindex="0" role="button" aria-label="Mover ${t.nome}. Setas reordenam; Shift com setas redimensiona."><span class="pega">⋮⋮</span><span class="nome">${t.nome}</span><span class="medida"></span><button class="fechar" aria-label="Remover ${t.nome}">×</button></div><div class="corpo">${t.html()}</div><div class="redim" aria-hidden="true" title="Arraste para redimensionar · duplo clique encaixa"></div>`;
        raiz.append(el);
        t.montar?.(el.querySelector('.corpo'));
        observador.observe(el.querySelector('.corpo'));
        return el;
    }

    function ajustarAltura(el) {
        const b = doEl(el);
        if (!b) return;
        const linhas = `span ${linhasPara(alturaFinal(natural(el), b.h), m.linha, m.gap)}`;
        if (el.style.gridRow !== linhas) el.style.gridRow = linhas;
        el.querySelector('.medida').textContent = `${spanDe(b)}/${cols}${b.h ? ' · fixa' : ''}`;
    }

    function aplicar() {
        medir();
        raiz.style.setProperty('--cols', cols);
        lista.forEach(b => {
            const el = elDe(b.id) ?? criar(b);
            el.style.gridColumn = `span ${spanDe(b)}`;
            raiz.append(el); // reordena o DOM pela lista
        });
        raiz.querySelectorAll(':scope > .bloco').forEach(el => {
            if (doEl(el)) ajustarAltura(el);
            else { observador.unobserve(el.querySelector('.corpo')); el.remove(); }
        });
    }

    function salvar() {
        localStorage.setItem(CHAVE, JSON.stringify(lista));
        onChange?.(lista, cols);
    }

    // Mostra a mudança de layout como movimento (FLIP) em vez de salto.
    function flip(fn) {
        const antes = new Map();
        raiz.querySelectorAll(':scope > .bloco:not(.flutuando), :scope > .fantasma').forEach(n => antes.set(n, n.getBoundingClientRect()));
        fn();
        antes.forEach((a, n) => deslizar(n, a));
    }
    function deslizar(n, a) {
        const d = n.getBoundingClientRect();
        const dx = a.left - d.left;
        const dy = a.top - d.top;
        if (dx || dy) n.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' });
    }

    // ── Responsivo: o container manda ───────────────────────────
    new ResizeObserver(() => {
        if (acao) return;
        const antes = cols;
        cols = colunasPara(raiz.clientWidth);
        aplicar(); // mesmo sem mudar o nº de colunas, a largura mínima em px pode pedir mais colunas
        if (cols !== antes) onChange?.(lista, cols);
    }).observe(raiz);

    // ── Ponteiro ────────────────────────────────────────────────
    raiz.addEventListener('pointerdown', e => {
        if (acao || e.button > 0 || e.target.closest('.fechar')) return;
        const alca = e.target.closest('.alca');
        const redim = e.target.closest('.redim');
        if (!alca && !redim) return;
        e.preventDefault();
        const el = e.target.closest('.bloco');
        acao = { el, b: doEl(el), antes: structuredClone(lista), ult: { x: e.clientX, y: e.clientY }, y: e.clientY };
        raiz.classList.add('ativo');
        if (alca) comecarArraste(e);
        else { acao.tipo = 'redim'; el.classList.add('redimensionando'); }
        window.addEventListener('pointermove', mexer);
        window.addEventListener('pointerup', soltar);
        window.addEventListener('pointercancel', cancelar);
        window.addEventListener('keydown', escape, true);
        acao.raf = requestAnimationFrame(rolar);
    });

    function comecarArraste(e) {
        const { el } = acao;
        const r = el.getBoundingClientRect();
        const fantasma = document.createElement('div');
        fantasma.className = 'fantasma';
        fantasma.style.gridColumn = el.style.gridColumn;
        fantasma.style.gridRow = el.style.gridRow;
        el.after(fantasma);
        Object.assign(el.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
        el.classList.add('flutuando');
        Object.assign(acao, { tipo: 'mover', fantasma, dx: e.clientX - r.left, dy: e.clientY - r.top });
    }

    function mexer(e) {
        if (!acao) return;
        acao.y = e.clientY;
        (acao.tipo === 'mover' ? arrastar : redimensionar)(e);
    }

    function arrastar(e) {
        const { el, fantasma } = acao;
        el.style.left = `${e.clientX - acao.dx}px`;
        el.style.top = `${e.clientY - acao.dy}px`;
        if (Math.hypot(e.clientX - acao.ult.x, e.clientY - acao.ult.y) < LIMIAR) return;
        const sobre = document.elementFromPoint(e.clientX, e.clientY);
        const alvo = sobre?.closest('.bloco');
        if (alvo && alvo !== el && alvo.parentElement === raiz) {
            const r = alvo.getBoundingClientRect();
            const nx = (e.clientX - r.left) / r.width - 0.5;
            const ny = (e.clientY - r.top) / r.height - 0.5;
            const lateral = Math.abs(nx) > Math.abs(ny);
            const depois = lateral ? nx > 0 : ny > 0;
            const chave = `${alvo.dataset.id}:${depois}:${lateral}`;
            if (chave === acao.chave) return;
            acao.chave = chave;
            acao.ult = { x: e.clientX, y: e.clientY };
            flip(() => {
                desfazerPrevia();
                const ba = doEl(alvo);
                const plano = planejarEncaixe({
                    d: spanDe(acao.b), minD: minSpan(acao.b), sa: spanDe(ba), minA: minSpan(ba), cols, lateral,
                    livre: livreNaLinha(alvo.offsetTop + 1, [fantasma]),
                });
                if (depois) alvo.after(fantasma); else alvo.before(fantasma);
                prever({ ...plano, alvo });
            });
        } else if (sobre === raiz) {
            // espaço vazio abaixo do último bloco → vai para o fim, com o tamanho que tem
            const ultimo = [...raiz.querySelectorAll(':scope > .bloco:not(.flutuando)')].at(-1);
            if (acao.chave === 'fim' || !ultimo || e.clientY < ultimo.getBoundingClientRect().bottom) return;
            acao.chave = 'fim';
            acao.ult = { x: e.clientX, y: e.clientY };
            flip(() => { desfazerPrevia(); raiz.append(fantasma); prever({ span: spanDe(acao.b), cabe: true }); });
        }
    }

    // O contorno mostra a largura com que o bloco VAI cair; o alvo mostra se vai ceder espaço.
    function prever({ span, alvo, alvoSpan, cabe }) {
        acao.fantasma.style.gridColumn = `span ${span}`;
        acao.fantasma.classList.toggle('nao-cabe', !cabe);
        acao.fantasma.dataset.rotulo = cabe ? `${span}/${cols}` : 'não cabe ao lado: vai descer';
        if (alvoSpan) { alvo.style.gridColumn = `span ${alvoSpan}`; alvo.classList.add('cedendo'); }
        acao.plano = { span, alvo: alvoSpan ? alvo : null, alvoSpan };
    }
    function desfazerPrevia() {
        const a = acao.plano?.alvo;
        if (a) { a.style.gridColumn = `span ${spanDe(doEl(a))}`; a.classList.remove('cedendo'); }
        acao.plano = null;
    }

    function redimensionar(e) {
        const { el, b } = acao;
        const g = raiz.getBoundingClientRect();
        const x = e.clientX - g.left;
        const y = e.clientY - g.top;
        const top = el.offsetTop;
        // largura: resiste a passar do fim da linha (passar dali joga o bloco para a linha de baixo)
        const cheio = livreNaLinha(top + 1, [el]);
        let span = Math.round((x - el.offsetLeft + m.gap) / (m.colPx + m.gap));
        if (span > cheio && span <= cheio + 1) span = cheio;
        span = limitar(span, minSpan(b), cols);
        // altura: gruda no fundo dos vizinhos e no tamanho do conteúdo
        const nat = natural(el);
        let px = y - top;
        let ima = null;
        for (const n of raiz.querySelectorAll(':scope > .bloco')) {
            const fundo = n.offsetTop + n.offsetHeight - top;
            if (n !== el && fundo > nat && Math.abs(px - fundo) < IMA) { px = fundo; ima = n; break; }
        }
        const h = px <= nat + IMA / 2 ? null : limitar(Math.round(px / PASSO), 1, ALTURA_MAX);
        if (acao.ima !== ima) { acao.ima?.classList.remove('ima'); ima?.classList.add('ima'); acao.ima = ima; }
        el.classList.toggle('linha-cheia', span === cheio);
        const w = span === spanDe(b) ? b.w : larguraDeSpan(span, cols);
        if (w === b.w && h === b.h) return;
        flip(() => { b.w = w; b.h = h; aplicar(); });
    }

    // rola a página quando o ponteiro fica perto da borda
    function rolar() {
        if (!acao) return;
        const borda = 70;
        if (acao.y < borda) scrollBy(0, -Math.ceil((borda - acao.y) / 4));
        else if (acao.y > innerHeight - borda) scrollBy(0, Math.ceil((acao.y - (innerHeight - borda)) / 4));
        acao.raf = requestAnimationFrame(rolar);
    }

    function soltarEstilos(el) {
        el.classList.remove('flutuando', 'redimensionando');
        ['left', 'top', 'width', 'height'].forEach(p => { el.style[p] = ''; });
    }

    function encerrar() {
        cancelAnimationFrame(acao.raf);
        soltarEstilos(acao.el);
        acao.el.classList.remove('linha-cheia');
        acao.ima?.classList.remove('ima');
        acao.plano?.alvo?.classList.remove('cedendo');
        acao.fantasma?.remove();
        raiz.classList.remove('ativo');
        window.removeEventListener('pointermove', mexer);
        window.removeEventListener('pointerup', soltar);
        window.removeEventListener('pointercancel', cancelar);
        window.removeEventListener('keydown', escape, true);
        acao = null;
    }

    function soltar() {
        if (!acao) return;
        const { el, fantasma, tipo, plano, b } = acao;
        if (tipo === 'mover') {
            if (plano) {
                if (plano.span !== spanDe(b)) b.w = larguraDeSpan(plano.span, cols);
                if (plano.alvo) doEl(plano.alvo).w = larguraDeSpan(plano.alvoSpan, cols);
            }
            const de = el.getBoundingClientRect();
            fantasma.replaceWith(el);
            soltarEstilos(el);
            deslizar(el, de); // o bloco "assenta" no espaço reservado
            const ordem = [...raiz.querySelectorAll(':scope > .bloco')].map(x => x.dataset.id);
            lista = ordem.map(id => lista.find(b => b.id === id));
        }
        encerrar();
        aplicar();
        salvar();
    }

    function cancelar() {
        if (!acao) return;
        lista = acao.antes;
        encerrar();
        aplicar();
    }

    function escape(e) {
        if (e.key !== 'Escape' || !acao) return;
        e.stopPropagation();
        cancelar();
    }

    // ── Teclado (na alça) ───────────────────────────────────────
    raiz.addEventListener('keydown', e => {
        const alca = e.target.closest?.('.alca');
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!alca || !d || acao || e.target !== alca) return;
        e.preventDefault();
        const el = alca.closest('.bloco');
        const b = doEl(el);
        flip(() => {
            if (e.shiftKey && d[0]) {
                b.w = larguraDeSpan(limitar(spanDe(b) + d[0], minSpan(b), cols), cols);
            } else if (e.shiftKey) {
                const nat = natural(el);
                const h = (b.h ?? Math.ceil(nat / PASSO)) + d[1] * 6; // 24px por toque
                b.h = h * PASSO <= nat ? null : limitar(h, 1, ALTURA_MAX);
            } else {
                lista = mover(lista, b.id, lista.indexOf(b) + (d[0] || d[1]));
            }
            aplicar();
        });
        elDe(b.id).querySelector('.alca').focus();
        salvar();
    });

    // duplo clique no canto: encaixe automático (altura do conteúdo, largura até o fim da linha)
    raiz.addEventListener('dblclick', e => {
        const el = e.target.closest('.redim')?.closest('.bloco');
        if (!el || acao) return;
        const b = doEl(el);
        const cheio = livreNaLinha(el.offsetTop + 1, [el]);
        flip(() => {
            b.h = null;
            if (cheio >= minSpan(b)) b.w = larguraDeSpan(cheio, cols);
            aplicar();
        });
        salvar();
    });

    raiz.addEventListener('click', e => {
        const f = e.target.closest('.fechar');
        if (!f) return;
        const id = f.closest('.bloco').dataset.id;
        flip(() => { lista = lista.filter(b => b.id !== id); aplicar(); });
        salvar();
    });

    // ── API ─────────────────────────────────────────────────────
    aplicar();
    return {
        adicionar(tipo, w = tipos[tipo]?.w ?? 4) {
            if (!tipos[tipo]) return;
            flip(() => { lista = [...lista, { id: `b${++seq}`, tipo, w, h: null }]; aplicar(); });
            salvar();
            elDe(`b${seq}`).scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        },
        restaurar() {
            lista = structuredClone(padrao);
            flip(aplicar);
            salvar();
        },
        estado: () => ({ cols, lista: structuredClone(lista) }),
    };
}
