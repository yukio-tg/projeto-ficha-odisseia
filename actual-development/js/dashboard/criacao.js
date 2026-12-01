// criacao.js — a experiência de criar uma ficha nova.
// Inspiração: o começo de Deltarune, quando a voz no escuro pede para você montar o seu "vessel".
// 1. A tela escurece e a interface some. 2. "Nomeie nossa criação" cai com impacto; a pessoa digita.
// 3. Tudo se apaga e a voz responde, letra por letra. 4. "Escolha vosso modo de experiência":
// 8 cartões de classe num carrossel. 5. A ficha é criada (com nome e classe) e o dashboard volta.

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
 * @param {(d: {nome: string, classe: string}) => Promise<void>} o.criar   grava a ficha e mostra o livro novo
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
    </section>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const titulo = $('.cr-titulo'), form = $('.cr-form'), campo = $('.cr-campo'), fala = $('.cr-fala'), voltar = $('.cr-voltar');
  const conta = $('.cr-conta'), secClasses = $('.cr-classes'), pergunta = $('.cr-pergunta'), trilho = $('.cr-trilho');
  const cartoes = [...el.querySelectorAll('.cc')], icones = [...el.querySelectorAll('[data-ir-classe]')];
  let controle = null, criando = false, esperaNome = null, enviadoCedo = false, esperaClasse = null, iClasse = 0;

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
    return { nome, classe: classe ? classe.nome : '' };
  }

  function limpar() {
    el.classList.remove('is-on', 'cr-some');
    titulo.classList.remove('is-on'); form.classList.remove('is-on', 'cr-treme'); fala.classList.remove('is-on');
    secClasses.classList.remove('is-on', 'is-cartas', 'is-escolhida', 'is-adiada');
    raiz.classList.remove('criando'); document.body.classList.remove('criando');
    pausar?.(false);
    setTimeout(() => {
      if (el.classList.contains('is-on')) return;
      el.hidden = true; secClasses.hidden = true;
      titulo.textContent = ''; fala.textContent = ''; pergunta.textContent = ''; campo.value = '';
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
        await criar(dados);
      } catch (e) {
        if (e.name === 'AbortError') return;
        throw e;
      } finally {
        if (controle?.signal === fim) {
          criando = false; controle = null;
          voltar.classList.remove('is-oculto');
          limpar();
        }
      }
    },
  };
}
