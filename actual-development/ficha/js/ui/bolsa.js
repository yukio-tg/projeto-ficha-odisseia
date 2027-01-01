// ui/bolsa.js — A tela da aba Inventário: o catálogo, com cada item abrindo em papel velho.
// Os itens e o que eles movem na ficha são de ui/inventory.js; aqui só se desenha e se edita. Toda edição termina em `itensMudaram()`.
import { formatarDescricao, enfeitarLinha } from '../core/descricao.js';
import { enquadrar, moldura as arredondar, MOLDURAS } from '../core/retrato-estado.js';
import { escapeHtml as esc, normalizar as sem } from '../core/utils.js';
import { notifyFichaChanged } from '../core/dom-helpers.js';
import { getFontes, setFonteDeusa } from '../core/item-effects.js';
import { doLivro, categoriaDe, pesoDoItem as peso, vestivel, temBonus, numero, PERICIAS_DE_ITEM } from '../core/itens.js';
import { aplicar, desfazer, sugestoes, achar, campo as campoDoItem, EVOLUCAO } from '../core/melhorias.js';
import { svgIcone } from '../config/icones-poder.js';
import { ICONE_ITEM, GRAVURAS } from '../config/itens-livro.js';
import { abrirPaleta } from './cores-cartao.js';
import { editarNoLugar } from './editar-no-lugar.js';
import { criarBotaoExcluir } from './combat.js';
import { fotografar, lampejar } from './lampejo.js';
import { ligarArrasteCards } from './arraste-cards.js';
import { abrirImagem, provarLink } from './imagem-item.js';
import { SIMBOLO_DEUSA, nomeDoGrau } from './magias.js';
import {
    LIMITES, getItens, getQuadros, getItensCatalogo, doCatalogo, getHierarquia, itensMudaram, setOrdem, porItem, removerItem, adicionarItemCatalogo, novoIdDeItem,
    pesoTotal as total, itensQueContamRaridade, raridadeQueConta, poderesNosItens,
} from './inventory.js';

const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SUAVE = 'cubic-bezier(.2,.7,.3,1)';

// ── Dados ──────────────────────────────────────────────────────────────────
/* cor no couro, cor no papel claro, preço do livro */
const RARIDADES = {
    banal: ['Banal', '#b3a999', '#6b6256', '0'],
    comum: ['Comum', '#c98f58', '#7d4a1c', '20'],
    incomum: ['Incomum', '#7fb069', '#2f6b2a', '100'],
    raro: ['Raro', '#6d9be0', '#1f4f9e', '300'],
    epico: ['Épico', '#b583dd', '#6a2aa0', '1.000'],
    lendario: ['Lendário', '#f2c14e', '#96690a', '3.000'],
    desconhecido: ['Desconhecido', '#d8cdb8', '#4a443b', '?'],
};
const ORDEM = Object.keys(RARIDADES);
const HIERARQUIAS = {
    pobre: ['Pobre', 'bindle'], trabalhador: ['Trabalhador', 'claw-hammer'], vendedor: ['Vendedor', 'two-coins'], burgues: ['Burguês', 'top-hat'],
    barao: ['Barão', 'wax-seal'], duque: ['Duque', 'crown'], herdeiro: ['Herdeiro', 'jewel-crown'], imperador: ['Imperador', 'imperial-crown'],
};
/* os tipos que a ficha entende, o que cada um faz e os campos que ele pede */
const TIPOS = [
    ['Arma leve', 'Cria um ataque em Combate', ['Dano', 'Crítico', 'Alcance', 'Tipo']], ['Arma, uma mão', 'Cria um ataque em Combate', ['Dano', 'Crítico', 'Alcance', 'Tipo']], ['Arma, duas mãos', 'Cria um ataque em Combate', ['Dano', 'Crítico', 'Alcance', 'Tipo']],
    ['Armadura', 'Vestida, soma Defesa e RD', ['Defesa', 'RD']], ['Escudo', 'Soma Defesa e RD', ['Defesa', 'RD']], ['Vestimenta', 'Vestida, soma na perícia', ['Perícia']], ['Acessório', 'Soma os bônus escritos nele', []],
    ['Consumível', 'Só vale quando usado', []], ['Munição', 'Só vale quando usada', []], ['Conjurador', 'Conjura magias', []], ['Fonte', 'Guarda magias de Teurgia', []], ['Ferramenta', 'Soma os bônus escritos nela', []],
].map(([nome, resumo, campos]) => ({ nome, resumo, campos }));
const CAMPOS_QUE_SOMAM = ['Defesa', 'RD', 'Perícia', 'Inventário', 'Deslocamento'];
const DEUSAS = Object.keys(SIMBOLO_DEUSA), nomeDaDeusa = d => d[0].toUpperCase() + d.slice(1);

const est = { aberto: null, filtro: null, busca: '' };
let raiz, corpo, livro = [];

const naFicha = nome => document.querySelector(`[data-field="${nome}"]`);
/* Dinheiro e hierarquia são da aba Geral: a bolsa escreve no campo de lá */
const escreverNaFicha = (nome, valor) => { const f = naFicha(nome); f.value = valor; for (const e of ['input', 'change']) f.dispatchEvent(new Event(e, { bubbles: true })); };
const ouro = () => parseInt(naFicha('dinheiro')?.value, 10) || 0;
const capacidade = () => parseInt(naFicha('inv-total')?.value, 10) || 0;
const limite = r => LIMITES[getHierarquia()][ORDEM.indexOf(r) - 1];
const papelEscuro = () => document.body.classList.contains('theme-dark-paper');
const corPapel = r => RARIDADES[r][papelEscuro() ? 1 : 2];
const el = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
const soLeitura = () => document.body.classList.contains('mode-readonly');

/* A Fonte mostra a Deusa que segue: { deusa, usedLa, laMax, grauMax }, com `deusa` só se for uma das seis */
const fonteDe = i => { const f = categoriaDe(i) === 'fonte' && getFontes().find(x => x.id === i.id); return f ? { ...f, deusa: DEUSAS.find(d => d === sem(f.deusa || '')) || '' } : null; };
/* o papel de Zephyra e o de Aurorya são claros */
const corNaDeusa = (r, deusa) => RARIDADES[r][/zephyra|aurorya/.test(deusa) ? 2 : 1];

// ── Molduras: a mesma, com uma volta a mais em cada raridade ───────────────
function moldura(r, cor) {
    const canto = f => [0, 90, 180, 270].map(a => `<g transform="rotate(${a} 48 48)">${f}</g>`).join('');
    const p = {
        banal: `<path d="M8 8H88V88H8Z" stroke-dasharray="3.500 4" stroke-width="1.200"/>`,
        desconhecido: `<path d="M8 8H88V88H8Z" stroke-dasharray="1 6" stroke-width="2.200"/>`,
        comum: `<path d="M5 5H91V91H5Z"/>`,
        incomum: `<path d="M16 5H80Q80 16 91 16V80Q80 80 80 91H16Q16 80 5 80V16Q16 16 16 5Z"/>`,
        raro: `<path d="M18 4H78Q79 17 92 18V78Q79 79 78 92H18Q17 79 4 78V18Q17 17 18 4Z"/><path d="M24 9H72Q75 21 87 24V72Q75 75 72 87H24Q21 75 9 72V24Q21 21 24 9Z" stroke-width=".9"/>${canto(`<path fill="${cor}" d="M10 5l5 5l-5 5l-5 -5Z"/>`)}`,
        epico: `<path d="M27 4H69M92 27V69M69 92H27M4 69V27"/><path d="M28 9H68M87 28V68M68 87H28M9 68V28" stroke-width=".9"/>${canto(`<path d="M4 27C4 12 12 4 27 4"/><path d="M28 9C24 9 20 13 23 17C26 20 31 16 27 13M9 28C9 24 13 20 17 23C20 26 16 31 13 27"/><path d="M7 7L20 20" stroke-width="1"/><circle cx="7" cy="7" r="3.200" fill="${cor}"/>`)}`,
        lendario: `<path d="M30 3H66M93 30V66M66 93H30M3 66V30" stroke-width="2.200"/><path d="M30 8.500H66M87.500 30V66M66 87.500H30M8.500 66V30" stroke-width=".9"/>${canto(`<path d="M3 30C3 16 8 12 3 3C12 8 16 3 30 3" fill="${cor}" fill-opacity=".28"/><path d="M30 8.500C24 8.500 19 13 23 18C27 22 33 17 28 13.500M8.500 30C8.500 24 13 19 18 23C22 27 17 33 13.500 28"/><path d="M3 3L25 25M12 5C13 11 11 13 5 12M22 10C21 17 17 21 10 22" stroke-width="1"/><circle cx="25.500" cy="25.500" r="2" fill="${cor}"/>`)}`,
    }[r];
    return `url('data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><g fill="none" stroke="${cor}" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${p}</g></svg>`)}')`;
}
const etiquetaSVG = '<svg viewBox="0 0 96 86" aria-hidden="true"><path class="cordao" d="M48 20C44 6 58 -3 66 -18"/><path class="chapa" d="M30 8H66L90 26V80H6V26Z"/><path class="dentro" d="M32 13H64L85 29V75H11V29Z"/><circle cx="48" cy="21" r="4.500"/></svg>';
const chapa = r => etiquetaSVG + (r === 'desconhecido' ? '<b class="duvida">?</b><span>Desconhecido</span>' : `<b>${RARIDADES[r][0]}</b><span>A$ ${RARIDADES[r][3]}</span>`);
/* moldura de canto recortado recorta também o canto da imagem */
const canto = r => +/incomum|raro|epico|lendario/.test(r);
/* imagem do jogador (só por link), gravura do acervo ou, onde não há gravura, o ícone da ficha */
const mascara = n => `<span class="grav" style="--c:url(/image/gravuras/${n}-c.webp);--l:url(/image/gravuras/${n}-l.webp)"></span>`;
const desenho = i => GRAVURAS[i.icone] ? mascara(GRAVURAS[i.icone]) : `<span class="ico">${svgIcone(i.icone)}</span>`;
/* link que quebrou volta para o desenho */
const cuidarImagem = (alvo, i, pronta) => {
    const m = alvo.querySelector('img'); if (!m) return;
    m.onerror = () => { alvo.closest('.foto')?.classList.remove('foto'); alvo.querySelector('.foto')?.classList.remove('foto'); m.closest('.moldado').outerHTML = retratinho({ ...i, img: '' }); };
    if (pronta) { m.onload = () => pronta(m); if (m.complete && m.naturalWidth) pronta(m); }
};

