// Cards reordenáveis pela alça (Perícias, Ataques...): o card flutua sob o cursor,
// uma sombra marca onde ele vai cair e os outros cards deslizam para abrir espaço.

const DURACAO_FLIP = 220;
const MARGEM_ROLAGEM = 40;

/** Roda `mudar` (que mexe na ordem do DOM) e desliza cada filho da posição antiga até a nova. */
function reordenarSuave(container, mudar) {
    const filhos = [...container.children];
    const antes = new Map(filhos.map(el => [el, el.getBoundingClientRect()]));
    mudar();
    const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const el of container.children) {
        const r0 = antes.get(el);
        if (!r0 || reduzir || getComputedStyle(el).position === 'fixed') continue;
        const r1 = el.getBoundingClientRect();
        const dx = r0.left - r1.left, dy = r0.top - r1.top;
        if (!dx && !dy) continue;
        el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
            { duration: DURACAO_FLIP, easing: 'cubic-bezier(.2,.7,.3,1)' });
    }
}

/**
 * @param {HTMLElement} container pai direto dos cards
 * @param {{ card: string, alca: string, criarSombra: (card: HTMLElement) => HTMLElement,
 *           aoMudar: () => void, rolagem?: HTMLElement }} opcoes
 *   `rolagem`: caixa com scroll próprio; rola sozinha quando o cursor chega perto da borda.
 */
export function ligarArrasteCards(container, { card: seletorCard, alca: seletorAlca, criarSombra, aoMudar, rolagem }) {
    container.addEventListener('pointerdown', e => {
        const alca = e.target.closest(seletorAlca);
        if (!alca || e.button !== 0) return;
        const card = alca.closest(seletorCard);
        if (!card || card.parentElement !== container) return;
        e.preventDefault();
        const r = card.getBoundingClientRect();
        const dx = e.clientX - r.left, dy = e.clientY - r.top;

        const sombra = criarSombra(card);
        sombra.style.height = `${r.height}px`;
        container.insertBefore(sombra, card);

        // tira o card do fluxo: ele passa a seguir o cursor
        Object.assign(card.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px` });
        card.classList.add('arrastando');
        document.body.classList.add('arrastando-card');

        let ultimo = null;
        let timerRolagem = 0;
        const procurarVaga = (x, y) => {
            const alvo = document.elementFromPoint(x, y)?.closest(seletorCard);
            // enquanto o alvo ainda desliza, esperar: evita o vai-e-volta
            if (!alvo || alvo === card || alvo.parentElement !== container || alvo.getAnimations().length) return;
            const filhos = [...container.children];
            const depois = filhos.indexOf(sombra) < filhos.indexOf(alvo);
            reordenarSuave(container, () => container.insertBefore(sombra, depois ? alvo.nextSibling : alvo));
        };
        const rolarPerto = () => {
            if (!rolagem || !ultimo) return;
            const caixa = rolagem.getBoundingClientRect();
            const passo = ultimo.clientY < caixa.top + MARGEM_ROLAGEM ? -8
                : ultimo.clientY > caixa.bottom - MARGEM_ROLAGEM ? 8 : 0;
            if (passo) {
                rolagem.scrollTop += passo;
                procurarVaga(ultimo.clientX, ultimo.clientY);
            }
            timerRolagem = requestAnimationFrame(rolarPerto);
        };
        timerRolagem = requestAnimationFrame(rolarPerto);

        const mover = ev => {
            ultimo = ev;
            card.style.left = `${ev.clientX - dx}px`;
            card.style.top = `${ev.clientY - dy}px`;
            procurarVaga(ev.clientX, ev.clientY);
        };
        const soltar = () => {
            cancelAnimationFrame(timerRolagem);
            document.removeEventListener('pointermove', mover);
            document.removeEventListener('pointerup', soltar);
            document.removeEventListener('pointercancel', soltar);
            const solto = card.getBoundingClientRect();
            container.replaceChild(card, sombra);
            card.style.position = card.style.left = card.style.top = card.style.width = '';
            card.classList.remove('arrastando');
            document.body.classList.remove('arrastando-card');
            // pousa: desliza de onde foi solto até a vaga
            const fim = card.getBoundingClientRect();
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
                card.animate([{ transform: `translate(${solto.left - fim.left}px, ${solto.top - fim.top}px)` }, { transform: 'none' }],
                    { duration: DURACAO_FLIP, easing: 'cubic-bezier(.2,.7,.3,1)' });
            }
            aoMudar();
        };
        // no document, não na alça: mover o card no DOM solta o pointer capture
        document.addEventListener('pointermove', mover);
        document.addEventListener('pointerup', soltar);
        document.addEventListener('pointercancel', soltar);
    });

    // Teclado: setas movem o card uma posição.
    container.addEventListener('keydown', e => {
        const alca = e.target.closest(seletorAlca);
        if (!alca) return;
        const card = alca.closest(seletorCard);
        // vizinhos que não são cards (ex.: dica de lista vazia) não trocam de lugar
        const antes = card.previousElementSibling, depois = card.nextElementSibling;
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
            if (!antes?.matches(seletorCard)) return;
            reordenarSuave(container, () => container.insertBefore(card, antes));
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
            if (!depois?.matches(seletorCard)) return;
            reordenarSuave(container, () => container.insertBefore(depois, card));
        } else return;
        e.preventDefault();
        alca.focus();
        aoMudar();
    });
}
