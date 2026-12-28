// Rolagens escritas pelo jogador ("1D8+4", "d6 +2+1") no formato da ficha:
// dados em minúsculo (um dado só, sem o 1), sinal com espaço dos dois lados, "−" para negativo e
// os números fixos somados num só, depois dos dados ("1d8 + 2d6 + 5").
// A fonte Odisseia Dados transforma "d4"…"d20" no ícone.

const DADO = /^(\d*)\s*d\s*(\d+)$/i;
const NUMERO = /^\d+(?:[.,]\d+)?$/;

/** Texto compacto para as contas: sem espaços, menos ASCII ("1d8+5"). */
export function compactarRolagem(texto) {
    return String(texto ?? '').replace(/−/g, '-').replace(/\s+/g, '');
}

/** Formata a rolagem; texto que não é rolagem só tem os dados passados para minúsculo. */
export function formatarRolagem(texto) {
    const bruto = String(texto ?? '').trim();
    if (!bruto) return '';
    const partes = bruto.replace(/−/g, '-').split(/([+-])/);
    const termos = [];
    let sinal = '+';
    for (const p of partes) {
        if (p === '+' || p === '-') { sinal = p; continue; }
        const t = p.trim();
        if (t) termos.push({ sinal, t });
        sinal = '+';
    }
    if (!termos.length) return bruto;
    // Só remonta se todo termo for dado, número ou palavra curta (FOR, DES...).
    if (!termos.every(({ t }) => DADO.test(t) || NUMERO.test(t) || /^[A-Za-zÀ-ú]{1,4}$/.test(t))) {
        return bruto.replace(/(\d*)\s*D(\d+)/g, '$1d$2');
    }

    let fixo = 0;
    let temFixo = false;
    const resto = [];
    termos.forEach(({ sinal: s, t }) => {
        if (NUMERO.test(t)) {
            fixo += (s === '-' ? -1 : 1) * parseFloat(t.replace(',', '.'));
            temFixo = true;
            return;
        }
        const m = DADO.exec(t);
        // "1d4" é só "d4": o ícone sozinho já diz um dado.
        resto.push({ sinal: s, t: m ? `${m[1] === '1' ? '' : m[1]}d${m[2]}` : t.toUpperCase() });
    });
    if (temFixo && (fixo !== 0 || !resto.length)) resto.push({ sinal: fixo < 0 ? '-' : '+', t: String(Math.abs(fixo)).replace('.', ',') });

    return resto.map(({ sinal: s, t }, i) => {
        if (i === 0) return s === '-' ? `−${t}` : t;
        return `${s === '-' ? '−' : '+'} ${t}`;
    }).join(' ');
}

/** Rolagem de um teste de perícia: o d20 mais o total dela, que pode trazer dado ("1d4+5" → "d20 + d4 + 5"). */
export function formatarRolagemPericia(total) {
    return total ? formatarRolagem(`d20+${total}`) : '';
}

/** Rolagem de ataque: sem dado escrito, o bônus vai num d20 ("+6" → "d20 + 6"). */
export function formatarRolagemAtaque(texto) {
    const v = compactarRolagem(texto);
    if (!v) return '';
    return formatarRolagem(/d/i.test(v) ? v : `d20${/^[+-]/.test(v) ? '' : '+'}${v}`);
}
