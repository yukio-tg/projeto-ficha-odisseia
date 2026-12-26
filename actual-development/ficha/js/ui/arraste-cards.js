// Cards reordenáveis pela alça (Perícias, Ataques...): o card flutua sob o cursor,
// uma sombra marca onde ele vai cair e os outros cards deslizam para abrir espaço.

const DURACAO_FLIP = 220;
const MARGEM_ROLAGEM = 40;

/** Roda `mudar` (que mexe na ordem do DOM) e desliza cada filho dos `pais` da posição antiga até a nova. */
function reordenarSuave(pais, mudar) {
    const filhos = pais.flatMap(p => [...p.children]);
    const antes = new Map(filhos.map(el => [el, el.getBoundingClientRect()]));
    mudar();
    const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const el of filhos) {
        const r0 = antes.get(el);
        if (reduzir || getComputedStyle(el).position === 'fixed') continue;
        const r1 = el.getBoundingClientRect();
        const dx = r0.left - r1.left, dy = r0.top - r1.top;
        if (!dx && !dy) continue;
        el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
            { duration: DURACAO_FLIP, easing: 'cubic-bezier(.2,.7,.3,1)' });
    }
}

/**
 * @param {HTMLElement} container pai direto dos cards (ou das colunas, com `coluna`)
 * @param {{ card: string, alca: string, criarSombra: (card: HTMLElement) => HTMLElement,
 *           aoMudar: () => void, coluna?: string }} opcoes
 *   `coluna`: os cards moram em colunas dentro do container e passam de uma para a outra, mesmo vazia.
 * A página rola sozinha quando o cursor chega perto da borda da tela.
 */
export function ligarArrasteCards(container, { card: seletorCard, alca: seletorAlca, criarSombra, aoMudar, coluna }) {
    const pais = coluna ? [...container.querySelectorAll(coluna)] : [container];
    container.addEventListener('pointerdown', e => {
        const alca = e.target.closest(seletorAlca);
        if (!alca || e.button !== 0) return;
        const card = alca.closest(seletorCard);
        if (!card || !pais.includes(card.parentElement)) return;
        e.preventDefault();
        const r = card.getBoundingClientRect();
        const dx = e.clientX - r.left, dy = e.clientY - r.top;

        const sombra = criarSombra(card);
        sombra.style.height = `${r.height}px`;
        card.before(sombra);

        // tira o card do fluxo: ele passa a seguir o cursor
        Object.assign(card.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px` });
        card.classList.add('arrastando');
        document.body.classList.add('arrastando-card');

        let ultimo = null;
        let timerRolagem = 0;
        // Entre colunas: a metade do quadro sob o cursor decide antes ou depois; abaixo do último, vai para o fim.
        const procurarVagaNaColuna = (x, y) => {
            const naFaixa = pais.filter(p => { const r = p.getBoundingClientRect(); return x >= r.left && x <= r.right; });
            const pai = naFaixa.find(p => y < p.getBoundingClientRect().bottom) || naFaixa.at(-1);
            if (!pai) return;
            const outros = [...pai.children].filter(el => el !== card && el !== sombra);
            if (outros.some(el => el.getAnimations().length)) return;
            const seguinte = outros.find(el => { const r = el.getBoundingClientRect(); return y < r.top + r.height / 2; }) || null;
            const seguinteAtual = [...sombra.parentElement.children].slice([...sombra.parentElement.children].indexOf(sombra) + 1).find(el => el !== card) || null;
            if (pai === sombra.parentElement && seguinte === seguinteAtual) return;
            reordenarSuave(pais, () => pai.insertBefore(sombra, seguinte));
        };
        const procurarVaga = (x, y) => {
            if (coluna) return procurarVagaNaColuna(x, y);
            const alvo = document.elementFromPoint(x, y)?.closest(seletorCard);
            // enquanto o alvo ainda desliza, esperar: evita o vai-e-volta
            if (!alvo || alvo === card || alvo.parentElement !== container || alvo.getAnimations().length) return;
            const filhos = [...container.children];
            const depois = filhos.indexOf(sombra) < filhos.indexOf(alvo);
            reordenarSuave(pais, () => container.insertBefore(sombra, depois ? alvo.nextSibling : alvo));
        };
        const rolarPerto = () => {
            const passo = !ultimo ? 0 : ultimo.clientY < MARGEM_ROLAGEM ? -8
                : ultimo.clientY > innerHeight - MARGEM_ROLAGEM ? 8 : 0;
            if (passo) {
                scrollBy({ top: passo, behavior: 'instant' });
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
            sombra.replaceWith(card);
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

    // Teclado: setas movem o card uma posição; com colunas, esquerda e direita trocam de coluna.
    container.addEventListener('keydown', e => {
        const alca = e.target.closest(seletorAlca);
        if (!alca) return;
        const card = alca.closest(seletorCard);
        // vizinhos que não são cards (ex.: dica de lista vazia) não trocam de lugar
        const antes = card.previousElementSibling, depois = card.nextElementSibling;
        const lado = coluna && { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (lado) {
            const pai = card.parentElement, destino = pais[pais.indexOf(pai) + lado];
            if (!destino) return;
            const vaga = destino.children[[...pai.children].indexOf(card)] || null;
            reordenarSuave(pais, () => destino.insertBefore(card, vaga));
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
            if (!antes?.matches(seletorCard)) return;
            reordenarSuave(pais, () => antes.before(card));
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
            if (!depois?.matches(seletorCard)) return;
            reordenarSuave(pais, () => card.before(depois));
        } else return;
        e.preventDefault();
        alca.focus();
        aoMudar();
    });
}
