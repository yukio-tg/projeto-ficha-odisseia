import { test, expect } from './fixtures.mjs';
import { criarConta, criarFicha, novoEmail } from './helpers.mjs';

const field = (page, key) => page.locator(`[data-field="${key}"]`);
const value = async (page, key) => Number(await field(page, key).inputValue());
const tab = async (page, key) => {
  if (!(await page.locator(`#tab-${key}`).isVisible())) await page.locator(`.sidebar [data-tab="${key}"]`).click();
  await expect(page.locator(`#tab-${key}`)).toBeVisible();
};
const row = (page, name) => page.locator('.incr-row').filter({has:page.locator('.incr-row__tag').getByText(name, {exact:true})});
const card = (page, name) => page.locator('.card-power').filter({has:page.locator(`.power-name-input[value="${name}"]`)});
async function open(page, classe='Coração') {
  await criarConta(page, novoEmail('audit'));
  await criarFicha(page, 'Auditoria de Habilidades');
  await page.getByRole('button', {name:'Abrir'}).click();
  await page.waitForURL(/\/ficha\?sheetId=/);
  await expect(page.locator('input[data-field="pv-total"][data-calculado]')).toHaveCount(1);
  await page.waitForTimeout(1500);
  const classeEl = field(page, 'classe-nome');
  await classeEl.evaluate((el,v)=>{el.value=v; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true}));}, classe);
  await expect.poll(()=>value(page,'pv-total')).toBeGreaterThan(0);
}
async function buscarEAdicionarPoder(page, name) {
  await tab(page, 'habilidades');
  await page.locator('.power-searchbox input').fill(name);
  await page.locator('#btn-add-power').click();
}
async function power(page, name) {
  const before = await card(page,name).count();
  await buscarEAdicionarPoder(page, name);
  await expect(card(page,name)).toHaveCount(before+1);
  return card(page,name).last();
}
async function save(page) {
  await page.evaluate(()=>document.getElementById('manual-save').click());
  await expect(page.locator('#saved')).toBeVisible();
}
// Prepara apenas documentos sintéticos no Firestore do emulador.
async function alterarFichaSalva(page, alterar) {
  const id = new URL(page.url()).searchParams.get('sheetId');
  const host = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
  const endpoint = `http://${host}/v1/projects/demo-odisseia/databases/(default)/documents/sheets/${id}`;
  const headers = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
  const resposta = await fetch(endpoint, { headers });
  expect(resposta.ok).toBe(true);
  const { fields: { data } } = await resposta.json();
  alterar(data.mapValue.fields);
  const atualizacao = await fetch(endpoint + '?updateMask.fieldPaths=data', {
    method: 'PATCH', headers, body: JSON.stringify({ fields: { data } })
  });
  expect(atualizacao.ok).toBe(true);
}
async function openAttack(page, pericia) {
  await tab(page,'combate');
  await page.locator('#add-ataque-btn').click();
  const attack=page.locator('#ataques-container .combat-card--ataque').last();
  await attack.locator('.combat-card__chevron').click();
  await attack.locator('.ataque-pericia').selectOption(pericia);
  await attack.locator('.ataque-dano').fill('1d8+4');
  return attack;
}

test('Acrescento só uma vez na mesma perícia, mas pode em perícias diferentes', async ({page})=>{
  await open(page);
  await (await power(page,'Acrescento')).locator('.power-escolha').selectOption('Lutar');
  await (await power(page,'Acrescento')).locator('.power-escolha').selectOption('Atirar');
  await expect(row(page,'Acrescento')).toHaveCount(2);
  await (await power(page,'Acrescento')).locator('.power-escolha').selectOption('Lutar');
  await tab(page,'pericias');
  await expect(page.locator('#skill-tbody tr[data-idx="0"] .pericia-auto')).toHaveText('+1',{timeout:1300});
});

