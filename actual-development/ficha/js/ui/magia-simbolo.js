// ui/magia-simbolo.js — O símbolo do Arcanismo, em volta do custo. Fica mais complexo a cada grau, e cada grau guarda o anterior:
//   1: a roda básica, com estrela, sinais e runas.
//   2: linhas e campos. As pontas da estrela viram polos, e as curvas são as linhas de força entre eles.
//   3: o sol. Raios retos e chamas saem do disco, e cada chama aponta um sigilo.
//   4: um dentro do outro. Uma corrente de Steiner (círculos que se tocam em volta de outro), e cada elo leva o seu símbolo.
//   S: a espiral de Doyle, em que cada círculo toca seis vizinhos e todos crescem até cobrir o cartão inteiro.
// Tudo é calculado em volta de (0, 0) e guardado: o segundo cartão do mesmo grau não calcula nada.
'use strict';

import { SINAIS } from './arcano/desenhos.js';
import { rad } from './magia-tinta.js';

const p1 = n => Math.round(n * 10) / 10;
const polar = (x, y, r, g) => [x + Math.cos(rad(g)) * r, y + Math.sin(rad(g)) * r];
const P = ([x, y]) => `${p1(x)} ${p1(y)}`;
const linha = pts => 'M' + pts.map(P).join('L');
const vezes = (n, faz) => Array.from({ length: n }, (_, k) => faz(k)).join('');

// ───────────────────────── Traços: cada função devolve um pedaço de caminho ─────────────────────────
const circulo = (x, y, r) => `M${P([x - r, y])}a${p1(r)} ${p1(r)} 0 1 0 ${p1(2 * r)} 0a${p1(r)} ${p1(r)} 0 1 0 ${p1(-2 * r)} 0`;
const arco = (x, y, r, de, ate) => `M${P(polar(x, y, r, de))}A${p1(r)} ${p1(r)} 0 ${ate - de > 180 ? 1 : 0} 1 ${P(polar(x, y, r, ate))}`;
/** Marcas de régua, do raio `r` para dentro. */
const marcas = (x, y, r, passo, dentro, de = 0, ate = 360) => vezes(Math.ceil((ate - de) / passo - 1e-9), k => linha([polar(x, y, r, de + k * passo), polar(x, y, r - dentro, de + k * passo)]));
/** Estrela {n/pulo}: n pontas, cada uma ligada à que está `pulo` pontas adiante. */
function estrela(x, y, r, n, pulo, giro = -90) {
    const voltas = ((a, b) => { while (b) [a, b] = [b, a % b]; return a; })(n, pulo);
    return vezes(voltas, v => linha(Array.from({ length: n / voltas }, (_, k) => polar(x, y, r, giro + (v + k * pulo) * 360 / n))) + 'Z');
}
/** Sinal alquímico do diário em volta de (x, y). Só os traçados a régua e compasso. */
export function sinal(nome, x, y, t) {
    const n = v => Math.round(v * 100) / 100, Q = (a, b) => `${n(x + a * t)} ${n(y + b * t)}`;
    return SINAIS[nome].map(([tipo, ...v]) => {
        if (tipo === 'l') return 'M' + v.reduce((d, k, i) => (i % 2 ? [...d, Q(v[i - 1], k)] : d), []).join('L');
        const [a, b, r = .1, de, ate] = v, ponta = g => Q(a + Math.cos(rad(g)) * r, b + Math.sin(rad(g)) * r);
        if (de === undefined) return `M${Q(a - r, b)}a${n(r * t)} ${n(r * t)} 0 1 0 ${n(2 * r * t)} 0a${n(r * t)} ${n(r * t)} 0 1 0 ${n(-2 * r * t)} 0`;
        return `M${ponta(de)}A${n(r * t)} ${n(r * t)} 0 ${ate - de > 180 ? 1 : 0} 1 ${ponta(ate)}`;
    }).join('');
}
export const ELEMENTOS = ['fogo', 'mercurio', 'agua', 'ouro', 'terra', 'enxofre', 'ar', 'prata'];
const DOZE = ['ouro', 'fogo', 'mercurio', 'sal', 'agua', 'ferro', 'prata', 'terra', 'enxofre', 'cobre', 'ar', 'antimonio'];

/**
 * Linhas de força entre 2n polos alternados num círculo de raio `a`, só entre os raios `dentro` e `fora`.
 * Com w = zⁿ, elas são os arcos de círculo que passam por +aⁿ e −aⁿ: basta traçar os arcos e tirar a raiz.
 */
