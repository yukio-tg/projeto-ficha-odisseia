// criacao.js — a experiência de criar uma ficha nova.
// Inspiração: o começo de Deltarune, quando a voz no escuro pede para você montar o seu "vessel".
// 1. A tela escurece e a interface some. 2. "Nomeie nossa criação" cai com impacto; a pessoa digita.
// 3. Tudo se apaga e a voz responde, letra por letra. 4. "Escolha vosso modo de experiência":
// 8 cartões de classe num carrossel. 5. A voz comenta a classe. 6. "Agora, escolha seu nível.":
// um número de 1 a 20 numa bolha; quanto maior, mais o fundo brilha, queima e treme.
// 7. A ficha é salva e tudo se acalma. No escuro, a página troca para a ficha: a voz fala pela
//    última vez por cima dela (ficha/js/ui/despertar.js) enquanto ela carrega, e o branco se desfaz na ficha pronta.

import { CLASSES, desenhoDaClasse } from './classes-dados.js';
import { esc } from './carrossel.js';

/** Tamanho máximo do nome: cabe numa linha no título, na capa do livro e na fala. */
export const MAX_NOME = 24;

const esperar = (ms, fim) => new Promise((ok, falha) => {
  const t = setTimeout(ok, ms);
  fim.addEventListener('abort', () => { clearTimeout(t); falha(new DOMException('cancelado', 'AbortError')); }, { once: true });
});
const cancelado = () => new DOMException('cancelado', 'AbortError');

function cartaoDaClasse(c, k) {
  return `<article class="cc" data-classe="${c.slug}" data-k="${k}" aria-roledescription="classe" aria-label="${esc(c.nome)}">
    <div class="cc-moldura">
      <div class="cc-topo">${desenhoDaClasse(c)}<span class="cc-icone ficha-icone" style="--icon:url('/image/${c.slug}.svg')"></span></div>
      <p class="cc-lema">${esc(c.lema)}</p>
      <h3 class="cc-nome">${esc(c.nome)}</h3>
      <div class="cc-corpo" tabindex="-1">
        <h4>No mundo</h4>
        <p class="cc-narrativa">“${esc(c.narrativa)}”</p>
        <h4>Em jogo</h4>
        <p class="cc-mecanica">${esc(c.mecanica)}</p>
      </div>
      <button class="cc-escolher" type="button" data-escolher="${k}">Escolher ${esc(c.nome)}</button>
    </div>
  </article>`;
}

/**
 * @param {object} o
 * @param {HTMLElement} o.raiz          o .dash (a interface que some)
 * @param {(d: {nome: string, classe: string, nivel: number}) => Promise<boolean>} o.criar   grava a ficha e abre ela (true)
 * @param {(sim: boolean) => void} [o.pausar]          pausa o desenho dos livros enquanto está escuro
 */