test('Treinamento repetível, trocar escolha remove alvo antigo e desligar persiste',async({page})=>{
  await open(page);
  await (await power(page,'Treinamento de Perícia')).locator('.power-escolha').selectOption('Lutar');
  await (await power(page,'Treinamento de Perícia')).locator('.power-escolha').selectOption('Lutar');
  await tab(page,'pericias');
  await expect(page.locator('#skill-tbody tr[data-idx="0"] .pericia-auto')).toContainText('grau +2');
  await tab(page,'habilidades');
  await card(page,'Treinamento de Perícia').last().locator('.power-escolha').selectOption('Atirar');
  await row(page,'Treinamento de Perícia').last().locator('.incr-row__ativo').uncheck();
  await save(page);
  await page.reload();
  await expect(row(page,'Treinamento de Perícia')).toHaveCount(2);
  await expect(row(page,'Treinamento de Perícia').last().locator('.incr-row__ativo')).not.toBeChecked();
  await tab(page,'pericias');
  await expect(page.locator('#skill-tbody tr[data-idx="0"] .pericia-auto')).toContainText('grau +1');
});

for(const [name,key,delta,classe] of [
 ['Passo Largo','deslocamento',3,'Coração'],
 ['Auto-arcano','la-total',5,'Arcanista'],
 ['Bolso Mágico','inv-total',2,'Arcanista'],
]){
 test(`efeito fixo previsto no catálogo: ${name}`,async({page})=>{
  await open(page,classe);
  const before=await value(page,key);
  await power(page,name);
  await expect.poll(()=>value(page,key),{timeout:1300}).toBe(before+delta);
 });
}

test('Camuflagem Perfeita aplica a parte fixa de Quietude',async({page})=>{
 await open(page,'Certeiro');
 await power(page,'Camuflagem Perfeita');
 const quietude=page.locator('#skill-tbody tr').filter({hasText:'Quietude'});
 await expect(quietude.locator('.pericia-auto')).toContainText('+5',{timeout:1300});
});

test('renomear título do cartão sem mudar a descrição conserva efeito do poder catalogado',async({page})=>{
 await open(page,'Certeiro');
 const p=await power(page,'Mira Boa');
 await expect(row(page,'Mira Boa')).toHaveCount(1);
 const descricao=p.locator('.power-desc-textarea');
 const texto=await descricao.inputValue();
 expect(texto).toMatch(/\+2 de dano/);
 await p.locator('.power-name-input').fill('Mira Boa — meu arco');
 await descricao.focus();
 await expect(descricao).toHaveValue(texto);
 await expect(row(page,'Mira Boa')).toHaveCount(1,{timeout:1300});
});

test('Excluir incremento automático permanece após salvar e reabrir',async({page})=>{
 await open(page,'Certeiro');
 await power(page,'Mira Boa');
 await row(page,'Mira Boa').locator('.incr-row__del').click();
 await expect(row(page,'Mira Boa')).toHaveCount(0);
 await save(page);
 await page.reload();
 await expect(card(page,'Mira Boa')).toHaveCount(1);
 await page.waitForTimeout(400);
 await expect(row(page,'Mira Boa')).toHaveCount(0,{timeout:1300});
});

test('Desfazer remover poder restaura também o estado desligado da linha',async({page})=>{
 await open(page,'Certeiro');
 const p=await power(page,'Mira Boa');
 await row(page,'Mira Boa').locator('.incr-row__ativo').uncheck();
 await p.locator('.btn-remove-power').click();
 await expect(row(page,'Mira Boa')).toHaveCount(0);
 await page.locator('.card-undo-toast').getByRole('button',{name:'Desfazer'}).click();
 await expect(row(page,'Mira Boa').locator('.incr-row__ativo')).not.toBeChecked({timeout:1300});
});

test('trocar ataque de Atirar para Lutar remove Mira Boa e mantém o dado global',async({page})=>{
 await open(page,'Certeiro');
 await power(page,'Mira Boa');
 await power(page,'Disparo Pesado');
 const attack=await openAttack(page,'Atirar');
 const damage=attack.locator('[data-summary="dano"]');
 await expect(damage).toHaveText('1d8+6 +1d');
 await attack.locator('.ataque-pericia').selectOption('Lutar');
 await expect(damage).toHaveText('1d8+4 +1d',{timeout:1600});
});