// ── Montagem ───────────────────────────────────────────────────────────────
/* o esqueleto está em ficha.html: os campos com data-field precisam existir antes de a ficha carregar */
function montar() {
    raiz.querySelector('.mala').innerHTML = mascara('bolsa') + mascara('bolsa');
    raiz.querySelector('.saco .grav').outerHTML = mascara('saco');
    raiz.querySelector('.busca').innerHTML = campoBusca('Procurar na bolsa ou no livro');
    ligarSacola(); ligarHierarquia(); ligarArraste();
    ligarBusca(raiz.querySelector('.busca'), t => { est.busca = t; pintar(); });
    raiz.querySelector('.contas').addEventListener('click', e => {
        const b = e.target.closest('[data-r]'); if (!b) return;
        est.filtro = est.filtro === b.dataset.r ? null : b.dataset.r; pintar();
    });
    corpo.addEventListener('pointerover', e => marcarPeso(doAlvo(e.target) || est.aberto));
    corpo.addEventListener('pointerleave', () => marcarPeso(est.aberto));
    corpo.addEventListener('click', e => {
        const t = e.target.closest('.quadro h3[data-vazio]'), vago = e.target.closest('.vago');
        if (t) {
            const q = getQuadros().find(x => x.id === t.closest('.quadro').dataset.quadro);
            editarNoLugar(t, [{ el: t, texto: q.nome }], { ponto: { x: e.clientX, y: e.clientY }, aoDigitar: (_, v) => { q.nome = v; notifyFichaChanged(); }, aoSair() {} });
        } else if (vago) porNoEspaco(vago);
        else if (est.aberto && !e.composedPath().some(n => n.matches?.('.papel, .linha'))) fechar();
    });
    pintar();
}
const criarQuadro = q => el(`<section class="quadro" data-quadro="${esc(q.id)}"><header><button type="button" class="quadro-alca material-symbols-outlined" aria-label="Mover o quadro ${esc(q.nome)} (setas)" title="Arraste para mover o quadro">drag_indicator</button><h3 data-vazio="Nome do quadro"></h3></header><ul></ul></section>`);
const linhaDe = i => [...corpo.querySelectorAll('.item')].find(l => l.dataset.id === i.id);
const doAlvo = alvo => { const l = alvo.closest?.('.item'); return l && getItens().find(i => i.id === l.dataset.id); };

/* os quadros na coluna e na ordem guardadas; o dos espaços livres fecha a segunda coluna */
function porQuadros() {
    const feitos = new Map([...corpo.querySelectorAll('[data-quadro]')].map(q => [q.dataset.quadro, q]));
    corpo.querySelectorAll('.coluna').forEach((coluna, c) => {
        const meus = getQuadros().filter(q => q.coluna === c).map(q => {
            const s = feitos.get(q.id) || criarQuadro(q), h = s.querySelector('h3');
            if (h.textContent !== q.nome && !h.isContentEditable) h.textContent = q.nome;
            return s;
        });
        if (c) meus.push(corpo.querySelector('.livres'));
        if (meus.length !== coluna.children.length || meus.some((s, k) => coluna.children[k] !== s)) coluna.replaceChildren(...meus);
    });
}

function pintar() {
    const itens = getItens(), hier = getHierarquia(), dono = naFicha('personagem-nome')?.value.trim();
    const cap = capacidade(), t = total(), n = Math.min(200, Math.max(cap, t)), pontos = raiz.querySelector('.pontos');
    raiz.querySelector('h2').textContent = dono ? `Inventário de ${dono}` : 'Inventário';
    pontos.innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k >= cap ? 'alem' : k < t ? 'cheio' : ''}"></i>`).join('');
    pontos.style.setProperty('--n', n);
    Object.entries({ 'aria-valuenow': t, 'aria-valuemin': 0, 'aria-valuemax': cap }).forEach(([a, v]) => pontos.setAttribute(a, v));
    raiz.classList.toggle('estourou', t > cap);
    raiz.querySelector('.mala').style.setProperty('--carga', cap ? Math.min(1, t / cap) : 1);
    const contam = itensQueContamRaridade();
    raiz.querySelector('.contas').innerHTML = ORDEM.slice(0, 6).map((r, j) => {
        const q = contam.filter(i => raridadeQueConta(i) === r).length, l = limite(r), fora = itens.filter(i => i.r === r && !contam.includes(i)).length, passou = j && q > l;
        return `<button type="button" data-r="${r}" aria-pressed="${est.filtro === r}" class="${passou ? 'passou' : ''}" style="--cor:${RARIDADES[r][1]}" title="Mostrar só os itens de raridade ${RARIDADES[r][0].toLowerCase()}">
            <span class="r-linha"><span class="r-nome">${RARIDADES[r][0]}</span>${fora ? `<small title="${fora === 1 ? 'Um item não conta' : `${fora} itens não contam`} no limite: comprado, anulado ou liberado por um poder">+${fora} fora</small>` : ''}</span>
            <span class="r-linha"><span class="r-num">${j ? `<b>${q}</b> de ${l}` : `<b>${q}</b> sem limite`}</span>${j ? `<span class="fichas" aria-hidden="true">${Array.from({ length: Math.max(q, l) }, (_, k) => `<i class="losango ${k >= l ? 'alem' : k < q ? '' : 'vazio'}"></i>`).join('')}</span>` : ''}</span></button>`; }).join('');
    const aviso = raiz.querySelector('.aviso');
    const juntas = itens.filter(i => i.veste && vestivel(i) === 'armadura').map(i => esc(i.nome));
    const recados = [
        t > cap && `<b>Sobrecarga.</b> Defesa −5, metade do deslocamento, −1d20 em testes físicos e falha em Quietude, Reflexos, Acrobacia e Trabalho. Tire ${t - cap} ${t - cap > 1 ? 'espaços' : 'espaço'}.`,
        juntas.length > 1 && `<b>${juntas.length === 2 ? 'Duas' : juntas.length} armaduras vestidas.</b> ${juntas.join(' e ')} estão somando juntas. Abra a que você não usa e desmarque Vestindo.`,
        !itens.length && 'A bolsa está vazia. Toque em um espaço livre e escolha o primeiro item.',
    ].filter(Boolean).join('<br>');
    aviso.hidden = !recados;
    if (aviso.h !== recados) aviso.innerHTML = aviso.h = recados;
    aviso.classList.toggle('vazia', !itens.length && t <= cap);
    porQuadros();
    /* só a linha que mudou é trocada: refazer todas perderia o clique que tira um texto da edição */
    const velhas = new Map([...corpo.querySelectorAll('.item')].map(l => [l.dataset.id, l]));
    for (const ul of corpo.querySelectorAll('ul')) {
        const novas = itens.filter(i => i.g === ul.closest('.quadro').dataset.quadro).map(i => { const h = linha(i), v = velhas.get(i.id); if (v?.h === h) return v; const l = el(h); l.h = h; cuidarImagem(l, i); return l; });
        if (novas.length !== ul.children.length || novas.some((l, k) => ul.children[k] !== l)) ul.replaceChildren(...novas);
    }
    corpo.querySelectorAll('.linha').forEach(b => { const i = doAlvo(b); b.setAttribute('aria-expanded', i === est.aberto); b.parentNode.classList.toggle('apagado', !!(est.filtro ? i.r !== est.filtro : est.busca && !sem(` ${i.nome} ${i.sub}`).includes(` ${sem(est.busca)}`))); });
    /* um quadradinho por espaço que ainda cabe, nada além disso */
    const livres = corpo.querySelector('.livres'), vagos = Math.max(0, cap - t);
    livres.hidden = !vagos;
    if (livres.lastElementChild.children.length !== Math.min(vagos, 200)) livres.lastElementChild.innerHTML = '<button type="button" class="vago" aria-label="Espaço livre. Escolher um item">+</button>'.repeat(Math.min(vagos, 200));
    raiz.querySelector('.hier-icone').innerHTML = svgIcone(HIERARQUIAS[hier][1]);
    raiz.querySelector('.hier-nome').textContent = HIERARQUIAS[hier][0];
    if (!contando && document.activeElement !== raiz.querySelector('.saco input')) noSaco(ouro());
    marcarPeso(est.aberto);
}

