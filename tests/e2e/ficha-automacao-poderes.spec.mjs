import { test, expect } from './fixtures.mjs';
import { abrirFichaDireto, excluirCartao, noPainelDeIncrementos, novoEmail } from './helpers.mjs';

const field = (page, key) => page.locator(`[data-field="${key}"]`);
const value = async (page, key) => Number(await field(page, key).inputValue());
const tab = async (page, key) => {
  if (!(await page.locator(`#tab-${key}`).isVisible())) await page.locator(`.sidebar [data-tab="${key}"]`).click();
  await expect(page.locator(`#tab-${key}`)).toBeVisible();
};
const row = (page, name) => page.locator('.incr-row').filter({has:page.locator('.incr-row__tag').getByText(name, {exact:true})});
const card = (page, name) => page.locator('.card-power').filter({has:page.locator(`.power-name-input:text-is("${name}")`)});
async function open(page, classe='Coração') {
  await abrirFichaDireto(page, 'Auditoria de Habilidades', novoEmail('audit'));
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
  await attack.locator('[data-visor="dano"]').fill('1d8+4');
  return attack;
}

test('Acrescento só uma vez na mesma perícia, mas pode em perícias diferentes', async ({page})=>{
  await open(page);
  await (await power(page,'Acrescento')).locator('.power-escolha').selectOption('Lutar');
  await (await power(page,'Acrescento')).locator('.power-escolha').selectOption('Atirar');
  await expect(row(page,'Acrescento')).toHaveCount(2);
  await (await power(page,'Acrescento')).locator('.power-escolha').selectOption('Lutar');
  await tab(page,'pericias');
  await expect(page.locator('#pericias-cards tr[data-idx="0"] .pericia-auto')).toHaveText('+1',{timeout:1300});
});

test('Treinamento repetível, trocar escolha remove alvo antigo e desligar persiste',async({page})=>{
  await open(page);
  await (await power(page,'Treinamento de Perícia')).locator('.power-escolha').selectOption('Lutar');
  await (await power(page,'Treinamento de Perícia')).locator('.power-escolha').selectOption('Lutar');
  await tab(page,'pericias');
  await expect(page.locator('#pericias-cards tr[data-idx="0"] .pericia-auto')).toContainText('grau +2');
  await tab(page,'habilidades');
  await card(page,'Treinamento de Perícia').last().locator('.power-escolha').selectOption('Atirar');
  await noPainelDeIncrementos(page,()=>row(page,'Treinamento de Perícia').last().locator('.incr-row__ativo').uncheck());
  await save(page);
  await page.reload();
  await expect(row(page,'Treinamento de Perícia')).toHaveCount(2);
  await expect(row(page,'Treinamento de Perícia').last().locator('.incr-row__ativo')).not.toBeChecked();
  await tab(page,'pericias');
  await expect(page.locator('#pericias-cards tr[data-idx="0"] .pericia-auto')).toContainText('grau +1');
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
 const quietude=page.locator('#pericias-cards tr[data-idx]').filter({hasText:'Quietude'});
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
 await p.locator('.reacao-desc-vista').click();
 await expect(descricao).toHaveValue(texto);
 await expect(row(page,'Mira Boa')).toHaveCount(1,{timeout:1300});
});

test('Excluir incremento automático permanece após salvar e reabrir',async({page})=>{
 await open(page,'Certeiro');
 await power(page,'Mira Boa');
 await noPainelDeIncrementos(page,()=>row(page,'Mira Boa').locator('.incr-row__del').click());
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
 await noPainelDeIncrementos(page,()=>row(page,'Mira Boa').locator('.incr-row__ativo').uncheck());
 await excluirCartao(p);
 await expect(row(page,'Mira Boa')).toHaveCount(0);
 await page.locator('.card-undo-toast').getByRole('button',{name:'Desfazer'}).click();
 await expect(row(page,'Mira Boa').locator('.incr-row__ativo')).not.toBeChecked({timeout:1300});
});

test('trocar ataque de Atirar para Lutar remove Mira Boa e o dado de Disparo Pesado',async({page})=>{
 await open(page,'Certeiro');
 await power(page,'Mira Boa');
 await power(page,'Disparo Pesado');
 const attack=await openAttack(page,'Atirar');
 const damage=attack.locator('[data-summary="dano"]');
 await expect(damage).toHaveText('2d8 + 6');
 await attack.locator('.ataque-pericia').selectOption('Lutar');
 await expect(damage).toHaveText(/^1?d8 ?\+ ?4$/,{timeout:1600});
});

test('mudar a cor da duplicata não muda a opção desligada do poder',async({page})=>{
 await open(page,'Certeiro');
 const firstId=await (await power(page,'Mira Boa')).getAttribute('data-card-id');
 await noPainelDeIncrementos(page,()=>row(page,'Mira Boa').locator('.incr-row__ativo').uncheck());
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
 await page.locator(`.card-power[data-card-id="${firstId}"] .power-icone`).click();
 await page.locator('.paleta-cores').getByRole('button', { name: 'Azul' }).click();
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
 await excluir(page,'Fisiculturismo');
 await expect(field(page,'tamanho')).toHaveValue('tam-medio');
});