test('reordenar duplicata pela cor não muda a opção desligada do poder',async({page})=>{
 await open(page,'Certeiro');
 const firstId=await (await power(page,'Mira Boa')).getAttribute('data-card-id');
 await row(page,'Mira Boa').locator('.incr-row__ativo').uncheck();
 await save(page);
 await alterarFichaSalva(page, data => {
   const cards = data.poderes.arrayValue.values;
   const duplicata = structuredClone(cards.find(c => c.mapValue.fields.id.stringValue === firstId));
   duplicata.mapValue.fields.id.stringValue = 'poder-legado-duplicado';
   cards.push(duplicata);
 });
 await page.reload();
 await expect(card(page,'Mira Boa')).toHaveCount(2);
 await tab(page,'habilidades');
 await expect(field(page,'pt-atual')).toHaveValue('3');
 await expect(row(page,'Mira Boa').locator('.incr-row__ativo')).not.toBeChecked();
 await page.locator(`.card-power[data-card-id="${firstId}"] .card-color-dot`).click();
 await page.locator('.color-dot-dropdown--open [data-cor="Azul"]').click();
 await expect(row(page,'Mira Boa').locator('.incr-row__ativo')).not.toBeChecked({timeout:1300});
});

test('Fisiculturismo aplica tamanho Grande além do bônus de Carisma',async({page})=>{
 await open(page);
 await power(page,'Fisiculturismo');
 await expect(row(page,'Fisiculturismo')).toHaveCount(2);
 await expect(field(page,'tamanho')).toHaveValue('tam-grande');
 await save(page);
 await page.reload();
 await expect(field(page,'tamanho')).toHaveValue('tam-grande');
 await tab(page,'habilidades');
 await card(page,'Fisiculturismo').locator('.btn-remove-power').click();
 await expect(field(page,'tamanho')).toHaveValue('tam-medio');
});

test('cartão manual de habilidade chamado Mochilão não equivale a equipar um item',async({page})=>{
 await open(page);
 const before=await value(page,'inv-total');
 await power(page,'Mochilão');
 await expect(page.locator('.items-container .item-card')).toHaveCount(0);
 await expect(field(page,'inv-total')).toHaveValue(String(before),{timeout:1300});
});

test('editar valor de Calejado no painel sobrevive a uma reconciliação sem mudar nível',async({page})=>{
 await open(page);
 await power(page,'Calejado');
 const amount=row(page,'Calejado').locator('.incr-row__valor');
 await amount.fill('7');
 await amount.press('Enter');
 await expect(amount).toHaveValue('7');
 await power(page,'Mira Boa');
 await expect(amount).toHaveValue('7',{timeout:1300});
});

test('desligar e religar PV máximo não cura personagem já ferido',async({page})=>{
 await open(page);
 const base=await value(page,'pv-total');
 await power(page,'Auto-preservação');
 await expect(field(page,'pv-total')).toHaveValue(String(base+10));
 await tab(page,'geral');
 const current=field(page,'pv-atual');
 await current.fill(String(base+8));
 await current.blur();
 await expect(current).toHaveValue(String(base+8));
 const toggle=row(page,'Auto-preservação').locator('.incr-row__ativo');
 await toggle.uncheck();
 await expect(field(page,'pv-total')).toHaveValue(String(base));
 await toggle.check();
 await expect(field(page,'pv-total')).toHaveValue(String(base+10));
 expect(await value(page,'pv-atual')).toBeLessThanOrEqual(base+8);
});

test('ficha antiga com poder e sem log recalcula o efeito ao carregar',async({page})=>{
 await open(page);
 const base=await value(page,'pv-total');
 await power(page,'Auto-preservação');
 await expect(field(page,'pv-total')).toHaveValue(String(base+10));
 await save(page);
 await alterarFichaSalva(page, data => {
   delete data.incrementos;
   data.fields.mapValue.fields['pv-total'] = { stringValue: String(base) };
 });
 await page.reload();
 await expect(card(page,'Auto-preservação')).toHaveCount(1);
 await expect(row(page,'Auto-preservação')).toHaveCount(1);
 await expect(field(page,'pv-total')).toHaveValue(String(base+10),{timeout:1700});
});