function campo(x, y, n, a, dentro, fora, linhas, giro = 0) {
    const passos = a > 60 ? 15 : 10, folga = a * .055; // cada linha começa na beira do polo, e não no meio dele
    let d = '';
    for (let j = 0; j < linhas; j++) {
        const c = Math.PI * (j + .6) / linhas, trechos = [[]];
        let antes = null;
        for (let i = -passos; i <= passos; i++) {
            const e = Math.exp(5 * Math.sign(i) * (i / passos) ** 2), [nx, ny, dx, dy] = [1 + e * Math.cos(c), e * Math.sin(c), 1 - e * Math.cos(c), -e * Math.sin(c)], q = dx * dx + dy * dy;
            const [u, v] = [(nx * dx + ny * dy) / q, (ny * dx - nx * dy) / q], agora = [a * Math.hypot(u, v) ** (1 / n), Math.atan2(v, u) / n * 180 / Math.PI];
            const cabe = r => r >= dentro && r <= fora, trecho = trechos[trechos.length - 1];
            if (antes && cabe(antes[0]) !== cabe(agora[0])) { // a linha encosta na beira, sem parar antes dela
                const beira = Math.max(antes[0], agora[0]) > fora ? fora : dentro, f = (beira - antes[0]) / (agora[0] - antes[0]);
                trecho.push([beira, antes[1] + (agora[1] - antes[1]) * f]);
                if (cabe(antes[0])) trechos.push([]);
            }
            const polo = Math.min(...[0, 180 / n].map(g => Math.hypot(...polar(0, 0, agora[0], agora[1]).map((v, k) => v - polar(0, 0, a, g)[k]))));
            if (cabe(agora[0]) && polo > folga) trechos[trechos.length - 1].push(agora);
            antes = agora;
        }
        for (let k = 0; k < n; k++) for (const lado of [1, -1]) for (const t of trechos) if (t.length > 1) d += linha(t.map(([r, g]) => polar(x, y, r, giro + k * 360 / n + lado * g)));
    }
    return d;
}
/** Os polos: um círculo com + ou −, um sim e um não. */
const polos = (x, y, n, a, giro = 0) => vezes(2 * n, k => {
    const [u, v] = polar(x, y, a, giro + k * 180 / n), r = a * .055;
    return circulo(u, v, r) + linha([[u - r * .6, v], [u + r * .6, v]]) + (k % 2 ? '' : linha([[u, v - r * .6], [u, v + r * .6]]));
});
/** Linhas de mesmo potencial em volta dos 2n polos: cortam as de força sempre em ângulo reto. */
function potencial(x, y, n, a, s, giro = 0) {
    const e = Math.exp(-s), volta = [];
    for (let c = 0; c < 360; c += 15) {
        const [nx, ny, dx, dy] = [1 + e * Math.cos(rad(c)), e * Math.sin(rad(c)), 1 - e * Math.cos(rad(c)), -e * Math.sin(rad(c))], q = dx * dx + dy * dy;
        const u = (nx * dx + ny * dy) / q, v = (ny * dx - nx * dy) / q;
        volta.push([a * Math.hypot(u, v) ** (1 / n), Math.atan2(v, u) / n * 180 / Math.PI]);
    }
    return vezes(2 * n, k => linha(volta.map(([r, g]) => polar(x, y, r, giro + k * 180 / n + g))) + 'Z');
}
/** Raio reto do sol, com um lado sombreado em linhas, como nas gravuras. */
const raio = (x, y, g, r0, r1, meia, traços = 3) => linha([polar(x, y, r0, g - meia), polar(x, y, r1, g), polar(x, y, r0, g + meia)])
    + vezes(traços, k => linha([polar(x, y, r0, g + meia * k / traços), polar(x, y, k ? r0 + (r1 - r0) * k / traços : r1, g)]));
/** Chama do sol: as duas beiras ondulam juntas e se fecham na ponta. */
function chama(x, y, g, r0, r1, meia) {
    const beira = lado => Array.from({ length: 13 }, (_, i) => { const t = i / 12; return polar(x, y, r0 + (r1 - r0) * t, g + meia * (lado * (1 - t) ** .8 + .75 * Math.sin(t * Math.PI * 2.1) * (.25 + t * .5))); });
    return linha([...beira(-1), ...beira(1).reverse().slice(1)]) + linha(beira(0).slice(0, 10));
}
const sol = (x, y, r0, r1, n, giro = 0, ponta = .82) => vezes(n, k => raio(x, y, giro + k * 360 / n, r0, r1, 100 / n, r1 - r0 > 40 ? 3 : 1) + chama(x, y, giro + (k + .5) * 360 / n, r0, r0 + (r1 - r0) * ponta, 72 / n));