test('cartão manual de habilidade chamado Mochilão não equivale a equipar um item',async({page})=>{
 await open(page);
 const before=await value(page,'inv-total');
 await power(page,'Mochilão');
 await expect(page.locator('.bolsa .item')).toHaveCount(0);
 await expect(field(page,'inv-total')).toHaveValue(String(before),{timeout:1300});
});

test('editar valor de Calejado no painel sobrevive a uma reconciliação sem mudar nível',async({page})=>{
 await open(page);
 await power(page,'Calejado');
 const amount=row(page,'Calejado').locator('.incr-row__valor');
 await noPainelDeIncrementos(page,async()=>{await amount.fill('7');await amount.press('Enter');});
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
 await noPainelDeIncrementos(page,()=>toggle.uncheck());
 await expect(field(page,'pv-total')).toHaveValue(String(base));
 await noPainelDeIncrementos(page,()=>toggle.check());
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
 await noPainelDeIncrementos(page,()=>pmToggle.uncheck());
 await expect(field(page,'mana-total')).toHaveValue(String(before));
 await save(page);
 await page.reload();
 await expect(pmToggle).not.toBeChecked();
 await expect(field(page,'mana-total')).toHaveValue(String(before));
 await tab(page,'pericias');
 await expect(page.locator('#pericias-cards tr[data-idx="0"] .pericia-auto')).toHaveText('+1');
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
  const definirAtributos = (valores) => page.evaluate(async (mods) => {
    const radar = await import('/ficha/js/core/radar-service.js');
    for (const [atributo, valor] of Object.entries(mods)) {
      const mod = radar.getRadarAttrWrap(atributo).querySelector('.attr-input'); // o MOD não entra no PV
      mod.value = valor;
      mod.dispatchEvent(new Event('input', { bubbles: true }));
      mod.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, valores);

  await definirAtributos({ CON: '3', SAB: '0' });
  const pvComConstituicao = await value(page, 'pv-total');
  await definirAtributos({ CON: '0', SAB: '3' });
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
 await expect(attack.locator('[data-summary="dano"]')).toHaveText('d8 + 6');
 await page.setViewportSize({width:390,height:844});
 await page.locator('#mobile-tabs [data-tab="mesa"]').click();
 const damage=page.locator('#play-ataques .play-attack').filter({hasText:'Arco de treino'}).locator('.play-attack-dano');
 await expect(damage).toBeVisible();
 await expect(damage).toHaveText('d8 + 6',{timeout:1300});
});

test('vista de jogo no celular atualiza PV depois de adicionar poder',async({page})=>{
 await open(page);
 const base=await value(page,'pv-total');
 await page.setViewportSize({width:390,height:844});
 await page.locator('#mobile-tabs [data-tab="mesa"]').click();
 const vida=page.locator('#tab-mesa [data-mirror="pv-total"]');
 await expect(vida).toHaveValue(String(base));
 await page.locator('#mobile-tabs [data-tab="habilidades"]').click();
 await page.locator('.power-searchbox input').fill('Auto-preservação');
 await page.locator('#btn-add-power').click();
 await expect(field(page,'pv-total')).toHaveValue(String(base+10));
 await page.locator('#mobile-tabs [data-tab="mesa"]').click();
 await expect(vida).toHaveValue(String(base+10),{timeout:1300});
});

test('Requintes acompanha o grau comprado diretamente no modo Livre', async ({ page }) => {
  await open(page, 'Arcanista');
  const base = await value(page, 'la-total');
  await power(page, 'Requintes do Treino');
  await page.locator('#autocalc-switch').click();
  await expect(page.locator('#autocalc-switch')).toHaveAttribute('aria-label', /^Modo Livre/);
  await tab(page, 'pericias');
  const grauMagia = page.locator('#pericias-cards tr[data-idx="14"] .prof-pip[data-level="2"]');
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
  await expect(aviso.locator('b')).toHaveText('+2');
  await expect(aviso).toBeVisible();
  await noPainelDeIncrementos(page, () => row(page, 'Potência Mágica').filter({ hasText: 'Produto-Caos' }).locator('.incr-row__ativo').uncheck());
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
  const condicoes = () => page.locator('.condicao-nome').evaluateAll((els) => els.map((e) => e.value).sort());
  await expect.poll(condicoes).toEqual(['Machucado']); // 5 de PV já é menos da metade
  await noPainelDeIncrementos(page,()=>toggle.uncheck());
  await expect(field(page, 'pv-atual')).toHaveValue('-5');
  await expect.poll(condicoes).toEqual(['Inconsciente', 'Machucado', 'Morrendo']);
  await noPainelDeIncrementos(page,()=>toggle.check());
  await expect(field(page, 'pv-atual')).toHaveValue('5');
  await expect.poll(condicoes).toEqual(['Machucado']);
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

test('Morrendo traz Inconsciente em cartão próprio, e Motor Imóvel o evita também depois de reabrir',async({page})=>{
 await open(page);
 const condicoes=()=>page.locator('.condicao-nome').evaluateAll(els=>els.map(e=>e.value).sort());
 const pv=async v=>{await tab(page,'geral');await field(page,'pv-atual').fill(String(v));await field(page,'pv-atual').blur();};
 await pv(0);
 await expect.poll(condicoes).toEqual(['Inconsciente','Machucado','Morrendo']);
 await expect(page.locator('[data-condicao-id="pv-inconsciente"] .combat-card__excluir')).toHaveCount(0);
 await power(page,'Motor Imóvel');
 await expect.poll(condicoes).toEqual(['Machucado','Morrendo']);
 await save(page);
 await page.reload();
 await expect(row(page,'Motor Imóvel')).toHaveCount(1);
 await expect.poll(condicoes).toEqual(['Machucado','Morrendo']);
 await tab(page,'habilidades');
 await excluir(page,'Motor Imóvel');
 await expect.poll(condicoes).toEqual(['Inconsciente','Machucado','Morrendo']);
 await pv(await value(page,'pv-total'));
 await expect.poll(condicoes).toEqual([]);
});

test('poder que escolhe uma magia guarda a escolha, muda o PT e não altera o custo salvo da magia',async({page})=>{
 await open(page,'Arcanista');
 await tab(page,'magias');
 await page.locator('.magic-searchbox input').fill('Corte');
 await page.locator('#btn-add-magic').click();
 await (await power(page,'Conjuração Inerte')).locator('.power-escolha').selectOption('Corte');
 await expect(card(page,'Conjuração Inerte').locator('.pt-cost-input')).toHaveValue('2');
 await (await power(page,'Arcanismo Especializado')).locator('.power-escolha').selectOption('Corte');
 const custo=page.locator('.magic-card .magic-custo');
 const conferir=async()=>{
  await expect(custo).toHaveText('2 PM');
  await expect(page.locator('.magic-card [data-info-key="resistencia"] .magic-info-value')).toHaveText(`Reflexos anula, DT ${await value(page,'dt-sab')+2}`);
 };
 await conferir();
 await save(page);
 await page.reload();
 await conferir();
 await expect(custo).toHaveAttribute('data-texto','4 PM');
 await expect(card(page,'Conjuração Inerte').locator('.power-escolha')).toHaveValue('Corte');
 await expect(card(page,'Conjuração Inerte').locator('.pt-cost-input')).toHaveValue('2');
});

test('caso especial da Defesa acompanha a Defesa e não vai para a ficha salva',async({page})=>{
 await open(page,'Certeiro');
 await power(page,'Proteção da Distância');
 const caso=page.locator('.cstat-special-row--auto');
 const conferir=async()=>expect.poll(async()=>Number(await caso.locator('.cstat-val-input').inputValue())).toBe(await value(page,'defesa')+3);
 await expect(caso).toHaveCount(1);
 await conferir();
 await save(page);
 await page.reload();
 await expect(caso).toHaveCount(1);
 await conferir();
});

const escolher = (page, nome, valor) => card(page,nome).locator('select.power-escolha').selectOption(valor);
const excluir = (page, nome) => excluirCartao(card(page,nome));
const abrirCartao = async (page, nome) => {
 await tab(page,'habilidades');
 const chevron=card(page,nome).locator('.combat-card__chevron');
 if(!(await card(page,nome).locator('.combat-card__excluir').isVisible())) await chevron.click();
};
const definirNivel = (page, nivel) => page.locator('#secao-radar .level-input').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},String(nivel));

test('Hábito Forçado traz, troca e leva o hábito com ele, também depois de reabrir',async({page})=>{
 await open(page,'Certeiro');
 await power(page,'Hábito Forçado');
 await abrirCartao(page,'Hábito Forçado');
 await escolher(page,'Hábito Forçado','Arte Marcial');
 await expect(card(page,'Arte Marcial')).toHaveCount(1);
 await escolher(page,'Hábito Forçado','Auto-didata');
 await expect(card(page,'Arte Marcial')).toHaveCount(0);
 await expect(card(page,'Auto-didata')).toHaveCount(1);
 await save(page);
 await page.reload();
 await expect(card(page,'Auto-didata')).toHaveCount(1);
 await abrirCartao(page,'Hábito Forçado');
 await excluir(page,'Hábito Forçado');
 await expect(card(page,'Auto-didata')).toHaveCount(0);
});

test('Mão no Leme traz Distribuição Prudente de graça; com ela já comprada, o PT cai pela metade e a dependência inverte',async({page})=>{
 await open(page);
 const pt=nome=>card(page,nome).locator('.pt-cost-input');
 await power(page,'Mão no Leme');
 await expect(pt('Distribuição Prudente')).toHaveValue('0');
 await abrirCartao(page,'Mão no Leme');
 await excluir(page,'Mão no Leme');
 await expect(card(page,'Distribuição Prudente')).toHaveCount(0);
 await power(page,'Distribuição Prudente');
 const cheio=Number(await pt('Distribuição Prudente').inputValue());
 await power(page,'Mão no Leme');
 await expect(pt('Distribuição Prudente')).toHaveValue(String(Math.floor(cheio/2)));
 await save(page);
 await page.reload();
 await expect(pt('Distribuição Prudente')).toHaveValue(String(Math.floor(cheio/2)));
 await abrirCartao(page,'Mão no Leme');
 await excluir(page,'Mão no Leme');
 await expect(pt('Distribuição Prudente')).toHaveValue(String(cheio));
});

test('Parceria Animal mostra a aba Besta com o animal, e o animal volta como estava',async({page})=>{
 await open(page);
 const aba=page.locator('.sidebar [data-tab="besta"]');
 await expect(aba).toBeHidden();
 await power(page,'Parceria Animal');
 await expect(aba).toBeVisible();
 await tab(page,'besta');
 await expect(page.locator('.besta-tab-root')).toContainText('Pontos de Vida');
 await expect(page.locator('[data-besta-remove]')).toHaveCount(0);
 await page.getByPlaceholder('Nome da Besta').or(page.locator('[data-besta-field="nome"]')).first().fill('Lobo');
 await abrirCartao(page,'Parceria Animal');
 await excluir(page,'Parceria Animal');
 await expect(aba).toBeHidden();
 await power(page,'Parceria Animal');
 await expect(page.locator('.besta-instance-title')).toHaveText('Lobo');
});

test('PT de treino: o do animal sai com a Parceria Animal, e o da Besta continua na soma depois de reabrir',async({page})=>{
 await open(page,'Treinador');
 const pt=()=>value(page,'pt-atual');
 const treinar=tipo=>page.evaluate(async t=>{
  const B=await import('/ficha/js/ui/besta.js');
  const {ASPECTOS_TREINO}=await import('/ficha/js/config/aspectos-besta.js');
  B.adicionarAspectoNaBesta(B.getBestasState().find(b=>(b.tipo||'')===t).id,{_type:'treino',...ASPECTOS_TREINO[0]});
 },tipo);
 await power(page,'Foco');
 const semTreino=await pt();
 await power(page,'Parceria Animal');
 const comAnimal=await pt();
 await treinar('animal');
 await expect.poll(pt).toBeGreaterThan(comAnimal);
 await abrirCartao(page,'Parceria Animal');
 await excluir(page,'Parceria Animal');
 await expect.poll(pt).toBe(semTreino);
 await tab(page,'besta');
 await page.click('#besta-add-new');
 await treinar('');
 await expect.poll(pt).toBeGreaterThan(semTreino);
 const comBesta=await pt();
 await save(page);
 await page.reload();
 await expect(card(page,'Foco')).toHaveCount(1);
 await page.waitForTimeout(1000);
 await card(page,'Foco').locator('.pt-cost-input').dispatchEvent('input');
 await expect.poll(pt).toBe(comBesta);
});

test('Cultura Própria: ao sair, voltam só as caixas da Herança que o jogador marcou, mesmo depois de reabrir',async({page})=>{
 await open(page);
 await field(page,'aumentoDeFortuna').evaluate(el=>el.click());
 await power(page,'Cultura Própria');
 await expect(field(page,'aprendizadoDaVida')).toBeChecked();
 await save(page);
 await page.reload();
 await expect(card(page,'Cultura Própria')).toHaveCount(1);
 await expect(field(page,'aprendizadoDaVida')).toBeDisabled();
 await abrirCartao(page,'Cultura Própria');
 await excluir(page,'Cultura Própria');
 await expect(field(page,'aprendizadoDaVida')).not.toBeChecked();
 await expect(field(page,'habilidadeAdquirida')).not.toBeChecked();
 await expect(field(page,'aumentoDeFortuna')).toBeChecked();
});

test('Marca da Maldição: o aspecto entra na ficha do personagem e o ofensivo cria o ataque',async({page})=>{
 await open(page);
 const defesa=await value(page,'defesa');
 await power(page,'Marca da Maldição');
 await abrirCartao(page,'Marca da Maldição');
 await escolher(page,'Marca da Maldição','Ágil');
 await expect.poll(()=>value(page,'defesa')).toBe(defesa+5);
 await escolher(page,'Marca da Maldição','Mordida');
 await expect.poll(()=>value(page,'defesa')).toBe(defesa);
 const ataque=page.locator('[data-ataque-id^="aspecto-"]');
 await expect(ataque.locator('.combat-card__name-input')).toHaveValue('Mordida');
 await excluir(page,'Marca da Maldição');
 await expect(ataque).toHaveCount(0);
});

test('Evolução Consagrada adianta a evolução um nível e deixa a condição permanente',async({page})=>{
 await open(page);
 await definirNivel(page,7);
 await expect(field(page,'acoes-reacoes')).toHaveValue('1');
 await power(page,'Evolução Consagrada');
 await abrirCartao(page,'Evolução Consagrada');
 await escolher(page,'Evolução Consagrada','Fraco');
 await expect(field(page,'acoes-reacoes')).toHaveValue('2');
 await expect(page.locator('[data-condicao-id="auto-fraco"]')).toHaveCount(1);
 await excluir(page,'Evolução Consagrada');
 await expect(field(page,'acoes-reacoes')).toHaveValue('1');
 await expect(page.locator('[data-condicao-id="auto-fraco"]')).toHaveCount(0);
});

test('o MOD do atributo não muda PV, PM nem inventário',async({page})=>{
 await open(page);
 const ler=()=>Promise.all(['pv-total','mana-total','inv-total','dt-sab'].map(f=>value(page,f)));
 const antes=await ler();
 await page.locator('#secao-radar .mod-input').evaluateAll(els=>els.forEach(el=>{el.value='+3';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}));
 await page.waitForTimeout(500);
 expect(await ler()).toEqual(antes);
});

const magia = (page, nome) => page.locator('.magic-card').filter({has:page.locator(`.magic-nome:text-is("${nome}")`)});
const adicionarMagia = async (page, nome) => {
 await tab(page,'magias');
 await page.locator('.magic-searchbox input').fill(nome);
 await page.locator('#btn-add-magic').click();
 await expect(magia(page,nome)).toHaveCount(1);
};
const poderAberto = async (page, nome) => { await power(page,nome); await abrirCartao(page,nome); return card(page,nome); };

test('Fé Saudável troca PM por Fé 1 por 1, para quando o PM zera e devolve ao sair',async({page})=>{
 await open(page,'Teurgista');
 await field(page,'alinhamento-nome').evaluate(el=>{el.value='Gaya';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));});
 await expect.poll(()=>value(page,'fe-total')).toBeGreaterThan(0);
 const [pm,fe]=[await value(page,'mana-total'),await value(page,'fe-total')];
 const pontos=(await poderAberto(page,'Fé Saudável')).getByLabel('Trocar PM por Fé');
 await pontos.fill('3');
 await expect(field(page,'fe-total')).toHaveValue(String(fe+3));
 await expect(field(page,'mana-total')).toHaveValue(String(pm-3));
 await pontos.fill('9999');
 await expect(field(page,'mana-total')).toHaveValue('0');
 await expect(field(page,'fe-total')).toHaveValue(String(fe+pm));
 await save(page);
 await page.reload();
 await expect(field(page,'fe-total')).toHaveValue(String(fe+pm));
 await abrirCartao(page,'Fé Saudável');
 await excluir(page,'Fé Saudável');
 await expect(field(page,'mana-total')).toHaveValue(String(pm));
 await expect(field(page,'fe-total')).toHaveValue(String(fe));
});