test('Bônus e ônus de Sorte da Deusa alternam com a linha e voltam no reload',async({page})=>{
 await open(page,'Teurgista');
 const before=await value(page,'mana-total');
 await power(page,'Sorte da Deusa');
 await expect(field(page,'mana-total')).toHaveValue(String(Math.floor(before*0.8)));
 const pmToggle=page.locator('.incr-row[data-campo="pm"]').filter({hasText:'Sorte da Deusa'}).locator('.incr-row__ativo');
 await pmToggle.uncheck();
 await expect(field(page,'mana-total')).toHaveValue(String(before));
 await save(page);
 await page.reload();
 await expect(pmToggle).not.toBeChecked();
 await expect(field(page,'mana-total')).toHaveValue(String(before));
 await tab(page,'pericias');
 await expect(page.locator('#skill-tbody tr[data-idx="0"] .pericia-auto')).toHaveText('+1');
});

test('ajuste manual de PV e poder coexistem ao alternar Livre e Regras',async({page})=>{
 await open(page);
 const base=await value(page,'pv-total');
 await page.locator('#autocalc-switch').click();
 await expect(page.locator('#autocalc-switch')).toHaveAttribute('aria-label',/^Modo Livre/);
 const pv=field(page,'pv-total');
 await pv.fill(String(base+4));
 await pv.blur();
 await expect(row(page,'ajuste manual')).toHaveCount(1);
 await power(page,'Auto-preservação');
 await expect(pv).toHaveValue(String(base+14));
 await page.locator('#autocalc-switch').click();
 await expect(pv).toHaveValue(String(base+14));
 await save(page);
 await page.reload();
 await expect(pv).toHaveValue(String(base+14));
});

test('Potência Mágica distingue bônus de DT e de Produto-Caos',async({page})=>{
 await open(page,'Arcanista');
 const before=await value(page,'dt-sab');
 await power(page,'Potência Mágica');
 await expect(field(page,'dt-sab')).toHaveValue(String(before+2));
 await expect(row(page,'Potência Mágica')).toHaveCount(2,{timeout:1300});
});

test('mudar nível mantém uma linha por poder e atualiza o valor por nível',async({page})=>{
 await open(page);
 await power(page,'Calejado');
 const linha=row(page,'Calejado');
 const nivel=page.locator('#secao-radar .level-input');
 for (const n of [4,2,6,1]) {
  await nivel.evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},n);
  await expect(linha).toHaveCount(1);
  await expect(linha.locator('.incr-row__valor')).toHaveValue(String(2*n));
 }
});

test('poder fixo duplicado não deve consumir PT duas vezes para um único efeito',async({page})=>{
 await open(page,'Certeiro');
 await power(page,'Mira Boa');
 await buscarEAdicionarPoder(page,'Mira Boa');
 await expect(page.locator('.power-add-status')).toContainText('Mira Boa já está na ficha.');
 await expect(card(page,'Mira Boa')).toHaveCount(1);
 await expect(row(page,'Mira Boa')).toHaveCount(1);
 await expect(field(page,'pt-atual')).toHaveValue('3',{timeout:1300});
});

test('Requintes do Treino soma ao LA o grau efetivo de Magia',async({page})=>{
 await open(page,'Arcanista');
 await (await power(page,'Treinamento de Perícia')).locator('.power-escolha').selectOption('Magia');
 const base=await value(page,'la-total');
 await power(page,'Requintes do Treino');
 await expect(field(page,'la-total')).toHaveValue(String(base+1),{timeout:1300});
});