export function criarCriacao({ raiz, criar, pausar }) {
  const el = document.createElement('div');
  el.className = 'cr';
  el.hidden = true;
  el.innerHTML = `
    <button class="cr-voltar" type="button"><span aria-hidden="true">←</span> Voltar</button>
    <div class="cr-palco">
      <h2 class="cr-titulo"></h2>
      <form class="cr-form" autocomplete="off">
        <input class="cr-campo" type="text" maxlength="${MAX_NOME}" spellcheck="false" aria-label="Nome do personagem" aria-describedby="cr-conta">
        <p class="cr-dica"><span aria-hidden="true">Enter ↵</span><span class="cr-conta" id="cr-conta" aria-live="polite">0/${MAX_NOME}</span></p>
      </form>
      <p class="cr-fala" aria-live="polite"></p>
    </div>
    <section class="cr-classes" aria-label="Escolha a classe" hidden>
      <h2 class="cr-pergunta" aria-live="polite"></h2>
      <div class="cr-vitrine"><div class="cr-trilho">${CLASSES.map(cartaoDaClasse).join('')}</div></div>
      <div class="cr-rodape">
        <button class="cr-seta cr-seta--ant" type="button" aria-label="Classe anterior">‹</button>
        <nav class="cr-icones" aria-label="Classes">${CLASSES.map((c, k) => `<button type="button" data-ir-classe="${k}" aria-label="${esc(c.nome)}" style="--icon:url('/image/${c.slug}.svg')"></button>`).join('')}</nav>
        <button class="cr-seta cr-seta--prox" type="button" aria-label="Próxima classe">›</button>
      </div>
      <button class="cr-depois" type="button">Decidir depois</button>
    </section>
    <section class="cr-nivel" aria-label="Escolha o nível" hidden>
      <div class="nv-fundo" aria-hidden="true">
      <div class="nv-fogo" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      <div class="nv-mural" aria-hidden="true"></div>
      <svg class="nv-grafos" viewBox="0 0 400 400" aria-hidden="true">
        <circle cx="200" cy="200" r="190"/><circle cx="200" cy="200" r="150" stroke-dasharray="2 8"/><circle cx="200" cy="200" r="118"/>
        <path d="M200 10 L364.5 295 L35.5 295 Z M200 390 L35.5 105 L364.5 105 Z"/>
        <path d="M200 10V82M200 318V390M10 200H82M318 200H390M66 66L117 117M283 283L334 334M334 66L283 117M117 283L66 334"/>
      </svg>
      <div class="nv-faiscas" aria-hidden="true">${Array.from({ length: 26 }, (_, k) => `<i style="--x:${(k * 37) % 100}%;--d:${2.2 + (k * 7) % 25 / 10}s;--a:-${(k * 0.43).toFixed(2)}s;--s:${2 + k % 4}px"></i>`).join('')}</div>
      </div>
      <div class="nv-palco">
        <h2 class="nv-pergunta" aria-live="polite"></h2>
        <div class="nv-roda">
          <button class="nv-viz nv-viz--cima" type="button" tabindex="-1" aria-label="Subir um nível"></button>
          <div class="nv-centro">
            <div class="nv-estrela" aria-hidden="true"><i class="nv-raio"></i><i class="nv-raio nv-raio--diag"></i><i class="nv-nucleo"></i></div>
            <div class="nv-bolha">
              <span class="nv-numero" aria-hidden="true">1</span>
              <input class="nv-valor" type="text" inputmode="numeric" maxlength="2" role="spinbutton" aria-label="Nível" aria-valuemin="1" aria-valuemax="20" aria-valuenow="1" value="1" autocomplete="off">
            </div>
          </div>
          <button class="nv-viz nv-viz--baixo" type="button" tabindex="-1" aria-label="Descer um nível"></button>
        </div>
        <p class="nv-dica">Role para mudar · Enter para confirmar</p>
        <button class="nv-ok" type="button">Confirmar nível</button>
      </div>
    </section>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const titulo = $('.cr-titulo'), form = $('.cr-form'), campo = $('.cr-campo'), fala = $('.cr-fala'), voltar = $('.cr-voltar');
  const conta = $('.cr-conta'), secClasses = $('.cr-classes'), pergunta = $('.cr-pergunta'), trilho = $('.cr-trilho');
  const cartoes = [...el.querySelectorAll('.cc')], icones = [...el.querySelectorAll('[data-ir-classe]')];
  const secNivel = $('.cr-nivel'), nvPergunta = $('.nv-pergunta'), nvValor = $('.nv-valor'), nvNumero = $('.nv-numero'), nvBolha = $('.nv-bolha');
  const nvCima = $('.nv-viz--cima'), nvBaixo = $('.nv-viz--baixo');
  let indoParaFicha = false, controle = null, criando = false, esperaNome = null, enviadoCedo = false, esperaClasse = null, iClasse = 0, esperaNivel = null, nivel = 1;

  // O formulário nunca envia de verdade (recarregaria a página): o nome vai para a sequência.
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = campo.value.trim();
    if (!esperaNome) { enviadoCedo = !!v; return; }
    if (!v) { form.classList.remove('cr-treme'); void form.offsetWidth; form.classList.add('cr-treme'); campo.focus(); return; }
    esperaNome(v);
  });
  campo.addEventListener('input', () => {
    conta.textContent = `${campo.value.length}/${MAX_NOME}`;
    conta.classList.toggle('is-cheio', campo.value.length >= MAX_NOME);
  });

  const lento = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t = (ms) => (lento() ? ms : Math.min(ms, 30));

  /** Cada letra num <span>, para flutuarem com um pequeno atraso entre si. */
  function letras(alvo, texto) {
    alvo.textContent = '';
    alvo.setAttribute('aria-label', texto);
    [...texto].forEach((ch, k) => {
      const s = document.createElement('span');
      s.textContent = ch === ' ' ? '\u00a0' : ch;
      s.style.setProperty('--k', k);
      s.setAttribute('aria-hidden', 'true');
      alvo.appendChild(s);
    });
  }

  /** Digita o texto letra por letra; os pontos demoram mais, como quem pensa. */
  async function digitar(alvo, texto, fim, porLetra = 55) {
    alvo.textContent = '';
    alvo.classList.add('is-on');
    if (!lento()) { alvo.textContent = texto; await esperar(30, fim); return; } // movimento reduzido: a frase vem inteira
    for (const ch of texto) {
      alvo.textContent += ch;
      await esperar(t(ch === '.' ? 280 : ch === '?' || ch === ',' ? 180 : porLetra), fim);
    }
  }

  /* ── carrossel das classes ── */
  function irClasse(n) {
    iClasse = (n + CLASSES.length) % CLASSES.length;
    trilho.style.setProperty('--i', iClasse);
    cartoes.forEach((c, k) => {
      const ativo = k === iClasse;
      c.classList.toggle('is-ativo', ativo);
      // sem inert: o cartão de lado precisa receber o clique (como no dashboard); os botões dele saem do Tab
      c.querySelectorAll('button, .cc-corpo').forEach((b) => b.setAttribute('tabindex', '-1'));
      if (ativo) c.querySelectorAll('button').forEach((b) => b.removeAttribute('tabindex'));
      c.setAttribute('aria-hidden', String(!ativo));
      const d = Math.abs(k - iClasse);
      c.style.setProperty('--d', Math.min(d, CLASSES.length - d));
    });
    icones.forEach((b, k) => b.classList.toggle('is-ativo', k === iClasse));
  }
  el.addEventListener('click', (e) => {
    if (!esperaClasse) return;
    const ic = e.target.closest('[data-ir-classe]');
    if (ic) { irClasse(Number(ic.dataset.irClasse)); return; }
    if (e.target.closest('.cr-seta--ant')) { irClasse(iClasse - 1); return; }
    if (e.target.closest('.cr-seta--prox')) { irClasse(iClasse + 1); return; }
    const esc_ = e.target.closest('[data-escolher]');
    if (esc_) { esperaClasse(CLASSES[Number(esc_.dataset.escolher)]); return; }
    if (e.target.closest('.cr-depois')) { esperaClasse(null); return; }
    const cartao = e.target.closest('.cc');
    if (cartao && !cartao.classList.contains('is-ativo')) irClasse(Number(cartao.dataset.k));
  });
  // roda do mouse e arrastar trocam de classe
  let travaRoda = false;
  el.addEventListener('wheel', (e) => {
    if (!esperaClasse || e.target.closest('.cc-corpo')) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (travaRoda || Math.abs(d) < 12) return;
    travaRoda = true; setTimeout(() => { travaRoda = false; }, 380);
    irClasse(iClasse + (d > 0 ? 1 : -1));
  }, { passive: true });
  let x0 = null;
  trilho.addEventListener('pointerdown', (e) => { if (!e.target.closest('button, .cc-corpo')) x0 = e.clientX; });
  addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    if (esperaClasse && Math.abs(dx) > 50) irClasse(iClasse + (dx < 0 ? 1 : -1));
  });

  /* ── nível: uma bolha com o número; a roda do mouse sobe e desce ── */
  const NIVEL_MAX = 20;
  /** Aplica o nível: número, vizinhos e a força dos efeitos do fundo (0 em 1, 1 em 20). */
  function definirNivel(n, direcao = 0) {
    const novo = Math.max(1, Math.min(NIVEL_MAX, Math.round(Number(n) || 1)));
    const mudou = novo !== nivel;
    nivel = novo;
    nvValor.value = String(nivel);
    nvValor.setAttribute('aria-valuenow', String(nivel));
    nvNumero.textContent = String(nivel);
    nvCima.textContent = nivel < NIVEL_MAX ? String(nivel + 1) : '';
    nvBaixo.textContent = nivel > 1 ? String(nivel - 1) : '';
    // some sem sair do lugar: o [hidden] global usa display:none e faria a bolha pular no 1 e no 20
    nvCima.classList.toggle('is-vazio', nivel >= NIVEL_MAX); nvBaixo.classList.toggle('is-vazio', nivel <= 1);
    const forca = (de, ate) => Math.max(0, Math.min(1, (nivel - de) / (ate - de)));
    const brasa = forca(2, 7);                                           // 3+: calor no pé da tela e poeira de brasa
    const estrela = forca(14, 20);                                       // 15+: estrela, faíscas e tremor
    // chamas: um fio a partir do 6, gradiente animado de verdade no 10, cheias no 20
    const fogo = nivel < 6 ? 0 : nivel < 10 ? (nivel - 5) / 5 * 0.35 : 0.35 + (nivel - 10) / 10 * 0.65;
    const vars = { '--nv': nivel, '--t': forca(1, 20), '--brasa': brasa, '--ouro': forca(2, 9), '--fogo': fogo,
      '--estrela': estrela, '--grafos': forca(2, 14), '--faiscas': Math.max(brasa * 0.35, estrela) };
    Object.entries(vars).forEach(([k, v]) => secNivel.style.setProperty(k, typeof v === 'number' && k !== '--nv' ? v.toFixed(3) : v));
    [3, 5, 7, 10, 15, 20].forEach((m) => secNivel.classList.toggle(`nv-${m}`, nivel >= m));
    pintarMural();
    if (mudou) {
      nvBolha.classList.remove('pula-cima', 'pula-baixo');
      void nvBolha.offsetWidth;
      nvBolha.classList.add(direcao >= 0 ? 'pula-cima' : 'pula-baixo');
      if (nivel === NIVEL_MAX) { secNivel.classList.remove('nv-apice'); void secNivel.offsetWidth; secNivel.classList.add('nv-apice'); }
    }
  }
  const passoNivel = (d) => definirNivel(nivel + d, d);

  /* ── o mural: o que cada nível dá, escrito no escuro (tabela "Evolução do Personagem" do livro) ── */
  const MARCOS = [
    ['Escolhe Classe'], ['Escolhe Ramo'], ['Desperta Individualidade'], ['Novo Hábito'],
    ['Nova Reação Complexa', 'Evolução de Hierarquia'], ['Nova Individualidade'], ['Versatilidade de Ramos'],
    ['Reação Complexa Extra'], ['Novo Hábito'], ['Versatilidade de Classe'], ['Nova Individualidade'],
    ['Totalidade de Herança'], ['Nova Reação Complexa', 'Evolução de Hierarquia'], ['Novo Hábito'],
    ['Ação de Coesão Extra'], ['Nova Individualidade'], ['Versatilidade de Ramos'], ['Novo Hábito'],
    ['Ação Protagonista Extra', 'Evolução de Hierarquia'], ['Nova Individualidade'],
  ];
  // como uma carta escrita à mão: linhas retas, uma embaixo da outra, cada linha numa letra só
  const FONTES_LINHA = ['mao', 'antiga', 'mao', 'romana', 'antiga', 'mao'];
  const LINHAS = 18, POR_LINHA = 10;
  const mural = $('.nv-mural');
  const linhasMural = (() => {
    let semente = 7;
    const rnd = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
    // cada vaga é um lugar fixo numa linha; frases ainda escondidas guardam o lugar, então nada se mexe nem se sobrepõe
    const vagas = [];
    for (let l = 0; l < LINHAS; l++) for (let p = 0; p < POR_LINHA; p++) vagas.push({ l, p });
    // nível 1: três frases bem espalhadas, no começo de linhas longe do meio
    const primeiras = [[2, 1], [9, 0], [15, 1]].map(([l, p]) => l * POR_LINHA + p);
    const resto = vagas.map((_, k) => k).filter((k) => !primeiras.includes(k));
    for (let k = resto.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [resto[k], resto[j]] = [resto[j], resto[k]]; }
    const nivelDa = new Map(primeiras.map((k) => [k, 1]));
    resto.forEach((k, i) => nivelDa.set(k, 2 + Math.floor(i * 19 / resto.length)));
    const usos = Array(20).fill(0);
    return Array.from({ length: LINHAS }, (_, l) => ({
      fonte: FONTES_LINHA[l % FONTES_LINHA.length],
      recuo: l === 9 ? '0' : (rnd() * 3).toFixed(2), // a linha 9 começa rente, para a frase do nível 1 não ser cortada
      frases: Array.from({ length: POR_LINHA }, (_, p) => {
        const n = nivelDa.get(l * POR_LINHA + p), textos = MARCOS[n - 1];
        return { nivel: n, texto: textos[usos[n - 1]++ % textos.length] };
      }),
    }));
  })();
  mural.innerHTML = linhasMural.map((ln) => `<p class="nv-linha nv-linha--${ln.fonte}" style="--recuo:-${ln.recuo}em">${ln.frases.map((f) => `<span class="nv-frase" data-nivel="${f.nivel}" style="--atraso:${((f.nivel * 37) % 9) * 45}ms">${esc(f.texto)}</span>`).join('')}</p>`).join('');
  const spansMural = [...mural.querySelectorAll('.nv-frase')];
  function pintarMural() { spansMural.forEach((s) => s.classList.toggle('is-on', Number(s.dataset.nivel) <= nivel)); }
  let acumulado = 0, zeraRoda = null;
  secNivel.addEventListener('wheel', (e) => {
    if (!esperaNivel) return;
    e.preventDefault();
    acumulado += e.deltaY;
    clearTimeout(zeraRoda); zeraRoda = setTimeout(() => { acumulado = 0; }, 160);
    // um clique da roda do mouse = um nível; no touchpad, os deslizes pequenos somam até 40
    if (Math.abs(acumulado) >= 40) { passoNivel(acumulado < 0 ? 1 : -1); acumulado = 0; }
  }, { passive: false });
  // arrastar para cima ou para baixo (toque): cada 28 px é um nível
  let y0 = null;
  $('.nv-roda').addEventListener('pointerdown', (e) => { if (esperaNivel && !e.target.closest('button')) { y0 = e.clientY; } });
  addEventListener('pointermove', (e) => {
    if (y0 === null) return;
    const d = y0 - e.clientY;
    if (Math.abs(d) >= 28) { passoNivel(d > 0 ? 1 : -1); y0 = e.clientY; }
  });
  addEventListener('pointerup', () => { y0 = null; });
  nvCima.addEventListener('click', () => esperaNivel && passoNivel(1));
  nvBaixo.addEventListener('click', () => esperaNivel && passoNivel(-1));
  nvValor.addEventListener('input', () => {
    const so = nvValor.value.replace(/\D/g, '').slice(0, 2);
    if (so !== nvValor.value) nvValor.value = so;
    // digitando "1" e depois "12": o campo guarda o que foi digitado; acima de 20 vira 20
    if (so) { const antes = nivel; definirNivel(so, Number(so) - antes); nvValor.value = Number(so) > NIVEL_MAX ? String(NIVEL_MAX) : so; }
  });
  nvValor.addEventListener('blur', () => definirNivel(nvValor.value || 1));
  nvValor.addEventListener('keydown', (e) => {
    if (!esperaNivel) return;
    if (e.key === 'ArrowUp') { e.preventDefault(); passoNivel(1); }
    if (e.key === 'ArrowDown') { e.preventDefault(); passoNivel(-1); }
    if (e.key === 'Enter') { e.preventDefault(); definirNivel(nvValor.value || 1); esperaNivel(nivel); }
  });
  $('.nv-ok').addEventListener('click', () => { if (esperaNivel) { definirNivel(nvValor.value || 1); esperaNivel(nivel); } });

  async function sequencia(fim) {
    // 1) escurece e a interface some
    el.hidden = false;
    raiz.classList.add('criando'); document.body.classList.add('criando');
    void el.offsetWidth;
    el.classList.add('is-on');
    await esperar(t(1000), fim);
    pausar?.(true);
    // 2) a frase cai com impacto e fica flutuando; o campo aparece embaixo
    letras(titulo, 'Nomeie nossa criação');
    titulo.classList.add('is-on');
    await esperar(t(900), fim);
    form.classList.add('is-on');
    campo.focus();
    // 3) espera o nome (se a pessoa já apertou Enter antes do campo aparecer, vale também)
    const nome = await new Promise((ok, falha) => {
      esperaNome = (v) => { esperaNome = null; ok(v.slice(0, MAX_NOME)); };
      if (enviadoCedo && campo.value.trim()) esperaNome(campo.value.trim());
      fim.addEventListener('abort', () => { esperaNome = null; falha(cancelado()); }, { once: true });
    });
    campo.blur();
    // 4) frase e campo afundam no escuro; a voz responde
    el.classList.add('cr-some');
    await esperar(t(1400), fim);
    await digitar(fala, `${nome}...?`, fim);
    await esperar(t(1100), fim);
    fala.classList.remove('is-on');
    await esperar(t(450), fim);
    await digitar(fala, 'Sim, é um ótimo nome...', fim, 48);
    await esperar(t(1400), fim);
    // 5) os textos somem e vem a próxima pergunta, com os cartões das classes
    fala.classList.remove('is-on');
    await esperar(t(700), fim);
    secClasses.hidden = false;
    irClasse(0);
    void secClasses.offsetWidth;
    secClasses.classList.add('is-on');
    await digitar(pergunta, 'Escolha vosso modo de experiência', fim, 45);
    // os cartões só aceitam clique quando já estão ouvindo (antes disso, pointer-events: none)
    const escolha = new Promise((ok, falha) => {
      esperaClasse = (c) => { esperaClasse = null; ok(c); };
      fim.addEventListener('abort', () => { esperaClasse = null; falha(cancelado()); }, { once: true });
    });
    secClasses.classList.add('is-cartas');
    cartoes[iClasse].querySelector('.cc-escolher').focus({ preventScroll: true });
    const classe = await escolha;
    // 6) o cartão escolhido brilha; o resto se apaga
    secClasses.classList.add(classe ? 'is-escolhida' : 'is-adiada');
    await esperar(t(classe ? 1300 : 600), fim);
    secClasses.classList.remove('is-on');
    await esperar(t(600), fim);
    secClasses.hidden = true;
    // 7) a voz comenta a escolha e dá confiança
    if (classe) {
      await digitar(fala, `Perfeito... um ${classe.nome}...`, fim);
      await esperar(t(1000), fim);
      fala.classList.remove('is-on');
      await esperar(t(450), fim);
      fala.classList.add('cr-fala--livre');
      await digitar(fala, classe.confianca, fim, 50);
      await esperar(t(1700), fim);
      fala.classList.remove('is-on');
      await esperar(t(600), fim);
      fala.classList.remove('cr-fala--livre');
    }
    // 8) o nível: a bolha com o número e o fundo que cresce com ele
    definirNivel(1);
    secNivel.hidden = false;
    void secNivel.offsetWidth;
    secNivel.classList.add('is-on');
    await digitar(nvPergunta, 'Agora, escolha seu nível.', fim, 50);
    const nivelEscolhido = await new Promise((ok, falha) => {
      esperaNivel = (n) => { esperaNivel = null; ok(n); };
      fim.addEventListener('abort', () => { esperaNivel = null; falha(cancelado()); }, { once: true });
      secNivel.classList.add('is-pronto');
      nvValor.focus({ preventScroll: true });
      nvValor.setSelectionRange(nvValor.value.length, nvValor.value.length);
    });
    return { nome, classe: classe ? classe.nome : '', nivel: nivelEscolhido };
  }

  /* ── o fim: tudo se acalma; o resto (a última fala e o branco) acontece na ficha, enquanto ela carrega ── */
  const VARS_NIVEL = ['--t', '--brasa', '--ouro', '--fogo', '--estrela', '--grafos', '--faiscas'];

  /** O fogo baixa, a estrela apaga, o tremor para e as frases do mural somem, devagar, até o escuro. */
  async function acalmar(fim) {
    secNivel.classList.remove('is-pronto', 'nv-15', 'nv-20', 'nv-apice');
    secNivel.classList.add('is-acalmando');
    spansMural.forEach((s) => s.classList.remove('is-on'));
    const de = Object.fromEntries(VARS_NIVEL.map((k) => [k, parseFloat(secNivel.style.getPropertyValue(k)) || 0]));
    const dur = t(2800), t0 = performance.now();
    await new Promise((ok) => {
      const passo = (agora) => {
        const p = Math.min(1, (agora - t0) / dur), resta = (1 - p) ** 2; // começa rápido, termina bem devagar
        VARS_NIVEL.forEach((k) => secNivel.style.setProperty(k, (de[k] * resta).toFixed(3)));
        if (p < 1 && !fim.aborted) requestAnimationFrame(passo); else ok();
      };
      requestAnimationFrame(passo);
    });
    secNivel.classList.add('is-confirmado');
    await esperar(t(1300), fim);
  }

  function limpar() {
    el.classList.remove('is-on', 'cr-some');
    titulo.classList.remove('is-on'); form.classList.remove('is-on', 'cr-treme'); fala.classList.remove('is-on');
    secClasses.classList.remove('is-on', 'is-cartas', 'is-escolhida', 'is-adiada');
    secNivel.classList.remove('is-on', 'is-pronto', 'is-confirmado', 'nv-apice', 'is-acalmando');
    fala.classList.remove('cr-fala--livre');
    raiz.classList.remove('criando'); document.body.classList.remove('criando');
    pausar?.(false);
    setTimeout(() => {
      if (el.classList.contains('is-on')) return;
      el.hidden = true; secClasses.hidden = true; secNivel.hidden = true;
      titulo.textContent = ''; fala.textContent = ''; pergunta.textContent = ''; nvPergunta.textContent = ''; campo.value = '';
      definirNivel(1);
      conta.textContent = `0/${MAX_NOME}`; conta.classList.remove('is-cheio');
    }, t(900));
  }

  function cancelar() {
    if (!controle || criando) return;
    controle.abort();
    controle = null;
    limpar();
  }

  voltar.addEventListener('click', cancelar);
  // voltou da ficha pelo botão do navegador (página em cache): a criação some e o dashboard volta
  addEventListener('pageshow', (e) => {
    if (!e.persisted || !indoParaFicha) return;
    indoParaFicha = false; criando = false; controle = null;
    voltar.classList.remove('is-oculto');
    limpar();
  });
  document.addEventListener('keydown', (e) => {
    if (!controle || criando) return;
    if (e.key === 'Escape') { e.preventDefault(); cancelar(); return; }
    if (esperaClasse && !e.target.closest('input')) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); irClasse(iClasse - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); irClasse(iClasse + 1); }
    }
  });

  return {
    async abrir() {
      if (controle) return;
      controle = new AbortController();
      enviadoCedo = false;
      const fim = controle.signal;
      try {
        const dados = await sequencia(fim);
        criando = true;
        voltar.classList.add('is-oculto');
        // A ficha é salva enquanto tudo se acalma. criar() devolve a função que entra nela, ou null se falhou.
        // Já no escuro, a página troca: a última fala toca na ficha, por cima, enquanto ela carrega.
        const pronta = criar(dados).catch(() => null);
        await acalmar(new AbortController().signal);
        const entrar = await pronta;
        if (entrar) { indoParaFicha = true; entrar(); }
      } catch (e) {
        if (e.name === 'AbortError') return;
        throw e;
      } finally {
        if (controle?.signal === fim && !indoParaFicha) {
          criando = false; controle = null;
          voltar.classList.remove('is-oculto');
          limpar();
        }
      }
    },
  };
}
