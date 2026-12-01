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

/** Cria uma ficha pelo dashboard (responde a janela do site). */
export async function criarFicha(page, nome) {
  await page.getByRole('button', { name: 'Nova ficha' }).click();
  await responderJanela(page, nome);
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
