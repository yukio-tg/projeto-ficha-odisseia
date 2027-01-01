# Inventário: estudo da interface, rodada 2

A primeira rodada está em [estudo-interface-rodada-1.md](estudo-interface-rodada-1.md), e as regras e os dados, em [estudo.md](estudo.md). Esta refaz a interface a partir da sua resposta.

Desta vez há um protótipo que funciona: dá para arrastar, mexer no dinheiro, trocar etiqueta e editar. Ele roda dentro da ficha local, em `http://localhost:4173/prototipos/inventario/`. Nada é salvo, e a ficha de verdade não foi alterada.

## 1. Resumo

- **A aba inteira é a bolsa.** O couro vai de uma ponta à outra. Não há mochila desenhada em volta, alça nem fundo sobrando.
- **Nenhum item tem desenho meu.** Cada item do livro tem um ícone próprio, e o jogador pode pôr a imagem dele.
- **Dinheiro, busca, Hierarquia e espaços ficam na aba de couro do topo**, como partes da bolsa.
- **O item aberto é da mesma família dos cartões de Magias.** Sem setas, sem "Guardar" e sem "Ver ataque".

![A bolsa](esbocos/rodada-2/01-bolsa.jpg)

## 2. O que você pediu e onde está

| Você disse | Como ficou |
|---|---|
| Sem imagens criadas por mim nos itens | 62 itens, 62 ícones diferentes: 25 já eram do site e 37 vêm do Game Icons, a mesma coleção |
| O jogador escolhe a imagem | Tocar no ícone do cartão abre a paleta da ficha, com um campo para colar o link da imagem |
| Gosto das molduras e da disposição | Ficaram, e a moldura agora se troca à parte da raridade |
| Sem "em mãos" e "no corpo" | Uma grade só |
| Tirar a cinta e a mochila em volta | Saíram |
| Gosto dos círculos que mostram os espaços | Viraram rebites na beira do couro, um por espaço |
| Busca, A$ e Hierarquia no desenho da bolsa | Tira de papel presa no couro, sacolinha e broche de metal |
| Moeda cai quando ganha e sai quando gasta | Feito, com mais moedas quanto maior o valor |
| O cartão básico está horrível | Refeito do zero |
| Etiquetas trocáveis | Tocar na etiqueta abre as sete opções |
| Segurar e arrastar entre os espaços | Funciona com mouse, dedo e teclado |
| Nada de objeto de 2 espaços | Todo item ocupa um bolso |
| Menos detalhe no fundo | Couro liso e escuro atrás dos itens; a costura aparece uma vez só |

## 3. A parte de cima

![Dinheiro entrando e saindo](esbocos/rodada-2/05-dinheiro.jpg)

**Sacolinha.** O valor fica escrito nela. Digite o total, ou `+50` para somar e `-20` para gastar. As moedas caem ou saltam, o saco amassa e o número conta até o valor novo.

**Busca.** Procura primeiro na bolsa, apagando o que não combina, e lista embaixo o que existe no livro. Escolher põe o item no primeiro bolso vazio. A última opção cria um item seu com o nome digitado. Tocar num bolso vazio abre a mesma lista e põe o item naquele lugar.

![Buscar e pegar](esbocos/rodada-2/07-buscar-e-pegar.jpg)

**Hierarquia.** Cada posição tem um símbolo, da trouxa do Pobre à coroa do Imperador. Tocar no broche mostra as oito com os limites de cada raridade.

![Hierarquia](esbocos/rodada-2/08-hierarquia.jpg)

**Rebites.** Dourado é espaço usado, furo é espaço livre. Ao passar o mouse ou abrir um item, só os rebites dele ficam acesos: dá para ver que o Montante come cinco.

## 4. Os bolsos

- A **moldura** diz a raridade pela forma e pela cor. A **etiqueta do canto** diz quantos há (×2) ou quantos usos restam (3/4).
- A contagem de raridades em cima da grade também filtra. Item comprado não conta no limite, como já é hoje.
- O lugar é livre: pode haver buracos entre os itens. No celular, a ordem é a mesma, com quatro colunas.

![Segurar e arrastar](esbocos/rodada-2/06-segurar-e-arrastar.jpg)

