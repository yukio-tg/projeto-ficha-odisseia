# Aba Geral em cards arrastáveis — desenho

## Intenção

A ficha é de um TTRPG autoral e o jogador deve ter liberdade acima da automação.
Na aba Geral isso significa montar a própria interface: cards que ele puxa,
encaixa e redimensiona. Uma primeira tentativa (13 blocos soltos, alturas
chutadas, modo "Personalizar layout") ficou quebrada e foi descartada.

## Objetivos

- Cards **sempre arrastáveis**, sem modo de edição: o jogador segura o ícone ⋮⋮
  à esquerda do card e puxa.
- **Poucos cards**, cada um com um tema. Os itens internos não se soltam.
- Posicionamento **em grade com encaixe** (12 colunas): onde soltar, encaixa;
  nada se sobrepõe; nunca fica card flutuando fora da grade.
- Redimensionar pelas **bordas** (direita = largura, inferior = altura, canto =
  ambos), inclusive o retrato.
- Ao encolher ou esticar um card, **os elementos internos se reorganizam** para
  acompanhar o conteúdo, respeitando uma largura mínima por card e a largura
  máxima de 12 colunas.
- Altura padrão = **a que o conteúdo precisa**, medida de verdade (sem buracos).
  O jogador pode esticar, nunca abaixo do conteúdo.
- Retrato: clicar na imagem abre em **tela cheia**. Nessa tela há um botão
  dedicado de **edição**, que mostra dois controles: zoom (slider) e
  arredondamento da moldura (slider em %, de quadrada a oval/círculo). Não há
  slider nem arraste de enquadramento dentro do card.
- Ícones SVG, seletor sofisticado de classe/ramo/herança e remoção do divisor de
  identidade: já entregues, mantidos como estão.
- Layout salvo na ficha (Firebase) e restaurado.

## Não objetivos

- Posição livre em pixel (opção B, descartada pelo jogador).
- Arrastar itens de dentro de um card (PV, PM, Fé, Defesa etc. ficam fixos).
- Alterar regras de CSS existentes ou outras abas (Besta, Combate...).
- Mudar o esquema do Firebase além da chave `layoutGeral` dentro de `data`.

## Anti-objetivos (falha mesmo que "funcione")

- Card com área vazia grande por padrão.
- Conteúdo cortado ou vazando para fora do card em qualquer largura permitida.
- Perder qualquer comportamento da ficha: todo `id`, `data-field` e classe usada
  pelo JS existente permanece.

## Cards (6)

| Card | Conteúdo | Largura mín. (col.) |
|---|---|---|
| Retrato | imagem (tela cheia ao clicar) | 2 |
| Identidade | nome, título, classe, ramo, individualidade, alinhamento, vínculo, tamanho, inertidão, **Monstro** | 4 |
| Origem | herança (+ opções) e fortuna | 3 |
| Vitais | PV, PM, Fé (cada um com temporários) | 3 |
| Combate | Defesa, Red. de Dano, Deslocamento | 3 |
| Atributos | radar | 3 |

Larguras mínimas são valores iniciais: serão conferidas contra o conteúdo real
e ajustadas se algo vazar.

**Monstro** vira uma célula compacta dentro da grade de campos de Identidade,
no mesmo formato dos inputs vizinhos (legenda com ícone + marca de seleção). O
texto de apoio ("PM substitui PV…") passa a ser dica (`title`). `data-field="monstro"`
continua igual.

Disposição inicial: Retrato à esquerda com Identidade ao lado; Origem e Vitais
na linha seguinte; Combate e Atributos abaixo. O jogador rearranja.

## Abordagens consideradas

**Modelo de posição.**
1. *Ordem + empacotamento automático* (cada card vai para o primeiro buraco, na
   ordem). Simples, mas soltar o card "ali" não garante que ele fique ali.
2. *Posição explícita (coluna, linha) com empurrão e compactação vertical* (como
   painéis de dashboard). O card fica onde foi solto; quem estava no caminho
   desce; tudo sobe para fechar buracos. **Escolhida.** Um módulo puro, testável
   em node.
3. Posição livre em pixel. Descartada pelo jogador.

**Arraste.**
1. HTML5 drag-and-drop: não funciona por toque e não dá pré-visualização do
   encaixe.
2. Pointer events com retângulo-fantasma mostrando a célula de destino. **Escolhida.**
   Funciona com mouse e toque, e Esc cancela.

**Reorganização interna.**
1. Só container queries por card: preciso de pontos de quebra manuais.
2. Grades intrínsecas (`auto-fit` + `minmax`) dentro de cada card, mais container
   queries só nas exceções. **Escolhida.** O conteúdo decide quantas colunas
   cabem; o card tem largura mínima para nunca passar do limite.

## Como funciona

**Grade.** 12 colunas, linhas de 8 px (granularidade fina para a altura seguir o
conteúdo sem sobra). O espaçamento entre cards vem de uma folga interna do
invólucro, não de `gap` de linha.

**Altura.** Cada card tem um corpo com altura `auto`. Um `ResizeObserver` mede o
corpo e converte em linhas. Altura efetiva = `max(conteúdo, altura que o
jogador esticou)`. Mudou o conteúdo (adicionou "caso especial", abriu
temporários), o card cresce e a compactação reposiciona.

**Estado salvo** (`layoutGeral`, versão 2): `{ v: 2, cards: { id: { col, row, w,
h } }, retrato: { z, x, y, r } }` (`r` = arredondamento da moldura, 0 a 100 %), com `h` nulo = altura do conteúdo. O layout da
tentativa anterior (ordem/larguras antigas) é ignorado e vira o padrão.

**Interações.**
- Alça ⋮⋮ sempre visível (discreta), com foco por teclado: setas movem 1 célula,
  Shift+setas redimensionam.
- Bordas direita/inferior/canto redimensionam, com limites (mín. por card, máx.
  12 colunas).
- Botão pequeno "Restaurar padrão" (decisão minha; sem modo de edição).

**Retrato em tela cheia.** Clique na imagem (ou Enter/Espaço com foco) abre um
visualizador sobre a página, com a imagem inteira e botões Fechar (Esc também
fecha) e Editar. Em Editar: arrastar a imagem posiciona; roda do mouse e o
slider de zoom (1× a 3×) ampliam; o slider de arredondamento vai de 0 % (moldura
quadrada) a 100 % (oval/círculo, `border-radius` de 0 a 50 %), com prévia ao
vivo da moldura; Concluir grava e fecha a edição, Cancelar descarta. Sem imagem
carregada, o card continua mostrando o campo de URL. O arredondamento vale para
o retrato no card e na tela cheia. Mudanças de enquadramento só entram no
layout salvo ao concluir.

**Celular (< 760 px).** Coluna única na ordem (linha, coluna). Sem arrastar nem
redimensionar; alça e bordas somem. Os cards têm altura do conteúdo.

## O que fica a cargo de quem constrói

Pontos de quebra finos de cada card, estilo visual da alça e das bordas
(skill `frontend-design`), nomes internos dos módulos, ajuste das larguras
mínimas após medir o conteúdo.

## Verificação

- Testes unitários (node) do posicionamento: empurrão, compactação, limites,
  migração do layout antigo e restauração.
- No mock (`?mock=1`), em 1280, 1024, 768 e 375 px: sem sobreposição, sem
  conteúdo cortado nas larguras mínimas, arraste e redimensionamento com
  eventos reais de ponteiro, capturas de tela de cada estado.
- Suite unitária completa. Os testes e2e dependem dos emuladores do Firebase e
  não são executáveis aqui; isso será dito no relatório.
