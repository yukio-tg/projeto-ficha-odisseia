/* dash-tema-marrom.js — partes comuns dos conceitos 5, 6 e 7:
   o círculo mágico do fundo, o retrato (imagem ou monograma) e pequenas contas. */
(function () {
  'use strict';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = (a, m) => (m > 0 ? Math.max(0, Math.min(100, Math.round((a / m) * 100))) : 0);
  const ROMANOS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];

  function iniciais(nome) {
    const p = String(nome || '').trim().split(/\s+/).filter(Boolean);
    if (!p.length || nome === 'Sem nome') return '?';
    return (p[0][0] + (p[1] ? p[1][0] : '')).toUpperCase();
  }

  /** Retrato da ficha. Com URL, a imagem. Sem URL, as iniciais e o ícone da classe bem claro ao fundo. */
  function retrato(r, cls) {
    if (r.retrato) return `<div class="tm-retrato ${cls || ''}"><img src="${esc(r.retrato)}" alt="Retrato de ${esc(r.nome)}"></div>`;
    return `<div class="tm-retrato tm-retrato--vazio ${cls || ''}" role="img" aria-label="Sem retrato">
      <span class="tm-retrato-icone ficha-icone" style="${r.iconeStyle}"></span><b>${esc(iniciais(r.nome))}</b><small>sem retrato</small></div>`;
  }

  /** Fundo: runas do Grimório subindo e o círculo de invocação dourado girando devagar. */
  function fundo(raiz) {
    const circulo = (r, texto, t) => `<defs><path id="rc${r}" d="M 500 500 m -${r} 0 a ${r} ${r} 0 1 1 ${2 * r} 0 a ${r} ${r} 0 1 1 -${2 * r} 0"/></defs><text font-size="${t}" letter-spacing="${t * 0.55}"><textPath href="#rc${r}">${texto}</textPath></text>`;
    const RUNAS = 'KPMNAKPMNAKPMNAKPMNA';
    const letras = 'KPMNA';
    let html = '';
    for (let k = 0; k < 22; k++) html += `<span class="tm-flutua" style="left:${(k * 4.5 + (k % 3) * 1.3).toFixed(1)}%;--t:${18 + (k * 7) % 22}px;--d:${22 + (k * 5) % 18}s;--a:-${(k * 3.1).toFixed(1)}s">${letras[k % 5]}</span>`;
    html += `<svg class="tm-sigilo" viewBox="0 0 1000 1000" aria-hidden="true">
      <circle cx="500" cy="500" r="470" stroke-width="1.6"/><circle class="luz" cx="500" cy="500" r="478" stroke-width=".8"/><circle cx="500" cy="500" r="404" stroke-width="1"/>
      <circle cx="500" cy="500" r="330" stroke-width="1" stroke-dasharray="3 9"/>
      ${circulo(437, RUNAS.repeat(4), 30)}${circulo(366, RUNAS.repeat(3), 26)}
      <rect x="215" y="215" width="570" height="570" stroke-width="1.2"/><rect x="215" y="215" width="570" height="570" stroke-width="1.2" transform="rotate(45 500 500)"/>
    </svg>`;
    const el = document.createElement('div');
    el.className = 'tm-fundo';
    el.innerHTML = html;
    raiz.prepend(el);
  }

  /** Botões de baixo, iguais em todos: Abrir e Excluir (ou Remover, na compartilhada). */
  function acoes(r, cls) {
    return `<div class="${cls}">
      <button class="${cls}-abrir" type="button" data-act="abrir">Abrir</button>
      <button class="${cls}-sec" type="button" data-act="${r.compartilhada ? 'remover' : 'excluir'}" ${r.compartilhada ? 'title="Remover do meu dashboard"' : ''}>${r.compartilhada ? 'Remover' : 'Excluir'}</button>
    </div>`;
  }

  /** Nome que se renomeia ao clicar (só nas suas fichas). */
  function nome(r, cls, tag) {
    const t = tag || 'h2';
    return r.compartilhada
      ? `<${t} class="${cls}">${esc(r.nome)}</${t}>`
      : `<${t} class="${cls}" data-act="renomear" title="Editar nome">${esc(r.nome)}<span class="${cls}-lapis" aria-hidden="true"> ✎</span></${t}>`;
  }

  /** Linha da ficha compartilhada: dono e permissão. */
  function compartilhada(r, cls) {
    return r.compartilhada
      ? `<div class="${cls}"><span class="${cls}-fita">Compartilhada</span><span>👤 ${esc(r.dono)}</span><span class="${cls}-perm" title="${r.permTexto}">${r.permIcone}</span></div>`
      : '';
  }

  /** Alinhamento, herança e besta: só os que a ficha tem. */
  function extras(r) {
    return [['Alinhamento', r.alin], ['Herança', r.heranca], ['Besta', r.besta]].filter((d) => d[1]);
  }

  window.Tema = { esc, pct, iniciais, retrato, fundo, acoes, nome, compartilhada, extras, romano: (n) => ROMANOS[n] || String(n) };
})();