/** Corrente de Steiner: n círculos que se tocam e enchem o anel entre `R` e o raio de dentro. */
function corrente(R, n) {
    const s = Math.sin(Math.PI / n), dentro = R * (1 - s) / (1 + s);
    return { dentro, elo: (R - dentro) / 2, meio: (R + dentro) / 2 };
}
/** Círculo que toca outros três, no vão entre eles (teorema de Descartes, com os centros como números complexos). */
function noVao(a, b, c) {
    const [k1, k2, k3] = [a, b, c].map(o => 1 / o.r), k = k1 + k2 + k3 + 2 * Math.sqrt(k1 * k2 + k2 * k3 + k3 * k1);
    const z = [[a, k1], [b, k2], [c, k3]].map(([o, q]) => [o.x * q, o.y * q]), mul = ([a, b], [c, d]) => [a * c - b * d, a * d + b * c];
    const [m, n, o] = [mul(z[0], z[1]), mul(z[1], z[2]), mul(z[2], z[0])], [u, v] = [m[0] + n[0] + o[0], m[1] + n[1] + o[1]], h = Math.hypot(u, v);
    const q = [Math.sqrt((h + u) / 2), Math.sign(v || 1) * Math.sqrt((h - u) / 2)], soma = [z[0][0] + z[1][0] + z[2][0], z[0][1] + z[1][1] + z[2][1]];
    // das duas raízes, a do vão é a que encosta de verdade nos três
    return [1, -1].map(s => ({ x: (soma[0] + 2 * s * q[0]) / k, y: (soma[1] + 2 * s * q[1]) / k, r: 1 / k }))
        .sort((p, q) => Math.abs(Math.hypot(p.x - a.x, p.y - a.y) - p.r - a.r) - Math.abs(Math.hypot(q.x - a.x, q.y - a.y) - q.r - a.r))[0];
}

/** Símbolo pequeno, para dentro de um elo. `giro` é para onde ele olha; os maiores ganham mais detalhe. */
const MIUDOS = {
    campo: (x, y, r, giro) => circulo(x, y, r * .92) + campo(x, y, 3, r * .54, r * .2, r * .92, r > 90 ? 8 : 5, giro) + polos(x, y, 3, r * .54, giro) + (r > 90 ? potencial(x, y, 3, r * .54, 1.2, giro) : '') + circulo(x, y, r * .2) + circulo(x, y, r * .17) + sinal('ouro', x, y, r * .1),
    sol: (x, y, r, giro, k) => circulo(x, y, r * .92) + sol(x, y, r * .46, r * .9, r > 90 ? 12 : 8, giro) + circulo(x, y, r * .46) + circulo(x, y, r * .41) + estrela(x, y, r * .41, r > 90 ? 12 : 6, r > 90 ? 5 : 2, giro) + sinal(DOZE[k % 12], x, y, r * .1),
    corrente: (x, y, r, giro, k) => {
        const { dentro, elo, meio } = corrente(r * .92, 8);
        return circulo(x, y, r * .92) + circulo(x, y, dentro) + circulo(x, y, dentro * .94) + estrela(x, y, dentro * .94, 8, 3, giro) + vezes(8, i => {
            const [a, b] = polar(x, y, meio, giro + i * 45);
            // nos elos grandes cabe outro símbolo inteiro: um dentro do outro, dentro do outro
            return circulo(a, b, elo) + (elo > 32 ? MIUDOS[['sol', 'corrente', 'estrela', 'campo'][(i + k) % 4]](a, b, elo, giro + i * 45, i + k) : circulo(a, b, elo * .82) + sinal(ELEMENTOS[(i + k) % 8], a, b, elo * .5));
        });
    },
    estrela: (x, y, r, giro, k) => circulo(x, y, r * .93) + circulo(x, y, r * .9) + circulo(x, y, r * .72) + marcas(x, y, r * .9, r > 90 ? 3.75 : 15, r * .035) + estrela(x, y, r * .72, 7, 3, giro) + estrela(x, y, r * .72, 7, 2, giro)
        + (r > 90 ? estrela(x, y, r * .72, 14, 5, giro) + vezes(7, i => circulo(...polar(x, y, r * .72, giro + i * 360 / 7), r * .045)) : '') + circulo(x, y, r * .16) + sinal(DOZE[k % 12], x, y, r * .1)
        + vezes(7, i => sinal(DOZE[(i + k) % 12], ...polar(x, y, r * .8, giro + (i + .5) * 360 / 7), r * .05)),
};

