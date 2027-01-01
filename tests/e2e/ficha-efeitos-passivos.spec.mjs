// Poderes com bônus fixo escrevem no log de incrementos e mexem na ficha sozinhos.
import { test, expect } from './fixtures.mjs';
import { abrirFichaDireto, excluirCartao, noPainelDeIncrementos, novoEmail } from './helpers.mjs';

async function abrirFicha(page, nome) {
  await abrirFichaDireto(page, nome, novoEmail('passivas'));
  await expect(page.locator('input[data-field="pv-total"][data-calculado]')).toHaveCount(1);
  await page.waitForTimeout(1500);
}

const definir = async (page, campo, valor) => {
  const el = page.locator(`[data-field="${campo}"]`);
  if ((await el.evaluate((e) => e.tagName)) === 'SELECT') await el.selectOption(valor);
  else await el.evaluate((e, v) => {
    e.value = v;
    e.dispatchEvent(new Event('input', { bubbles: true }));
    e.dispatchEvent(new Event('change', { bubbles: true }));
  }, String(valor));
};

const nivel = (page, n) => page.locator('#secao-radar .level-input').evaluate((e, v) => {
  e.value = v;
  e.dispatchEvent(new Event('input', { bubbles: true }));
  e.dispatchEvent(new Event('change', { bubbles: true }));
}, String(n));

const pv = async (page) => parseInt(await page.locator('input[data-field="pv-total"]').inputValue(), 10);
const pm = async (page) => parseInt(await page.locator('input[data-field="mana-total"]').inputValue(), 10);

const cartaoPoder = (page, nome) => page.locator('.powers-container .card-power', {
  has: page.locator(`.power-name-input:text-is("${nome}")`),
});
const linhasDoPoder = (page, nome) => page.locator('#incr-panel .incr-row', {
  has: page.locator('.incr-row__tag').getByText(nome, { exact: true }),
});

async function adicionarPoder(page, nome, quantidade = 1) {
  await page.locator('.sidebar [data-tab="habilidades"]').click();
  await expect(page.locator('#tab-habilidades')).toBeVisible();
  const busca = page.locator('.power-searchbox input');
  await busca.fill(nome);
  await page.click('#btn-add-power');
  await expect(cartaoPoder(page, nome)).toHaveCount(quantidade);
}

test('poder fixo e poder por nível mexem em PV e PM, e saem ao remover', async ({ page }) => {
  await abrirFicha(page, 'Passivas');
  await definir(page, 'classe-nome', 'Coração');
  await expect.poll(() => pv(page), { timeout: 10_000 }).toBeGreaterThan(0);
  const pv0 = await pv(page);
  const pm0 = await pm(page);
  expect(pv0).toBeGreaterThan(0);

  await adicionarPoder(page, 'A Prática Supera a Teoria');
  await expect.poll(() => pv(page)).toBe(pv0 + 8);
  await expect.poll(() => pm(page)).toBe(pm0 + 5);

  await adicionarPoder(page, 'Calejado');
  const nv = parseInt(await page.locator('#secao-radar .level-input').inputValue(), 10) || 1;
  await expect.poll(() => pv(page)).toBe(pv0 + 8 + 2 * nv);

  // Sobe o nível: Calejado acompanha (+2 por nível). A base também muda, então comparo só a diferença do bônus.
  await nivel(page, nv + 3);
  await page.waitForTimeout(1500);
  const comPoderes = await pv(page);
  await excluirCartao(cartaoPoder(page, 'Calejado'));
  await expect.poll(() => pv(page)).toBe(comPoderes - 2 * (nv + 3));
});