/* o número que mais se consulta; os outros ficam no papel */
const principal = i => { const c = i.campos.find(([r]) => /^(dano|cura|defesa|deslocamento|perícia|inventário|rd)$/i.test(r)); return c ? (/^defesa$/i.test(c[0]) || (/^perícia$/i.test(c[0]) && /^\W*\d/.test(c[1])) ? `${c[0]} ` : '') + c[1] : ''; };
const contado = i => esc(i.etq || '') || (i.usos ? `${i.usos[0]}/${i.usos[1]}` : i.qtd > 1 ? `×${i.qtd}` : '');
function linha(i) {
    const f = fonteDe(i), v = f ? `${f.usedLa}/${f.laMax} FE` : principal(i), n = contado(i), p = peso(i), veste = i.veste && vestivel(i);
    return `<li class="item" data-id="${esc(i.id)}" style="--cor:${RARIDADES[i.r][1]};--canto:${canto(i.r)};--mold:${moldura(i.r, RARIDADES[i.r][1])}"><button type="button" class="linha" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown">
        <span class="quad${i.img ? ' foto' : ''}${f?.deusa ? ' quad--teurgia' : ''}" data-deusa="${f?.deusa || ''}">${retratinho(i)}${v && n ? `<span class="etq">${n}</span>` : ''}</span>
        <span class="dizeres"><b class="nome">${esc(i.nome)}</b><small class="${i.estado === 'anulado' ? 'riscada' : ''}"><i class="losango"></i><span>${RARIDADES[i.r][0]}</span>, ${p} ${p === 1 ? 'espaço' : 'espaços'}</small></span>
        <span class="lado">${v || n ? `<b class="valor">${f ? v : enfeitarLinha(v || n)}</b>` : ''}${veste ? '<em>vestindo</em>' : ''}${f?.deusa ? `<em>de ${nomeDaDeusa(f.deusa)}</em>` : ''}${i.fora ? '<em>sem somar</em>' : ''}${i.estado ? `<em class="${i.estado}">${i.estado}</em>` : ''}</span></button></li>`;
}
/* os pontos do item apontado ficam, os outros recuam: dá para ver quanto espaço ele come */
function marcarPeso(i) {
    const cheios = [...raiz.querySelectorAll('.pontos .cheio')], n = i ? peso(i) : 0;
    cheios.forEach((r, k) => r.classList.toggle('dele', k >= cheios.length - n));
    raiz.querySelector('.pontos').classList.toggle('mostra', !!n);
}

/* muda a tela e desliza cada linha do lugar antigo para o novo */
function comMovimento(mudar) {
    const pecas = () => [...corpo.querySelectorAll('.item:not(.saiu), .quadro:not([hidden])')], chave = p => p.dataset.id ?? p.dataset.quadro ?? 'livres';
    const antes = new Map(pecas().map(p => [chave(p), p.getBoundingClientRect().top - (p.dataset.id ? p.closest('.quadro').getBoundingClientRect().top : 0)]));
    mudar();
    if (parado) return;
    for (const p of pecas()) {
        const a = antes.get(chave(p)), d = p.getBoundingClientRect().top - (p.dataset.id ? p.closest('.quadro').getBoundingClientRect().top : 0);
        if (a !== undefined && a !== d) p.animate([{ transform: `translateY(${a - d}px)` }, { transform: 'none' }], { duration: 220, easing: SUAVE });
    }
}