test('Magnum Opus monta a magia, que muda de nome sem se soltar e sai com o poder',async({page})=>{
 await open(page,'Arcanista');
 const opus=await poderAberto(page,'Magnum Opus');
 await opus.getByLabel('Efeito da magia').selectOption('dano');
 await opus.getByLabel('Tipo de dano').selectOption('Fogo');
 await expect(magia(page,'Magnum Opus').locator('.magic-desc')).toContainText('3d6+3 pontos de dano de Fogo');
 await tab(page,'magias');
 await magia(page,'Magnum Opus').locator('.magic-nome').click();
 await page.locator('.magic-nome[contenteditable]').fill('Sol Menor');
 await page.keyboard.press('Enter');
 await expect(magia(page,'Sol Menor')).toHaveCount(1);
 await tab(page,'habilidades');
 await opus.getByLabel('2º efeito').selectOption('cura');
 await expect(magia(page,'Sol Menor').locator('[data-visor="la"]')).toHaveValue('4');
 await save(page);
 await page.reload();
 await expect(magia(page,'Sol Menor')).toHaveCount(1);
 await abrirCartao(page,'Magnum Opus');
 await excluir(page,'Magnum Opus');
 await expect(page.locator('.magic-card')).toHaveCount(0);
});

test('aprimoramento marcado troca campos e texto com um lampejo, e o que repete soma as vezes',async({page})=>{
 await open(page,'Arcanista');
 await adicionarMagia(page,'Corte');
 await adicionarMagia(page,'Ilusão Viva');
 const corte=magia(page,'Corte'),ilusao=magia(page,'Ilusão Viva');
 for(const m of [corte,ilusao]) if(await m.getAttribute('data-collapsed')==='true') await m.locator('.btn-magic-minimize').click();
 const campo=c=>corte.locator(`[data-info-key="${c}"] .magic-info-value`),toque=corte.locator('.magic-aprimoramentos .apr-item').nth(3).locator('label');
 const brilhou=page.evaluate(()=>new Promise(ok=>new MutationObserver((_,o)=>{const n=document.querySelectorAll('.lampejo').length;if(n){o.disconnect();ok(n);}}).observe(document.querySelector('#tab-magias'),{childList:true,subtree:true})));
 // o aprimoramento pede Grau 2: a marca é feita direto, sem subir o nível
 await toque.locator('input').evaluate(i=>i.click());
 expect(await brilhou).toBeGreaterThan(3);
 await expect(campo('alcance')).toHaveText('pessoal');
 await expect(campo('area')).toHaveText('esfera (raio 3m)');
 await expect(corte.locator('.magic-desc')).toContainText('Todos os seres na esfera (raio 3m) sofrem 3d10');
 await expect(page.locator('.lampejo')).toHaveCount(0);
 await expect(corte.locator('.apr-vezes')).toHaveCount(0);
 const vezes=ilusao.locator('.apr-vezes').first(),mais=vezes.getByLabel('Uma vez a mais');
 await mais.click();await mais.click();
 await expect(vezes).toContainText('2 de 3');
 await expect(ilusao.locator('.magic-desc')).toContainText('Você projeta 3 constructos');
 const custo=await ilusao.locator('.magic-custo').innerText();
 await mais.click();
 await expect(mais).toHaveAttribute('aria-disabled','true');
 expect(parseInt(await ilusao.locator('.magic-custo').innerText())).toBe(parseInt(custo)+2);
 await save(page);
 await page.reload();
 await expect(campo('alcance')).toHaveText('médio');
 await expect(corte.locator('.magic-desc')).toContainText('avança em linha reta');
});