test('Volátil na besta: vida da besta sobe por nível e volta ao remover', async ({ page }) => {
  await abrirFicha(page, 'Passivas Besta');
  await definir(page, 'classe-nome', 'Treinador');
  await page.locator('#tabs li[data-tab="besta"]').click();
  await page.click('#besta-add-new');
  const inst = page.locator('#tab-besta .besta-instance');
  await expect(inst).toHaveCount(1);
  const vida = async () => parseInt(await inst.locator('.besta-pm-max-display').inputValue(), 10);
  const v0 = await vida();

  await inst.locator('.besta-expand-btn').first().click().catch(() => {});
  const busca = inst.locator('[data-aspects-search]');
  await busca.fill('Volátil II');
  await inst.locator('[data-aspects-searcher] [data-besta-add="aspecto-search"]').click();
  await expect.poll(vida).toBe(v0 + 3);

  const nivelBesta = inst.locator('.level-input');
  await nivelBesta.evaluate((e) => {
    e.value = '4';
    e.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(300);
  const comAspecto = await vida();
  await inst.locator('.besta-del-bio').first().click();
  await expect.poll(vida).toBe(comAspecto - 3 * 4);
});

const irPara = async (page, aba) => {
  await page.locator(`.sidebar [data-tab="${aba}"]`).click();
  await expect(page.locator(`#tab-${aba}`)).toBeVisible();
};

const defesa = async (page) => parseInt(await page.locator('[data-field="defesa"]').inputValue(), 10);
const invTotal = async (page) => parseInt(await page.locator('[data-field="inv-total"]').inputValue(), 10);

/** Põe na bolsa um item do livro. */
async function porItem(page, nome) {
  await irPara(page, 'inventario');
  await page.locator('.bolsa > .busca input').fill(nome);
  await page.locator(`.bolsa .achados [data-n="${nome}"]`).click();
}

test('perícia, atributo, grau e item equipado mexem na ficha', async ({ page }) => {
  await abrirFicha(page, 'Passivas Perícia');
  await definir(page, 'classe-nome', 'Coração');
  await expect.poll(() => pv(page), { timeout: 10_000 }).toBeGreaterThan(0);
  const def0 = await defesa(page);
  const inv0 = await invTotal(page);

  // Sorte da Deusa: +1 em todas as perícias
  await adicionarPoder(page, 'Sorte da Deusa');
  await irPara(page, 'pericias');
  await expect(page.locator('#pericias-cards tr[data-idx="0"] .pericia-auto')).toHaveText('+1');
  await expect(page.locator('#pericias-cards tr[data-idx="0"] .pericia-total')).toContainText('+1');

  // Atributo Extra com escolha DES: Defesa +1
  await adicionarPoder(page, 'Atributo Extra');
  const cartao = (nome) => page.locator('.powers-container .card-power', { has: page.locator(`.power-name-input:text-is("${nome}")`) });
  const escolhaAttr = cartao('Atributo Extra').locator('.power-escolha');
  await expect(escolhaAttr).toBeVisible();
  await escolhaAttr.selectOption('DES');
  await expect.poll(() => defesa(page)).toBe(def0 + 1);

  // Treinamento de Perícia: grau grátis em Lutar (aparece como "grau +1")
  await adicionarPoder(page, 'Treinamento de Perícia');
  await cartao('Treinamento de Perícia').locator('.power-escolha').selectOption('Lutar');
  await irPara(page, 'pericias');
  await expect(page.locator('#pericias-cards tr[data-idx="0"] .pericia-auto')).toContainText('grau +1');

  // Mochilão na bolsa: inventário +5, sem marcar nada
  await porItem(page, 'Mochilão');
  await expect.poll(() => invTotal(page)).toBe(inv0 + 5);
  await page.locator('.bolsa .item .linha').click();
  await page.locator('.papel .combat-card__excluir').click();
  await page.locator('.papel .combat-card__excluir').click();
  await expect.poll(() => invTotal(page)).toBe(inv0);
  // Vestimenta só soma vestida
  await porItem(page, 'Vestimenta');
  await page.locator('.bolsa .item .linha').click();
  await page.locator('.papel [data-campo="0"]').click();
  await page.locator('.sg-melhoria .sg-item', { hasText: 'Cuidar' }).click();
  const temLinha = () => page.evaluate(async () => (await import('/ficha/js/core/incrementos.js')).getIncrementos().some(l => l.campo === 'pericia:Cuidar' && l.valor === 2));
  expect(await temLinha()).toBe(false);
  await page.locator('.papel [data-m="veste"]').click();
  await expect.poll(temLinha).toBe(true);
});

test('escolhas e itens equipados voltam iguais depois de salvar e recarregar, sem somar em dobro', async ({ page }) => {
  await abrirFicha(page, 'Passivas Salvar');
  await definir(page, 'classe-nome', 'Coração');
  await expect.poll(() => pv(page), { timeout: 10_000 }).toBeGreaterThan(0);
  const def0 = await defesa(page);
  const inv0 = await invTotal(page);

  await adicionarPoder(page, 'Atributo Extra');
  const cartao = page.locator('.powers-container .card-power', { has: page.locator('.power-name-input:text-is("Atributo Extra")') });
  await cartao.locator('.power-escolha').selectOption('DES');
  await expect.poll(() => defesa(page)).toBe(def0 + 1);

  await porItem(page, 'Mochilão');
  await expect.poll(() => invTotal(page)).toBe(inv0 + 5);

  await page.evaluate(() => document.getElementById('manual-save').click());
  await expect(page.locator('#saved')).toBeVisible();
  await page.reload();
  await expect(page.locator('input[data-field="pv-total"][data-calculado]')).toHaveCount(1);
  await page.waitForTimeout(2500);

  await expect.poll(() => defesa(page)).toBe(def0 + 1);
  await expect.poll(() => invTotal(page)).toBe(inv0 + 5);
  await page.locator('.sidebar [data-tab="habilidades"]').click();
  await expect(page.locator('.power-escolha')).toHaveValue('DES');
  await irPara(page, 'inventario');
  await expect(page.locator('.bolsa .item .nome')).toHaveText('Mochilão');
});

test('painel de incrementos: só aparece no modo Livre, com as linhas do poder, e o texto fica claro no papel escuro', async ({ page }) => {
  await abrirFicha(page, 'Passivas Painel');
  await definir(page, 'classe-nome', 'Coração');
  await expect.poll(() => pv(page), { timeout: 10_000 }).toBeGreaterThan(0);
  const painel = page.locator('#incr-panel, .incr-panel').first();
  await expect(painel).toBeHidden();

  // No modo Regras as linhas já valem, mas o painel continua escondido.
  await adicionarPoder(page, 'A Prática Supera a Teoria');
  await expect(painel.locator('.incr-row')).toHaveCount(2);
  await expect(painel).toBeHidden();
  await page.click('#autocalc-switch');
  await expect(painel).toBeVisible();
  await expect(painel.locator('.incr-row').first()).toBeVisible();
  await expect(painel.locator('.incr-row__tag').first()).toHaveText('A Prática Supera a Teoria');

  // Papel escuro: --p0 vira quase preto. O texto do painel (fundo de couro) não pode seguir.
  await page.evaluate(() => {
    document.body.classList.add('theme-dark-paper');
    document.documentElement.style.setProperty('--p0', 'hsl(30,40%,10%)');
  });
  const claro = await painel.locator('.incr-row__valor').first().evaluate((el) => {
    const [r, g, b] = getComputedStyle(el).color.match(/\d+(\.\d+)?/g).map(Number);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  });
  expect(claro).toBeGreaterThan(0.6);

  // Remover o poder tira as linhas; voltar às Regras esconde o painel.
  await page.locator('.sidebar [data-tab="habilidades"]').click();
  await excluirCartao(cartaoPoder(page, 'A Prática Supera a Teoria'));
  await expect(painel.locator('.incr-row')).toHaveCount(0);
  await page.click('#autocalc-switch');
  await expect(painel).toBeHidden();
});

test('ataque, RD por tipo, DT e desligar linha no painel', async ({ page }) => {
  await abrirFicha(page, 'Passivas Ataque');
  await definir(page, 'classe-nome', 'Certeiro');
  await expect.poll(() => pv(page), { timeout: 10_000 }).toBeGreaterThan(0);
  const dt = async () => parseInt(await page.locator('[data-field="dt-sab"]').inputValue(), 10);
  const dt0 = await dt();

  // Um ataque à distância: perícia Atirar, dano 1d8+4.
  await irPara(page, 'combate');
  await page.click('#add-ataque-btn');
  const ataque = page.locator('#ataques-container .combat-card--ataque:not([data-is-porrada])');
  await ataque.locator('.combat-card__chevron').click();
  await ataque.locator('.ataque-pericia').selectOption('Atirar');
  await ataque.locator('[data-visor="dano"]').evaluate((e) => {
    e.value = '1d8+4';
    e.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const dano = ataque.locator('[data-summary="dano"]');
  await expect(dano).toHaveText('d8 + 4');

  await adicionarPoder(page, 'Mira Boa');
  await irPara(page, 'combate');
  await expect(dano).toHaveText('d8 + 6');
  await adicionarPoder(page, 'Disparo Pesado');
  await irPara(page, 'combate');
  await expect(dano).toHaveText('2d8 + 6');

  // RD por tipo e DT.
  await adicionarPoder(page, 'Cuidado Onde Pisa!');
  await adicionarPoder(page, 'Potência Mágica');
  await adicionarPoder(page, 'Conexão Premeditada');
  const conexao = cartaoPoder(page, 'Conexão Premeditada');
  await expect(conexao.locator('.power-desc-textarea')).toHaveValue(/vantagem em todos os seus testes de fé/i);
  await expect(conexao.locator('.power-auto-badge')).toBeHidden();
  await expect.poll(dt).toBe(dt0 + 2);
  await irPara(page, 'geral');
  const rd = Number(await page.locator('[data-field="rd"]').inputValue());
  const rdQueda = page.locator('#rd-specials .cstat-special-row--auto', { has: page.getByLabel('RD +2, queda') });
  await expect(rdQueda.locator('.cstat-type-input')).toHaveValue('Queda');
  await expect(rdQueda.locator('.cstat-val-input')).toHaveValue(String(rd + 2));

  await expect(linhasDoPoder(page, 'Conexão Premeditada')).toHaveCount(0);
  const linhaMira = linhasDoPoder(page, 'Mira Boa');
  await noPainelDeIncrementos(page, () => linhaMira.locator('.incr-row__ativo').uncheck());
  await irPara(page, 'combate');
  await expect(dano).toHaveText('2d8 + 4');
  await noPainelDeIncrementos(page, () => linhaMira.locator('.incr-row__ativo').check());
  await expect(dano).toHaveText('2d8 + 6');
});

test('selo Automático acompanha a última linha ativa, desfazer e recarregar', async ({ page }) => {
  await abrirFicha(page, 'Marcação de Poderes');
  const nome = 'A Prática Supera a Teoria';
  await adicionarPoder(page, nome);

  const cartao = cartaoPoder(page, nome);
  const selo = cartao.locator('.power-auto-badge');
  const linhas = linhasDoPoder(page, nome);
  await expect(linhas).toHaveCount(2);
  await expect(selo).toBeVisible();
  await cartao.locator('.btn-summarize').click();
  await expect(selo).toBeVisible();

  await noPainelDeIncrementos(page, () => linhas.first().locator('.incr-row__ativo').uncheck());
  await expect(selo).toBeVisible();
  await noPainelDeIncrementos(page, () => linhas.last().locator('.incr-row__ativo').uncheck());
  await expect(selo).toBeHidden();
  await noPainelDeIncrementos(page, () => linhas.first().locator('.incr-row__ativo').check());
  await expect(selo).toBeVisible();

  await cartao.locator('.btn-summarize').click(); // a lixeira fica no cartão aberto
  await excluirCartao(cartao);
  await expect(linhas).toHaveCount(0);
  await page.locator('.card-undo-toast').getByRole('button', { name: 'Desfazer' }).click();
  await expect(selo).toBeVisible();
  await expect(linhas.last().locator('.incr-row__ativo')).not.toBeChecked();

  await noPainelDeIncrementos(page, () => linhas.first().locator('.incr-row__del').click());
  await expect(linhas).toHaveCount(1);
  await expect(selo).toBeHidden();

  await page.evaluate(() => document.getElementById('manual-save').click());
  await expect(page.locator('#saved')).toBeVisible();
  await page.reload();
  await expect(cartao).toHaveCount(1);
  await irPara(page, 'habilidades');
  await expect(linhas).toHaveCount(1);
  await expect(selo).toBeHidden();
});

test('selo Automático só aparece na cópia com uma linha ativa para sua escolha', async ({ page }) => {
  await abrirFicha(page, 'Marcação por Escolha');
  const nome = 'Acrescento';
  await adicionarPoder(page, nome);
  const cartoes = cartaoPoder(page, nome);
  const primeiro = cartoes.first();
  const selo = (cartao) => cartao.locator('.power-auto-badge');

  await expect(selo(primeiro)).toBeHidden();
  await primeiro.locator('.power-escolha').selectOption('Lutar');
  await expect(selo(primeiro)).toBeVisible();

  await adicionarPoder(page, nome, 2);
  const segundo = cartoes.last();
  await segundo.locator('.power-escolha').selectOption('Lutar');
  await expect(linhasDoPoder(page, nome)).toHaveCount(1);
  await expect(selo(primeiro)).toBeVisible();
  await expect(selo(segundo)).toBeHidden();

  await segundo.locator('.power-escolha').selectOption('Atirar');
  await expect(linhasDoPoder(page, nome)).toHaveCount(2);
  await expect(selo(primeiro)).toBeVisible();
  await expect(selo(segundo)).toBeVisible();
});