**Arrastar.** No computador, clique e puxe. No celular, segure um instante e puxe; passar o dedo rápido continua rolando a página. Soltar em bolso vazio move, soltar em cima de outro item troca os dois. No teclado, as setas movem o item focado.

**Bolso aceso é item em uso.** Essa parte é proposta minha. Sem "no corpo", a ficha precisa saber qual armadura você veste, senão todas as guardadas somam na Defesa, que é o defeito de hoje. A saída foi uma marca só, "Em uso", no pé do cartão.

## 5. O item aberto

![Item aberto](esbocos/rodada-2/02-item-aberto.jpg)

- Abre embaixo da fileira do item, com um bico apontando para ele, e fecha tocando de novo.
- **Todo texto se edita onde está:** clique e escreva. O cartão só muda quando se mexe nele, como em Magias.
- **Os campos crescem conforme o item.** O **+** no fim da linha põe quantidade, usos ou um campo com o nome que quiser.
- **Usos são círculos:** tocar gasta ou devolve.
- **Melhorias são uma lista.** Substitui as setas saindo do desenho: cabem uma ou vinte, e modificação ou encantamento entra como mais uma linha.

### Etiqueta e moldura

![Trocar etiqueta e moldura](esbocos/rodada-2/04-trocar-etiqueta-e-moldura.jpg)

Trocar a etiqueta muda a raridade, o preço do livro e a cor. A moldura acompanha, a não ser que se escolha outra. "Desconhecido" serve para o item que o grupo ainda não identificou.

### Ícone ou imagem

![Imagem do jogador](esbocos/rodada-2/03-imagem-do-jogador.jpg)

É a paleta que a ficha já tem, com os ícones novos num grupo "Itens". A imagem entra por link, como o retrato do personagem. A foto acima só simula a escolha de um jogador.

![Os 62 ícones](esbocos/rodada-2/09-icones-dos-62-itens.jpg)

## 6. Outras telas

![Celular](esbocos/rodada-2/10-celular.jpg)

O [tablet](esbocos/rodada-2/11-tablet.jpg) usa seis colunas.

![Sobrecarga e bolsa vazia](esbocos/rodada-2/12-sobrecarga-e-vazia.jpg)

Na sobrecarga, os rebites que passam do limite mudam de forma, e uma frase diz a penalidade e quanto tirar.

![Temas](esbocos/rodada-2/13-temas.jpg)

O couro usa a cor de Fundo do tema, e o metal, a cor de Detalhes. Se o fundo for claro demais, o couro escurece até o texto ficar legível.

## 7. O que foi testado

Rodei 23 verificações automáticas, com movimento normal e reduzido, e todas passaram: arrastar com mouse, dedo e teclado, dinheiro, busca, criar item, etiqueta, moldura, imagem, usos, edição, exclusão, Hierarquia e sobrecarga. Conferi as telas em 1280, 768, 390 e 360 px, sem nada sobrando para o lado, e em quatro temas.

**Não testei:** celular de verdade (o toque foi simulado), leitor de tela, temas com cor própria e bolsas com dezenas de itens.

## 8. Peso

As cinco imagens da bolsa somam 65 KB, e os 43 ícones novos (37 de itens e 6 da Hierarquia), 68 KB. O couro é uma foto em cinza que serve a todos os temas. As licenças estão em `actual-development/prototipos/inventario/bolsa/LICENCA.txt`: couro CC0, ícones CC BY 3.0 (pedem crédito).

## 9. Fases

| Fase | Entrega | Precisa de você |
|---|---|---|
| **1. A bolsa** | Tudo o que está no protótipo, ligado aos dados da ficha. Leva junto os itens das fichas atuais e corrige peso, Defesa e nome | Aprovar o visual e o "Em uso" |
| **2. Usar** | Recargas e munição ligada ao ataque | Nada |
| **3. Melhorar** | Modificações e encantamentos na lista de melhorias, com custo e efeito | Quantas cabem por item; se dá para melhorar um Lendário |
| **4. Depois** | Sacos e carga da Besta; entregar item a outra ficha | Se interessa |

Na fase 1, o protótipo serve de modelo. Ele não entra pronto: falta salvar, desfazer, aplicar os bônus e abrir as fichas antigas.