test('Magia Favorita ocupa mais LA, e o Grimório Arcano guarda a magia fora do LA do personagem',async({page})=>{
 await open(page,'Arcanista');
 await adicionarMagia(page,'Corte');
 await adicionarMagia(page,'Azarar');
 const favorita=await poderAberto(page,'Magia Favorita');
 await expect(favorita.getByLabel('Magia favorita').locator('option')).toHaveText(['— escolha —','Corte']);
 await favorita.getByLabel('Magia favorita').selectOption('Corte');
 await favorita.getByRole('button',{name:'x4'}).click();
 await expect(magia(page,'Corte').locator('.magic-custo')).toHaveText('2 PM');
 await expect(field(page,'la-atual')).toHaveValue('11');
 await power(page,'Grimório Arcano');
 await tab(page,'magias');
 await magia(page,'Corte').getByRole('button',{name:'Guardar no Grimório Arcano'}).click();
 await expect(page.locator('#grimorio-arcano-la b')).toHaveText('8 / 20');
 await expect(field(page,'la-atual')).toHaveValue('3');
 await expect(field(page,'inv-atual')).toHaveValue('1');
 await save(page);
 await page.reload();
 await expect(page.locator('#grimorio-arcano-la b')).toHaveText('8 / 20');
 await expect(field(page,'la-atual')).toHaveValue('3');
});

