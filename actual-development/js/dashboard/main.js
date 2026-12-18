// main.js — dashboard: login, leitura das fichas no Firestore e as ações de cada livro.
// Firebase compat (global `firebase`) é carregado por <script> em index.html, antes deste módulo.

import { PALETTE, SHEET_THEME_PRESETS, SHEET_DEFAULTS, swatchColor, isHex6 } from '../theme-palette.js';
import { criarCarrossel } from './carrossel.js';
import { molde, fundo, iniciarLivros, girarRoda } from './livros-3d.js';
import { iniciarCapas2d } from './capas-2d.js';
import { pedirTexto, confirmar, avisar } from '../popup.js';
import { criarCriacao, MAX_NOME } from './criacao.js';

/* global firebase */

const firebaseConfig = {
  apiKey: 'AIzaSyD0GKHekJIBroBaQbbKIagcaZ52ljsgT6A',
  authDomain: 'fichas-odisseia.firebaseapp.com',
  projectId: 'fichas-odisseia',
  storageBucket: 'fichas-odisseia.firebasestorage.app',
  messagingSenderId: '438632062292',
  appId: '1:438632062292:web:68e9584cf8f5ffcf2e3cc1',
};
// Teste local: em localhost usa o emulador (projeto demo, sem tocar nos dados reais).
const USE_EMULATOR = ['localhost', '127.0.0.1'].includes(location.hostname);
firebase.initializeApp(USE_EMULATOR
  ? { apiKey: 'demo-key', authDomain: 'demo-odisseia.firebaseapp.com', projectId: 'demo-odisseia', appId: 'demo-app' }
  : firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();
if (USE_EMULATOR) {
  auth.useEmulator('http://127.0.0.1:9099', { disableWarnings: true });
  db.useEmulator('127.0.0.1', 8080);
}

/* ── Cores do tema da ficha (campo `theme`), como em ficha/js/ui/theme.js ── */
const ctxCor = document.createElement('canvas').getContext('2d');
const paraHex = (css) => { ctxCor.fillStyle = '#000'; ctxCor.fillStyle = css; return ctxCor.fillStyle; };
const cor = (id, grupo) => paraHex(swatchColor(PALETTE.find((c) => c.id === id) || PALETTE.find((c) => c.id === SHEET_DEFAULTS[grupo]), grupo));
const porIds = (f, m, p) => [cor(f, 'fundo'), cor(m, 'metalico'), cor(p, 'pergaminho')];
/** [Fundo, Detalhes, Pergaminho] em '#rrggbb'. Tema inválido ou ausente = Pergaminho clássico. */
function coresDoTema(theme) {
  const t = theme && typeof theme === 'object' ? theme : null;
  const preset = t && typeof t.preset === 'string' && SHEET_THEME_PRESETS.find((p) => p.slug === t.preset);
  if (preset) return preset.hex ? [...preset.hex] : porIds(preset.f, preset.m, preset.p);
  const c = t && t.custom;
  if (c && isHex6(c.fundo) && isHex6(c.metalico) && isHex6(c.pergaminho)) return [c.fundo, c.metalico, c.pergaminho];
  if (t && ('fundo' in t || 'metalico' in t || 'pergaminho' in t)) return porIds(t.fundo ?? SHEET_DEFAULTS.fundo, t.metalico ?? SHEET_DEFAULTS.metalico, t.pergaminho ?? SHEET_DEFAULTS.pergaminho);
  const classico = SHEET_THEME_PRESETS.find((p) => p.slug === 'classico');
  return porIds(classico.f, classico.m, classico.p);
}

/* ── Resumo de uma ficha para a capa ── */
const CLASSES = ['coracao', 'arcanista', 'certeiro', 'terrivel', 'feromantico', 'teurgista', 'engenhoso', 'treinador'];
const CLASSES_ICONE = Object.fromEntries(CLASSES.map((c) => [c, c]));
const semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const num = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; };
const ATTRS = ['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'];

