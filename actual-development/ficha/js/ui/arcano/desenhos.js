// Selos, sinais e diagramas do diário. Tudo é desenhado em volta de (0, 0) pela pena de pena.js.
import { TINTA, SEPIA, RUBRO, GRAFITE, RUNA, MIUDA, AGUDA, GOTICA, TITULO, FRAKTUR, grau } from './pena.js';

const VOLTA = Math.PI * 2;
const polar = (g, r) => [Math.cos(grau(g)) * r, Math.sin(grau(g)) * r];
const disco = (x, y, r) => Array.from({ length: 48 }, (_, i) => [x + Math.cos(i / 48 * VOLTA) * r, y + Math.sin(i / 48 * VOLTA) * r]);

/* ── Sinais alquímicos, num quadrado de -1 a 1: c círculo, a arco (graus), l linha, s curva, p ponto ── */
const FOGO = ['l', 0, -.85, .8, .6, -.8, .6, 0, -.85], AGUA = ['l', 0, .85, .8, -.6, -.8, -.6, 0, .85];
export const SINAIS = {
    ouro: [['c', 0, 0, .78], ['p', 0, 0]],
    prata: [['a', 0, 0, .8, 50, 310], ['a', .42, 0, .62, 82, 278]],
    mercurio: [['c', 0, -.15, .38], ['a', 0, -.88, .38, 0, 180], ['l', 0, .23, 0, .95], ['l', -.32, .58, .32, .58]],
    enxofre: [['l', 0, -.95, .58, .08, -.58, .08, 0, -.95], ['l', 0, .08, 0, .95], ['l', -.34, .52, .34, .52]],
    sal: [['c', 0, 0, .75], ['l', -.75, 0, .75, 0]],
    cobre: [['c', 0, -.42, .46], ['l', 0, .04, 0, .95], ['l', -.34, .5, .34, .5]],
    ferro: [['c', -.16, .2, .54], ['l', .22, -.2, .82, -.82], ['l', .38, -.84, .84, -.84, .84, -.38]],
    chumbo: [['l', -.2, -.95, -.2, .4], ['l', -.52, -.62, .18, -.62], ['s', -.2, -.1, .1, -.32, .42, -.12, .36, .2, .1, .5, .16, .82, .46, .8]],
    estanho: [['s', -.62, -.42, -.42, -.82, -.04, -.78, .02, -.4, -.26, .02, -.66, .34], ['l', -.66, .34, .74, .34], ['l', .36, -.3, .36, .95]],
    antimonio: [['c', 0, .4, .48], ['l', 0, -.08, 0, -.95], ['l', -.34, -.56, .34, -.56]],
    fogo: [FOGO], agua: [AGUA],
    ar: [FOGO, ['l', -.7, .02, .7, .02]], terra: [AGUA, ['l', -.7, -.02, .7, -.02]],
    vitriolo: [['c', -.35, 0, .4], ['l', .05, 0, .95, 0], ['l', .72, -.3, .72, .3]],
    pedra: [['c', 0, 0, .95], ['l', 0, -.95, .82, .47, -.82, .47, 0, -.95], ['l', -.4, -.2, .4, -.2, .4, .45, -.4, .45, -.4, -.2], ['c', 0, .12, .31]],
    sublimar: [['l', -.85, .6, .85, .6], ['s', -.85, .25, -.4, .22, -.36, -.3, 0, -.62, .36, -.3, .4, .22, .85, .25]],
    noite: [['a', 0, 0, .85, 40, 320], ['a', .45, 0, .62, 76, 284], ['l', .5, -.26, .5, .26], ['l', .27, 0, .73, 0]],
    dia: [['c', 0, 0, .42], ['p', 0, 0], ...[0, 45, 90, 135, 180, 225, 270, 315].map(g => ['l', ...polar(g, .56), ...polar(g, .95)])],
    olho: [['s', -.95, 0, -.45, -.42, 0, -.54, .45, -.42, .95, 0], ['s', -.95, 0, -.45, .4, 0, .52, .45, .4, .95, 0], ['c', 0, 0, .34], ['p', 0, 0]],
    gota: [['s', 0, -.95, .3, -.3, .55, .2, .4, .7, 0, .9, -.4, .7, -.55, .2, -.3, -.3, 0, -.95], ['a', 0, .25, .32, 20, 90]],
    coracao: [['s', 0, -.35, .3, -.75, .75, -.6, .72, -.05, .3, .5, 0, .9, -.3, .5, -.72, -.05, -.75, -.6, -.3, -.75, 0, -.35], ['s', .1, -.5, .2, -.9, .5, -.95], ['s', -.05, -.5, -.1, -.85, -.35, -.98]],
    osso: [['l', -.42, .28, .28, -.42], ['l', -.28, .42, .42, -.28], ['a', .42, -.6, .22, 150, 380], ['a', .6, -.42, .22, 240, 480], ['a', -.42, .6, .22, -30, 200], ['a', -.6, .42, .22, 60, 300]],
    chave: [['c', 0, -.55, .34], ['l', 0, -.2, 0, .95], ['l', 0, .9, .38, .9], ['l', 0, .6, .28, .6]],
    dente: [['s', -.5, -.7, -.2, -.5, 0, -.62, .25, -.5, .5, -.7, .6, -.2, .4, .3, .3, .9, .1, .3, 0, .1, -.12, .3, -.3, .9, -.42, .3, -.6, -.2, -.5, -.7]],
    semente: [['s', 0, .9, -.5, .3, -.3, -.4, 0, -.9, .3, -.4, .5, .3, 0, .9], ['l', 0, .9, 0, -.3], ['l', 0, .3, .24, 0], ['l', 0, .3, -.24, 0]],
};
const DEUSAS = ['fogo', 'agua', 'noite', 'terra', 'ar', 'dia'];