test('Limite Técnico para com a quarta magia, e o Cetro Especial não repete a magia',async({page})=>{
 await open(page,'Arcanista');
 for(const nome of ['Corte','Azarar','Ilusão']) await adicionarMagia(page,nome);
 await power(page,'Limite Técnico');
 const custo=magia(page,'Corte').locator('.magic-custo');
 const resistencia=magia(page,'Corte').locator('[data-info-key="resistencia"] .magic-info-value');
 const dt=await value(page,'dt-sab');
 await expect(custo).toHaveText('4 PM');
 await expect(resistencia).toHaveText(`Reflexos anula, DT ${dt+3}`);
 await adicionarMagia(page,'Proteção');
 await expect(resistencia).toHaveText(`Reflexos anula, DT ${dt}`);
 const cetro=await poderAberto(page,'Cetro Especial');
 await cetro.getByLabel('1ª magia').selectOption('Corte');
 await expect(custo).toHaveText('2 PM');
 await expect(cetro.getByLabel('2ª magia').locator('option')).not.toContainText(['Corte']);
});

test('Magia que muda de nome continua presa aos poderes que a escolheram, também depois de salvar',async({page})=>{
 await open(page,'Arcanista');
 await adicionarMagia(page,'Corte');
 const especial=await poderAberto(page,'Arcanismo Especializado');
 await especial.locator('.power-escolha').selectOption('Corte');
 const favorita=await poderAberto(page,'Magia Favorita');
 await favorita.getByLabel('Magia favorita').selectOption('Corte');
 await favorita.getByRole('button',{name:'x2'}).click();
 const texto=nome=>magia(page,nome).locator('.magic-desc');
 await expect(texto('Corte')).toContainText('4d6');
 const la=await value(page,'la-atual'), custo=await magia(page,'Corte').locator('.magic-custo').textContent();
 await tab(page,'magias');
 await magia(page,'Corte').locator('.btn-magic-minimize').click();
 await magia(page,'Corte').locator('.magic-nome').click();
 await page.locator('.magic-nome[contenteditable]').fill('Talho Lunar');
 await page.keyboard.press('Enter');
 const conferir=async()=>{
  await expect(texto('Talho Lunar')).toContainText('4d6');
  await expect(magia(page,'Talho Lunar').locator('.magic-custo')).toHaveText(custo);
  await expect(field(page,'la-atual')).toHaveValue(String(la));
  await expect(especial.locator('.power-escolha')).toHaveValue('Talho Lunar');
  await expect(favorita.getByLabel('Magia favorita')).toHaveValue('Talho Lunar');
 };
 await conferir();
 await save(page);
 await page.reload();
 await conferir();
});