function resumo(id, doc, extra) {
  const f = doc.data?.fields || {};
  const radar = doc.data?.radar || {};
  const classe = String(f['classe-nome'] || '').trim();
  const slug = CLASSES.includes(semAcento(classe)) ? semAcento(classe) : '';
  const icone = `/image/${slug || 'conceitos'}.svg`;
  const alin = String(f['alinhamento-nome'] || '').trim();
  const temAlin = alin && semAcento(alin) !== 'nenhum';
  const desl = String(f.deslocamento ?? '').trim();
  return {
    id,
    nome: doc.name || f['personagem-nome'] || 'Sem nome',
    titulo: String(f['personagem-titulo'] || '').trim(),
    classe,
    ramo: String(f['ramo-nome'] || '').trim(),
    indiv: String(f['individualidade-nome'] || '').trim(),
    nivel: Math.max(1, num(radar.level) || 1),
    alin: temAlin ? alin : '',
    heranca: String(f['heranca-nome'] || '').trim(),
    besta: String(f['besta-nome'] || '').trim(),
    icone,
    iconeStyle: `--icon:url('${icone}')`,
    vazia: !classe,
    mostraFe: !!temAlin,
    stats: { pv: num(f['pv-total']), pm: num(f['mana-total']), fe: num(f['fe-total']), def: num(f.defesa), rd: num(f.rd), desl: /^\d+$/.test(desl) ? desl + 'm' : (desl || '0m') },
    atuais: { pv: num(f['pv-atual']), pm: num(f['mana-atual']), fe: num(f['fe-atual']) },
    retrato: String(f['retrato-url'] || '').trim(),
    attrs: ATTRS.map((k) => ({ k, v: num(radar.attrs?.[k]) })),
    cores: coresDoTema(doc.theme),
    compartilhada: false,
    ...extra,
  };
}

/* ── Qualidade: alta (livros 3D) ou baixa (mesma capa, imagem plana, sem animação contínua) ── */
const CHAVE_QUALIDADE = 'odisseia-qualidade';
function temWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch { return false; }
}
function qualidadeSalva() {
  try { const q = localStorage.getItem(CHAVE_QUALIDADE); return q === 'alta' || q === 'baixa' ? q : null; } catch { return null; }
}
/** Sem escolha salva: baixa se não houver WebGL ou o aparelho parecer fraco (≤ 2 núcleos ou ≤ 2 GB). */
function qualidadeInicial() {
  const salva = qualidadeSalva();
  if (salva) return salva;
  const fraco = (navigator.hardwareConcurrency || 8) <= 2 || (navigator.deviceMemory && navigator.deviceMemory <= 2);
  return fraco || !temWebGL() ? 'baixa' : 'alta';
}
let qualidade = qualidadeInicial();
document.documentElement.classList.toggle('qualidade-baixa', qualidade === 'baixa');

/* ── Telas ── */
const login = document.getElementById('auth-container');
const raiz = document.getElementById('dashboard');
fundo();

let carrossel = null, livros = null, uidAtual = null, criacao = null;
const porId = new Map();

const entrarNaFicha = (id, carga) => {
  try { sessionStorage.setItem('odisseia-carga', JSON.stringify(carga)); } catch { /* sem sessionStorage: a ficha usa o padrão */ }
  location.href = '/ficha?sheetId=' + encodeURIComponent(id);
};

/** Liga o desenho dos livros na qualidade atual. Sem WebGL, cai para a baixa. */
function ligarMotor() {
  const opcoes = { dados: (id) => porId.get(id), aoEntrar: entrarNaFicha };
  livros = qualidade === 'alta' ? iniciarLivros(raiz, opcoes) : null;
  if (!livros) {
    if (qualidade === 'alta') carrossel.toast('Este navegador não mostra 3D. Usando o modo leve.');
    qualidade = 'baixa';
    document.documentElement.classList.add('qualidade-baixa');
    livros = iniciarCapas2d(raiz, opcoes);
  }
  const bt = raiz.querySelector('.dash-qualidade');
  bt.setAttribute('aria-checked', String(qualidade === 'baixa'));
  bt.title = qualidade === 'baixa' ? 'Modo leve ligado: sem 3D, menos processamento' : 'Ligar o modo leve (para computadores e celulares mais fracos)';
}

/** Liga a qualidade pedida. `salvar`: grava neste navegador e na conta (vale em toda aba e aparelho). */
function aplicarQualidade(nova, { salvar = false, aviso = false } = {}) {
  if (nova !== 'alta' && nova !== 'baixa') return;
  if (salvar) {
    try { localStorage.setItem(CHAVE_QUALIDADE, nova); } catch { /* sem localStorage: fica só a conta */ }
    const uid = auth.currentUser?.uid;
    if (uid) db.collection('users').doc(uid).set({ modoLeve: nova === 'baixa' }, { merge: true })
      .catch((e) => console.warn('[Qualidade] não salvou na conta:', e));
  }
  if (nova === qualidade) return;
  qualidade = nova;
  document.documentElement.classList.toggle('qualidade-baixa', qualidade === 'baixa');
  if (!carrossel) return; // o dashboard ainda não abriu: liga direto na qualidade certa
  livros?.destruir();
  ligarMotor();
  // Redesenha os slides para o novo motor achar as fichas.
  carrossel.redesenhar();
  if (aviso) carrossel.toast(qualidade === 'baixa' ? 'Modo leve ligado.' : 'Modo leve desligado: livros em 3D.');
}
const trocarQualidade = () => aplicarQualidade(qualidade === 'alta' ? 'baixa' : 'alta', { salvar: true, aviso: true });

