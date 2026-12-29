// O cartão coringa. Um molde só para toda magia; o tipo e a Deusa entram como camadas em cima dele.
import { enfeitarLinha } from '../../ficha/js/core/descricao.js';
import { PALETTE, SHEET_THEME_PRESETS, buildThemeVars, colorsFromHex, corLegivel, luminanciaRGB, rgbToHex, rgbToHsl, hslToRgb } from '../../js/theme-palette.js';
import { anel, pintarForma, pintarPele } from './forma.js';

const TAMANHOS = [['Minúsculo', 0], ['Pequeno', 4], ['Médio', 7], ['Grande', 10], ['Enorme', 13], ['Colossal', 17]];
const TIPO = { arcanismo: ['Arcanismo', 'arcanista'], feromancia: ['Feromancia', 'feromantico'], teurgia: ['Teurgia', 'teurgista'] };
// símbolo (da biblioteca de ícones da ficha), cor do cartão, cor do detalhe, cor da gravura, centro da gravura (x e y em %) e a largura dela
const DEUSAS = {
    agni: ['burning-passion', '#2b1310', '#ff9d5c', '#e8743a', 50, 51, 620], thalasya: ['water-drop', '#0f2636', '#9ad3dc', '#6fb3c2', 77.9, 10.5, 760], gaya: ['crystal-cluster', '#222b1f', '#c2d08f', '#93a56c', 45.6, 58.3, 500],
    zephyra: ['feathered-wing', '#e4e9e6', '#2f6072', '#4b6b7a', 86.3, 15.2, 720], nixya: ['moon', '#131218', '#c3bcdc', '#8f87ab', 50, 50, 560], aurorya: ['sun', '#f7eed6', '#99690c', '#b98f3e', 50, 50, 700],
};
const BASE = ['', '', '', '', 67.7, 12.5, 900]; // Teurgia sem Deusa: as cores vêm do tema
const slug = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), maiuscula = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const paragrafos = t => (t || '').split('\n').filter(Boolean).map(p => `<p>${enfeitarLinha(p)}</p>`).join('');
const soma = (custo, un) => +(new RegExp(`(\\d+) ${un}`).exec(custo) || [])[1] || 0;
let grupos = 0;

