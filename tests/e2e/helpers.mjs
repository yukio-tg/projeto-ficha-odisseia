import { expect } from '@playwright/test';

export const SENHA = 'senha-teste-123';

export function novoEmail(prefixo = 'user') {
  return `${prefixo}-${Date.now()}-${Math.floor(Math.random() * 1e4)}@teste.local`;
}

/** Cria conta pela tela do dashboard e espera a lista de fichas aparecer. */
export async function criarConta(page, email, senha = SENHA) {
  await page.goto('/');
  await page.fill('#email', email);
  await page.fill('#password', senha);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await page.locator('#dashboard').waitFor({ state: 'visible' });
}

/** Cria uma ficha pelo dashboard, pela tela escura de criação (rápida: movimento reduzido). */
export async function criarFicha(page, nome) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Nova ficha' }).click();
  const campo = page.getByRole('textbox', { name: 'Nome do personagem' });
  await campo.fill(nome);
  await campo.press('Enter');
  // a classe fica para depois: as fichas dos testes começam sem classe, como antes
  await page.getByRole('button', { name: 'Decidir depois' }).click();
  // nível 1, o padrão; a ficha nova abre sozinha, e o teste volta ao dashboard
  await page.getByRole('button', { name: 'Confirmar nível' }).click();
  await page.waitForURL(/\/ficha\?sheetId=/);
  await page.emulateMedia({ reducedMotion: null });
  await page.goto('/');
  await page.locator('.ficha-nome', { hasText: nome }).waitFor();
}

/** Responde a janela própria do site (js/popup.js): escreve o texto, se houver campo, e confirma. */
export async function responderJanela(page, texto) {
  const janela = page.getByRole('dialog');
  await janela.waitFor();
  if (texto !== undefined) await janela.locator('input').fill(texto);
  await janela.locator('.pp-ok').click();
  await janela.waitFor({ state: 'detached' });
}

/** Cria a conta (e a ficha, se vier o nome) sem abrir o dashboard, pelo Firebase da própria ficha. Devolve o id da ficha. */
export async function criarContaDireto(page, email = novoEmail(), nomeFicha = null) {
  await page.goto('/js/theme-palette.js'); // qualquer arquivo leve do site: só precisa ser a mesma origem
  return page.evaluate(async ({ email, senha, nomeFicha }) => {
    const cdn = 'https://www.gstatic.com/firebasejs/9.22.0/';
    const [{ initFirebase }, { getAuth, createUserWithEmailAndPassword }, { getFirestore, doc, setDoc, addDoc, collection }] = await Promise.all([
      import('/ficha/js/core/firebase-service.js'), import(cdn + 'firebase-auth.js'), import(cdn + 'firebase-firestore.js')]);
    initFirebase();
    const { user } = await createUserWithEmailAndPassword(getAuth(), email, senha);
    const db = getFirestore();
    await setDoc(doc(db, 'users', user.uid), { email }, { merge: true });
    if (!nomeFicha) return null;
    // o mesmo documento que o dashboard grava (salvarNovaFicha, js/dashboard/main.js)
    return (await addDoc(collection(db, 'sheets'), {
      owner: user.uid, ownerEmail: user.email, name: nomeFicha,
      data: { fields: { 'personagem-nome': nomeFicha }, radar: { level: '1' }, nova: true },
      isPublic: false, publicPermission: 'read', sharedWith: [], sharedUids: [], sharedUidsEdit: [],
    })).id;
  }, { email, senha: SENHA, nomeFicha });
}

/** Conta nova com uma ficha nova, já aberta e sem a tela de carregamento (que cobre os botões e ignora a digitação). */
export async function abrirFichaDireto(page, nome, email) {
  const id = await criarContaDireto(page, email, nome);
  await page.goto('/ficha?sheetId=' + id);
  await expect(page.locator('#ficha-carga')).toHaveCount(0, { timeout: 25_000 });
}

/** Exclui um cartão: o primeiro clique arma o botão, o segundo confirma. */
export async function excluirCartao(cartao) {
  const botao = cartao.locator('.combat-card__excluir');
  await botao.click();
  await expect(botao).toHaveClass(/is-confirmando/);
  await botao.click();
}

/** O painel de Incrementos só aparece no modo Livre: passa para ele, mexe no painel e volta às Regras. */
export async function noPainelDeIncrementos(page, acao) {
  const modo = page.locator('#autocalc-switch');
  await modo.click();
  await expect(page.locator('#incr-panel')).toBeVisible();
  await acao();
  await modo.click();
  await expect(page.locator('#incr-panel')).toBeHidden();
}