test('Poder de conjurar entra no cartão da magia, muda os números enquanto marcado e não é salvo',async({page})=>{
 await open(page,'Arcanista');
 await adicionarMagia(page,'Corte');
 const corte=magia(page,'Corte'), lista=corte.locator('.carta-poderes');
 await expect(lista).toBeEmpty();
 for(const nome of ['Magia Intensa','Força Sobrenatural','Expurgar O Mal']) await power(page,nome);
 await tab(page,'magias');
 await corte.locator('.btn-magic-minimize').click();
 await expect(lista.locator('.apr-texto b')).toHaveText(['Magia Intensa.','Força Sobrenatural.']);
 const resistencia=corte.locator('[data-info-key="resistencia"] .magic-info-value');
 const dt=await value(page,'dt-sab');
 await expect(corte.locator('.magic-custo')).toHaveText('4 PM');
 for(const nome of ['Magia Intensa','Força Sobrenatural']) await lista.locator(`[data-poder="${nome}"] label`).click();
 await expect(corte.locator('.magic-custo')).toHaveText('12 PM');
 await expect(corte.locator('.magic-desc')).toContainText('3d6');
 await expect(resistencia).toHaveText(`Reflexos anula, DT ${dt+2}`);
 await corte.locator('.magic-aprimoramentos .apr-item').first().locator('label').click();
 await expect(corte.locator('.magic-custo')).toHaveText('13 PM');
 await expect(corte.locator('.magic-desc')).toContainText('3d6+6');
 await save(page);
 await page.reload();
 await expect(corte.locator('.magic-custo')).toHaveText('4 PM');
 await expect(resistencia).toHaveText(`Reflexos anula, DT ${dt}`);
 await abrirCartao(page,'Magia Intensa');
 await excluir(page,'Magia Intensa');
 await expect(lista.locator('li')).toHaveCount(1);
});