// Outra aba mudou o modo leve: esta acompanha na hora.
addEventListener('storage', (e) => { if (e.key === CHAVE_QUALIDADE) aplicarQualidade(e.newValue); });

/** Preferência guardada na conta: vale em qualquer navegador onde a pessoa entrar. */
async function carregarPreferencia(uid) {
  try {
    const snap = await db.collection('users').doc(uid).get();
    const leve = snap.exists ? snap.data().modoLeve : undefined;
    if (typeof leve !== 'boolean') {
      // Conta sem escolha ainda: guarda a deste navegador, se houver.
      const local = qualidadeSalva();
      if (local) await db.collection('users').doc(uid).set({ modoLeve: local === 'baixa' }, { merge: true });
      return;
    }
    const q = leve ? 'baixa' : 'alta';
    try { localStorage.setItem(CHAVE_QUALIDADE, q); } catch { /* ignora */ }
    aplicarQualidade(q);
  } catch (e) { console.warn('[Qualidade] não leu a preferência da conta:', e); }
}

function mostrarLogin() {
  login.hidden = false; raiz.hidden = true;
}
function mostrarDashboard(user) {
  login.hidden = true; raiz.hidden = false;
  if (!carrossel) {
    carrossel = criarCarrossel(raiz, { molde, aoAgir: agir, email: user.email, aoMudar: girarRoda });
    ligarMotor();
    criacao = criarCriacao({ raiz, criar: salvarNovaFicha, pausar: (sim) => livros?.pausar?.(sim) });
  } else {
    raiz.querySelector('.dash-user-email').textContent = user.email || '';
  }
  livros?.medir();
}

/* ── Login ── */
async function ensureUserDoc(uid, email) {
  try {
    // E-mail normalizado: a busca por e-mail não diferencia maiúsculas
    await db.collection('users').doc(uid).set({ email: email.trim().toLowerCase() }, { merge: true });
  } catch (e) { console.warn('[Auth] ensureUserDoc:', e); }
}
const erro = document.getElementById('auth-error');
async function entrar(criar) {
  const email = document.getElementById('email').value;
  const senha = document.getElementById('password').value;
  erro.textContent = '';
  try {
    const cred = criar ? await auth.createUserWithEmailAndPassword(email, senha) : await auth.signInWithEmailAndPassword(email, senha);
    await ensureUserDoc(cred.user.uid, email);
  } catch (e) { erro.textContent = e.message; }
}
document.getElementById('login-form').addEventListener('submit', (e) => { e.preventDefault(); entrar(false); });
document.getElementById('btn-criar-conta').addEventListener('click', () => entrar(true));

auth.onAuthStateChanged(async (user) => {
  if (!user) { uidAtual = null; mostrarLogin(); return; }
  await ensureUserDoc(user.uid, user.email);
  mostrarDashboard(user);
  if (uidAtual === user.uid) return;
  uidAtual = user.uid;
  carregarPreferencia(user.uid);
  carregar();
});

/* ── Leitura das fichas ── */
async function carregar(foco) {
  const uid = uidAtual;
  if (!uid) return;
  const [minhas, compartilhadas] = await Promise.all([carregarMinhas(uid), carregarCompartilhadas(uid)]);
  if (uid !== uidAtual) return;
  porId.clear();
  const todas = minhas.concat(compartilhadas);
  todas.forEach((r) => porId.set(r.id, r));
  carrossel.definir(todas, foco);
}

async function carregarMinhas(uid) {
  try {
    const snap = await db.collection('sheets').where('owner', '==', uid).get();
    const lista = [];
    snap.forEach((d) => lista.push(resumo(d.id, d.data())));
    return lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  } catch (e) {
    console.error(e);
    carrossel.toast('Erro ao carregar suas fichas.');
    return [];
  }
}