/** `camada`: 0 só o coringa, 1 com o tipo, 2 com a Deusa. */
export function carta(m, { fechada, camada = 2, fe = 12, max = 20 } = {}) {
    const tipo = m.tipo, d = tipo === 'teurgia' && camada > 1 ? slug(m.divindade) : '', forma = camada ? tipo : 'coringa', un = tipo === 'teurgia' ? 'FÉ' : 'PM', grupo = `alvo-${++grupos}`;
    const selo = !camada ? '' : `<i class="selo${tipo === 'feromancia' && fechada ? ' miolo' : ''}" aria-hidden="true">${d ? `<svg><use href="../../image/poderes/icones.svg#${DEUSAS[d][0]}"/></svg>` : `<img alt="" style="--ico:url(/image/${TIPO[tipo][1]}.svg)">`}</i>`;
    const [, , , , gx, gy, gl] = DEUSAS[d] || BASE, gravura = camada && tipo === 'teurgia' ? `<i class="gravura" aria-hidden="true" style="--arte:url(../../image/magias/${d || 'teurgia'}.webp);--gx:${gx}%;--gy:${gy}%;--gl:${gl}px"><img src="../../image/magias/${d || 'teurgia'}.webp" alt=""></i>` : '';
    const custo = `<div class="custo">${gravura}${camada && !fechada && tipo !== 'feromancia' ? anel(tipo, max, fe - 1) : ''}<b class="total ${un === 'PM' ? 'pm' : 'fe'}"></b><small>${un}</small></div>`;
    const atributos = `class="carta ${camada ? tipo : 'coringa'} ${d}${fechada ? ' fechada' : ''}" data-forma="${forma}" data-tipo="${tipo}" data-deusa="${d}" data-nome="${m.nome}" data-la="${m.la ?? ''}" data-fe="${m.fe ?? ''}"`;
    const pele = camada && tipo === 'feromancia' ? '<canvas></canvas>' : '';
    const alcance = m.alcance || (tipo === 'feromancia' ? 'toque' : '');
    if (fechada) return `<article ${atributos}><div class="corpo">${pele}<header>${selo}<div><h3>${m.nome}</h3><p class="sub">${[maiuscula(alcance), m.alvo, m.duracao].filter(Boolean).join(', ')}</p></div>${tipo === 'feromancia' ? '<div class="custo dtc"><b class="dt"></b><small>DT</small></div>' : ''}${custo}</header></div><svg class="fio" aria-hidden="true"></svg></article>`;

    const sub = `${tipo === 'teurgia' && m.divindade ? `Magia de ${m.divindade}` : TIPO[tipo][0]}, ${m.grau === 'S' ? 'grau especial' : `${m.grau}º&nbsp;grau`}${m.la ? `, <span class="la">LA&nbsp;${m.la}</span>` : ''}`;
    const campos = [['Execução', m.execucao], ['Alcance', alcance], ['Área', m.area], ['Alvo', m.alvo], ['Duração', m.duracao], ['Resistência', m.resistencia]].filter(c => c[1]);
    const caos = tipo === 'feromancia' ? `<div class="fenda"><section class="sucesso"><h4>Sucesso</h4>${paragrafos(m.descricao_sucesso)}</section><div class="miolo"><b class="dt"></b><small>DT</small></div><section class="fracasso"><h4>Fracasso</h4>${paragrafos(m.descricao_fracasso)}</section></div>
        <div class="quem"><fieldset><legend>Quem você toca</legend>${TAMANHOS.map(([n, v]) => `<label title="${n}"><input type="radio" name="${grupo}" value="${v}" ${v === 7 ? 'checked' : ''}><i style="--g:${v}"></i><span>${n}</span></label>`).join('')}</fieldset><div class="nivel"><span>Nível</span><button type="button" aria-label="Diminuir nível">−</button><b>6</b><button type="button" aria-label="Aumentar nível">+</button></div>
        <label class="base"><span>ou a Inertidão da criatura</span><input type="number" min="0" max="999" inputmode="numeric"><small></small></label></div>` : '';
    const teste = tipo === 'teurgia' ? `<p class="teste"><b>Teste de Fé.</b> Com ${fe} de Fé, ela atende se o ${enfeitarLinha('d' + max)} cair em ${fe - 1} ou menos.</p>` : '';
    const apr = m.aprimoramentos?.length ? `<section class="apr"><h4>Aprimoramentos</h4><ul>${m.aprimoramentos.map(a => `<li><label><input type="checkbox" data-pm="${soma(a.custo, 'PM')}" data-fe="${soma(a.custo, 'FE')}"><i aria-hidden="true"></i><span class="preco">${enfeitarLinha(a.custo.replace(/FE/g, 'FÉ'))}</span><span>${enfeitarLinha(a.descricao)}${a.requisito ? ` <em>${a.requisito}</em>` : ''}</span></label></li>`).join('')}</ul></section>` : '';
    return `<article ${atributos}><div class="corpo">${pele}${camada && tipo === 'arcanismo' ? '<svg class="esfera" aria-hidden="true"></svg>' : ''}
        <header>${selo}<div><h3>${m.nome}</h3><p class="sub">${sub}</p></div>${custo}</header>
        <dl>${campos.map(([r, v]) => `<div><dt>${r}</dt><dd>${maiuscula(v)}</dd></div>`).join('')}</dl>
        <div class="texto">${paragrafos(m.descricao || m.descricao_geral)}</div>${caos}${teste}${apr}
    </div><svg class="fio" aria-hidden="true"></svg></article>`;
}

/* ── Cores: tudo sai do tema da ficha. Só as Deusas têm cor própria. ── */
const px = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const rgb = cor => { px.clearRect(0, 0, 1, 1); px.fillStyle = cor; px.fillRect(0, 0, 1, 1); return [...px.getImageData(0, 0, 1, 1).data].slice(0, 3); };
const mistura = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const RECURSO = { pt: '#2e9e4f', pm: '#4f6bf0', pv: '#ea4545', fe: '#f05fae', la: '#2fa8e0', rd: '#b5651d' }; // as mesmas de theme.js