export function sinal(p, nome, x, y, t, o = {}) {
    const q = { w: Math.max(.8, t * .11), treme: Math.min(.5, t * .03), ponta: 2, ...o };
    for (const [tipo, ...n] of SINAIS[nome]) {
        const par = n.reduce((v, k, i) => (i % 2 ? v[v.length - 1].push(y + k * t) : v.push([x + k * t]), v), []);
        if (tipo === 'c') p.circulo(x + n[0] * t, y + n[1] * t, n[2] * t, q);
        else if (tipo === 'a') p.arco(x + n[0] * t, y + n[1] * t, n[2] * t, grau(n[3]), grau(n[4]), q);
        else if (tipo === 'p') p.pingo(x + n[0] * t, y + n[1] * t, Math.max(.9, t * .12), q);
        else if (tipo === 's') p.curva(par, q);
        else for (let i = 1; i < par.length; i++) p.reta(...par[i - 1], ...par[i], { passa: t * .08, ...q });
    }
}

/* ── Selos: cada nível é um raio; numa tela maior o selo ganha mais anéis, nunca estica ── */
export const NIVEIS = [155, 197, 244, 285, 345, 374];
/** Até onde o selo é fechado. No nível 345 só há satélites e ramos depois do anel de 286: a escrita entra entre eles. */
export const miolo = R => R === 345 ? 286 : R;

/** Desenha só dentro (ou só fora) da fatia [de, ate], em graus. */
function fatia(p, de, ate, desenha) {
    p.ctx.save();
    p.ctx.beginPath();
    p.ctx.moveTo(0, 0);
    p.ctx.arc(0, 0, 600, grau(de), grau(ate));
    p.ctx.closePath();
    p.ctx.clip();
    desenha();
    p.ctx.restore();
}