test('Aplicação Correta muda o dado do item de cura, uma vez só, e volta ao normal',async({page})=>{
 await open(page);
 await tab(page,'inventario');
 await page.locator('.bolsa > .busca input').fill('Poção de Cura');
 await page.locator('.bolsa .achados [data-n="Poção de Cura"]').click();
 await page.locator('.bolsa .item .linha').click();
 const papel=page.locator('.bolsa .papel');
 const texto=()=>papel.locator('.conto').textContent();
 await expect.poll(texto).toContain('2d8+3');
 await power(page,'Aplicação Correta');
 await tab(page,'inventario');
 await expect.poll(texto).toContain('3d8+3');
 await expect(papel.locator('.notas')).toContainText('Aplicação Correta');
 await save(page);
 await page.reload();
 await tab(page,'inventario');
 await page.locator('.bolsa .item .linha').click();
 await expect(papel.locator('.notas')).toContainText('Aplicação Correta');
 await expect.poll(texto).toContain('3d8+3');
 await abrirCartao(page,'Aplicação Correta');
 await excluir(page,'Aplicação Correta');
 await tab(page,'inventario');
 await expect.poll(texto).toContain('2d8+3');
 await expect(papel.locator('.notas')).toBeEmpty();
});

test('Pai da Máquina traz a Torreta no inventário e no combate, e leva as duas ao sair',async({page})=>{
 await open(page);
 await power(page,'Pai da Máquina');
 await tab(page,'inventario');
 const torretas=page.locator('.bolsa .item');
 const ataque=page.locator('[data-ataque-id^="aspecto-"]');
 await expect(torretas).toHaveCount(1);
 await expect(torretas.locator('.nome')).toHaveText('Torreta');
 await expect(ataque.locator('.combat-card__name-input')).toHaveValue('Torreta');
 await save(page);
 await page.reload();
 await tab(page,'inventario');
 await expect(torretas).toHaveCount(1);
 await expect(ataque).toHaveCount(1);
 await abrirCartao(page,'Pai da Máquina');
 await excluir(page,'Pai da Máquina');
 await tab(page,'inventario');
 await expect(torretas).toHaveCount(0);
 await expect(ataque).toHaveCount(0);
});

const abrirBesta=async page=>{
 await tab(page,'besta');
 if(!(await page.locator('.besta-instance').count())) await page.locator('#besta-add-new').click();
 const besta=page.locator('.besta-instance');
 await expect(besta).toHaveCount(1);
 return besta;
};
const aspecto=async(besta,nome)=>{
 await besta.locator('[data-aspects-search]').fill(nome);
 await besta.locator('[data-besta-add="aspecto-search"]').click();
 return besta.locator('.besta-hab-card').filter({has:besta.page().locator('.besta-hab-nome')}).last();
};
const bestaCampo=(besta,campo)=>besta.locator(`[data-besta-field="${campo}"]`);

test('aspectos da Besta: ataque, dano do Cruel e números entram, sobrevivem ao salvar e saem',async({page})=>{
 await open(page,'Treinador');
 let besta=await abrirBesta(page);
 const defesa=Number(await besta.locator('.cstat-defesa .cstat-main-input').inputValue());
 await aspecto(besta,'Garras');
 const garras=()=>besta.locator('.besta-ataque-card, [data-besta-atk-id]').last();
 await expect(garras().locator('.besta-atk-nome')).toHaveValue('Garras');
 await aspecto(besta,'Cruel');
 await besta.getByLabel('Ataque que soma o nível').selectOption('Garras');
 await expect(garras().locator('[data-summary="dano"]')).toContainText('+1');
 await aspecto(besta,'Ágil II');
 await expect(besta.locator('.cstat-defesa .cstat-main-input')).toHaveValue(String(defesa+7));
 await expect(bestaCampo(besta,'deslocamento')).toHaveValue('9');
 await save(page);
 await page.reload();
 besta=await abrirBesta(page);
 await expect(besta.locator('[data-besta-atk-id]')).toHaveCount(2);
 await expect(besta.locator('.cstat-defesa .cstat-main-input')).toHaveValue(String(defesa+7));
 await expect(bestaCampo(besta,'deslocamento')).toHaveValue('9');
 await expect(garras().locator('[data-summary="dano"]')).toContainText('+1');
 for(let i=0;i<3;i++) await besta.locator('.besta-hab-card--bio .besta-del-bio').first().evaluate(el=>el.click());
 await expect(besta.locator('[data-besta-atk-id]')).toHaveCount(1);
 await expect(besta.locator('.cstat-defesa .cstat-main-input')).toHaveValue(String(defesa));
 await expect(bestaCampo(besta,'deslocamento')).toHaveValue('6');
});

