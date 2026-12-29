// carrossel.js — comportamento do dashboard: um livro por vez, roda do mouse, arrastar,
// setas, pontos, lista flutuante e botão fixo de nova ficha.
// A aparência de cada slide vem de fora (molde.card / molde.cardNova); as ações vão para aoAgir.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function criarCarrossel(raiz, { molde, aoAgir, email, aoMudar }) {
  raiz.insertAdjacentHTML('beforeend', `
    <header class="dash-top">
      <div class="dash-brand"><h1>Odisseia</h1><p>Dashboard</p></div>
      <a class="dash-wiki" href="/wiki">
        <span class="dash-wiki-icone" style="--icon:url('/image/conceitos.svg')"></span>
        <span class="dash-wiki-txt"><b>Enciclopédia Ascalon</b><small>O Mundo de Odisseia</small></span>
        <span class="dash-wiki-seta">→</span>
      </a>
      <div class="dash-user">
        <button type="button" class="dash-sugestao" data-sugestao aria-label="Sugestão"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2zm2 5v2h12V7zm0 4v2h8v-2z"/></svg><span>Sugestão</span></button>
        <button type="button" class="dash-qualidade" role="switch" aria-checked="false" data-act="qualidade"><span class="dash-qualidade-trilho" aria-hidden="true"><i></i></span><span class="dash-qualidade-txt">Modo leve</span></button>
        <span class="dash-user-email"></span><button type="button" class="dash-sair" data-act="sair">Sair</button>
      </div>
    </header>
    <main class="dash-stage" tabindex="0" aria-label="Suas fichas"><div class="dash-track"></div></main>
    <p class="dash-carregando">Carregando fichas…</p>
    <p class="dash-vazio" hidden>Nenhuma ficha ainda. Crie a primeira.</p>
    <button class="dash-arrow dash-prev" type="button" aria-label="Ficha anterior">‹</button>
    <button class="dash-arrow dash-next" type="button" aria-label="Próxima ficha">›</button>
    <nav class="dash-dots" aria-label="Fichas"></nav>
    <aside class="dash-lista" aria-label="Acesso rápido">
      <button class="dash-lista-toggle" type="button"><span class="dash-lista-titulo">Fichas</span><span class="dash-lista-total">0</span></button>
      <ul id="lista-fichas"></ul>
    </aside>
    <button class="dash-nova-fixo" type="button" data-act="nova"><span class="dash-nova-mais" aria-hidden="true">+</span><span class="dash-nova-txt">Nova ficha</span></button>
    <div class="dash-toast" role="status"></div>`);
  raiz.querySelector('.dash-user-email').textContent = email || '';

  const track = raiz.querySelector('.dash-track');
  // Navegador sem overflow: clip: se o foco rolar a tela de lado, ela volta ao lugar.
  raiz.addEventListener('scroll', () => { if (raiz.scrollLeft || raiz.scrollTop) { raiz.scrollLeft = 0; raiz.scrollTop = 0; } });
  const lista = raiz.querySelector('.dash-lista');
  const dots = raiz.querySelector('.dash-dots');
  let fichas = [];
  let i = 0;

  function montar() {
    track.innerHTML = '';
    const nMinhas = fichas.filter((r) => !r.compartilhada).length;
    fichas.forEach((r, idx) => {
      const sec = document.createElement('section');
      sec.className = 'dash-slide';
      sec.dataset.i = idx;
      sec.dataset.id = r.id;
      sec.innerHTML = molde.card(r, { idx, primeiraCompartilhada: idx === nMinhas });
      track.appendChild(sec);
    });
    const nova = document.createElement('section');
    nova.className = 'dash-slide dash-slide--nova';
    nova.dataset.i = fichas.length;
    nova.innerHTML = molde.cardNova();
    track.appendChild(nova);

    const ul = lista.querySelector('ul');
    ul.innerHTML = (fichas.length ? '' : '<li class="dash-lista-vazia">Nenhuma ficha encontrada.</li>') + fichas.map((r, idx) => `<li><button type="button" data-ir="${idx}" title="${esc(r.nome)}">
        <span class="dash-mini-icone" style="${r.iconeStyle}"></span>
        <span class="dash-mini-nome">${esc(r.nome)}</span>
        <span class="dash-mini-nivel">${r.compartilhada ? '↗' : 'Nv ' + r.nivel}</span></button></li>`).join('')
      + `<li><button type="button" data-ir="${fichas.length}" class="dash-mini-nova"><span class="dash-mini-icone dash-mini-icone--mais">+</span><span class="dash-mini-nome">Criar ficha</span></button></li>`;
    lista.querySelector('.dash-lista-total').textContent = String(fichas.length);
    raiz.querySelector('.dash-vazio').hidden = fichas.length > 0;

    dots.innerHTML = Array.from({ length: fichas.length + 1 }, (_, k) => `<button type="button" data-ir="${k}" aria-label="Ficha ${k + 1}"></button>`).join('');
    ir(Math.min(i, fichas.length), true);
  }

  function ir(n, imediato) {
    const total = track.children.length;
    const antes = i;
    i = Math.max(0, Math.min(total - 1, n));
    if (!imediato && i !== antes && aoMudar) aoMudar(i - antes);
    raiz.style.setProperty('--i', i);
    [...track.children].forEach((s, k) => {
      s.classList.toggle('is-active', k === i);
      s.classList.toggle('is-near', Math.abs(k - i) === 1);
      s.setAttribute('aria-hidden', k === i ? 'false' : 'true');
    });
    [...dots.children].forEach((d, k) => d.classList.toggle('is-active', k === i));
    [...lista.querySelectorAll('li button')].forEach((b, k) => b.classList.toggle('is-active', k === i));
    raiz.classList.toggle('is-nova', i === total - 1);
    raiz.querySelector('.dash-prev').disabled = i === 0;
    raiz.querySelector('.dash-next').disabled = i === total - 1;
    if (imediato) {
      track.style.transition = 'none';
      void track.offsetWidth;
      track.style.transition = '';
    }
  }

  function toast(msg) {
    const t = raiz.querySelector('.dash-toast');
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('is-on'), 3200);
  }

  raiz.addEventListener('click', (e) => {
    const alvoIr = e.target.closest('[data-ir]');
    if (alvoIr) { ir(Number(alvoIr.dataset.ir)); lista.classList.remove('is-aberta'); return; }
    const bt = e.target.closest('[data-act]');
    if (bt) {
      e.preventDefault();
      const sec = bt.closest('.dash-slide');
      if (sec && !sec.classList.contains('is-active') && bt.dataset.act !== 'nova') { ir(Number(sec.dataset.i)); return; }
      aoAgir(bt.dataset.act, sec?.dataset.id);
      return;
    }
    const sec = e.target.closest('.dash-slide');
    if (sec && !sec.classList.contains('is-active')) ir(Number(sec.dataset.i));
  });
  raiz.querySelector('.dash-prev').addEventListener('click', () => ir(i - 1));
  raiz.querySelector('.dash-next').addEventListener('click', () => ir(i + 1));
  lista.querySelector('.dash-lista-toggle').addEventListener('click', () => lista.classList.toggle('is-aberta'));
  document.addEventListener('keydown', (e) => {
    if (raiz.hidden || raiz.classList.contains('criando') || e.target.matches('input, textarea')) return;
    if (e.key === 'ArrowLeft') ir(i - 1);
    if (e.key === 'ArrowRight') ir(i + 1);
    if (e.key === 'Home') ir(0);
    if (e.key === 'End') ir(track.children.length - 1);
  });
  // arrastar (mouse e toque)
  let x0 = null;
  const stage = raiz.querySelector('.dash-stage');
  stage.addEventListener('pointerdown', (e) => { if (!e.target.closest('button, a, input')) x0 = e.clientX; });
  window.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 60) ir(i + (dx < 0 ? 1 : -1));
  });
  // roda do mouse (e touchpad) em qualquer ponto da página passa o livro
  let travaRoda = false, acumulado = 0, zera = null;
  window.addEventListener('wheel', (e) => {
    if (raiz.hidden || raiz.classList.contains('criando') || e.target.closest('.dash-lista ul')) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    acumulado += d;
    clearTimeout(zera); zera = setTimeout(() => { acumulado = 0; }, 180);
    if (travaRoda || Math.abs(acumulado) < 40) return;
    const passo = acumulado > 0 ? 1 : -1;
    acumulado = 0; travaRoda = true; setTimeout(() => { travaRoda = false; }, 420);
    ir(i + passo);
  }, { passive: true });

  return {
    toast,
    /** Troca a lista inteira. `foco` = id da ficha que deve ficar na frente. */
    definir(novas, foco) {
      fichas = novas;
      raiz.querySelector('.dash-carregando').hidden = true;
      if (foco) { const k = fichas.findIndex((r) => r.id === foco); if (k >= 0) i = k; }
      montar();
    },
    carregando(sim) { raiz.querySelector('.dash-carregando').hidden = !sim; },
    /** Monta os slides de novo com a mesma lista (o motor de desenho foi trocado). */
    redesenhar() { if (fichas.length || track.children.length) montar(); },
    ir,
  };
}
