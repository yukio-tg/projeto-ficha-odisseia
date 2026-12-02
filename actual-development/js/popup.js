// popup.js — janelas próprias do site no lugar de prompt(), confirm() e alert().
// Pergaminho sobre couro, com Esc para cancelar e Enter para confirmar. Estilo em /css/popup.css.
//   const nome = await pedirTexto({ titulo: 'Nova ficha', rotulo: 'Nome do personagem' });  // texto ou null
//   const ok = await confirmar({ titulo: 'Excluir ficha', texto: '…', perigo: true });          // true ou false
//   await avisar({ titulo: 'Erro', texto: '…' });

let aberto = null;

function abrir({ titulo, texto, rotulo, valor, placeholder, maximo = 120, botaoOk = 'Confirmar', botaoCancelar = 'Cancelar', perigo = false, comCampo = false, soOk = false }) {
  if (aberto) aberto.fechar(null);
  return new Promise((resolver) => {
    const antes = document.activeElement;
    const fundo = document.createElement('div');
    fundo.className = 'pp-fundo';
    fundo.innerHTML = `
      <div class="pp-janela" role="dialog" aria-modal="true" aria-labelledby="pp-titulo">
        <h2 class="pp-titulo" id="pp-titulo"></h2>
        <div class="pp-orn" aria-hidden="true"></div>
        <p class="pp-texto"></p>
        <label class="pp-campo"><span class="pp-rotulo"></span><input type="text" maxlength="120" autocomplete="off"></label>
        <p class="pp-erro" role="alert"></p>
        <div class="pp-botoes">
          <button type="button" class="pp-cancelar"></button>
          <button type="button" class="pp-ok"></button>
        </div>
      </div>`;
    const $ = (s) => fundo.querySelector(s);
    $('.pp-titulo').textContent = titulo || '';
    $('.pp-texto').textContent = texto || '';
    $('.pp-texto').hidden = !texto;
    $('.pp-campo').hidden = !comCampo;
    $('.pp-rotulo').textContent = rotulo || '';
    const campo = $('input');
    campo.maxLength = maximo;
    campo.value = String(valor ?? '').slice(0, maximo);
    campo.placeholder = placeholder || '';
    if (rotulo) campo.setAttribute('aria-label', rotulo);
    $('.pp-ok').textContent = botaoOk;
    $('.pp-ok').classList.toggle('pp-ok--perigo', perigo);
    $('.pp-cancelar').textContent = botaoCancelar;
    $('.pp-cancelar').hidden = soOk;

    const fechar = (resultado) => {
      if (!aberto || aberto.fundo !== fundo) return;
      aberto = null;
      document.removeEventListener('keydown', teclas, true);
      fundo.classList.remove('is-on');
      setTimeout(() => fundo.remove(), 200);
      if (antes && antes.focus) antes.focus();
      resolver(resultado);
    };
    const ok = () => {
      if (!comCampo) { fechar(true); return; }
      const v = campo.value.trim();
      if (!v) { $('.pp-erro').textContent = 'Escreva algo antes de confirmar.'; campo.focus(); return; }
      fechar(v);
    };
    const cancelar = () => fechar(comCampo ? null : false);
    function teclas(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelar(); return; }
      if (e.key === 'Enter' && !e.target.matches('button')) { e.preventDefault(); e.stopPropagation(); ok(); return; }
      if (e.key === 'Tab') { // o foco não sai da janela
        const itens = [...fundo.querySelectorAll('input:not([hidden]), button:not([hidden])')].filter((el) => el.offsetParent);
        const i = itens.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); itens[itens.length - 1].focus(); }
        else if (!e.shiftKey && i === itens.length - 1) { e.preventDefault(); itens[0].focus(); }
      }
      e.stopPropagation(); // atalhos da página (setas, Enter) não disparam por trás
    }
    $('.pp-ok').addEventListener('click', ok);
    $('.pp-cancelar').addEventListener('click', cancelar);
    fundo.addEventListener('mousedown', (e) => { if (e.target === fundo) cancelar(); });
    campo.addEventListener('input', () => { $('.pp-erro').textContent = ''; });
    document.addEventListener('keydown', teclas, true);

    document.body.appendChild(fundo);
    aberto = { fundo, fechar };
    requestAnimationFrame(() => {
      fundo.classList.add('is-on');
      if (comCampo) { campo.focus(); campo.select(); } else $('.pp-ok').focus();
    });
  });
}

export const pedirTexto = (o) => abrir({ ...o, comCampo: true });
export const confirmar = (o) => abrir({ ...o });
export const avisar = (o) => abrir({ botaoOk: 'Entendi', ...o, soOk: true });