test('Alterar Forma III empresta um aspecto que entra e sai com a escolha, e o deslocamento extra é salvo',async({page})=>{
 await open(page,'Treinador');
 let besta=await abrirBesta(page);
 await aspecto(besta,'Alterar Forma III');
 const forma=besta.getByLabel('Aspecto enquanto transformada');
 await forma.selectOption('Voo');
 const auto=besta.locator('.besta-caso-auto');
 await expect(auto.locator('.desl-mode-label-input')).toHaveValue('Voo');
 await expect(auto.locator('.desl-mode-val')).toHaveValue('6');
 // ocupa um espaço vazio e deixa o outro para o jogador
 await expect(besta.locator('.desl-mode-row:visible')).toHaveCount(2);
 await besta.locator('[data-besta-desl-label]:visible').fill('Escalar');
 await besta.locator('[data-besta-desl-val]:visible').fill('5');
 await save(page);
 await page.reload();
 besta=await abrirBesta(page);
 await expect(besta.locator('.besta-hab-card--bio')).toHaveCount(2);
 await expect(besta.locator('[data-besta-desl-label]:visible').last()).toHaveValue('Escalar');
 await expect(besta.locator('[data-besta-desl-val]:visible').last()).toHaveValue('5');
 await forma.selectOption('');
 await expect(besta.locator('.besta-hab-card--bio')).toHaveCount(1);
 await expect(besta.locator('.besta-caso-auto')).toHaveCount(0);
});

test('a busca de poderes ocupa a barra inteira, marca o trecho e mostra PT, ícone e origem',async({page})=>{
 await open(page,'Arcanista');
 await tab(page,'habilidades');
 const busca=page.locator('.power-searchbox input');
 await busca.fill('mao no');
 const itens=page.locator('.autocomplete-item-power');
 await expect(itens.first().locator('mark')).toHaveText('Mão no');
 await expect(itens.first().locator('.power-pt')).toHaveText('2');
 await expect(itens.first().locator('small')).toHaveText('Herança');
 await expect(itens.first().locator('.icone-poder')).toBeVisible();
 const largura=sel=>page.locator(sel).evaluate(e=>Math.round(e.getBoundingClientRect().width));
 expect(await largura('.autocomplete-powers-dropdown')).toBe(await largura('.power-container-searcher'));
 await busca.press('ArrowDown');
 await busca.press('Enter');
 await expect(card(page,'Mão no Leme')).toHaveCount(1);
});

// TEMPORÁRIO: remover junto com ficha/js/core/migracao-habilidades.js a partir de 15/01/2027.
test('Migração: ficha antiga ganha a versão nova do livro uma vez só, e o autoral fica marcado',async({page})=>{
 await open(page);
 await power(page,'Fuga');
 await power(page,'Bênção da Lua de Sangue');
 await save(page);
 await alterarFichaSalva(page, data => {
  delete data.habilidadesMigradas;
  data.poderes.arrayValue.values.forEach(({mapValue:{fields:f}}) => {
   ['icone','subtitulo','coluna','nomeCatalogo'].forEach(c=>delete f[c]);
   f.cor={stringValue:'Azul'};
   if(f.nome.stringValue==='Fuga') f.nome={stringValue:'fuga'};
  });
 });
 await page.reload();
 await expect(card(page,'Fuga')).toHaveCount(1);
 const dados=nome=>card(page,nome).evaluate(c=>[c.dataset.cor,c.dataset.icone,c.querySelector('.power-origem').value]);
 expect(await dados('Fuga')).toEqual(['','run','Classe']);
 const autoral=await dados('Bênção da Lua de Sangue');
 expect(autoral[2]).toBe('Autoral');
 expect(autoral[0]).not.toBe('');
 // grava sozinha, sem ninguém mexer na ficha
 let salva;
 await expect.poll(async()=>{await alterarFichaSalva(page,d=>{salva=structuredClone(d);});return salva.habilidadesMigradas?.booleanValue;},{timeout:15000}).toBe(true);
 // com a flag, a cor que o jogador escolher depois fica
 await alterarFichaSalva(page, data => { data.poderes.arrayValue.values.find(v=>v.mapValue.fields.nome.stringValue==='Fuga').mapValue.fields.cor={stringValue:'#336699'}; });
 await page.reload();
 await expect(card(page,'Fuga')).toHaveCount(1);
 expect((await dados('Fuga'))[0]).toBe('#336699');
});