/** Arcanismo, "a magia lógica": régua, compasso e um anel que ainda não fechou. */
export function seloArcano(p, R, emblema) {
    const [ABRE, FECHA] = [-24, 34];
    const lapis = { cor: GRAFITE, w: .8, a: .5, treme: .4 };
    const aberto = R >= 285 ? 245 : R >= 244 ? 198 : 156; // daqui para fora o anel ainda não fechou
    const anel = (r, o) => r < aberto ? p.circulo(0, 0, r, o)
        : (p.arco(0, 0, r, grau(FECHA), grau(ABRE + 360), { abre: 1.2, ...o }), p.arco(0, 0, r, grau(ABRE), grau(FECHA), { ...lapis, w: .6 }));
    const semPalavra = r => p.roda('aqui falta a palavra', 0, 0, r, { fonte: `16px ${GOTICA}`, cor: RUBRO, cheio: false, de: grau(ABRE + 5) });
    const naVolta = (texto, r, o) => r < aberto ? p.roda(texto, 0, 0, r, o)
        : (fatia(p, FECHA, ABRE + 360, () => p.roda(texto, 0, 0, r, o)), fatia(p, ABRE, FECHA, () => p.roda(texto, 0, 0, r, { ...o, cor: GRAFITE, a: .28 })));

    // construção a lápis: eixos, diagonais e circunferências de apoio
    for (const g of [0, 30, 60, 90, 120, 150]) p.reta(...polar(g, -R * (g % 90 ? 1.02 : 1.1)), ...polar(g, R * (g % 90 ? 1.02 : 1.1)), { ...lapis, w: g % 90 ? .5 : .8 });
    for (const [x, y] of p.vertices(0, 0, R * .5, 6)) p.circulo(x, y, R * .5, { ...lapis, w: .5, a: .32 });

    p.ctx.globalAlpha = .92;
    p.ctx.drawImage(emblema, -42, -42, 84, 84);
    anel(50, { w: 1.7 }); anel(53.5, { w: .7 });
    p.roda('ARCANO LEI MANA ', 0, 0, 59, { fonte: `12px ${RUNA}` });
    anel(73, { w: .8 }); anel(77, { w: 2.3 });
    p.riscos(0, 0, 78, 82, 72, { forte: 6, mais: 3, w: .8 });

    // hexagrama: fogo hachurado, água vazia
    const [f, F] = [p.vertices(0, 0, 134, 3), p.vertices(0, 0, 151, 3)];
    p.hachura([F, f], { ang: .5, passo: 2.8, w: .9, a: .75 });
    for (const giro of [-90, 90]) for (const [r, w] of [[151, 1.8], [134, .9]]) p.estrela(0, 0, r, 3, 1, { giro: grau(giro), w });
    p.vertices(0, 0, 151, 6).forEach(([x, y], i) => p.pingo(x, y, i % 2 ? 1.6 : 2.4));
    ['ouro', 'mercurio', 'prata', 'enxofre', 'antimonio', 'sal'].forEach((s, i) => sinal(p, s, ...polar(-90 + i * 60, 111), 9, { w: 1.3 }));
    [...'MANLEI'].forEach((c, i) => {
        const [x, y] = polar(-60 + i * 60, 117);
        p.raspa(x, y, 17);
        p.circulo(x, y, 17, { w: 1.4 }); p.circulo(x, y, 13.5, { w: .6 });
        p.escreve(c, x, y + 5.5, { fonte: `15px ${RUNA}`, alinha: 'center' });
    });
    anel(151, { w: .7 }); anel(155, { w: 2.5 });
    if (R < 197) return;

    naVolta('Magia é a arte de transmutar potencial em realidade; só emerge quando vontade e propósito moldam a energia — ', 163, { fonte: `11.5px ${MIUDA}`, a: .9 });
    anel(180, { w: .9 });
    p.riscos(0, 0, 181, 185, 180, { forte: 5, mais: 3, w: .6, a: .7 });
    for (let g = 0; g < 360; g += 30) p.escreve(String(g || 360), ...polar(g - 90 + 4, 188), { fonte: `10px ${GOTICA}`, ang: grau(g + 4), a: .8 });
    anel(193.5, { w: .7 }); anel(197.5, { w: 1.9 });
    if (R < 244) return semPalavra(163);

    for (const giro of [-90, -60]) {
        const v = p.estrela(0, 0, 240, 6, 1, { giro: grau(giro), w: 1.1 });
        v.forEach(([x, y], i) => i % 2 && p.hachura([[[x, y], ...[-1, 1].map(k => polar(giro + i * 60 + k * 8.6, 211))]], { ang: grau(giro + i * 60), passo: 2.6, a: .7 }));
    }
    p.estrela(0, 0, 240, 12, 5, { w: .5, a: .4, cor: SEPIA });
    p.vertices(0, 0, 240, 6).forEach(([x, y], i) => i % 3 && p.arco(x, y, 20, Math.atan2(-y, -x) - .52, Math.atan2(-y, -x) + .52, { w: .8, cor: RUBRO }));
    p.escreve('60°', 214, -96, { fonte: `12px ${GOTICA}`, cor: RUBRO, alinha: 'right' });
    anel(240, { w: .8 }); anel(244.5, { w: 2.2 });
    [45, 135, 225, 315].forEach((g, i) => {
        const [x, y] = polar(g, 219);
        p.raspa(x, y, 25);
        p.circulo(x, y, 25, { w: 1.6 }); p.circulo(x, y, 21.5, { w: .6 });
        if (i) p.estrela(x, y, 15, i + 1, 1, { w: 1.1 }); else p.pingo(x, y, 3);
        if (i === 3) p.estrela(x, y, 15, 4, 2, { w: .7 });
        p.escreve(`${i + 1}°`, x, y + 37, { fonte: `13px ${GOTICA}`, alinha: 'center', cor: RUBRO });
    });
    if (R < 285) return semPalavra(201);

    naVolta('A MANA E O NOME DADO A MAGIA SEM FORMA   ', 253, { fonte: `22px ${RUNA}`, treme: .05 });
    anel(277.5, { w: .8 }); anel(281.5, { w: 3 }); anel(286, { w: .7 });
    semPalavra(256);
    if (R < 345) return;

    [[-56, 50, 5, 2, 'mercurio', 'VONTADE '], [64, 58, 7, 3, 'pedra', 'PROPOSITO '], [172, 40, 8, 3, 'enxofre', 'FORMA ']].forEach(([g, r, n, k, s, t]) => {
        const [x, y] = polar(g, 286);
        p.raspa(x, y, r);
        p.reta(0, 0, x, y, { ...lapis, a: .35 });
        p.circulo(x, y, r, { w: 2.2 }); p.circulo(x, y, r - 4, { w: .7 }); p.circulo(x, y, r - 17, { w: .9 });
        p.roda(t, x, y, r - 14, { fonte: `11px ${RUNA}` });
        p.estrela(x, y, r - 18, n, k, { w: .9 });
        p.raspa(x, y, (r - 18) * .36);
        sinal(p, s, x, y, (r - 18) * .34, { w: 1.2 });
    });
    if (R < 374) return;
    naVolta('G A Y A   T H A L A S Y A   A G N I   Z E P H Y R A   ', 354, { fonte: `15px ${RUNA}`, a: .6 });
    p.tracejado(0, 0, 374, { ...lapis, passo: 7, cheio: .4 });
}

/** Ramo que se divide até sumir: veias de Mana. */
function ramo(p, x, y, g, l, w, o = {}) {
    if (l < 5 || w < .3) return;
    const pts = [[x, y]];
    for (let i = 0; i < 3; i++) { g += p.entre(-.28, .28); x += Math.cos(g) * l / 3; y += Math.sin(g) * l / 3; pts.push([x, y]); }
    p.curva(pts, { w, ponta: 1, treme: .3, ...o });
    for (const d of [-1, 1]) if (p.rnd() < .86) ramo(p, x, y, g + d * p.entre(.25, .7), l * p.entre(.55, .8), w * .66, o);
}