// ── O item aberto: um papel velho que se desdobra em cima do catálogo ──────
const papelAberto = () => corpo.querySelector('.papel');
/* sem animação: o papel sai porque a tela embaixo dele vai mudar */
function largar() { papelAberto()?.remove(); est.aberto = null; corpo.style.minHeight = ''; }
function abrir(i) {
    if (est.aberto === i) return fechar();
    largar();
    est.aberto = i; pintar();
    const c = criarPapel(i), l = linhaDe(i);
    corpo.append(c); ajustar(c);
    /* nasce na altura da linha e só sobe se não couber embaixo dela */
    const base = corpo.getBoundingClientRect(), r = l.getBoundingClientRect();
    c.style.top = `${Math.max(0, Math.min(r.top - base.top - 5, base.height - c.offsetHeight))}px`;
    corpo.style.minHeight = `${c.offsetTop + c.offsetHeight}px`;
    medidor.observe(c);
    if (!parado) desdobrar(c, l);
    c.focus({ preventScroll: true });
    mostrarInteiro(c);
}
function mostrarInteiro(c) {
    const p = c.getBoundingClientRect();
    if (p.bottom > innerHeight || p.top < 0) scrollBy({ top: Math.min(p.bottom - innerHeight + 16, p.top - 16), behavior: parado ? 'instant' : 'smooth' });
}
/* duas dobras: abre para os lados na altura da linha e depois para cima e para baixo; o desenho sai da linha e cresce */
function desdobrar(c, l, volta) {
    const p = c.getBoundingClientRect(), r = l.getBoundingClientRect(), px = v => `${Math.max(0, v)}px`;
    const [cima, dir, baixo, esq] = [r.top - p.top, p.right - r.right, p.bottom - r.bottom, r.left - p.left].map(px);
    const quadros = [{ clipPath: `inset(${cima} ${dir} ${baixo} ${esq})`, easing: 'cubic-bezier(.35,0,.3,1)' }, { clipPath: `inset(${cima} 0px ${baixo} 0px)`, offset: .42, easing: 'cubic-bezier(.3,0,.15,1)' }, { clipPath: 'inset(0px 0px 0px 0px)' }];
    const op = { duration: volta ? 260 : 640, direction: volta ? 'reverse' : 'normal', fill: volta ? 'both' : 'none' };
    const f = c.querySelector('.ilustra'), a = l.querySelector('.quad').getBoundingClientRect(), b = f.getBoundingClientRect(), s = a.height / b.height;
    f.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${s})`, easing: 'cubic-bezier(.35,0,.15,1)' }, { transform: 'none' }], { ...op, duration: op.duration * .9 });
    return c.animate(quadros, op).finished;
}
function fechar() {
    const c = papelAberto(), i = est.aberto, l = i && linhaDe(i);
    if (!c) return;
    const foco = c.contains(document.activeElement), fim = () => { c.remove(); corpo.style.minHeight = ''; };
    est.aberto = null; pintar();
    if (parado || !l) fim(); else desdobrar(c, linhaDe(i), true).then(fim, fim);
    if (foco) linhaDe(i)?.firstElementChild.focus({ preventScroll: true });
}
const medidor = new ResizeObserver(() => { const c = papelAberto(); if (c) corpo.style.minHeight = `${c.offsetTop + c.offsetHeight}px`; });

/* Como imagem em documento: o texto começa ao lado e segue por baixo dela. Procura a maior imagem que o texto ainda alcança,
   para não sobrar buraco do lado; texto curto pede imagem menor, e o rodapé também entra na conta. */
function ajustar(c) {
    const f = c.querySelector('.ilustra'), larg = c.clientWidth - parseFloat(getComputedStyle(c).paddingLeft) * 2, ar = +c.style.getPropertyValue('--ar') || 1, estreito = larg < 480;
    const larga = estreito && ar > 1.2, maior = Math.min(larga ? larg : larg * (estreito ? .5 : ar > 1.2 ? .58 : .48), 520 * ar, larga ? 1e4 : larg - (estreito ? 0 : 250));
    const menor = Math.min(maior, larga ? larg : estreito ? larg * .42 : ar < .8 ? 165 : 190 * Math.max(1, Math.min(1.5, ar)));
    /* coluna apertada: o nome fica com a largura toda e a etiqueta pendura embaixo dele */
    const aperta = larga ? false : larg - maior < 400;
    /* tela estreita: a etiqueta desce para baixo da imagem, e os dados sobem para o lado dela */
    const desce = larg < 620 && !larga;
    c.classList.toggle('aperta', aperta); c.classList.toggle('desce', desce); c.querySelector(desce ? '.dados' : aperta ? '.sub' : 'h3').before(c.querySelector('.pendura'));
    /* o que sobra vazio ao lado da imagem depois da última linha; perde pontos se a descrição não começa ao lado dela */
    const trecho = document.createRange(), textos = [...c.querySelectorAll('h3, .sub, .dados, .conto > *, .melhorias > p, .mais')], conto = c.querySelector('.conto').firstElementChild;
    const sobra = () => {
        const m = f.getBoundingClientRect(); let fundo = m.top;
        for (const t of textos) { trecho.selectNodeContents(t); for (const q of trecho.getClientRects()) if (q.left >= m.right && q.top < m.bottom) fundo = Math.max(fundo, q.bottom); }
        /* uma linha só ao lado, com o resto embaixo, lê pior do que começar embaixo */
        const linhas = conto ? (f.offsetTop + f.offsetHeight + 8 - conto.offsetTop) / 27 : 9;
        return Math.max(0, m.bottom - fundo - 30) + (linhas >= 1.9 ? 0 : linhas > -.2 ? 90 : 60);
    };
    let melhor = maior, menos = Infinity;
    for (let w = maior; w >= menor && menos; w -= 8) { f.style.width = `${w}px`; const n = sobra(); if (n < menos) { menos = n; melhor = w; } }
    f.style.width = `${melhor}px`;
}

function criarPapel(i) {
    const c = el(`<article class="papel texto-formatado" tabindex="-1" aria-label="${esc(i.nome)}"><span class="folha"><i class="carta-gravura"></i></span>
        <button type="button" class="ilustra"></button>
        <button type="button" class="fechar" aria-label="Fechar">×</button>
        <span class="pendura"><button type="button" class="etiqueta" title="Trocar a raridade" aria-haspopup="true"></button><b class="carimbo" aria-hidden="true"></b></span>
        <h3 data-edita="nome" data-vazio="Nome"></h3><p class="sub"><span data-edita="sub" data-vazio="Tipo do item"></span></p>
        <div class="dados"></div>
        <div class="conto" data-edita="txt" data-vazio="Descrição"></div>
        <div class="notas"></div>
        <div class="melhorias"></div><div class="mais"><button type="button" class="mais-campo" aria-haspopup="true">+ Campo</button><button type="button" class="mais-melhoria">+ Melhoria</button></div>
        <footer>${[['veste', 'Vestindo', ''], ['comprado', 'Comprado', 'Item comprado não conta no limite da hierarquia'], ['anulado', 'Anulado', 'Item anulado não conta no limite da hierarquia']].map(([m, n, t]) => `<label class="marca" data-m="${m}" title="${t}"><input type="checkbox"><i class="losango"></i><span>${n}</span></label>`).join('')}<div class="carta-acoes"></div><p class="recado" role="status"></p></footer></article>`);
    preencher(c, i);
    if (!i.dependeDe) criarBotaoExcluir(c.querySelector('.carta-acoes'), esc(i.nome), () => comMovimento(() => { largar(); removerItem(i); }));
    c.querySelectorAll('.marca').forEach(m => m.addEventListener('change', e => { marcar(i, c, m.dataset.m, e.target.checked); itensMudaram(); }));
    c.querySelector('.fechar').addEventListener('click', fechar);
    c.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented) fechar(); });
    c.querySelector('.ilustra').addEventListener('click', e => i.img && c.classList.contains('foto') ? editarImagem(i, c) : escolherDesenho(e.currentTarget, i, c));
    c.querySelector('.etiqueta').addEventListener('click', e => escolherRaridade(e.currentTarget, i, c));
    c.querySelector('.mais-melhoria').addEventListener('click', () => { (i.mel ||= []).push({ n: '', t: '' }); preencher(c, i); editar(c, i, c.querySelector('.melhorias p:last-child b')); });
    c.addEventListener('click', e => {
        const conta = e.target.closest('[data-conta]'), passo = e.target.closest('[data-qtd]'), campo = e.target.closest('[data-edita], [data-campo], [data-mel], [data-rotulo]'), tira = e.target.closest('[data-tira]'), icone = e.target.closest('[data-melico]'), mais = e.target.closest('.mais-campo'), deusa = e.target.closest('.escolhe-deusa');
        if (conta) { const k = +conta.dataset.conta; i.usos[0] = i.usos[0] === k ? k - 1 : k; itensMudaram(); c.querySelector(`[data-conta="${k}"]`).focus(); }
        else if (passo) { i.qtd = Math.max(1, (i.qtd ?? 1) + +passo.dataset.qtd); const foco = passo.dataset.qtd; itensMudaram(); c.querySelector(`[data-qtd="${foco}"]`).focus(); }
        else if (icone) { const m = i.mel[icone.dataset.melico]; abrirPaleta(icone, '', null, m.ic || 'anvil', id => { m.ic = id; itensMudaram(); }); }
        else if (tira) mudarItem(c, i, () => desfazer(i, i.mel.splice(+tira.dataset.tira, 1)[0]));
        else if (mais) novoCampo(mais, i, c);
        else if (deusa) escolherDeusa(deusa, i, c);
        else if (e.target.closest('.somar')) { delete i.fora; itensMudaram(); }
        else if (campo) editar(c, i, campo, { x: e.clientX, y: e.clientY });
    });
    return c;
}

/* comprado e anulado são estados do item, um de cada vez */
function marcar(i, c, qual, liga) {
    const recado = t => { c.querySelector('.recado').textContent = t; };
    recado('');
    if (qual !== 'veste') { i.estado = liga ? qual : ''; if (liga && qual === 'anulado') recado(`Este item não conta no limite de ${HIERARQUIAS[getHierarquia()][0]}.`); return; }
    if (!liga) { i.veste = 0; return; }
    /* regra do livro: uma armadura por vez, até duas vestimentas */
    const tipo = vestivel(i), outras = getItens().filter(x => x !== i && x.veste && vestivel(x) === tipo);
    if (tipo === 'vestimenta' && outras.length > 1) return recado(`Você já veste duas: ${outras.map(x => x.nome).join(' e ')}. Tire uma antes.`);
    if (tipo === 'armadura' && outras.length) { outras.forEach(x => { x.veste = 0; }); recado(`${outras[0].nome} foi tirada.`); }
    i.veste = 1;
}

function preencher(c, i) {
    const q = s => c.querySelector(s), f = fonteDe(i), deusa = f?.deusa || '', cor = deusa ? corNaDeusa(i.r, deusa) : corPapel(i.r);
    /* o papel é da Deusa; a moldura e a etiqueta seguem com a cor da raridade */
    c.classList.toggle('papel--teurgia', !!deusa); c.dataset.deusa = deusa; c.classList.toggle('papel--caderno', !!f && !i.img); c.style.setProperty('--cor-fita', cor);
    c.style.setProperty('--detalhe', cor); if (deusa) c.style.removeProperty('--detalhe'); q('.pendura').style.setProperty('--detalhe', cor); c.style.setProperty('--mold', moldura(i.r, cor)); c.style.setProperty('--canto', canto(i.r));
    const alvo = q('.ilustra'), de = `${i.img || ''}|${i.icone}|${deusa}|${JSON.stringify(i.foto || '')}`;
    if (alvo.dataset.de !== de) {
        alvo.dataset.de = de;
        c.classList.toggle('foto', !!i.img); if (!i.img) f ? c.style.setProperty('--ar', .8) : c.style.removeProperty('--ar');
        alvo.innerHTML = retratinho(i);
        alvo.title = i.img ? 'Ver, enquadrar, trocar ou remover a imagem' : 'Pôr a sua imagem ou trocar o desenho';
        cuidarImagem(alvo, i, m => { c.style.setProperty('--ar', proporcao(m)); if (c.isConnected) { ajustar(c); mostrarInteiro(c); } });
    }
    q('.etiqueta').innerHTML = chapa(i.r);
    const selo = q('.carimbo'), antes = selo.textContent;
    selo.textContent = i.estado ? i.estado[0].toUpperCase() + i.estado.slice(1) : ''; selo.className = `carimbo ${i.estado || ''}`;
    if (c.isConnected && !parado && selo.textContent && selo.textContent !== antes) selo.animate([{ scale: 1.7, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 190, easing: 'cubic-bezier(.6,0,.9,.6)' });
    q('[data-edita="nome"]').textContent = i.nome;
    q('[data-edita="sub"]').textContent = i.sub;
    q('[data-edita="txt"]').innerHTML = formatarDescricao(i.txt);
    q('[data-m="veste"]').hidden = !vestivel(i);
    c.querySelectorAll('.marca').forEach(m => { m.firstElementChild.checked = m.dataset.m === 'veste' ? !!i.veste : i.estado === m.dataset.m; });
    /* rótulo colado no começo do valor; valor curto não quebra */
    const dado = (r, k, v, solto) => `<div${solto ? '' : ' class="curto"'}><span${k === '' ? '' : ` data-rotulo="${k}" data-vazio="Campo"`}>${esc(r)}</span>\u00a0${v}</div>`, valor = (v, k) => `<b data-campo="${k}" data-vazio="valor">${enfeitarLinha(v)}</b>`;
    const daFonte = f ? `${dado('Deusa', '', `<button type="button" class="escolhe-deusa" aria-haspopup="true" title="Escolher a Deusa que esta Fonte segue">${deusa ? svgIcone(SIMBOLO_DEUSA[deusa]) + nomeDaDeusa(deusa) : 'Escolher'}</button>`)} ${dado('Fé guardada', '', `<b>${f.usedLa} de ${f.laMax}</b>`)} ${dado('Magias', '', `<b>até ${nomeDoGrau(f.grauMax)}</b>`)} ` : '';
    q('.dados').innerHTML = daFonte + i.campos.map(([r, v], k) => dado(r, k, valor(v, k), /\s\S+\s/.test(v))).concat('').join(' ') + dado('Espaços', '', valor(String(i.peso), 'peso'))
        + ' ' + (i.usos ? dado('Usos', '', `<span class="usos">${Array.from({ length: i.usos[1] }, (_, k) => `<button type="button" data-conta="${k + 1}" class="${k < i.usos[0] ? 'on' : ''}" aria-label="Deixar ${k < i.usos[0] ? k : k + 1} de ${i.usos[1]}"></button>`).join('')}</span>`, i.usos[1] > 6) : '')
        + ' ' + (i.qtd === undefined ? '' : dado('Quantidade', '', `<span class="qtd"><button type="button" data-qtd="-1" aria-label="Tirar um">−</button><b>${i.qtd}</b><button type="button" data-qtd="1" aria-label="Somar um">+</button></span>`));
    q('.melhorias').innerHTML = (i.mel || []).map((m, k) => `<p><button type="button" data-tira="${k}" aria-label="Tirar a melhoria" title="Tirar a melhoria">×</button><button type="button" class="mel-ico" data-melico="${k}" aria-label="Trocar o ícone de ${esc(m.n) || 'melhoria'}" title="Trocar o ícone">${svgIcone(m.ic || 'anvil')}</button><b data-mel="${k}.n" data-vazio="Nome">${esc(m.n)}</b> <span data-mel="${k}.t" data-vazio="O que muda">${enfeitarLinha(m.t)}</span></p>`).join('');
    q('.notas').innerHTML = (poderesNosItens().get(i) || []).map(([poder, faz]) => `<p><b>${poder}</b>: ${faz}.</p>`).join('')
        + (i.fora && (temBonus(i) || categoriaDe(i) === 'proteção') ? '<p>Este item estava desequipado e ainda não soma. <button type="button" class="somar">Somar agora</button></p>' : '');
    if (c.isConnected) ajustar(c);
}

/* o texto vira campo ali mesmo, como nos cartões de Magias */
function editar(c, i, alvo, ponto) {
    const k = alvo.dataset.edita, [km, parte] = alvo.dataset.mel?.split('.') || [], m = km && i.mel[km], cp = alvo.dataset.campo, rt = alvo.dataset.rotulo;
    const ler = () => k ? i[k] : m ? m[parte] : rt ? i.campos[rt][0] : cp === 'peso' ? String(i.peso) : i.campos[cp][1];
    const antes = JSON.stringify(i);
    let lista;
    editarNoLugar(alvo, [{ el: alvo, texto: ler(), linhas: k === 'txt' }], {
        ponto, aoDigitar: (_, v) => {
            if (k) i[k] = v; else if (m) m[parte] = v; else if (rt) i.campos[rt][0] = v; else if (cp === 'peso') i.peso = Math.max(0, parseInt(v) || 0); else i.campos[cp][1] = v;
            lista?.mostrar(v); notifyFichaChanged();
        },
        aoSair: () => {
            const escolhida = lista?.fechar();
            if (escolhida && !m) mudarItem(c, i, () => escolhida.usar(i));
            i.campos = i.campos.filter(([a, b]) => a || b); if (i.mel) i.mel = i.mel.filter(x => x.n || x.t);
            if (escolhida && m) porMelhoria(c, i, m, escolhida); else if (JSON.stringify(i) !== antes) itensMudaram(); else preencher(c, i);
        },
    });
    if (parte === 'n') lista = sugerirMelhoria(alvo, i, m);
    else if (k === 'sub') lista = sugerir(alvo, 'Tipos de item', filtrar(TIPOS.map(t => ({ ...t, usar: x => { x.sub = t.nome; t.campos.forEach(r => campoDoItem(x, r) || x.campos.push([r, ''])); } }))));
    else if (cp && cp !== 'peso' && /per[ií]cia/i.test(i.campos[cp][0])) { const mais = numero(i.campos[cp][1]) || 2; lista = sugerir(alvo, 'Perícias', filtrar(PERICIAS_DE_ITEM.map(n => ({ nome: n, usar: x => { x.campos[cp][1] = `${n} ${mais < 0 ? '−' : '+'}${Math.abs(mais)}`; } })))); }
}
/* só as letras contam: quem escreve antes do “+2” também acha a perícia */
const filtrar = opcoes => q => ({ opcoes: (q = q.replace(/[^a-z, ]/g, '').trim()) ? opcoes.filter(o => ` ${sem(o.nome)}`.includes(` ${q}`)) : opcoes });

/* muda números do item e faz brilhar o que mudou, como nas trocas dos cartões de Magias */
function mudarItem(c, i, faz) {
    const foto = fotografar(c.querySelectorAll('.dados, .sub, .etiqueta'));
    faz(); itensMudaram(); if (!parado) lampejar(foto);
}
function porMelhoria(c, i, m, escolhida) {
    if (!i.mel.includes(m)) i.mel.push(m);
    const antes = i.r;
    mudarItem(c, i, () => aplicar(i, m, escolhida));
    c.querySelector('.recado').textContent = i.r !== antes ? `Agora é ${RARIDADES[i.r][0]}. O livro cobra A$ ${EVOLUCAO[i.r]} por essa evolução.` : antes === 'lendario' && escolhida.sobe !== 0 ? 'Já é Lendário, a raridade não sobe mais.' : '';
    /* escolha que o livro deixa ao jogador: o texto fica aberto no fim */
    if (escolhida.pede) {
        const k = i.campos.findIndex(([r]) => r === escolhida.pede);
        editar(c, i, c.querySelector(k < 0 ? `[data-mel="${i.mel.indexOf(m)}.t"]` : `[data-campo="${k}"]`), { x: -1, y: -1 });
    }
}

/* A lista da Classe (js/ui/suggest.js), com ícone e efeito em cada opção. O que se escreve continua livre.
   shortcut: lista própria porque suggest.js só conhece <input list>; juntar quando ele aceitar texto editado no lugar. */
function sugerir(alvo, rotulo, buscar) {
    const lista = el(`<div class="sg-lista sg-melhoria" role="listbox" aria-label="${rotulo}"></div>`);
    document.body.append(lista);
    let opcoes = [], ativo = -1, escolhida = null;
    const marcada = (n, q) => { const p = q ? sem(n).indexOf(q) : -1; return p < 0 ? esc(n) : `${esc(n.slice(0, p))}<mark>${esc(n.slice(p, p + q.length))}</mark>${esc(n.slice(p + q.length))}`; };
    const posicionar = () => {
        const r = alvo.getBoundingClientRect(), alto = lista.offsetHeight, cima = innerHeight - r.bottom < alto + 8 && r.top > innerHeight - r.bottom;
        lista.style.left = `${Math.max(4, Math.min(r.left, innerWidth - lista.offsetWidth - 4))}px`; lista.style.top = `${cima ? Math.max(4, r.top - alto - 4) : r.bottom + 4}px`;
    };
    const destacar = k => { ativo = k; [...lista.querySelectorAll('.sg-item')].forEach((o, j) => { o.classList.toggle('ativo', j === k); o.setAttribute('aria-selected', j === k); if (j === k) o.scrollIntoView({ block: 'nearest' }); }); };
    function mostrar(v) {
        const q = sem(v.trim()), r = buscar(q, v.trim());
        opcoes = r.opcoes;
        let grupo;
        lista.innerHTML = opcoes.map((o, k) => `${o.grupo && grupo !== o.grupo ? `<div class="sg-grupo">${grupo = o.grupo}</div>` : ''}<div class="sg-item" role="option" data-i="${k}">${o.ic ? `<span class="ico">${svgIcone(o.ic)}</span>` : ''}<span class="sg-txt"><b>${marcada(o.nome, q)}</b>${o.resumo ? `<small>${esc(o.resumo)}</small>` : ''}</span></div>`).join('') + (r.rodape ? `<div class="sg-livre">${r.rodape}</div>` : '');
        lista.hidden = !lista.innerHTML;
        ativo = -1; lista.scrollTop = 0; posicionar();
    }
    const escolher = k => { escolhida = opcoes[k]; alvo.blur(); };
    lista.addEventListener('mousedown', e => e.preventDefault());
    lista.addEventListener('click', e => { const o = e.target.closest('[data-i]'); if (o) escolher(+o.dataset.i); });
    const tecla = e => {
        const n = opcoes.length;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopImmediatePropagation(); if (n) destacar((ativo + (e.key === 'ArrowDown' ? 1 : ativo < 0 ? n : n - 1)) % n); }
        else if (e.key === 'Enter' && ativo >= 0) { e.preventDefault(); e.stopImmediatePropagation(); escolher(ativo); }
    };
    alvo.addEventListener('keydown', tecla, true); addEventListener('scroll', posicionar, true); addEventListener('resize', posicionar);
    /* ao abrir, tudo o que cabe no item; o filtro começa quando se digita */
    mostrar('');
    return { mostrar, fechar() { lista.remove(); alvo.removeEventListener('keydown', tecla, true); removeEventListener('scroll', posicionar, true); removeEventListener('resize', posicionar); return escolhida; } };
}
function sugerirMelhoria(alvo, i, m) {
    const cabem = sugestoes(i, m).map(o => ({ ...o, grupo: o.magica ? 'Encantamentos' : 'Modificações' })), depois = ORDEM[ORDEM.indexOf(i.r) + 1], sobe = !m.fez && EVOLUCAO[depois];
    const lista = sugerir(alvo, 'Melhorias do livro para este item', (q, escrito) => {
        const opcoes = q ? cabem.filter(o => sem(`${o.nome} ${o.resumo}`).includes(q)).sort((a, b) => !!a.magica - !!b.magica || sem(b.nome).startsWith(q) - sem(a.nome).startsWith(q)) : cabem;
        return { opcoes, rodape: `${opcoes.length ? '' : cabem.length ? 'Nenhuma sugestão. ' : 'O livro não traz melhoria para este tipo de item. '}${q && !achar(escrito) ? `Enter usa “${esc(escrito)}” como melhoria sua` : cabem.length ? 'Ou escreva o nome de uma melhoria sua' : 'Escreva a sua'}${sobe && opcoes.length ? `<br>Do livro, sobe para ${RARIDADES[depois][0]}, por A$ ${sobe}` : ''}` };
    });
    /* nome do livro escrito à mão vale como escolhido */
    return { ...lista, fechar: () => lista.fechar() || (!m.fez && cabem.find(o => sem(o.nome) === sem(m.n))) || null };
}

function novoCampo(alvo, i, c) {
    const b = balao('b-lista', [['qtd', 'Quantidade', i.qtd !== undefined || i.usos], ['usos', 'Usos', i.usos], ...CAMPOS_QUE_SOMAM.map(r => [r, r, campoDoItem(i, r)]), ['', 'Campo meu']].filter(x => !x[2]).map(([k, n]) => `<button type="button" data-k="${k}">${n}</button>`).join(''), alvo);
    b.addEventListener('click', e => {
        const k = e.target.dataset.k; if (k === undefined) return;
        b.hidePopover();
        if (k === 'qtd') i.qtd = 1; else if (k === 'usos') { i.usos = [3, 3]; delete i.qtd; } else i.campos.push([k || 'Campo', '']);
        itensMudaram();
        if (!/^(qtd|usos)$/.test(k)) editar(c, i, c.querySelector(`[data-${k ? 'campo' : 'rotulo'}="${i.campos.length - 1}"]`));
    });
}


// ── A imagem do item: enquadramento e moldura como no retrato da aba Geral ──
const CANTOS = ['tl', 'tr', 'bl', 'br'].map(c => `<span class="portrait-corner portrait-corner-${c}" aria-hidden="true"></span>`).join('');
const foto = i => ({ ...enquadrar(i.foto), r: arredondar(i.foto?.r), m: MOLDURAS.includes(i.foto?.m) ? i.foto.m : 'raridade' });
const retratinho = i => {
    const fonte = !i.img && fonteDe(i);
    if (fonte) return `<span class="caderno" data-capa="${fonte.deusa}"><span class="fita"></span><span class="capa"></span><span class="ico">${svgIcone(SIMBOLO_DEUSA[fonte.deusa] || i.icone)}</span><span class="mold"></span></span>`;
    if (!i.img) return `<span class="moldado">${desenho(i)}<span class="mold"></span></span>`;
    const { z, fx, fy, r, m } = foto(i);
    return `<span class="moldado moldura-retrato" data-moldura="${m}" style="--z:${z};--fx:${fx}%;--fy:${fy}%;--retrato-raio:${m === 'raridade' ? 0 : r / 2}%"><span class="recorte"><img src="${esc(i.img)}" alt="" draggable="false" referrerpolicy="no-referrer"></span>${m === 'raridade' ? '<span class="mold"></span>' : CANTOS}</span>`;
};
/* a proporção da imagem manda na do quadro, dentro de um limite */
const proporcao = m => Math.min(1.7, Math.max(.62, m.naturalWidth / m.naturalHeight));

function editarImagem(i, c) {
    const alvo = c.querySelector('.ilustra');
    abrirImagem({
        url: i.img, estado: foto(i), proporcao: +c.style.getPropertyValue('--ar') || 1, moldRaridade: c.style.getPropertyValue('--mold'), canto: canto(i.r), nome: i.nome, volta: () => alvo.focus({ preventScroll: true }),
        aoEnquadrar: e => { i.foto = e; itensMudaram(); },
        aoTrocar: url => { i.foto = { ...i.foto, z: 1, fx: 50, fy: 50 }; i.img = url; itensMudaram(); },
        aoRemover: () => { delete i.foto; i.img = ''; itensMudaram(); },
    });
}

/* sem imagem do jogador: um link, uma gravura do acervo ou um ícone da ficha */
function escolherDesenho(alvo, i, c) {
    const feito = () => itensMudaram();
    const nomes = Object.fromEntries(Object.entries(ICONE_ITEM).map(([n, id]) => [id, n]));
    const b = balao('b-desenho', `<form novalidate><label>Link da sua imagem<input type="url" placeholder="https://" spellcheck="false"></label><button>Pôr imagem</button><p role="alert"></p></form>
        <div class="acervo">${Object.keys(GRAVURAS).filter(id => nomes[id]).map(id => `<button type="button" data-id="${id}" aria-pressed="${id === i.icone}" title="${nomes[id]}" aria-label="${nomes[id]}">${desenho({ icone: id })}</button>`).join('')}</div>
        <button type="button" class="so-icone">Usar um ícone da ficha</button>`, alvo);
    const form = b.querySelector('form'), dica = b.querySelector('p');
    form.addEventListener('submit', async e => {
        e.preventDefault();
        const url = form.querySelector('input').value.trim(), erro = await provarLink(url);
        if (erro) { dica.textContent = erro; return; }
        i.img = url; b.hidePopover(); feito();
    });
    b.querySelector('.acervo').addEventListener('click', e => { const id = e.target.closest('[data-id]')?.dataset.id; if (id) { i.icone = id; b.hidePopover(); feito(); } });
    b.querySelector('.so-icone').addEventListener('click', () => { b.hidePopover(); abrirPaleta(alvo, '', null, i.icone, id => { i.icone = id; feito(); }); });
}

function balao(classe, html, alvo) {
    document.querySelector('.balao')?.remove();
    const b = el(`<div class="balao ${classe}" popover="auto">${html}</div>`);
    raiz.append(b);
    b.addEventListener('toggle', e => { if (e.newState === 'closed') b.remove(); });
    b.showPopover();
    const r = alvo.getBoundingClientRect();
    b.style.top = `${Math.max(8, Math.min(r.bottom + 10, innerHeight - b.offsetHeight - 8))}px`;
    b.style.left = `${Math.max(8, Math.min(r.right - b.offsetWidth, innerWidth - b.offsetWidth - 8))}px`;
    return b;
}

/* um clique desce a lista, o outro escolhe */
function escolherRaridade(alvo, i, c) {
    const b = balao('b-lista', ORDEM.map(r => `<button type="button" data-r="${r}" aria-pressed="${r === i.r}" style="--cor:${corPapel(r)}"><i class="losango"></i>${RARIDADES[r][0]}</button>`).join(''), alvo);
    if (!parado) b.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 200, easing: SUAVE });
    b.addEventListener('click', e => {
        const r = e.target.closest('[data-r]'); if (!r) return;
        const foto = fotografar([alvo]);
        i.r = r.dataset.r; b.hidePopover(); itensMudaram(); lampejar(foto);
        if (!parado) alvo.animate([{ rotate: '14deg' }, { rotate: '-7deg' }, { rotate: '3deg' }], { duration: 700, easing: 'ease-out' });
    });
}

/* a Fonte é sempre de uma Deusa só; a escolha vale também para a aba Magias */
function escolherDeusa(alvo, i, c) {
    const atual = fonteDe(i)?.deusa;
    const b = balao('b-lista b-deusas', [...DEUSAS, ''].map(d => `<button type="button" data-d="${d}" aria-pressed="${d === atual}"><span class="ico">${d ? svgIcone(SIMBOLO_DEUSA[d]) : ''}</span>${d ? nomeDaDeusa(d) : 'Nenhuma'}</button>`).join(''), alvo);
    b.addEventListener('click', e => {
        const d = e.target.closest('[data-d]')?.dataset.d; if (d === undefined) return;
        b.hidePopover();
        const outras = d ? [...document.querySelectorAll('.magic-card[data-deusa]')].filter(m => m.dataset.fonteId === i.id && m.dataset.deusa && m.dataset.deusa !== d).length : 0;
        setFonteDeusa(i.id, d ? nomeDaDeusa(d) : null); notifyFichaChanged();
        c.querySelector('.recado').textContent = outras ? `Esta Fonte guarda ${outras === 1 ? 'uma magia' : `${outras} magias`} de outra Deusa. Troque de Fonte na aba Magias.` : '';
        c.querySelector('.escolhe-deusa')?.focus({ preventScroll: true });
    });
}

// ── Sacolinha de A$ ────────────────────────────────────────────────────────
function ligarSacola() {
    const caixa = raiz.querySelector('.saco'), input = caixa.querySelector('input');
    const guardar = () => {
        const v = input.value.replace(/[.\s]/g, '').replace('−', '-'), n = parseInt(v);
        const novo = Number.isNaN(n) ? ouro() : /^[+-]/.test(v) ? Math.max(0, ouro() + n) : n;
        mudarOuro(novo);
    };
    input.addEventListener('focus', () => input.select());
    input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); if (e.key === 'Escape') { input.value = ouro(); input.blur(); } });
    input.addEventListener('blur', guardar);
}
/* o valor cabe no círculo: quanto mais comprido, menor a letra */
const noSaco = v => { const input = raiz.querySelector('.saco input'); input.value = v.toLocaleString('pt-BR'); input.style.setProperty('--letras', input.value.length); };
let contando = false;
function mudarOuro(novo) {
    const antes = ouro(), input = raiz.querySelector('.saco input'), dif = novo - antes;
    if (dif) { contando = !parado; escreverNaFicha('dinheiro', novo); }
    if (!contando) return noSaco(novo);
    /* a camada das moedas acaba na boca do saco: nenhuma aparece mais baixo do que isso, nem por dentro nem dos lados */
    const boca = raiz.querySelector('.moedas'), n = Math.min(6, 1 + Math.floor(Math.log2(Math.abs(dif)) / 1.7)), entra = dif > 0;
    for (let k = 0; k < n; k++) {
        const m = el('<i class="moeda"></i>'), x = [0, -9, 9, -4, 6, -7][k];
        boca.append(m);
        m.animate(entra
            ? [{ transform: `translate(${x}px,0)`, opacity: 0 }, { opacity: 1, offset: .3 }, { transform: `translate(${x * .8}px,46px)`, opacity: 1 }]
            : [{ transform: `translate(${x * .8}px,46px)`, opacity: 1 }, { opacity: 1, offset: .6 }, { transform: `translate(${x}px,2px)`, opacity: 0 }],
        { duration: entra ? 460 : 620, delay: k * 90, easing: entra ? 'cubic-bezier(.45,0,.85,.65)' : 'cubic-bezier(.15,.6,.5,1)', fill: 'both' }).finished.then(() => m.remove());
    }
    const ini = performance.now(), dur = 380 + n * 90;
    const conta = agora => { const p = Math.min(1, (agora - ini) / dur); contando = p < 1 && document.activeElement !== input; if (document.activeElement === input) return; noSaco(Math.round(antes + dif * p)); if (contando) requestAnimationFrame(conta); };
    requestAnimationFrame(conta);
}


// ── Busca: na bolsa e no livro ─────────────────────────────────────────────
const campoBusca = dica => `<span class="lupa">${svgIcone('magnifying-glass')}</span><input type="search" placeholder="${dica}" aria-label="${dica}"><div class="achados" hidden></div>`;
function ligarBusca(caixa, aoBuscar, aoPor = () => {}) {
    const input = caixa.querySelector('input'), lista = caixa.querySelector('.achados'), solta = !!caixa.closest('.balao');
    const mostrar = () => {
        const q = sem(input.value.trim()); aoBuscar(input.value.trim());
        lista.hidden = !q && !solta;
        const acha = i => ` ${sem(i.nome)}`.indexOf(` ${q}`); // só começo de palavra: "po" não traz Contra-temporal
        const achou = livro.filter(i => acha(i) >= 0).sort((a, b) => acha(a) - acha(b)).slice(0, 7);
        lista.innerHTML = achou.map(i => `<button type="button" data-n="${esc(i.nome)}" style="--cor:${corPapel(i.r)}">${desenho(i)}<span><b>${esc(i.nome)}</b><small>${esc(i.sub)}, ${i.peso} ${i.peso === 1 ? 'espaço' : 'espaços'}</small></span><em>${RARIDADES[i.r][0]}</em></button>`).join('')
            + `<button type="button" class="criar" data-n=""><span class="ico">${svgIcone('quill-ink')}</span><span><b>${q ? `Criar “${esc(input.value.trim())}”` : 'Criar um item meu'}</b><small>Com a sua imagem e o seu texto</small></span></button>`;
    };
    const fecharLista = () => { lista.hidden = true; input.value = ''; aoBuscar(''); };
    input.addEventListener('input', mostrar);
    input.addEventListener('keydown', e => { if (e.key === 'Escape' && !solta) { fecharLista(); input.blur(); } if (e.key === 'Enter') { e.preventDefault(); lista.querySelector('button')?.click(); } });
    if (!solta) caixa.addEventListener('focusout', e => { if (!caixa.contains(e.relatedTarget)) fecharLista(); });
    lista.addEventListener('pointerdown', e => e.preventDefault());
    lista.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        const nome = input.value.trim(), registro = b.dataset.n && doCatalogo(b.dataset.n);
        let novo;
        input.blur(); fecharLista(); aoPor(); largar();
        comMovimento(() => { novo = registro ? adicionarItemCatalogo(registro) : porItem({ id: novoIdDeItem(), nome: nome || 'Item novo', sub: '', icone: 'swap-bag', r: 'comum', peso: 1, estado: '', campos: [], txt: '' }); });
        const l = linhaDe(novo), y = l.getBoundingClientRect();
        if (y.bottom > innerHeight || y.top < 0) l.scrollIntoView({ block: 'center', behavior: parado ? 'instant' : 'smooth' });
        if (!parado) l.animate([{ translate: '0 -26px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 320, easing: SUAVE });
        if (!registro) abrir(novo);
    });
    if (solta) mostrar();
}
/* o espaço livre abre a mesma busca ali do lado */
function porNoEspaco(vago) {
    const b = balao('b-por', `<div class="busca">${campoBusca('Procurar no livro')}</div>`, vago);
    ligarBusca(b.firstElementChild, () => {}, () => b.hidePopover());
    b.style.top = `${Math.max(8, Math.min(b.offsetTop, innerHeight - 380))}px`; // sobra lugar para a lista abaixo do campo
    b.querySelector('input').focus({ preventScroll: true });
}

// ── Hierarquia ─────────────────────────────────────────────────────────────
function ligarHierarquia() {
    raiz.querySelector('.hier').addEventListener('click', e => {
        const b = balao('b-hier', `<div class="hier-topo"><span>Hierarquia</span>${ORDEM.slice(1, 6).map(r => `<i class="losango" style="--cor:${corPapel(r)}" title="${RARIDADES[r][0]}"></i>`).join('')}</div>${Object.entries(HIERARQUIAS).map(([k, [n, ic]]) => `<button type="button" data-h="${k}" aria-pressed="${k === getHierarquia()}"><span class="ico">${svgIcone(ic)}</span><b>${n}</b>${LIMITES[k].map(v => `<span class="n${v ? '' : ' zero'}">${v}</span>`).join('')}</button>`).join('')}`, e.currentTarget);
        b.addEventListener('click', ev => {
            const h = ev.target.closest('[data-h]'); if (!h) return;
            b.hidePopover(); escreverNaFicha('hierarquia', h.dataset.h); pintar();
            if (!parado) raiz.querySelector('.hier-icone').animate([{ translate: '0 -10px', opacity: 0 }, { translate: '0', opacity: 1 }], { duration: 260, easing: SUAVE });
        });
    });
}


// ── Segurar e arrastar: a linha anda entre as outras e passa de um quadro a outro ──
function ligarArraste() {
    let clicou = true;
    /* os quadros andam pela alça, como em Combate */
    ligarArrasteCards(corpo, { card: '[data-quadro]', alca: '.quadro-alca', coluna: '.coluna', aoMudar: guardarOrdem, criarSombra: () => { largar(); return el('<div class="quadro-sombra"></div>'); } });
    corpo.addEventListener('click', e => { const i = e.target.closest('.linha') && doAlvo(e.target); if (i && clicou) abrir(i); });
    corpo.addEventListener('pointerdown', e => {
        const l = e.target.closest('.item'); clicou = true;
        if (!l || e.button || soLeitura()) return;
        const i = doAlvo(l), x0 = e.clientX, y0 = e.clientY, dedo = e.pointerType !== 'mouse', r = l.getBoundingClientRect();
        let voo = null, ultimo = e, rolar = 0;
        const espera = dedo && setTimeout(() => pegar(), 260);
        const pegar = () => {
            clicou = false;
            if (est.aberto) { largar(); pintar(); }
            voo = l.cloneNode(true); voo.classList.add('voo'); voo.style.width = `${r.width}px`;
            raiz.append(voo); l.classList.add('saiu'); raiz.classList.add('arrastando');
            navigator.vibrate?.(12); seguir(ultimo);
            const passo = () => { const d = ultimo.clientY < 60 ? -9 : ultimo.clientY > innerHeight - 60 ? 9 : 0; if (d) { scrollBy({ top: d, behavior: 'instant' }); seguir(ultimo); } rolar = requestAnimationFrame(passo); };
            passo();
        };
        const seguir = ev => {
            voo.style.transform = `translate(${ev.clientX - (x0 - r.left)}px,${ev.clientY - (y0 - r.top)}px)`;
            const embaixo = document.elementFromPoint(ev.clientX, ev.clientY), q = embaixo?.closest('[data-quadro]')?.querySelector('ul'), outro = embaixo?.closest('.item');
            if (!q || outro === l) return;
            const m = outro?.getBoundingClientRect(), antes = outro ? (ev.clientY < m.top + m.height / 2 ? outro : outro.nextElementSibling) : ev.clientY < q.getBoundingClientRect().top ? q.firstElementChild : null;
            if (antes === l || (l.parentNode === q && l.nextElementSibling === antes)) return;
            comMovimento(() => q.insertBefore(l, antes));
        };
        const mover = ev => { ultimo = ev; if (voo) return seguir(ev); const longe = Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6; if (longe && dedo) fim(); else if (longe) pegar(); };
        const trava = ev => { if (voo) ev.preventDefault(); };
        const fim = () => {
            clearTimeout(espera); cancelAnimationFrame(rolar);
            document.removeEventListener('pointermove', mover); document.removeEventListener('pointerup', fim); document.removeEventListener('pointercancel', fim); document.removeEventListener('touchmove', trava);
            if (!voo) return;
            const de = voo.getBoundingClientRect(), para = l.getBoundingClientRect();
            voo.remove(); l.classList.remove('saiu'); raiz.classList.remove('arrastando');
            guardarOrdem();
            if (!parado) l.animate([{ transform: `translate(${de.left - para.left}px,${de.top - para.top}px)`, zIndex: 5 }, { transform: 'none', zIndex: 5 }], { duration: 200, easing: SUAVE });
            setTimeout(() => { clicou = true; });
        };
        document.addEventListener('pointermove', mover); document.addEventListener('pointerup', fim); document.addEventListener('pointercancel', fim); document.addEventListener('touchmove', trava, { passive: false });
    });
    corpo.addEventListener('contextmenu', e => { if (e.target.closest('.item') && matchMedia('(pointer: coarse)').matches) e.preventDefault(); });
    /* no teclado, Alt com as setas leva a linha, e no fim de um quadro ela passa para o próximo */
    corpo.addEventListener('keydown', e => {
        const l = e.target.closest('.item'), d = { ArrowUp: -1, ArrowDown: 1 }[e.key];
        if (!l || !d || !e.altKey || soLeitura()) return;
        e.preventDefault();
        const uls = [...corpo.querySelectorAll('ul')], ul = l.parentNode, viz = d < 0 ? l.previousElementSibling : l.nextElementSibling, outro = uls[uls.indexOf(ul) + d];
        if (!viz && !outro) return;
        comMovimento(() => { if (viz) d < 0 ? viz.before(l) : viz.after(l); else d < 0 ? outro.append(l) : outro.prepend(l); });
        guardarOrdem(); l.firstElementChild.focus();
    });
}
/* a ordem da tela é a ordem guardada */
function guardarOrdem() {
    const itens = [...corpo.querySelectorAll('.item')].map(l => { const i = doAlvo(l); i.g = l.closest('.quadro').dataset.quadro; return i; });
    const nomes = new Map(getQuadros().map(q => [q.id, q.nome]));
    const quadros = [...corpo.querySelectorAll('.coluna')].flatMap((coluna, c) => [...coluna.querySelectorAll('[data-quadro]')].map(q => ({ id: q.dataset.quadro, nome: nomes.get(q.dataset.quadro), coluna: c })));
    setOrdem(itens, quadros);
}

// ── Cores: o couro vem do Fundo do tema, e a letra é escolhida pelo contraste ──
function cores() {
    const s = document.createElement('i'); raiz.append(s);
    const le = v => { s.style.color = `var(--${v})`; return getComputedStyle(s).color.match(/[\d.]+/g).slice(0, 3).map(Number); };
    const lum = c => c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
    const contra = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
    const mistura = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const ate = (c, alvo, ok) => { for (let k = 0; k <= 1; k += .05) { const m = mistura(c, alvo, k); if (ok(m)) return m; } return alvo; };
    const [p0, p1, ink, l0, ouro] = ['p0', 'p1', 'ink0', 'leath0', 'gold2'].map(le);
    const claro = lum(p0) > lum(ink) ? p1 : ink;
    const forro = ate(l0, [0, 0, 0], c => lum(c) < .02);
    const v = { luz: claro, forro, papel: ate(p0, ink, c => contra(c, forro) >= 1.14), ouro: ate(ouro, claro, c => contra(c, forro) >= 6) };
    for (const k in v) document.documentElement.style.setProperty(`--b-${k}`, `rgb(${v[k].map(Math.round).join(' ')})`);
    s.remove();
    raiz.style.setProperty('--moldura-quadro', moldura('incomum', `rgb(${v.ouro.map(Math.round).join(' ')})`));
}


// ── Início ─────────────────────────────────────────────────────────────────
/* itens, Fontes ou a ficha inteira mudaram */
function refazer() {
    if (!corpo.offsetParent) return; // aba fechada: o medidor de largura refaz quando ela abre
    const c = papelAberto();
    if (est.aberto && !getItens().includes(est.aberto)) largar();
    else if (c && est.aberto && !c.querySelector('[contenteditable]')) preencher(c, est.aberto);
    pintar();
}

export function initBolsa() {
    raiz = document.querySelector('#tab-inventario .bolsa');
    corpo = raiz.querySelector('.corpo');
    livro = getItensCatalogo().map(doLivro);
    cores(); montar();
    for (const evento of ['itens:mudou', 'fonte:mudou']) document.addEventListener(evento, refazer);
    let quadro = 0;
    const depois = () => { quadro ||= requestAnimationFrame(() => { quadro = 0; if (corpo.offsetParent) pintar(); }); };
    for (const evento of ['ficha:changed', 'ficha:loaded', 'incrementos:mudou', 'reacoes:atualizar-stats']) document.addEventListener(evento, depois);
    document.addEventListener('ficha:tema-mudou', () => { cores(); largar(); pintar(); });
    let largura = 0;
    new ResizeObserver(() => {
        const w = corpo.clientWidth, c = papelAberto();
        if (!largura && w) refazer();
        if (w && w !== largura && c?.isConnected) { ajustar(c); c.style.top = `${Math.max(0, linhaDe(est.aberto).getBoundingClientRect().top - corpo.getBoundingClientRect().top - 5)}px`; }
        largura = w;
    }).observe(corpo);
}
