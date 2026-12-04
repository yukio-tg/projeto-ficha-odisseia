// ui/seletor.js
// Painel de escolha para Classe, Ramo e Herança (substitui o datalist do navegador).
// Não prende o jogador: o campo continua livre, e o painel sempre oferece
// "usar como novo" para qualquer texto que não esteja na lista.

import { CLASSES_PADRAO, CLASSE_RAMOS, TODOS_RAMOS } from '../config/classes.js';
import { HERANCAS_PADRAO, HERANCA_DATA } from '../config/herancas.js';

const svg = id => `<svg class="sv-ico" aria-hidden="true" focusable="false"><use href="#${id}"/></svg>`;
const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const imgClasse = nome => `/image/${slug(nome)}.svg`;
const classeDe = texto => CLASSES_PADRAO.find(c => c.toLowerCase() === texto.trim().toLowerCase());

function gruposClasse() {
    return [{
        rotulo: 'Classes',
        itens: CLASSES_PADRAO.map(nome => ({ nome, img: imgClasse(nome) })),
    }];
}

function gruposRamo(classeDigitada) {
    const classe = classeDe(classeDigitada);
    const grupos = [];
    if (classe) {
        grupos.push({
            rotulo: `Ramos de ${classe}`,
            itens: CLASSE_RAMOS[classe].map(nome => ({ nome, img: imgClasse(classe) })),
        });
    }
    const doutros = TODOS_RAMOS.filter(r => !(classe && CLASSE_RAMOS[classe].includes(r)));
    grupos.push({ rotulo: classe ? 'Outros ramos' : 'Todos os ramos', itens: doutros.map(nome => ({ nome })) });
    return grupos;
}

function gruposHeranca() {
    return [{
        rotulo: 'Heranças',
        itens: HERANCAS_PADRAO.map(nome => ({ nome, desc: HERANCA_DATA[nome.toLowerCase()]?.poder })),
    }];
}

// Campo (data-field) → título e grupos de opções
const CAMPOS = {
    'classe-nome': { titulo: 'Classe', grupos: () => gruposClasse() },
    'ramo-nome': { titulo: 'Ramo', grupos: () => gruposRamo(document.querySelector('[data-field="classe-nome"]')?.value ?? '') },
    'heranca-nome': { titulo: 'Herança', grupos: () => gruposHeranca() },
};

/**
 * Abre o painel. onEscolher recebe o texto escolhido (da lista ou digitado).
 */