/** Feromancia, "a magia da alma": nada é reto, nada é concêntrico, e o vermelho entra. */
export function seloAlma(p, R, emblema) {
    const lapis = { cor: GRAFITE, w: .7, a: .42, treme: .8 };
    for (const [x, y, k] of [[9, -7, .97], [-11, 5, .84], [4, 12, .66]]) p.circulo(x, y, R * k, lapis);
    for (const g of [17, 107, 62]) p.reta(...polar(g, -R * 1.05), ...polar(g, R * 1.05), lapis);

    for (let i = 0; i < 44; i++) p.reta(...polar(i * 360 / 44 + p.entre(-2, 2), 71), ...polar(i * 360 / 44, 71 - (i % 2 ? 5 : 9)), { w: .8, a: .7, ponta: 2 });
    p.ctx.globalAlpha = 1;
    p.ctx.drawImage(emblema, -35, -69, 70, 136);
    [0, 1.1, 2.2].forEach((fase, i) => p.onda(0, 0, 74 + i * 2.5, { alt: 3.2, n: 19, fase, w: 1.3 - i * .35, a: .85 - i * .2 }));
    for (let i = 0; i < 19; i++) ramo(p, ...polar(i * 360 / 19 + p.entre(-4, 4), 83), grau(i * 360 / 19), p.entre(22, 34), 2.4, i % 4 ? {} : { cor: RUBRO });
    // lua grossa: a sobra entre dois círculos fora de centro
    p.hachura([disco(0, 0, 155), disco(-7, 8, 143)], { ang: .9, passo: 2.3, w: 1.1, a: .8 });
    p.hachura([disco(0, 0, 155), disco(-7, 8, 143)], { ang: -.5, passo: 3.4, w: .8, a: .7 });
    p.circulo(-7, 8, 143, { w: 1.3 }); p.circulo(0, 0, 155, { w: 2.6 });
    if (R < 197) return;

    const letras = [...'SANGUE.OSSO.ALMA.CAOS.TOQUE.ONDA.FORMA.'];
    letras.forEach((c, i) => {
        const g = i * 360 / letras.length;
        p.ctx.save();
        p.ctx.rotate(grau(g));
        p.escreve(c, p.entre(-2, 2), -165 + p.entre(-3, 2), { fonte: `${Math.round(p.entre(20, 28))}px ${RUNA}`, ang: p.entre(-.16, .16), alinha: 'center', a: p.entre(.65, .95), cor: i > 11 && i < 16 ? RUBRO : TINTA });
        p.ctx.restore();
    });
    p.onda(0, 0, 189.5, { alt: 2, n: 46, w: 1.1 }); p.circulo(2, 1, 197, { w: 2.1 });
    if (R < 244) return;

    p.circulo(0, 0, 215, { w: 1 }); p.circulo(-1, 1, 226, { w: 1 });
    for (let i = 0; i < 90; i++) p.reta(...polar(i * 4, 215), ...polar(i * 4 + 3, 226), { w: .6, a: .6 });
    [['olho', 25], ['gota', 15], ['coracao', 27], ['osso', 17], ['semente', 22], ['dente', 15], ['chave', 20], ['prata', 16]].forEach(([s, r], i) => {
        const [x, y] = polar(i * 45 + [0, 9, -4, 7, -8, 3, 10, -6][i], 220);
        p.raspa(x, y, r);
        p.circulo(x, y, r, { w: 1.8 }); p.circulo(x + 1, y - 1, r - 3.5, { w: .6 });
        sinal(p, s, x, y, r * .62, { w: 1.2, cor: s === 'coracao' || s === 'gota' ? RUBRO : TINTA });
    });
    p.circulo(0, 0, 245, { w: 1.4 }); p.circulo(3, -2, 247, { w: .7 });
    if (R < 285) return;

    for (let i = 0; i < 64; i++) { // espinhos
        const g = i * 360 / 64;
        p.curva([polar(g, 244), polar(g + 1.2, 252), polar(g + 4, p.entre(258, 266))], { w: p.entre(6, 10), afina: 1, treme: .2, bico: grau(g) });
    }
    p.roda('quem toca a alma também é tocado; tentar curar e ferir, tentar criar e destruir — ', 0, 0, 270, { fonte: `11.5px ${MIUDA}`, cor: RUBRO, a: .9 });
    p.circulo(-2, 1, 284, { w: 2.4 }); p.circulo(2, -1, 286, { w: .9 });
    if (R < 345) return;

    [205, 330, 95].forEach((g, i) => { // ondas que se cruzam
        p.ctx.save();
        p.ctx.beginPath(); p.ctx.rect(-600, -600, 1200, 1200); p.ctx.arc(0, 0, 287, 0, VOLTA); p.ctx.clip('evenodd');
        for (let r = 14; r < 74; r += 9) p.circulo(...polar(g, 288), r, { cor: SEPIA, w: 1.1 - r * .008, a: .75 - r * .007 });
        p.ctx.restore();
    });
    [[158, 46, 'olho'], [38, 38, 'coracao'], [268, 34, 'semente']].forEach(([g, r, s]) => {
        const [x, y] = polar(g, 290);
        p.raspa(x, y, r);
        p.circulo(x, y, r, { w: 2.2 }); p.onda(x, y, r - 5, { alt: 1.4, n: 22, w: .8 }); p.circulo(x, y, r - 17, { w: .9 });
        p.roda('ALMA ', x, y, r - 14.5, { fonte: `10px ${RUNA}`, cor: RUBRO });
        sinal(p, s, x, y, (r - 18) * .78, { w: 1.3 });
    });
    for (let i = 0; i < 30; i++) ramo(p, ...polar(i * 12 + p.entre(-3, 3), 287), grau(i * 12), p.entre(10, 20), 1.7, { cor: i % 5 ? SEPIA : RUBRO, a: .7 });
    for (const g of [185, 232, 300, 352, 66, 122]) { // gavinhas
        const [x, y] = polar(g, 288), [z, k] = polar(g + 5, 326);
        p.curva([[x, y], polar(g + 1, 306), [z, k]], { w: 2 });
        p.espiral(z + Math.cos(grau(g + 60)) * 7, k + Math.sin(grau(g + 60)) * 7, 10, 1.7, { giro: grau(g + 240), w: 1.3, sentido: g % 2 ? 1 : -1 });
    }
    if (R < 374) return;
    p.roda('s a n g u e   m e m o r i a   o s s o   v o n t a d e   ', 0, 0, 356, { fonte: `15px ${RUNA}`, a: .55 });
    p.onda(0, 0, 374, { ...lapis, alt: 4, n: 60 });
}

