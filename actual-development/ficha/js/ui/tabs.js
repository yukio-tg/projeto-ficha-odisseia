import { checkBestaTabVisibility } from './besta.js';
import { initPlayView } from './play.js';
import { ABAS, MAX_ATALHOS, ler, gravar, restaurar } from './barra-celular.js';

function icone(nome) {
    const s = document.createElement('span');
    s.className = 'material-symbols-outlined mobile-tab-icone';
    s.setAttribute('aria-hidden', 'true');
    s.textContent = nome;
    return s;
}

function iconeAba(id) {
    if (ABAS[id].icone) return icone(ABAS[id].icone);
    const s = document.createElement('span');
    s.className = 'aba-img';
    s.setAttribute('aria-hidden', 'true');
    return s;
}

export function initTabs() {
    const tabs = document.querySelectorAll('#tabs li');
    const moreSheet = document.getElementById('mobile-more-sheet');
    const mobileList = document.getElementById('mobile-tabs');
    let moreBtn = null;
    let atalhos = ler();
    let abaAtual = 'mesa';
    const pages = document.querySelectorAll('.page');
    const wrap = document.querySelector('.page-wrap');
    const mobileQuery = window.matchMedia('(max-width: 600px)');
    const play = initPlayView({ openTab: (tabId) => switchTab(tabId) });

    function closeMore() {
        moreSheet?.classList.remove('is-open');
        moreBtn?.setAttribute('aria-expanded', 'false');
    }

    function toggleMore() {
        const open = moreSheet?.classList.toggle('is-open');
        moreBtn?.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    function highlightMobile(tabId) {
        abaAtual = tabId === 'geral' ? 'mesa' : tabId;
        mobileList.querySelectorAll('li').forEach(t => t.classList.remove('active'));
        moreSheet.querySelectorAll('[data-tab]').forEach(b => b.classList.remove('active'));
        const naBarra = mobileList.querySelector(`li[data-tab="${abaAtual}"]`);
        if (naBarra) { naBarra.classList.add('active'); return; }
        moreBtn?.classList.add('active');
        moreSheet.querySelector(`[data-tab="${abaAtual}"]`)?.classList.add('active');
    }

    // Monta a barra (atalhos + "Mais") e o menu "Mais" (o resto + "Editar barra").
    function desenharBarra() {
        mobileList.replaceChildren();
        atalhos.forEach(id => {
            const li = document.createElement('li');
            li.dataset.tab = id;
            li.append(iconeAba(id));
            const nome = document.createElement('span');
            nome.className = 'mobile-tab-nome';
            nome.textContent = ABAS[id].nome;
            li.append(nome);
            mobileList.append(li);
        });
        moreBtn = document.createElement('li');
        moreBtn.id = 'mobile-more-btn';
        moreBtn.dataset.tab = 'mais';
        moreBtn.setAttribute('aria-expanded', 'false');
        moreBtn.setAttribute('aria-controls', 'mobile-more-sheet');
        moreBtn.append(icone('more_horiz'));
        const nomeMais = document.createElement('span');
        nomeMais.className = 'mobile-tab-nome';
        nomeMais.textContent = 'Mais';
        moreBtn.append(nomeMais);
        mobileList.append(moreBtn);

        moreSheet.replaceChildren();
        Object.keys(ABAS).filter(id => !atalhos.includes(id)).forEach(id => {
            const b = document.createElement('button');
            b.type = 'button';
            b.dataset.tab = id;
            b.append(iconeAba(id));
            b.append(document.createTextNode(ABAS[id].nome));
            moreSheet.append(b);
        });
        const editar = document.createElement('button');
        editar.type = 'button';
        editar.className = 'mobile-more-editar';
        editar.id = 'mobile-bar-edit-btn';
        editar.append(icone('tune'));
        editar.append(document.createTextNode('Editar barra de atalhos'));
        moreSheet.append(editar);

        checkBestaTabVisibility();
        highlightMobile(abaAtual);
    }

    function switchTab(tabId) {
        if (!tabId || tabId === 'mais') return;
        closeMore();
        tabs.forEach(t => t.classList.remove('active'));
        pages.forEach(p => p.classList.remove('active'));

        const activeTab = document.querySelector(`#tabs li[data-tab="${tabId}"]`);
        if (activeTab) activeTab.classList.add('active');
        highlightMobile(tabId);

        const activePage = document.getElementById(`tab-${tabId}`);
        if (activePage) {
            activePage.classList.add('active');
            if (wrap) wrap.scrollTop = 0;
        }
        document.body.classList.toggle('is-play', tabId === 'mesa');
        if (tabId === 'mesa') play.refresh();
    }

    tabs.forEach(tab => tab.addEventListener('click', () => {
        const tabId = tab.getAttribute('data-tab');
        if (tabId) switchTab(tabId);
    }));

    mobileList.addEventListener('click', (event) => {
        const tab = event.target.closest('li[data-tab]');
        if (!tab) return;
        const tabId = tab.getAttribute('data-tab');
        if (tabId === 'mais') { toggleMore(); return; }
        switchTab(tabId);
    });

    moreSheet.addEventListener('click', (event) => {
        const btn = event.target.closest('button');
        if (!btn) return;
        if (btn.id === 'mobile-bar-edit-btn') { closeMore(); abrirEditor(); return; }
        const tabId = btn.getAttribute('data-tab');
        if (tabId) switchTab(tabId);
    });

    // ── Editor da barra ──
    let editor = null;

    function salvar(novos) {
        atalhos = novos;
        gravar(atalhos);
        desenharBarra();
        desenharEditor();
    }

    function linhaEditor(id, { naBarra, indice }) {
        const li = document.createElement('li');
        li.className = 'barra-ed__linha';
        li.dataset.aba = id;
        li.append(iconeAba(id));
        const nome = document.createElement('span');
        nome.className = 'barra-ed__nome';
        nome.textContent = ABAS[id].nome;
        li.append(nome);
        const botao = (rotulo, nomeIcone, acao, desativado = false) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'barra-ed__btn';
            b.dataset.acao = acao;
            b.setAttribute('aria-label', `${rotulo}: ${ABAS[id].nome}`);
            b.title = rotulo;
            b.disabled = desativado;
            b.append(icone(nomeIcone));
            return b;
        };
        if (naBarra) {
            li.append(botao('Subir', 'expand_less', 'subir', indice === 0));
            li.append(botao('Descer', 'expand_more', 'descer', indice === atalhos.length - 1));
            li.append(botao('Tirar da barra', 'close', 'tirar', atalhos.length === 1));
        } else {
            li.append(botao('Pôr na barra', 'add', 'por', atalhos.length >= MAX_ATALHOS));
        }
        return li;
    }

    function desenharEditor() {
        if (!editor) return;
        const naBarra = editor.querySelector('[data-lista="barra"]');
        const fora = editor.querySelector('[data-lista="fora"]');
        naBarra.replaceChildren(...atalhos.map((id, i) => linhaEditor(id, { naBarra: true, indice: i })));
        const resto = Object.keys(ABAS).filter(id => !atalhos.includes(id));
        fora.replaceChildren(...resto.map(id => linhaEditor(id, { naBarra: false })));
        editor.querySelector('.barra-ed__contagem').textContent = `${atalhos.length} de ${MAX_ATALHOS}`;
        editor.querySelector('[data-vazio]').hidden = resto.length > 0;
    }

    function fecharEditor() {
        editor?.remove();
        editor = null;
        document.removeEventListener('keydown', teclaEditor);
        document.getElementById('mobile-bar-edit-btn')?.focus?.();
    }

    function teclaEditor(e) {
        if (e.key === 'Escape') fecharEditor();
    }

    function abrirEditor() {
        if (editor) return;
        editor = document.createElement('div');
        editor.className = 'barra-ed';
        editor.innerHTML = `
            <div class="barra-ed__fundo" data-acao="fechar"></div>
            <div class="barra-ed__painel" role="dialog" aria-modal="true" aria-labelledby="barra-ed-titulo">
                <div class="barra-ed__topo">
                    <h2 id="barra-ed-titulo">Barra de atalhos</h2>
                    <button type="button" class="barra-ed__btn" data-acao="fechar" aria-label="Fechar"><span class="material-symbols-outlined" aria-hidden="true">close</span></button>
                </div>
                <p class="barra-ed__dica">Escolha até ${MAX_ATALHOS} abas para a barra e ordene com as setas. As outras ficam em "Mais".</p>
                <div class="barra-ed__titulo">Na barra <span class="barra-ed__contagem"></span></div>
                <ul class="barra-ed__lista" data-lista="barra"></ul>
                <div class="barra-ed__titulo">Em "Mais"</div>
                <ul class="barra-ed__lista" data-lista="fora"></ul>
                <p class="barra-ed__dica" data-vazio hidden>Todas as abas já estão na barra.</p>
                <div class="barra-ed__rodape">
                    <button type="button" class="barra-ed__texto" data-acao="padrao">Restaurar padrão</button>
                    <button type="button" class="barra-ed__texto barra-ed__texto--forte" data-acao="fechar">Pronto</button>
                </div>
            </div>`;
        document.body.append(editor);
        editor.addEventListener('click', (e) => {
            const b = e.target.closest('[data-acao]');
            if (!b || b.disabled) return;
            const acao = b.dataset.acao;
            const id = b.closest('[data-aba]')?.dataset.aba;
            const i = atalhos.indexOf(id);
            if (acao === 'fechar') fecharEditor();
            else if (acao === 'padrao') salvar(restaurar());
            else if (acao === 'subir' && i > 0) { const n = [...atalhos]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; salvar(n); }
            else if (acao === 'descer' && i >= 0 && i < atalhos.length - 1) { const n = [...atalhos]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; salvar(n); }
            else if (acao === 'tirar' && atalhos.length > 1) salvar(atalhos.filter(x => x !== id));
            else if (acao === 'por' && atalhos.length < MAX_ATALHOS) salvar([...atalhos, id]);
        });
        document.addEventListener('keydown', teclaEditor);
        desenharEditor();
        editor.querySelector('.barra-ed__texto--forte')?.focus();
    }

    document.addEventListener('click', (event) => {
        if (!moreSheet?.classList.contains('is-open')) return;
        if (event.target.closest('#mobile-nav')) return;
        closeMore();
    });

    desenharBarra();

    if (mobileQuery.matches) {
        switchTab('mesa');
    } else {
        const currentActive = document.querySelector('#tabs li.active');
        switchTab(currentActive?.getAttribute('data-tab') || 'geral');
    }

    mobileQuery.addEventListener('change', (event) => {
        if (!event.matches && document.getElementById('tab-mesa')?.classList.contains('active')) {
            switchTab('geral');
        }
    });

    checkBestaTabVisibility();
}