// ───────────────────────── Os cinco símbolos ─────────────────────────
const RUNAS = 'ARCANO LEI MANA MEDIDA ';
/** Texto em runas dando a volta inteira no raio `r`. O nome do caminho leva o raio: igual em todo cartão. */
const runas = (r, tamanho, repete) => `<path id="runas-${r}" stroke="none" d="M${r} 0A${r} ${r} 0 1 1 ${P(polar(0, 0, r, 359.9))}"/><text font-size="${tamanho}"><textPath href="#runas-${r}" textLength="${Math.round(2 * Math.PI * r - tamanho * .3)}">${RUNAS.repeat(repete)}</textPath></text>`;
const traco = (d, peso) => `<path d="${d}"${peso ? ` stroke-width="${peso}"` : ''}/>`;
const camada = (R, classe, dentro) => `<svg class="${classe}" viewBox="${-R} ${-R} ${2 * R} ${2 * R}" width="${2 * R}" height="${2 * R}">${dentro}</svg>`;
const aneis = (...rs) => rs.map(r => circulo(0, 0, r)).join('');
/** Os sinais em volta do centro, de pé para quem olha de fora. */
const emVolta = (nomes, r, t, giro = 0) => nomes.map((nome, k) => `<path transform="rotate(${p1(giro + k * 360 / nomes.length)})" d="${sinal(nome, 0, -r, t)}"/>`).join('');

const grau1 = () => camada(215, 'gira', traco(aneis(152, 158, 186, 210, 213) + estrela(0, 0, 152, 8, 3, 22.5) + marcas(0, 0, 210, 3.75, 5)) + emVolta(ELEMENTOS, 172, 9, 22.5) + runas(191, 15, 2));

const grau2 = () => camada(284, 'gira', traco(campo(0, 0, 4, 134, 57, 184, 9), .8)
    + traco(potencial(0, 0, 4, 134, .8) + potencial(0, 0, 4, 134, 1.6), .6)
    + traco(aneis(57, 184, 188, 212, 236, 245, 278, 282) + estrela(0, 0, 134, 8, 3, 0) + marcas(0, 0, 245, 3, 6) + marcas(0, 0, 245, 15, 9) + estrela(0, 0, 278, 24, 4) + polos(0, 0, 4, 134))
    + emVolta(ELEMENTOS, 200, 8, 22.5) + runas(218, 15, 3));

const grau3 = () => camada(345, 'gira', traco(campo(0, 0, 6, 104, 57, 140, 6), .7) + traco(polos(0, 0, 6, 104), .6)
    + traco(aneis(57, 140, 144, 166, 186, 190) + estrela(0, 0, 140, 12, 4, 0) + marcas(0, 0, 186, 2.5, 7) + marcas(0, 0, 186, 15, 20) + sol(0, 0, 190, 342, 12, 0, .73)
        + vezes(12, k => circulo(...polar(0, 0, 318, 15 + k * 30), 15) + circulo(...polar(0, 0, 318, 15 + k * 30), 12.5) + arco(0, 0, 318, 18 + k * 30, 29 + k * 30) + arco(0, 0, 318, 31 + k * 30, 42 + k * 30)))
    + emVolta(DOZE, 318, 7.5, 15) + runas(149, 14, 2));

/** O miolo dos dois últimos graus: campo, estrela e um sol curto, até o raio 172. */
const miolo = () => traco(campo(0, 0, 6, 84, 56, 108, 4) + polos(0, 0, 6, 84), .7)
    + traco(aneis(56, 108, 111, 127, 130) + estrela(0, 0, 108, 12, 4, 0) + marcas(0, 0, 127, 5, 5) + marcas(0, 0, 127, 15, 16) + sol(0, 0, 130, 173, 16));

function grau4() {
    const n = 8, R = 398, { dentro, elo, meio } = corrente(R, n), elos = Array.from({ length: n }, (_, k) => { const [x, y] = polar(0, 0, meio, k * 45); return { x, y, r: elo }; });
    const feitio = ['corrente', 'sol', 'corrente', 'campo'];
    const vaos = vezes(n, k => {
        const [a, b] = [elos[k], elos[(k + 1) % n]], fora = noVao(a, b, { x: 0, y: 0, r: -R }), perto = noVao(a, b, { x: 0, y: 0, r: dentro });
        return circulo(fora.x, fora.y, fora.r) + circulo(fora.x, fora.y, fora.r * .82) + sinal(DOZE[k], fora.x, fora.y, fora.r * .5) + circulo(perto.x, perto.y, perto.r);
    });
    return camada(442, 'gira volta', traco(aneis(R, 402, 426, 440) + marcas(0, 0, 440, 2, 6) + marcas(0, 0, 440, 10, 11) + elos.map(o => circulo(o.x, o.y, o.r)).join('') + vaos)
        + traco(elos.map((o, k) => MIUDOS[feitio[k % 4]](o.x, o.y, o.r, k * 45, k)).join(''), .7) + runas(408, 15, 5))
        + camada(180, 'gira', traco(aneis(dentro - 1)) + miolo());
}

