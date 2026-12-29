import { test, expect, novaPessoa } from './fixtures.mjs';
import { abrirFichaDireto, criarConta, novoEmail, SENHA } from './helpers.mjs';

/** Entra como a conta que recebe: no emulador, a conta nasce com o uid que está em firestore.rules. */
async function entrarComoDono(page) {
  const email = 'recebe@teste.local';
  await page.request.post('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-odisseia/accounts', {
    headers: { Authorization: 'Bearer owner' },
    data: { localId: 'YRuyyb0ToUQp0wPxhgzv6W2GUB93', email, password: SENHA },
  }); // se já existe de outro teste, responde erro e o login abaixo funciona igual
  await page.goto('/');
  await page.fill('#email', email);
  await page.fill('#password', SENHA);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.locator('#dashboard').waitFor({ state: 'visible' });
}

test('sugestão: sai da ficha com a página, quem recebe muda o status e a pessoa vê, sem poder editar', async ({ page, browser }) => {
  const texto = `Mais magias <b>${Date.now()}</b>`;
  await abrirFichaDireto(page, 'Kael', novoEmail());
  await page.locator('#tabs li[data-tab="magias"]').click();
  await page.locator('#more-btn').click();
  await page.getByRole('menuitem', { name: 'Sugestão' }).click();
  const janela = page.getByRole('dialog', { name: 'Sugestões' });
  await expect(janela.locator('.sugest-origem')).toHaveText('Enviada de: Kael — FICHA ODISSEIA · aba Magias');
  await expect(janela.getByRole('button', { name: 'Recebidas' })).toBeHidden();
  await janela.getByRole('button', { name: 'Enviar' }).last().click();
  await expect(janela.locator('.pp-erro')).toHaveText('Escreva algo antes de enviar.');
  await janela.getByLabel('Sua sugestão').fill(texto);
  await janela.getByRole('button', { name: 'Enviar' }).last().click();
  const minha = janela.locator('.sugest-cartao', { hasText: texto });
  await expect(minha.locator('.sugest-status')).toHaveText('Não lida');
  await expect(minha.locator('select, input, textarea')).toHaveCount(0);

  const dono = await novaPessoa(browser);
  await entrarComoDono(dono);
  await dono.getByRole('button', { name: 'Sugestão' }).click();
  const recebida = dono.locator('.sugest-cartao', { hasText: texto });
  await expect(recebida.locator('.sugest-pagina')).toHaveText('Kael — FICHA ODISSEIA · aba Magias');
  await expect(recebida.locator('.sugest-meta')).toContainText('@teste.local');
  await recebida.getByLabel('Status da sugestão').selectOption('andamento');
  await expect(dono.locator('.sugest-grupo', { hasText: 'Em andamento' })).toBeVisible();
  await expect(recebida).toHaveAttribute('data-status', 'andamento');

  await janela.getByRole('button', { name: 'Minhas sugestões' }).click();
  await expect(minha.locator('.sugest-status')).toHaveText('Em andamento');
  await dono.context().close();
});

test('sugestão: o botão está em todas as páginas da enciclopédia; sem conta, pede para entrar', async ({ page }) => {
  const artigo = await page.request.post('http://127.0.0.1:8080/v1/projects/demo-odisseia/databases/(default)/documents/wiki_docs', {
    headers: { Authorization: 'Bearer owner' },
    data: { fields: { title: { stringValue: 'Artigo da sugestão' }, type: { stringValue: 'concept' }, status: { stringValue: 'community' }, authorId: { stringValue: 'x' } } },
  });
  const id = (await artigo.json()).name.split('/').pop();
  for (const caminho of ['/wiki', '/wiki/criar', '/wiki/editar?id=' + id, '/wiki/doc?id=' + id]) {
    await page.goto(caminho);
    await page.getByRole('button', { name: 'Sugestão' }).click();
    const janela = page.getByRole('dialog', { name: 'Sugestões' });
    await expect(janela.getByRole('link', { name: 'Entre na sua conta' })).toBeVisible();
    await expect(janela.locator('textarea')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(janela).toBeHidden();
  }
});

test('sugestão: trocar de conta no dashboard não envia em nome da conta anterior', async ({ page }) => {
  await criarConta(page, novoEmail('primeira'));
  await page.getByRole('button', { name: 'Sugestão' }).click();
  const janela = page.getByRole('dialog', { name: 'Sugestões' });
  await janela.getByLabel('Sua sugestão').fill('da primeira');
  await janela.getByRole('button', { name: 'Enviar' }).last().click();
  await expect(janela.locator('.sugest-cartao')).toHaveCount(1);
  await janela.getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: 'Sair' }).click();
  // cria a segunda conta na mesma página, sem recarregar
  await page.fill('#email', novoEmail('segunda'));
  await page.fill('#password', SENHA);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await page.locator('#dashboard').waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Sugestão' }).click();
  await janela.getByRole('button', { name: 'Minhas sugestões' }).click();
  await expect(janela.locator('.sugest-vazio')).toHaveText('Você ainda não enviou sugestões.');
});