export function abrirSeletor({ titulo, grupos, atual = '', onEscolher, retorno }) {
    const overlay = document.createElement('div');
    overlay.className = 'seletor-overlay';
    overlay.innerHTML =
        `<div class="seletor-painel" role="dialog" aria-modal="true" aria-label="Escolher ${titulo}">` +
        `  <div class="seletor-cab">${svg('i-classe')}<span class="seletor-titulo">${titulo}</span>` +
        `    <button type="button" class="seletor-fechar" aria-label="Fechar">${svg('i-x')}</button></div>` +
        `  <div class="seletor-busca-wrap"><input class="seletor-busca" type="text" placeholder="Buscar ou digitar um novo nome…" autocomplete="off"></div>` +
        `  <div class="seletor-corpo"></div>` +
        `  <div class="seletor-rodape"><button type="button" class="seletor-limpar">Limpar campo</button>` +
        `    <span class="seletor-dica">Enter escolhe · Esc fecha</span></div>` +
        `</div>`;
    document.body.appendChild(overlay);

    const busca = overlay.querySelector('.seletor-busca');
    const corpo = overlay.querySelector('.seletor-corpo');
    const todos = grupos;

    function fechar(valor) {
        overlay.remove();
        retorno?.focus();
        if (valor !== undefined) onEscolher(valor);
    }

    function filtrados(q) {
        const termo = slug(q.trim());
        return todos
            .map(g => ({ ...g, itens: g.itens.filter(i => slug(i.nome).includes(termo)) }))
            .filter(g => g.itens.length);
    }

    function botao(item, classes = '') {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `seletor-item ${classes}`;
        if (item.img) b.insertAdjacentHTML('beforeend', `<img src="${item.img}" alt="">`);
        const texto = document.createElement('span');
        texto.textContent = item.nome;
        b.appendChild(texto);
        if (item.desc) {
            const s = document.createElement('small');
            s.textContent = item.desc;
            b.appendChild(s);
        }
        if (item.nome === atual) b.classList.add('ativo');
        b.addEventListener('click', () => fechar(item.nome));
        return b;
    }

    function render() {
        const q = busca.value;
        const lista = filtrados(q);
        const exato = todos.some(g => g.itens.some(i => i.nome.toLowerCase() === q.trim().toLowerCase()));
        corpo.replaceChildren();

        if (q.trim() && !exato) {
            const novo = botao({ nome: `Usar “${q.trim()}” como novo` }, 'seletor-novo');
            novo.addEventListener('click', () => fechar(q.trim()));
            corpo.appendChild(novo);
        }
        lista.forEach(g => {
            const bloco = document.createElement('div');
            bloco.innerHTML = `<div class="seletor-grupo-rotulo"></div><div class="seletor-lista"></div>`;
            bloco.querySelector('.seletor-grupo-rotulo').textContent = g.rotulo;
            const grade = bloco.querySelector('.seletor-lista');
            g.itens.forEach(i => grade.appendChild(botao(i)));
            corpo.appendChild(bloco);
        });
        if (!lista.length && !q.trim()) {
            corpo.insertAdjacentHTML('beforeend', '<p class="seletor-vazio">Nenhuma opção.</p>');
        }
    }

    busca.addEventListener('input', render);
    busca.addEventListener('keydown', e => {
        if (e.key === 'Escape') { e.preventDefault(); fechar(); }
        if (e.key === 'Enter') {
            e.preventDefault();
            const primeiro = corpo.querySelector('.seletor-item');
            if (primeiro) primeiro.click();
            else if (busca.value.trim()) fechar(busca.value.trim());
        }
        if (e.key === 'ArrowDown') { e.preventDefault(); corpo.querySelector('.seletor-item')?.focus(); }
    });
    overlay.addEventListener('keydown', e => { if (e.key === 'Escape') fechar(); });
    overlay.addEventListener('click', e => { if (e.target === overlay) fechar(); });
    overlay.querySelector('.seletor-fechar').addEventListener('click', () => fechar());
    overlay.querySelector('.seletor-limpar').addEventListener('click', () => fechar(''));

    render();
    busca.focus();
}

/** Liga o seletor aos campos de classe, ramo e herança e tira o datalist nativo deles. */
export function initSeletores() {
    Object.entries(CAMPOS).forEach(([campo, cfg]) => {
        const input = document.querySelector(`[data-field="${campo}"]`);
        if (!input || input.dataset.seletorLigado) return;
        input.dataset.seletorLigado = '1';
        input.removeAttribute('list');

        const gatilho = document.createElement('button');
        gatilho.type = 'button';
        gatilho.className = 'seletor-gatilho';
        gatilho.title = `Escolher ${cfg.titulo.toLowerCase()}`;
        gatilho.setAttribute('aria-label', `Escolher ${cfg.titulo.toLowerCase()}`);
        gatilho.innerHTML = svg('i-lupa');
        const envoltorio = document.createElement('div');
        envoltorio.className = 'campo-com-seletor';
        input.before(envoltorio);
        envoltorio.append(input, gatilho);

        gatilho.addEventListener('click', () => abrirSeletor({
            titulo: cfg.titulo,
            grupos: cfg.grupos(input.value),
            atual: input.value.trim(),
            retorno: gatilho,
            onEscolher: valor => {
                input.value = valor;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
            },
        }));
    });
}
