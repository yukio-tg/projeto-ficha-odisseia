// sugestoes.js — pop-up de sugestões, o mesmo em todas as páginas. Estilo em /css/sugestoes.css.
// Qualquer botão com data-sugestao abre: enviar, ver as próprias e, na conta que recebe, a lista de todas.

const STATUS = { 'nao-lida': 'Não lida', andamento: 'Em andamento', feita: 'Feita', recusada: 'Recusada' };
const MAXIMO = 2000; // o mesmo limite de firestore.rules

let dialogo = null;
let fb = null;     // sugestoes-firebase.js, carregado na primeira abertura
let conta = null;  // { user, dono }
let pedido = 0;    // só a última lista pedida aparece

/** De onde a sugestão sai: o título da página e, na ficha, a aba aberta. */
function paginaAtual() {
    const aba = document.querySelector('#tabs li.active span:last-child')?.textContent.trim();
    return (document.title + (aba ? ` · aba ${aba}` : '')).slice(0, 200);
}

function el(tag, classe, texto) {
    const e = document.createElement(tag);
    e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
}

const $ = (s) => dialogo.querySelector(s);
const erro = (texto = '') => { $('.pp-erro').textContent = texto; };

function montar() {
    dialogo = document.createElement('dialog');
    dialogo.className = 'pp-janela sugest';
    dialogo.setAttribute('aria-labelledby', 'sugest-titulo');
    dialogo.innerHTML = `
      <button type="button" class="sugest-fechar" aria-label="Fechar">×</button>
      <h2 class="pp-titulo" id="sugest-titulo">Sugestões</h2>
      <div class="pp-orn" aria-hidden="true"></div>
      <p class="sugest-aviso" role="status"></p>
      <nav class="sugest-abas" aria-label="Sugestões">
        <button type="button" data-aba="enviar">Enviar</button>
        <button type="button" data-aba="minhas">Minhas sugestões</button>
        <button type="button" data-aba="recebidas">Recebidas</button>
      </nav>
      <form class="sugest-form">
        <label class="pp-rotulo" for="sugest-texto">Sua sugestão</label>
        <textarea id="sugest-texto" rows="6" maxlength="${MAXIMO}" placeholder="O que pode melhorar?"></textarea>
        <p class="sugest-origem"></p>
        <div class="pp-botoes"><button type="submit" class="pp-ok">Enviar</button></div>
      </form>
      <div class="sugest-lista"></div>
      <p class="pp-erro" role="alert"></p>`;
    document.body.append(dialogo);

    // A página por trás (atalhos, gravação automática, roda do dashboard) não reage ao que acontece aqui.
    ['keydown', 'input', 'change', 'wheel'].forEach((tipo) => dialogo.addEventListener(tipo, (e) => e.stopPropagation()));
    dialogo.addEventListener('mousedown', (e) => {
        const r = dialogo.getBoundingClientRect();
        const fora = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        if (e.target === dialogo && fora) dialogo.close();
    });
    $('.sugest-fechar').addEventListener('click', () => dialogo.close());
    $('.sugest-abas').addEventListener('click', (e) => { if (e.target.dataset.aba) abrirAba(e.target.dataset.aba); });
    $('.sugest-form').addEventListener('submit', enviar);
}

async function abrir() {
    if (!dialogo) montar();
    if (dialogo.open) return;
    conta = null;
    erro();
    $('.sugest-origem').textContent = `Enviada de: ${paginaAtual()}`;
    dialogo.querySelectorAll('.sugest-abas, .sugest-form, .sugest-lista').forEach((e) => { e.hidden = true; });
    $('.sugest-aviso').textContent = 'Carregando…';
    dialogo.showModal();
    try {
        fb ??= await import('./sugestoes-firebase.js');
        conta = await fb.sessao();
    } catch (e) {
        console.error('[Sugestões]', e);
        $('.sugest-aviso').textContent = '';
        erro('Não deu para abrir as sugestões. Confira sua internet e tente de novo.');
        return;
    }
    $('.sugest-aviso').textContent = '';
    if (!conta.user) {
        const entrar = el('a', '', 'Entre na sua conta');
        entrar.href = '/index.html';
        $('.sugest-aviso').append(entrar, ' para enviar uma sugestão.');
        return;
    }
    $('.sugest-abas').hidden = false;
    $('[data-aba="recebidas"]').hidden = !conta.dono;
    // No dashboard, quem recebe cai direto na lista; nas outras páginas, todos caem no texto.
    abrirAba(conta.dono && document.getElementById('dashboard') ? 'recebidas' : 'enviar');
}