export function aplicarTema(area, slugTema = 'classico') {
    const t = SHEET_THEME_PRESETS.find(p => p.slug === slugTema);
    const trio = t.hex ? colorsFromHex({ fundo: t.hex[0], metalico: t.hex[1], pergaminho: t.hex[2] }) : [t.f, t.m, t.p].map(id => PALETTE.find(c => c.id === id));
    if (slugTema !== 'classico') for (const [v, cor] of Object.entries(buildThemeVars(...trio))) area.style.setProperty(v, cor);
    const css = getComputedStyle(area), v = n => rgb(css.getPropertyValue(n).trim());
    // o couro da Feromancia é a cor de Fundo do tema, puxada um pouco para o lado do sangue
    const c = rgbToHsl(v('--leath0')), claro = luminanciaRGB(v('--leath0')) > .3, volta = (4 - c.h + 540) % 360 - 180;
    const pele = hslToRgb({ h: (c.h + Math.max(-22, Math.min(22, volta)) + 360) % 360, s: c.s < 12 ? c.s : Math.max(34, Math.min(66, c.s)), l: claro ? 78 : 17 });
    for (const card of area.querySelectorAll('.carta')) {
        const tipo = card.dataset.forma === 'coringa' ? '' : card.dataset.tipo, d = DEUSAS[card.dataset.deusa];
        const face = d ? rgb(d[1]) : tipo === 'feromancia' ? pele : v('--sheet-bg'), escura = luminanciaRGB(face) < .18;
        const tinta = corLegivel(d || tipo === 'feromancia' ? rgb(escura ? '#f3e8d2' : '#2a2010') : v('--ink1'), face, 9), detalhe = corLegivel(d ? rgb(d[2]) : v('--gold1'), face, 3.4);
        const poe = { face, tinta, detalhe, suave: corLegivel(mistura(tinta, face, .28), face, 5), gravura: d ? rgb(d[3]) : escura ? mistura(detalhe, face, .45) : mistura(detalhe, tinta, .35), beirada: escura ? mistura(face, [0, 0, 0], .34) : mistura(face, detalhe, .16), traco: mistura(detalhe, face, .45), corte: mistura(face, [0, 0, 0], .72), ferida: corLegivel(rgb('#e8492c'), face, 4.5), linha: mistura(tinta, detalhe, .3) };
        for (const [r, h] of Object.entries(RECURSO)) poe[r] = corLegivel(rgb(h), face, 5);
        for (const [n, cor] of Object.entries(poe)) card.style.setProperty('--' + n, rgbToHex(cor));
    }
}

export function animar(card) {
    const q = s => card.querySelector(s), qq = s => [...card.querySelectorAll(s)], { tipo } = card.dataset, la = +card.dataset.la;
    const extra = k => qq('input[type=checkbox]:checked').reduce((s, i) => s + +i.dataset[k], 0);
    let nivel = 6;
    const conta = () => {
        // a Inertidão anotada já é a base da criatura: vale no lugar de tamanho + nível, e o LA soma por cima
        const calculada = +(q('input[type=radio]:checked')?.value ?? 7) + nivel, campo = q('.base input'), anotada = !!campo?.value, inertidao = (anotada ? Math.max(0, +campo.value) : calculada) + la;
        if (campo) { q('.quem').classList.toggle('anotada', anotada); campo.placeholder = calculada; q('.base small').innerHTML = `+ <span class="la">LA ${la}</span>`; }
        q('.total').textContent = tipo === 'arcanismo' ? la * 2 + extra('pm') : tipo === 'teurgia' ? +card.dataset.fe + extra('fe') : Math.max(1, Math.floor(inertidao / 3)) + extra('pm');
        if (q('.dt')) q('.dt').textContent = inertidao + extra('pm');
        if (q('.nivel b')) q('.nivel b').textContent = nivel;
    };
    card.addEventListener('input', conta);
    qq('.nivel button').forEach((b, i) => b.addEventListener('click', () => { nivel = Math.min(20, Math.max(1, nivel + (i ? 1 : -1))); conta(); }));
    conta();
    const pinta = q('canvas') ? pintarPele : pintarForma;
    let antes = '';
    new ResizeObserver(() => { const t = q('.corpo').offsetWidth + 'x' + q('.corpo').offsetHeight; if (t !== antes) { antes = t; pinta(card); } }).observe(q('.corpo'));
    if (q('canvas')) q('.corpo').addEventListener('pointerdown', e => { const r = q('.corpo').getBoundingClientRect(); card.tocar?.(e.clientX - r.left, e.clientY - r.top); });
}