/** Teurgia, "a magia das deusas": seis astros em volta de um. */
export function seloDeusas(p, R) {
    const lapis = { cor: GRAFITE, w: .6, a: .45, treme: .5 };
    for (let i = 0; i < 6; i++) p.reta(...polar(i * 30, -R * 1.04), ...polar(i * 30, R * 1.04), lapis);
    p.circulo(0, 0, 26, { w: 1.2 });
    p.vertices(0, 0, 26, 6).forEach(([x, y]) => p.circulo(x, y, 26, { w: .9 }));
    p.circulo(0, 0, 52, { w: 1.8 }); p.circulo(0, 0, 56, { w: .7 });
    p.estrela(0, 0, 118, 6, 2, { w: 1.2 }); p.estrela(0, 0, 118, 6, 1, { w: .7 });
    p.riscos(0, 0, 57, 62, 60, { w: .7 });
    DEUSAS.forEach((s, i) => {
        const [x, y] = polar(-90 + i * 60, 116);
        p.raspa(x, y, 31);
        p.circulo(x, y, 31, { w: 1.9 }); p.circulo(x, y, 27, { w: .7 });
        if (s === 'noite') p.hachura([disco(x, y, 27)], { ang: .7, passo: 3, w: .7, a: .5 });
        sinal(p, s, x, y, 15, { w: 1.6, cor: s === 'fogo' ? RUBRO : TINTA });
    });
    p.circulo(0, 0, 151, { w: .8 }); p.circulo(0, 0, 155, { w: 2.3 });
    if (R < 197) return;
    p.roda('Agni · Thalasya · Nixya · Gaya · Zephyra · Aurorya · ', 0, 0, 164, { fonte: `23px ${TITULO}`, de: -Math.PI / 2 - .2 });
    p.circulo(0, 0, 187, { w: .8 }); p.circulo(0, 0, 191, { w: 1.6 });
    if (R < 244) return;
    for (let i = 0; i < 32; i++) {
        const g = i * 360 / 32;
        if (i % 2) p.curva([polar(g, 193), polar(g + 2.4, 207), polar(g - 2.4, 221), polar(g + 1, 238)], { w: 1.6 });
        else { const v = [polar(g - 3.4, 193), polar(g, 243), polar(g + 3.4, 193)]; p.hachura([v], { ang: grau(g), passo: 2.4 }); p.reta(...v[0], ...v[1], { w: 1.2 }); p.reta(...v[1], ...v[2], { w: 1.2 }); }
    }
}

/** Tentativa de círculo: a semente escolhe anéis, estrela, satélites e miolo. */
export function tentativa(p, r) {
    const { rnd, entre } = p, um = v => v[Math.floor(rnd() * v.length)];
    const giro = um([-90, 90, 0, -45, 45]);
    p.reta(-r * 1.15, 0, r * 1.15, 0, { cor: GRAFITE, w: .5, a: .4 }); p.reta(0, -r * 1.15, 0, r * 1.15, { cor: GRAFITE, w: .5, a: .4 });
    p.circulo(0, 0, r, { w: 1.5 });
    const dentro = r * um([.7, .76, .82, .9]);
    um([() => p.circulo(0, 0, dentro, { w: .8 }), () => p.tracejado(0, 0, dentro, { w: 1, passo: 6 }), () => p.onda(0, 0, dentro, { alt: 1.6, n: 16, w: .9 }), () => p.riscos(0, 0, dentro, r, 36, { w: .7 })])();
    if (r > 26 && dentro < r * .8 && rnd() < .7) p.roda(um(['MANA ', 'LEI ', 'ALMA ', 'FORMA ']), 0, 0, dentro + 2.5, { fonte: `${Math.round((r - dentro) * .85)}px ${RUNA}`, a: .8 });
    const [n, k] = um([[3, 1], [4, 1], [5, 2], [6, 2], [7, 3], [8, 3], [3, 1], [5, 1], [9, 4]]);
    p.estrela(0, 0, dentro, n, k, { giro: grau(giro), w: 1.1 });
    if (rnd() < .5) p.estrela(0, 0, dentro, n, k, { giro: grau(giro + 180), w: .8 });
    if (rnd() < .45) for (const [x, y] of p.vertices(0, 0, r, um([3, 4, 6]), grau(giro))) { p.raspa(x, y, r * .17); p.circulo(x, y, r * .17, { w: 1 }); if (rnd() < .5) p.pingo(x, y, 1.2); }
    const m = r * entre(.24, .36);
    p.raspa(0, 0, m);
    p.circulo(0, 0, m, { w: .9 });
    sinal(p, um(Object.keys(SINAIS)), 0, 0, m * .62, { w: 1 });
}

