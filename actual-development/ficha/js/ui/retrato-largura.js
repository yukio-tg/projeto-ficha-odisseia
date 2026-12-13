// ui/retrato-largura.js
// Retrato redimensionável na aba Geral: arrastar a borda direita muda a largura da coluna.
// O limite é a maior largura em que os campos ao lado ainda não precisam quebrar.
// A largura fica no navegador (localStorage), não na ficha.

const MIN = 160;
const CHAVE = 'odisseia-retrato-w';

export function initRetratoLargura() {
    const grade = document.querySelector('#tab-geral .geral-top-grid');
    const coluna = grade?.querySelector('.portrait-column');
    const ident = grade?.querySelector('.identity-column');
    if (!coluna || !ident) return;

    // Algum rótulo (NOME, INERTIDÃO-BASE...) quebrou em duas linhas?
    const quebrou = () => [...ident.querySelectorAll('.ifl, legend')].some(l => {
        if (!l.offsetParent) return false;
        const r = document.createRange();
        r.selectNodeContents(l);
        return r.getClientRects().length > 1;
    });
    // Maior largura do retrato em que os campos ao lado seguem inteiros.
    const limiteMax = () => {
        const folga = parseFloat(getComputedStyle(grade).columnGap) || 0;
        ident.style.width = 'min-content';
        const teto = grade.clientWidth - folga - ident.offsetWidth;
        ident.style.width = '';
        const atual = grade.style.getPropertyValue('--retrato-w');
        let w = Math.floor(teto);
        for (; w > MIN; w -= 8) {
            grade.style.setProperty('--retrato-w', w + 'px');
            if (!quebrou()) break;
        }
        if (atual) grade.style.setProperty('--retrato-w', atual); else grade.style.removeProperty('--retrato-w');
        return Math.max(MIN, w);
    };
    const aplicar = w => grade.style.setProperty('--retrato-w', Math.round(Math.min(limiteMax(), Math.max(MIN, w))) + 'px');

    const alca = document.createElement('div');
    alca.className = 'retrato-alca';
    alca.title = 'Arraste para ajustar a largura do retrato';
    coluna.append(alca);
    alca.addEventListener('pointerdown', e => {
        e.preventDefault();
        alca.setPointerCapture(e.pointerId);
        const x0 = e.clientX, w0 = coluna.offsetWidth;
        grade.classList.add('redimensionando');
        const mover = ev => aplicar(w0 + ev.clientX - x0);
        const soltar = () => {
            grade.classList.remove('redimensionando');
            alca.removeEventListener('pointermove', mover);
            alca.removeEventListener('pointerup', soltar);
            alca.removeEventListener('pointercancel', soltar);
            try { localStorage.setItem(CHAVE, parseInt(coluna.offsetWidth)); } catch { /* sem storage */ }
        };
        alca.addEventListener('pointermove', mover);
        alca.addEventListener('pointerup', soltar);
        alca.addEventListener('pointercancel', soltar);
    });

    let salvo = 0;
    try { salvo = parseInt(localStorage.getItem(CHAVE)); } catch { /* sem storage */ }
    // com a aba escondida não dá para medir o limite: usa o salvo como está até o próximo resize
    if (salvo) grade.clientWidth ? aplicar(salvo) : grade.style.setProperty('--retrato-w', salvo + 'px');
    // Janela menor: reencaixa para os campos não estourarem.
    addEventListener('resize', () => {
        const w = parseInt(grade.style.getPropertyValue('--retrato-w'));
        if (w && grade.clientWidth) aplicar(w);
    });
}