test('Multi Alcance iguala os graus de Lutar e Atirar',async({page})=>{
 await open(page);
 await (await power(page,'Treinamento de Perícia')).locator('.power-escolha').selectOption('Lutar');
 await power(page,'Multi Alcance');
 const graus=await page.evaluate(async()=>{
  const s=await import('/ficha/js/ui/skills.js');
  return ['Lutar','Atirar'].map(nome=>s.grauEfetivo(s.periciasEstado.find(pericia=>pericia.nome===nome)));
 });
 expect(graus).toEqual([1,1]);
});

test('Vigor da Alma usa SAB no lugar de CON em PV', async ({ page }) => {
  await open(page, 'Feromântico');
  const definirModificadores = (valores) => page.evaluate(async (mods) => {
    const radar = await import('/ficha/js/core/radar-service.js');
    for (const [atributo, valor] of Object.entries(mods)) {
      const mod = radar.getRadarAttrWrap(atributo).querySelector('.mod-input');
      mod.value = valor;
      mod.dispatchEvent(new Event('input', { bubbles: true }));
      mod.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, valores);

  await definirModificadores({ CON: '+3', SAB: '+0' });
  const pvComConstituicao = await value(page, 'pv-total');
  await definirModificadores({ CON: '+0', SAB: '+3' });
  const pvSemPoder = await value(page, 'pv-total');
  expect(pvSemPoder).toBeLessThan(pvComConstituicao);
  await power(page, 'Vigor da Alma');
  await expect(field(page, 'pv-total')).toHaveValue(String(pvComConstituicao));
});

test('vista de jogo no celular usa o dano com os bônus automáticos',async({page})=>{
 await open(page,'Certeiro');
 const attack=await openAttack(page,'Atirar');
 const attackId=await attack.getAttribute('data-ataque-id');
 await attack.locator(`[data-field="ataque-nome-${attackId}"]`).fill('Arco de treino');
 await power(page,'Mira Boa');
 await expect(attack.locator('[data-summary="dano"]')).toHaveText('1d8+6');
 await page.setViewportSize({width:390,height:844});
 await page.locator('#mobile-tabs [data-tab="mesa"]').click();
 const damage=page.locator('#play-ataques .play-attack').filter({hasText:'Arco de treino'}).locator('.play-attack-dano');
 await expect(damage).toBeVisible();
 await expect(damage).toHaveText('1d8+6',{timeout:1300});
});

test('vista de jogo no celular atualiza PV depois de adicionar poder',async({page})=>{
 await open(page);
 const base=await value(page,'pv-total');
 await page.setViewportSize({width:390,height:844});
 await page.locator('#mobile-tabs [data-tab="mesa"]').click();
 const vida=page.locator('#tab-mesa [data-mirror="pv-total"]');
 await expect(vida).toHaveText(String(base));
 await page.locator('#mobile-more-btn').click();
 await page.locator('#mobile-more-sheet [data-tab="habilidades"]').click();
 await page.locator('.power-searchbox input').fill('Auto-preservação');
 await page.locator('#btn-add-power').click();
 await expect(field(page,'pv-total')).toHaveValue(String(base+10));
 await page.locator('#mobile-tabs [data-tab="mesa"]').click();
 await expect(vida).toHaveText(String(base+10),{timeout:1300});
});

test('Requintes acompanha o grau comprado diretamente no modo Livre', async ({ page }) => {
  await open(page, 'Arcanista');
  const base = await value(page, 'la-total');
  await power(page, 'Requintes do Treino');
  await page.locator('#autocalc-switch').click();
  await expect(page.locator('#autocalc-switch')).toHaveAttribute('aria-label', /^Modo Livre/);
  await tab(page, 'pericias');
  const grauMagia = page.locator('#skill-tbody tr[data-idx="14"] .prof-pip[data-level="2"]');
  await grauMagia.click();
  await expect(field(page, 'la-total')).toHaveValue(String(base + 2), { timeout: 2000 });
  await grauMagia.click();
  await expect(field(page, 'la-total')).toHaveValue(String(base));
});

test('Magias de Feromancia mostram o bônus de Produto-Caos enquanto ligado', async ({ page }) => {
  await open(page, 'Feromântico');
  await power(page, 'Potência Mágica');
  await tab(page, 'magias');
  await page.locator('.magic-tab-btn[data-magic-tab="feromancia"]').click();
  const aviso = page.locator('#magia-produto-caos');
  await expect(aviso).toHaveText('Teste de Produto-Caos: +2');
  await expect(aviso).toBeVisible();
  await row(page, 'Potência Mágica').filter({ hasText: 'Produto-Caos' }).locator('.incr-row__ativo').uncheck();
  await expect(aviso).toBeHidden();
});

test('repara PV máximo legado com linha já gravada e preserva o PV atual', async ({ page }) => {
  await open(page);
  const base = await value(page, 'pv-total');
  await power(page, 'Auto-preservação');
  await expect(field(page, 'pv-total')).toHaveValue(String(base + 10));
  await save(page);
  await alterarFichaSalva(page, data => {
    const campos = data.fields.mapValue.fields;
    campos['pv-total'] = { stringValue: String(base) };
    campos['pv-atual'] = { stringValue: '5' };
  });
  await page.reload();
  await expect(row(page, 'Auto-preservação')).toHaveCount(1);
  await expect(field(page, 'pv-total')).toHaveValue(String(base + 10), { timeout: 2000 });
  await expect(field(page, 'pv-atual')).toHaveValue('5');
  await expect(page.locator('#non-saved')).toBeHidden();
});

test('o ajuste de PV é reversível quando desligar uma passiva cruza zero', async ({ page }) => {
  await open(page);
  await power(page, 'Auto-preservação');
  await tab(page, 'geral');
  await field(page, 'pv-atual').fill('5');
  await field(page, 'pv-atual').blur();
  const toggle = row(page, 'Auto-preservação').locator('.incr-row__ativo');
  await toggle.uncheck();
  await expect(field(page, 'pv-atual')).toHaveValue('-5');
  await expect(page.getByLabel('Nome da condição', { exact: true })).toHaveValue('Morrendo');
  await toggle.check();
  await expect(field(page, 'pv-atual')).toHaveValue('5');
  await expect(page.getByLabel('Nome da condição', { exact: true })).toHaveCount(0);
});

test('LA extra de Requintes é de Arcanismo e o aviso de Feromancia volta ao reabrir', async ({ page }, testInfo) => {
  await open(page, 'Arcanista');
  const base = await value(page, 'la-total');
  await (await power(page, 'Treinamento de Perícia')).locator('.power-escolha').selectOption('Magia');
  await power(page, 'Requintes do Treino');
  await expect(field(page, 'la-total')).toHaveValue(String(base + 1));

  await tab(page, 'magias');
  const busca = page.locator('.magic-searchbox input');
  const nomes = ['Adaga Mental', 'Contato', 'Mão-Lâmina'].slice(0, Math.floor((base + 1) / 2));
  if ((base + 1) % 2) nomes.push('Endurecer');
  for (const nome of nomes) {
    await busca.fill(nome);
    await page.locator('#btn-add-magic').click();
  }
  const aviso = page.locator('#tab-magias .la-excedido');
  await expect(field(page, 'la-atual')).toHaveValue(String(base + 1));
  await expect(aviso).toContainText('exclusivo de Arcanismo');

  await save(page);
  await page.reload();
  await expect(field(page, 'la-atual')).toHaveValue(String(base + 1));
  await tab(page, 'magias');
  await expect(aviso).toBeVisible();
  await expect(aviso).toContainText('exclusivo de Arcanismo');
  await testInfo.attach('limite-da-feromancia', { body: await page.screenshot(), contentType: 'image/png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#mobile-tabs [data-tab="magias"]').click();
  await expect(aviso).toBeVisible();
  const limite = await aviso.boundingBox();
  expect(limite.x + limite.width).toBeLessThanOrEqual(390);
  await testInfo.attach('limite-da-feromancia-no-celular', { body: await page.screenshot(), contentType: 'image/png' });
});