async function carregarCompartilhadas(uid) {
  try {
    const userSnap = await db.collection('users').doc(uid).get();
    const ids = (userSnap.exists && userSnap.data().sharedSheetIds) || [];
    if (!ids.length) return [];
    const snaps = await Promise.all(ids.map((id) => db.collection('sheets').doc(id).get().catch(() => null)));
    const lista = [];
    snaps.forEach((s) => {
      if (!s || !s.exists) return; // ficha apagada ou sem acesso
      const d = s.data();
      const entrada = (d.sharedWith || []).find((x) => x.uid === uid);
      const perm = entrada ? entrada.permission : (d.isPublic ? (d.publicPermission || 'read') : 'read');
      lista.push(resumo(s.id, d, { compartilhada: true, dono: d.ownerEmail || d.owner || '?', perm }));
    });
    return lista;
  } catch (e) {
    console.error(e);
    carrossel.toast('Erro ao carregar as fichas compartilhadas.');
    return [];
  }
}

/* ── Ações ── */
async function agir(act, id) {
  const r = id ? porId.get(id) : null;
  if (act === 'qualidade') { trocarQualidade(); return; }
  if (act === 'sair') { try { await auth.signOut(); } catch (e) { console.error(e); } return; }
  if (act === 'abrir3d' && !livros && id) { location.href = '/ficha?sheetId=' + encodeURIComponent(id); return; }
  if (act === 'nova') return criacao.abrir();
  if (act === 'renomear' && r) return renomear(r);
  if (act === 'excluir' && r) return excluir(r);
  if (act === 'remover' && r) return remover(r);
}

/** Grava a ficha nova (o nome vem da tela de criação) e põe o livro dela na frente. */
async function salvarNovaFicha({ nome, classe, nivel }) {
  const user = auth.currentUser;
  if (!user) return;
  const campos = { 'personagem-nome': nome.trim() };
  if (classe) campos['classe-nome'] = classe;
  const radar = { level: String(Math.max(1, Math.min(20, Number(nivel) || 1))) };
  try {
    const ref = await db.collection('sheets').add({
      owner: user.uid,
      ownerEmail: user.email,
      name: nome.trim(),
      // nova: a ficha calcula PV, PM e o resto na primeira vez que abrir (ver ficha/js/main.js)
      data: { fields: campos, radar, nova: true },
      isPublic: false,
      publicPermission: 'read',
      sharedWith: [],
      sharedUids: [],
      sharedUidsEdit: [],
    });
    // modo 'despertar': a ficha abre no escuro e toca o fim da criação por cima de si mesma enquanto carrega
    // (ficha/js/ui/despertar.js); por isso leva a classe e o nível, para a última fala
    const carga = { id: ref.id, nome: nome.trim(), sub: classe ? `${classe} · Nível ${radar.level}` : `Nível ${radar.level}`,
      icone: `/image/${CLASSES_ICONE[semAcento(classe)] || 'conceitos'}.svg`, modo: 'despertar', classe: classe || '', nivel: radar.level,
      cores: { p: '#000000', p2: '#000000', m: '#e8c26a', tinta: '#f4efe2' }, progresso: 10 };
    // a criação chama isto quando a tela já está escura
    return () => entrarNaFicha(ref.id, carga);
  } catch (e) {
    await avisar({ titulo: 'Não foi possível criar', texto: e.message });
    return null;
  }
}

async function renomear(r) {
  const novo = await pedirTexto({ titulo: 'Renomear ficha', rotulo: 'Novo nome', valor: r.nome, botaoOk: 'Salvar', maximo: MAX_NOME });
  if (!novo || novo === r.nome) return;
  try {
    await db.collection('sheets').doc(r.id).update({ name: novo.trim() });
    await carregar(r.id);
  } catch (e) { avisar({ titulo: 'Não foi possível renomear', texto: e.message }); }
}

async function excluir(r) {
  if (!await confirmar({ titulo: 'Excluir ficha', texto: `A ficha "${r.nome}" será apagada.\nIsso não pode ser desfeito.`, botaoOk: 'Excluir', perigo: true })) return;
  try {
    // a cópia pública do overlay sai antes: a regra dela confere o dono na ficha
    await db.collection('overlays').doc(r.id).delete().catch(() => {});
    await db.collection('sheets').doc(r.id).delete();
    await carregar();
  } catch (e) { avisar({ titulo: 'Não foi possível excluir', texto: e.message }); }
}

async function remover(r) {
  if (!await confirmar({ titulo: 'Remover do dashboard', texto: `"${r.nome}" sai da sua estante.\nA ficha continua existindo para o dono.`, botaoOk: 'Remover', perigo: true })) return;
  try {
    await db.collection('users').doc(uidAtual).update({ sharedSheetIds: firebase.firestore.FieldValue.arrayRemove(r.id) });
    await carregar();
  } catch (e) { avisar({ titulo: 'Não foi possível remover', texto: e.message }); }
}
