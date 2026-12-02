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