/** Espiral de Doyle (5, 14): os centros são aᵐ·bⁿ. Os números resolvem a⁵ = b¹⁴ com os três primeiros círculos se tocando. */
const DOYLE = { a: [0.510084299, 0.083215912], b: [0.182172964, 0.478518919], r: 0.252880884 }; // log do tamanho, ângulo
function grauS() {
    const no = (m, n) => { const s = m * DOYLE.a[0] + n * DOYLE.b[0], t = m * DOYLE.a[1] + n * DOYLE.b[1], d = 250 * Math.exp(s); return { x: d * Math.cos(t), y: d * Math.sin(t), r: d * DOYLE.r, d, t: t * 180 / Math.PI }; };
    // a parte do cartão que o símbolo alcança, a partir do custo
    const X = [-1160, 150], Y = [-130, 1900], feitio = ['corrente', 'campo', 'sol', 'estrela'];
    const aparece = o => o.x + o.r > X[0] && o.x - o.r < X[1] && o.y + o.r > Y[0] && o.y - o.r < Y[1];
    let fortes = '', finos = '';
    for (let n = 0; n < 14; n++) for (let m = -20; m < 20; m++) {
        const o = no(m, n), [a, b, c] = [no(m + 1, n), no(m, n + 1), no(m + 1, n - 1)];
        if (o.d + o.r < 206 || o.d > 2400) continue;
        if (aparece(o)) { fortes += circulo(o.x, o.y, o.r); finos += MIUDOS[feitio[(((m + 2 * n) % 4) + 4) % 4]](o.x, o.y, o.r, o.t, m + n + 20); }
        for (const [p, q] of [[a, b], [a, c]]) { const v = noVao(o, p, q); if (aparece(v)) { fortes += circulo(v.x, v.y, v.r); finos += circulo(v.x, v.y, v.r * .8) + sinal(DOZE[(m + n + 40) % 12], v.x, v.y, v.r * .45); } }
    }
    const furo = `M0 0H${X[1] - X[0]}V${Y[1] - Y[0]}H0Z${circulo(-X[0], -Y[0], 206)}`; // o miolo que gira pousa neste furo
    return `<svg class="parado" viewBox="${X[0]} ${Y[0]} ${X[1] - X[0]} ${Y[1] - Y[0]}" style="left: ${X[0]}px; top: ${Y[0]}px; width: ${X[1] - X[0]}px; height: ${Y[1] - Y[0]}px; clip-path: path(evenodd, '${furo}')">${traco(fortes)}${traco(finos, .7)}</svg>`
        + camada(206, 'gira', miolo() + traco(aneis(176, 180, 200, 204) + marcas(0, 0, 204, 3, 4)) + runas(184, 13, 2));
}

const FEITOS = { 1: grau1, 2: grau2, 3: grau3, 4: grau4, S: grauS }, guardados = {};
/** O símbolo de um grau ('1' a '4' ou 'S'), pronto para pôr atrás do custo. */
export function simbolo(grau) {
    const g = String(grau).toUpperCase(), chave = FEITOS[g] ? g : 1;
    return guardados[chave] ??= `<i class="carta-simbolo" aria-hidden="true">${FEITOS[chave]()}</i>`;
}

/** O esboço do canto de baixo: um compasso aberto e dois sinais, só o começo de uma ideia. */
export const ESBOCO = (() => {
    const x = 62, y = 238, parte = (i, d) => `<path style="--i: ${i}" d="${d}"/>`;
    return `<svg class="carta-sigilos" viewBox="0 0 340 300" aria-hidden="true">${parte(0, circulo(x, y, 66) + estrela(x, y, 66, 3, 1))}${parte(1, arco(x, y, 98, -100, 12) + marcas(x, y, 98, 7.5, 4, -98, 12))}${parte(2, sinal('mercurio', ...polar(x, y, 122, -72), 9) + sinal('ouro', ...polar(x, y, 122, -28), 8))}</svg>`;
})();