async function abrirAba(aba, aviso = '') {
    const meu = ++pedido;
    erro();
    $('.sugest-aviso').textContent = aviso;
    dialogo.querySelectorAll('[data-aba]').forEach((b) => b.setAttribute('aria-current', b.dataset.aba === aba));
    const lista = $('.sugest-lista');
    $('.sugest-form').hidden = aba !== 'enviar';
    lista.hidden = aba === 'enviar';
    if (aba === 'enviar') { $('textarea').focus(); return; }

    lista.replaceChildren(el('p', 'sugest-vazio', 'Carregando…'));
    try {
        const itens = aba === 'recebidas' ? await fb.sugestoesRecebidas() : await fb.minhasSugestoes(conta.user);
        if (meu !== pedido) return;
        if (!itens.length) {
            lista.replaceChildren(el('p', 'sugest-vazio', aba === 'recebidas' ? 'Nenhuma sugestão recebida ainda.' : 'Você ainda não enviou sugestões.'));
        } else if (aba === 'recebidas') desenharRecebidas(itens);
        else lista.replaceChildren(...itens.map((s) => cartao(s, el('span', 'sugest-status', STATUS[s.status]))));
    } catch (e) {
        console.error('[Sugestões]', e);
        if (meu !== pedido) return;
        lista.replaceChildren();
        erro('Não deu para carregar as sugestões. Tente de novo.');
    }
}

function cartao(s, status) {
    const art = el('article', 'sugest-cartao');
    art.dataset.status = s.status;
    const topo = el('div', 'sugest-topo');
    topo.append(el('span', 'sugest-pagina', s.pagina), status);
    art.append(topo, el('p', 'sugest-texto', s.texto),
        el('p', 'sugest-meta', s.criadaEm.toDate().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })));
    return art;
}

/** Lista de quem recebe: agrupada por status, com a troca de status em cada cartão. */
function desenharRecebidas(itens) {
    $('.sugest-lista').replaceChildren(...Object.entries(STATUS).flatMap(([status, nome]) => {
        const grupo = itens.filter((s) => s.status === status);
        return grupo.length ? [el('h3', 'sugest-grupo', `${nome} (${grupo.length})`), ...grupo.map((s) => {
            const troca = el('select', 'sugest-status');
            troca.id = `sugest-${s.id}`;
            troca.setAttribute('aria-label', 'Status da sugestão');
            Object.entries(STATUS).forEach(([v, n]) => troca.add(new Option(n, v, false, v === s.status)));
            troca.addEventListener('change', async () => {
                troca.disabled = true;
                erro();
                try {
                    await fb.mudarStatus(s.id, troca.value);
                    s.status = troca.value;
                    if (!troca.isConnected) return; // já saiu desta lista
                    desenharRecebidas(itens);
                    document.getElementById(troca.id).focus();
                } catch (e) {
                    console.error('[Sugestões]', e);
                    troca.value = s.status;
                    troca.disabled = false;
                    erro('O status não foi salvo. Tente de novo.');
                }
            });
            const art = cartao(s, troca);
            art.querySelector('.sugest-meta').prepend(`${s.email} · `);
            return art;
        })] : [];
    }));
}

async function enviar(e) {
    e.preventDefault();
    const campo = $('textarea');
    const botao = $('.pp-ok');
    const texto = campo.value.trim();
    erro();
    if (!texto) { erro('Escreva algo antes de enviar.'); campo.focus(); return; }
    botao.disabled = true;
    try {
        await fb.enviarSugestao(conta.user, texto, paginaAtual());
        campo.value = '';
        abrirAba('minhas', 'Sugestão enviada. Obrigado!');
    } catch (err) {
        console.error('[Sugestões]', err);
        erro('A sugestão não foi enviada. Seu texto continua aqui: tente de novo.');
    } finally {
        botao.disabled = false;
    }
}

document.addEventListener('click', (e) => { if (e.target.closest('[data-sugestao]')) abrir(); });
