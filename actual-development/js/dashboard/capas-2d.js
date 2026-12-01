// capas-2d.js — qualidade baixa: a mesma capa do livro, desenhada uma vez como imagem plana.
// Sem WebGL, sem quadro a quadro. Só CSS (transform e opacity) para passar e abrir o livro.

import { desenharCapa, fontesProntas, prepararCarga, dadosDaCarga, ligarAbrir } from './livros-3d.js';

export function iniciarCapas2d(raiz, { dados, aoEntrar }) {
  const track = raiz.querySelector('.dash-track');
  const cache = new Map(); // chave da ficha → { canvas, pal }
  const chave = (r) => (r ? JSON.stringify(r) : 'nova');
  let geracao = 0, timer = null, abrindo = false;

  async function pintar() {
    const gen = ++geracao;
    await fontesProntas();
    const slides = [...track.querySelectorAll('.dash-slide')];
    const vivas = new Set();
    for (const s of slides) {
      if (gen !== geracao) return;
      const r = s.dataset.id ? dados(s.dataset.id) : null;
      const k = chave(r);
      vivas.add(k);
      if (!cache.has(k)) {
        const { canvas, pal } = await desenharCapa(r);
        // Guarda só uma cópia menor (cabe em ~2× o tamanho na tela); a grande vai embora.
        const peq = document.createElement('canvas'); peq.width = 640; peq.height = 896;
        peq.getContext('2d').drawImage(canvas, 0, 0, 640, 896);
        peq.className = 'lv-capa2d-capa';
        cache.set(k, { canvas: peq, pal });
      }
      if (gen !== geracao) return;
      const card = s.querySelector('.lv-card');
      if (!card || card.querySelector('.lv-capa2d')) continue;
      const livro = document.createElement('div');
      livro.className = 'lv-capa2d';
      livro.setAttribute('aria-hidden', 'true');
      livro.innerHTML = '<span class="lv-capa2d-miolo"></span>';
      livro.appendChild(cache.get(k).canvas); // cada ficha tem um só slide: o canvas só muda de lugar
      card.prepend(livro);
    }
    [...cache.keys()].forEach((k) => { if (!vivas.has(k)) cache.delete(k); });
  }

  function abrir(id) {
    const r = dados(id);
    const sec = track.querySelector(`.dash-slide[data-id="${CSS.escape(id)}"]`);
    if (!r || !sec || abrindo) return;
    abrindo = true;
    const { pal } = cache.get(chave(r)) || {};
    const pl = pal || { P: '#efe2c0', P2: '#d9caa4', M: '#8a5e10', Me: '#5a3c08', tinta: '#2a1808', escuro: false };
    raiz.classList.add('lv-abrindo'); document.body.classList.add('lv-abrindo');
    sec.classList.add('lv-abre2d'); // a capa gira na lombada (CSS)
    prepararCarga(r, pl);
    const carga = document.querySelector('.lv-carga');
    setTimeout(() => carga.classList.add('is-on', 'is-pronta'), 450);
    setTimeout(() => { carga.querySelector('.lv-progresso i').style.width = '18%'; }, 520);
    setTimeout(() => aoEntrar(id, dadosDaCarga(r, pl, 18)), 950);
  }

  function voltar() {
    if (!abrindo) return;
    abrindo = false;
    document.querySelector('.lv-carga').classList.remove('is-on', 'is-pronta');
    track.querySelectorAll('.lv-abre2d').forEach((s) => s.classList.remove('lv-abre2d'));
    raiz.classList.remove('lv-abrindo'); document.body.classList.remove('lv-abrindo');
  }
  const aoVoltarDoCache = (e) => { if (e.persisted) voltar(); };

  const obs = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(pintar, 30); });
  obs.observe(track, { childList: true });
  const desligarAbrir = ligarAbrir(raiz, abrir, () => abrindo);
  addEventListener('pageshow', aoVoltarDoCache);
  pintar();

  return {
    medir() {},
    pausar() {},
    voltar,
    destruir() {
      geracao++; clearTimeout(timer); obs.disconnect(); desligarAbrir();
      removeEventListener('pageshow', aoVoltarDoCache);
      track.querySelectorAll('.lv-capa2d').forEach((el) => el.remove());
      cache.clear();
    },
  };
}