/* ── Diagramas: aqui (0, 0) é o canto de cima à esquerda da peça ── */
const letra = (p, texto, x, y, o = {}) => p.escreve(texto, x, y, { fonte: `15px ${GOTICA}`, a: .85, ...o });

/** Rótulo com linha de chamada até um ponto do desenho. */
export function chamada(p, texto, x, y, ax, ay, o = {}) {
    letra(p, texto, x, y, o);
    p.ctx.font = `15px ${GOTICA}`;
    const l = p.ctx.measureText(texto).width, de = ax > x + l ? x + l + 3 : ax < x ? x - 3 : x + l / 2;
    const cor = o.fio || o.cor || TINTA;
    p.reta(de, y - (de === x + l / 2 ? 12 : 4), ax, ay, { w: .9, a: .85, cor, ponta: 2 });
    p.pingo(ax, ay, 1.8, { cor });
}

export function elipse(p, x, y, a, b, giro, o) {
    const [c, s] = [Math.cos(giro), Math.sin(giro)];
    p.traco(Array.from({ length: 61 }, (_, i) => {
        const g = i / 58 * VOLTA, u = Math.cos(g) * a, v = Math.sin(g) * b;
        return [x + u * c - v * s, y + u * s + v * c];
    }), o);
}

/** O mesmo círculo em cinco passos, do ponto ao selo fechado. 380 × 104 */
export function passos(p) {
    const lapis = { cor: GRAFITE, w: .6, a: .5 };
    ['o ponto', 'a volta', 'o fogo', 'a água', 'fecha!'].forEach((nome, i) => {
        const x = 38 + i * 76, y = 40, r = 31;
        p.reta(x - r - 4, y, x + r + 4, y, lapis); p.reta(x, y - r - 4, x, y + r + 4, lapis);
        p.pingo(x, y, i ? 1.3 : 2.4);
        if (i) p.circulo(x, y, r, { w: 1.4 });
        if (i > 1) p.estrela(x, y, r, 3, 1, { w: 1.2 });
        if (i > 2) p.estrela(x, y, r, 3, 1, { giro: Math.PI / 2, w: 1.2 });
        if (i > 3) { p.circulo(x, y, r - 9, { w: .8 }); p.circulo(x, y, r + 5, { w: 1.6 }); p.hachura([p.vertices(x, y, r, 3), p.vertices(x, y, r - 8, 3)], { passo: 2.2 }); p.raspa(x, y, 9); sinal(p, 'pedra', x, y, 8); }
        if (i < 4) p.seta([[x + 34, y - 27], [x + 39, y - 32], [x + 45, y - 26]], { w: .8, t: 4 });
        letra(p, nome, x, 90, { alinha: 'center', cor: i === 4 ? RUBRO : TINTA });
    });
}

/** Cone, cubo, esfera e linha. 300 × 96 */
export function areas(p) {
    const fina = { w: .7, a: .6 };
    p.pingo(8, 40, 2.4); p.reta(8, 40, 58, 12, { w: 1.3 }); p.reta(8, 40, 58, 68, { w: 1.3 }); elipse(p, 58, 40, 8, 28, 0, { w: 1.2 });
    p.hachura([[[8, 40], [58, 12], [58, 68]]], { ang: 1.57, passo: 5, a: .45 });
    const [a, b] = [[[88, 26], [124, 26], [124, 62], [88, 62]], [[102, 12], [138, 12], [138, 48], [102, 48]]];
    for (const q of [b, a]) q.forEach((v, i) => p.reta(...v, ...q[(i + 1) % 4], { w: q === a ? 1.4 : .9, passa: 2 }));
    a.forEach((v, i) => p.reta(...v, ...b[i], { w: 1 }));
    p.hachura([[[124, 26], [138, 12], [138, 48], [124, 62]]], { ang: .8, passo: 3.2 });
    p.circulo(188, 38, 28, { w: 1.5 }); elipse(p, 188, 38, 28, 8, 0, fina); elipse(p, 188, 38, 9, 28, .2, fina); p.reta(188, 38, 213, 25, { cor: RUBRO, w: 1 }); p.pingo(188, 38, 1.8);
    p.hachura([disco(188, 38, 28), disco(181, 32, 27)], { ang: .8, passo: 2.8 });
    p.pingo(236, 58, 2.4); p.reta(238, 54, 292, 14, { w: 1.3 }); p.reta(242, 62, 296, 22, { w: 1.3 }); p.seta([[240, 58], [266, 39], [297, 16]], { w: .8, cor: RUBRO, t: 6 });
    [['cone', 34], ['cubo', 114], ['esfera', 188], ['linha', 266]].forEach(([n, x]) => letra(p, n, x, 90, { alinha: 'center' }));
}

