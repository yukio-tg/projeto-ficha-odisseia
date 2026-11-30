/* dash-core.js — motor comum dos três conceitos de dashboard.
   Só comportamento (carrossel, lista flutuante, nova ficha, abrir/renomear/excluir/remover).
   Cada conceito entrega a aparência: window.Conceito = { card(r), cardNova(), classeBody }.
   Dados de exemplo: nada aqui fala com o Firebase. */
(function () {
  'use strict';

  const ICONES = window.DASH_ICONES || {};
  const SLUG = { 'coração': 'coracao', arcanista: 'arcanista', certeiro: 'certeiro', 'terrível': 'terrivel',
    'feromântico': 'feromantico', teurgista: 'teurgista', engenhoso: 'engenhoso', treinador: 'treinador' };

  const semAcento = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

  let fichas = [
    { id: 'f1', pvAtual: 78, pmAtual: 31, feAtual: 0, retrato: '', nome: 'Aldric Valmont', titulo: 'Cavaleiro de Ascalon', classe: 'Treinador', ramo: 'Alfa', indiv: 'Lobo-guia',
      nivel: 7, alin: 'Nenhum', heranca: 'Assassino', pv: 78, pm: 42, fe: 0, def: 14, rd: 3, desl: 9,
      attrs: { FOR: 3, DES: 2, CON: 3, INT: 1, SAB: 2, CAR: 1 }, besta: 'Fenrir', dono: 'eu' },
    { id: 'f2', pvAtual: 29, pmAtual: 33, feAtual: 19, retrato: '', nome: 'Selene Aurorya', titulo: 'Voz da Alvorada', classe: 'Teurgista', ramo: 'Milagroso', indiv: '',
      nivel: 5, alin: 'Aurorya', heranca: 'Artista', pv: 41, pm: 33, fe: 28, def: 11, rd: 0, desl: 9,
      attrs: { FOR: 0, DES: 1, CON: 2, INT: 2, SAB: 4, CAR: 3 }, besta: '', dono: 'eu' },
    { id: 'f3', pvAtual: 112, pmAtual: 30, feAtual: 0, retrato: '', nome: 'Korvan Ashgrim', titulo: 'O Quebra-Muralhas', classe: 'Terrível', ramo: 'Atroz', indiv: 'Fúria Fria',
      nivel: 9, alin: 'Nenhum', heranca: 'Canibal', pv: 112, pm: 30, fe: 0, def: 13, rd: 5, desl: 9,
      attrs: { FOR: 5, DES: 2, CON: 4, INT: 0, SAB: 1, CAR: 1 }, besta: '', dono: 'eu' },
    { id: 'f4', pvAtual: 22, pmAtual: 12, feAtual: 0, retrato: '', nome: 'Mirelle Dornás', titulo: 'Aprendiz de Torre', classe: 'Arcanista', ramo: 'da Criação', indiv: '',
      nivel: 3, alin: 'Nenhum', heranca: 'Chef', pv: 22, pm: 36, fe: 0, def: 10, rd: 0, desl: 9,
      attrs: { FOR: 0, DES: 1, CON: 1, INT: 4, SAB: 3, CAR: 2 }, besta: '', dono: 'eu' },
    { id: 'f5', pvAtual: 0, pmAtual: 0, feAtual: 0, retrato: '', nome: 'Sem nome', titulo: '', classe: '', ramo: '', indiv: '',
      nivel: 1, alin: 'Nenhum', heranca: '', pv: 0, pm: 0, fe: 0, def: 10, rd: 0, desl: 9,
      attrs: { FOR: 0, DES: 0, CON: 0, INT: 0, SAB: 0, CAR: 0 }, besta: '', dono: 'eu' },
    { id: 'f6', pvAtual: 54, pmAtual: 28, feAtual: 0, retrato: '', nome: 'Thorne Vael', titulo: 'Flecha de Mecha', classe: 'Certeiro', ramo: 'Mão Dupla', indiv: '',
      nivel: 6, alin: 'Nenhum', heranca: 'Criminoso', pv: 54, pm: 28, fe: 0, def: 15, rd: 1, desl: 10,
      attrs: { FOR: 1, DES: 5, CON: 2, INT: 2, SAB: 1, CAR: 1 }, besta: '', dono: 'marina@exemplo.com', perm: 'edit' },
    { id: 'f7', pvAtual: 37, pmAtual: 58, feAtual: 16, retrato: '', nome: 'Ysolde Nox', titulo: 'Tecelã de Almas', classe: 'Feromântico', ramo: 'Radical', indiv: 'Amálgama',
      nivel: 8, alin: 'Nixya', heranca: 'Amaldiçoado', pv: 60, pm: 58, fe: 16, def: 11, rd: 0, desl: 9,
      attrs: { FOR: 0, DES: 2, CON: 2, INT: 3, SAB: 5, CAR: 2 }, besta: '', dono: 'caio@exemplo.com', perm: 'read' },
  ];

  const ATTR_ORDEM = ['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'];
  const ATTR_COR = { FOR: 'var(--attr-for)', DES: 'var(--attr-des)', CON: 'var(--attr-con)', INT: 'var(--attr-int)', SAB: 'var(--attr-sab)', CAR: 'var(--attr-car)' };

  /** Dados prontos para o molde do cartão. */
  function resumo(f) {
    const chave = semAcento(f.classe);
    const slug = Object.values(SLUG).includes(chave) ? chave : '';
    const compartilhada = f.dono !== 'eu';
    return {
      id: f.id,
      nome: f.nome || 'Sem nome',
      titulo: f.titulo,
      classe: f.classe,
      ramo: f.ramo,
      indiv: f.indiv,
      nivel: f.nivel,
      alin: f.alin && f.alin !== 'Nenhum' ? f.alin : '',
      heranca: f.heranca,
      besta: f.besta,
      icone: slug ? ICONES[slug] : '',
      iconeStyle: `--icon:url('${ICONES[slug || 'conceitos']}')`,
      vazia: !f.classe,
      compartilhada,
      dono: f.dono,
      perm: f.perm,
      permIcone: f.perm === 'edit' ? '✏' : '👁',
      permTexto: f.perm === 'edit' ? 'Permissão de edição' : 'Permissão de leitura',
      stats: { pv: f.pv, pm: f.pm, fe: f.fe, def: f.def, rd: f.rd, desl: f.desl },
      atuais: { pv: f.pvAtual, pm: f.pmAtual, fe: f.feAtual },
      retrato: f.retrato || '',
      attrs: ATTR_ORDEM.map((k) => ({ k, v: f.attrs[k], cor: ATTR_COR[k] })),
      linhaClasse: [f.classe, f.ramo, f.indiv].filter(Boolean).join(' · '),
    };
  }

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let raiz, track, lista, dots, i = 0, conceito;

  function ordem() {
    return fichas.filter((f) => f.dono === 'eu').concat(fichas.filter((f) => f.dono !== 'eu'));
  }

  function montar() {
    const dados = ordem();
    const nMinhas = dados.filter((f) => f.dono === 'eu').length;
    track.innerHTML = '';
    dados.forEach((f, idx) => {
      const sec = document.createElement('section');
      sec.className = 'dash-slide';
      sec.dataset.i = idx;
      sec.dataset.id = f.id;
      if (f.dono !== 'eu') sec.dataset.compartilhada = '1';
      sec.innerHTML = conceito.card(resumo(f), { idx, total: dados.length, primeiraCompartilhada: idx === nMinhas && nMinhas < dados.length });
      track.appendChild(sec);
    });
    const nova = document.createElement('section');
    nova.className = 'dash-slide dash-slide--nova';
    nova.dataset.i = dados.length;
    nova.innerHTML = conceito.cardNova();
    track.appendChild(nova);

    lista.querySelector('ul').innerHTML = dados.map((f, idx) => {
      const r = resumo(f);
      return `<li><button type="button" data-ir="${idx}" title="${esc(r.nome)}">
        <span class="dash-mini-icone" style="${r.iconeStyle}"></span>
        <span class="dash-mini-nome">${esc(r.nome)}</span>
        <span class="dash-mini-nivel">${r.compartilhada ? '↗' : 'Nv ' + r.nivel}</span></button></li>`;
    }).join('') + `<li><button type="button" data-ir="${dados.length}" class="dash-mini-nova"><span class="dash-mini-icone dash-mini-icone--mais">+</span><span class="dash-mini-nome">Nova ficha</span></button></li>`;
    lista.querySelector('.dash-lista-total').textContent = String(dados.length);

    dots.innerHTML = Array.from({ length: dados.length + 1 }, (_, k) => `<button type="button" data-ir="${k}" aria-label="Ficha ${k + 1}"></button>`).join('');
    ir(Math.min(i, dados.length), true);
  }

  function ir(n, imediato) {
    const total = track.children.length;
    i = Math.max(0, Math.min(total - 1, n));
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
    toast._t = setTimeout(() => t.classList.remove('is-on'), 2600);
  }

  const achar = (id) => fichas.find((f) => f.id === id);

  function acao(act, id) {
    const f = achar(id);
    if (act === 'abrir') toast(`Abriria /ficha?sheetId=${id}`);
    if (act === 'renomear' && f) {
      const novo = prompt('Editar nome da ficha:', f.nome);
      if (novo && novo.trim()) { f.nome = novo.trim(); montar(); }
    }
    if ((act === 'excluir' || act === 'remover') && f) {
      const txt = act === 'excluir' ? `Excluir a ficha "${f.nome}"? Esta ação não pode ser desfeita.` : 'Remover esta ficha do seu dashboard?';
      if (confirm(txt)) { fichas = fichas.filter((x) => x.id !== id); montar(); }
    }
    if (act === 'nova') {
      const nome = prompt('Nome do personagem:');
      if (!nome) return;
      fichas.push({ id: 'n' + Date.now(), pvAtual: 0, pmAtual: 0, feAtual: 0, retrato: '', nome, titulo: '', classe: '', ramo: '', indiv: '', nivel: 1, alin: 'Nenhum', heranca: '',
        pv: 0, pm: 0, fe: 0, def: 10, rd: 0, desl: 9, attrs: { FOR: 0, DES: 0, CON: 0, INT: 0, SAB: 0, CAR: 0 }, besta: '', dono: 'eu' });
      const novoIdx = ordem().findIndex((x) => x.nome === nome);
      montar();
      ir(novoIdx);
    }
    if (act === 'sair') toast('Sair: voltaria para a tela de login.');
    if (act === 'wiki') toast('Abriria a Enciclopédia Ascalon (/wiki).');
  }

  function ligar() {
    raiz.addEventListener('click', (e) => {
      const ir_ = e.target.closest('[data-ir]');
      if (ir_) { ir(Number(ir_.dataset.ir)); lista.classList.remove('is-aberta'); return; }
      const bt = e.target.closest('[data-act]');
      if (bt) {
        e.preventDefault();
        const sec = bt.closest('.dash-slide');
        if (sec && !sec.classList.contains('is-active') && bt.dataset.act !== 'nova') { ir(Number(sec.dataset.i)); return; }
        acao(bt.dataset.act, sec?.dataset.id);
        return;
      }
      const sec = e.target.closest('.dash-slide');
      if (sec && !sec.classList.contains('is-active')) ir(Number(sec.dataset.i));
    });
    raiz.querySelector('.dash-prev').addEventListener('click', () => ir(i - 1));
    raiz.querySelector('.dash-next').addEventListener('click', () => ir(i + 1));
    lista.querySelector('.dash-lista-toggle').addEventListener('click', () => lista.classList.toggle('is-aberta'));
    document.addEventListener('keydown', (e) => {
      if (e.target.matches('input, textarea')) return;
      if (e.key === 'ArrowLeft') ir(i - 1);
      if (e.key === 'ArrowRight') ir(i + 1);
      if (e.key === 'Home') ir(0);
      if (e.key === 'End') ir(track.children.length - 1);
    });
    // Arrastar (mouse/toque) e roda do mouse.
    let x0 = null;
    const stage = raiz.querySelector('.dash-stage');
    stage.addEventListener('pointerdown', (e) => { if (!e.target.closest('button, a, input')) x0 = e.clientX; });
    window.addEventListener('pointerup', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 60) ir(i + (dx < 0 ? 1 : -1));
    });
    // Roda do mouse (e touchpad) em qualquer ponto da página passa o slide.
    let travaRoda = false, acumulado = 0, zera = null;
    window.addEventListener('wheel', (e) => {
      if (e.target.closest('.dash-lista ul')) return;
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      acumulado += d;
      clearTimeout(zera); zera = setTimeout(() => { acumulado = 0; }, 180);
      if (travaRoda || Math.abs(acumulado) < 40) return;
      const passo = acumulado > 0 ? 1 : -1;
      acumulado = 0; travaRoda = true; setTimeout(() => { travaRoda = false; }, 420);
      ir(i + passo);
    }, { passive: true });
  }

  window.Dash = {
    resumo, esc,
    iniciar(c) {
      conceito = c;
      raiz = document.querySelector('.dash');
      raiz.insertAdjacentHTML('beforeend', `
        <header class="dash-top">
          <div class="dash-brand"><h1>Odisseia</h1><p>Dashboard</p></div>
          <a class="dash-wiki" href="#" data-act="wiki">
            <span class="dash-wiki-icone" style="--icon:url('${ICONES.conceitos}')"></span>
            <span class="dash-wiki-txt"><b>Enciclopédia Ascalon</b><small>O Mundo de Odisseia</small></span>
            <span class="dash-wiki-seta">→</span>
          </a>
          <div class="dash-user"><span class="dash-user-email">jogador@exemplo.com</span><button type="button" data-act="sair">Sair</button></div>
        </header>
        <main class="dash-stage" tabindex="0" aria-label="Suas fichas"><div class="dash-track"></div></main>
        <button class="dash-arrow dash-prev" type="button" aria-label="Ficha anterior">‹</button>
        <button class="dash-arrow dash-next" type="button" aria-label="Próxima ficha">›</button>
        <nav class="dash-dots" aria-label="Fichas"></nav>
        <aside class="dash-lista" aria-label="Acesso rápido">
          <button class="dash-lista-toggle" type="button"><span class="dash-lista-titulo">Fichas</span><span class="dash-lista-total"></span></button>
          <ul></ul>
        </aside>
        <button class="dash-nova-fixo" type="button" data-act="nova"><span class="dash-nova-mais">+</span><span>Nova ficha</span></button>
        <div class="dash-toast" role="status"></div>`);
      track = raiz.querySelector('.dash-track');
      lista = raiz.querySelector('.dash-lista');
      dots = raiz.querySelector('.dash-dots');
      ligar();
      montar();
      if (c.depois) c.depois(raiz);
    },
  };
})();