/** Curto, médio, longo e extremo, em escala. 250 × 150 */
export function alcances(p) {
    const [x, y] = [18, 128];
    p.reta(x - 14, y, 246, y, { w: 1.1 }); p.reta(x, y, x + 106, y - 126, { cor: GRAFITE, w: .7, a: .6 });
    [['curto', 9], ['médio', 18], ['longo', 36], ['extremo', 90]].forEach(([n, m], i) => {
        const r = m * 2.4;
        p.arco(x, y, r, grau(-50), 0, { w: 1.5 - i * .2 });
        p.reta(x + r, y - 3, x + r, y + 5, { w: 1 });
        if (i) letra(p, `${n}  ${m} m`, x + r * .72 + 4, y - r * .62, { ang: .75 });
        else letra(p, 'curto 9 m', 6, y + 17);
    });
    p.circulo(x, y - 22, 3.4, { w: 1.1 }); p.reta(x, y - 18, x, y - 8, { w: 1.2 }); p.reta(x, y - 8, x - 4, y, { w: 1.1 }); p.reta(x, y - 8, x + 4, y, { w: 1.1 }); p.reta(x, y - 15, x + 7, y - 17, { w: 1.1 }); p.reta(x + 7, y - 30, x + 7, y, { w: 1 });
    p.riscos(x + 7, y - 33, 3, 6, 7, { w: .7, cor: RUBRO });
}

/** Sinais e o que respondem. 206 × 214 */
export function tabela(p) {
    const linhas = [['ouro', 'Ouro', 'fogo', 'Agni'], ['prata', 'Prata', 'terra', 'Gaya'], ['mercurio', 'Mercúrio', 'agua', 'Thalasya'], ['enxofre', 'Enxofre', 'ar', 'Zephyra'], ['sal', 'Sal', 'noite', 'Nixya'], ['cobre', 'Cobre', 'dia', 'Aurorya'], ['ferro', 'Ferro', 'vitriolo', 'Vitríolo'], ['chumbo', 'Chumbo', 'pedra', 'a Pedra?']];
    linhas.forEach(([s, n, z, m], i) => {
        const y = 15 + i * 26;
        sinal(p, s, 14, y, 9); letra(p, n, 32, y + 5);
        sinal(p, z, 116, y, 9, { cor: i < 6 ? RUBRO : TINTA }); letra(p, m, 134, y + 5);
        p.reta(0, y + 13, 204, y + 13, { w: .6, a: .45 });
    });
    p.reta(100, 0, 100, 212, { w: 1.1 }); p.reta(0, 0, 206, 0, { w: 1.3, passa: 5 });
}

/** O cetro: cristal, garras, haste e amarras. 66 × 380 */
export function cetro(p) {
    const x = 33;
    for (const s of [-1, 1]) {
        p.curva([[x + s * 3, 128], [x + s * 9, 112], [x + s * 24, 92], [x + s * 25, 64], [x + s * 14, 44], [x + s * 17, 32]], { w: 3 });
        p.curva([[x + s * 2, 124], [x + s * 5, 108], [x + s * 17, 90], [x + s * 18, 66], [x + s * 9, 50]], { w: 1.1 });
        p.curva([[x + s * 3, 128], [x + s * 4, 200], [x + s * 2.6, 280], [x + s * 2, 366]], { w: 1.5 });
    }
    const c = [[x, 26], [x + 9, 42], [x + 9, 74], [x, 92], [x - 9, 74], [x - 9, 42]];
    c.forEach((v, i) => p.reta(...v, ...c[(i + 1) % 6], { w: 1.4, passa: 2 }));
    p.reta(x + 2, 26, x + 2, 90, { w: .8 }); p.reta(x - 9, 42, x + 2, 48, { w: .7 }); p.reta(x + 9, 42, x + 2, 48, { w: .7 });
    p.hachura([[[x + 2, 48], [x + 9, 42], [x + 9, 74], [x, 92]]], { ang: 1.2, passo: 2.4 });
    p.riscos(x, 12, 4, 10, 9, { de: Math.PI * 1.02, volta: Math.PI * 1.1, w: .9, cor: RUBRO });
    for (const [y, n] of [[134, 6], [214, 4], [338, 5]]) for (let i = 0; i < n; i++) p.reta(x - 5, y + i * 4, x + 5, y + i * 4 + 2, { w: 1.7 });
    for (let i = 0; i < 9; i++) { const y = 166 + i * 21; p.reta(x + p.entre(-2, 1), y, x + p.entre(-1, 2), y + 14, { w: .6, a: .6 }); }
    p.curva([[x - 2, 366], [x, 380], [x + 2, 366]], { w: 1.6 });
    [...'MANA'].forEach((l, i) => p.escreve(l, x + 13, 176 + i * 17, { fonte: `13px ${RUNA}`, a: .7 }));
}

/** Esfera armilar com Ascalon no meio. 170 × 214 */
export function armilar(p) {
    const [x, y] = [85, 80];
    p.circulo(x, y, 74, { w: 1.7 }); p.circulo(x, y, 69, { w: .7 }); p.riscos(x, y, 69, 74, 72, { w: .6 });
    for (const [a, b, g, w] of [[72, 20, -.4, 1.5], [68, 17, -.4, .7], [72, 25, .32, 1.2], [20, 70, -.4, 1.1], [46, 70, -.4, .8]]) elipse(p, x, y, a, b, g, { w });
    p.reta(x - 34, y + 80, x + 34, y - 80, { w: 1.2, passa: 5 });
    p.raspa(x, y, 13); p.circulo(x, y, 13, { w: 1.4 }); p.hachura([disco(x, y, 13), disco(x - 4, y - 4, 12)], { passo: 2 });
    for (const s of [-1, 1]) { p.curva([[x + s * 4, 206], [x + s * 5, 184], [x + s * 3, 168], [x + s * 9, 155]], { w: 1.5 }); p.curva([[x + s * 6, 198], [x + s * 26, 203], [x + s * 36, 212]], { w: 1.8 }); }
    p.reta(x - 38, 212, x + 38, 212, { w: 1.8 });
    letra(p, 'Ascalon', x + 48, 176, { cor: RUBRO, alinha: 'center' }); p.reta(x + 42, 164, x + 10, y + 8, { w: .6, cor: RUBRO });
}

/** Os cinco corpos regulares, um para cada deusa e um para a Mana. 330 × 88 */
export function solidos(p) {
    const y = 34, r = 28, lado = { w: 1.3, passa: 2 }, fina = { w: .7, a: .65 };
    const raios = (x, v, o = fina) => v.forEach(q => p.reta(x, y, ...q, o));
    let v = p.estrela(33, y + 4, r, 3, 1, lado); p.vertices(33, y + 4, r, 3).forEach(q => p.reta(33, y + 9, ...q, fina)); p.hachura([[v[0], v[1], [33, y + 9]]], { passo: 3 });
    v = p.estrela(99, y, r, 6, 1, lado); raios(99, [v[1], v[3], v[5]], { w: 1.1 }); p.hachura([[[99, y], v[1], v[2], v[3]]], { passo: 3 });
    v = p.estrela(165, y, r, 6, 1, lado); p.estrela(165, y, r, 3, 1, { w: .9 }); p.hachura([[v[0], v[2], v[4]]], { passo: 3.4, a: .4 });
    v = p.estrela(231, y, r, 6, 1, lado); const d = p.estrela(231, y, r * .55, 3, 1, { w: 1 }); d.forEach((q, i) => [0, 1, 5].forEach(k => p.reta(...q, ...v[(i * 2 + k) % 6], fina)));
    v = p.estrela(297, y, r, 10, 1, lado); const e = p.estrela(297, y, r * .58, 5, 1, { w: 1 }); e.forEach((q, i) => p.reta(...q, ...v[i * 2], fina)); p.hachura([e], { passo: 3 });
    ['Agni', 'Gaya', 'Zephyra', 'Thalasya', 'Mana'].forEach((n, i) => letra(p, n, 33 + i * 66, 82, { alinha: 'center', cor: i === 4 ? RUBRO : TINTA }));
}

/** Fases da lua, de Nixya a Aurorya. 250 × 46 */
export function luas(p) {
    for (let i = 0; i < 7; i++) {
        const x = 18 + i * 35, k = (i - 3) / 3;
        p.circulo(x, 18, 13, { w: 1.2 });
        const meia = s => Array.from({ length: 21 }, (_, j) => { const g = -Math.PI / 2 + j / 20 * Math.PI; return [x + s * Math.cos(g) * 13, 18 + Math.sin(g) * 13]; });
        const borda = meia(1).map(([a, b]) => [x + (a - x) * -k, b]);
        p.hachura([[...meia(-1), ...borda.reverse()]], { passo: 2, w: 1, a: .8 });
    }
    letra(p, 'Nixya', 232, 44, { alinha: 'center' }); letra(p, 'Aurorya', 22, 44, { alinha: 'center' });
}

/** Título da folha. 340 × 120 */
export function titulo(p) {
    p.escreve('Mana', 170, 74, { fonte: `82px ${FRAKTUR}`, alinha: 'center', a: .92 });
    p.escreve('o nome dado à magia sem forma', 172, 108, { fonte: `29px ${AGUDA}`, alinha: 'center', cor: RUBRO });
    for (const s of [-1, 1]) {
        p.curva([[170 + s * 98, 54], [170 + s * 118, 42], [170 + s * 140, 52], [170 + s * 160, 44]], { w: 2 });
        p.espiral(170 + s * 152, 58, 9, 1.8, { giro: s > 0 ? -1 : 4, sentido: s, w: 1.3 });
        sinal(p, s > 0 ? 'agua' : 'fogo', 170 + s * 122, 66, 7);
    }
}

/** Fundo de taça esquecida sobre a folha. */
export function taca(p, x, y, r) {
    for (let i = 0; i < 9; i++) { const de = p.entre(0, VOLTA); p.arco(x + p.entre(-1.5, 1.5), y + p.entre(-1.5, 1.5), r + p.entre(-3, 2), de, de + p.entre(1.2, 4.6), { cor: SEPIA, w: p.entre(2, 7), a: .1, ponta: 40 }); }
}
