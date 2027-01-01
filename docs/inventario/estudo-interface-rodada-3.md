# Inventário: estudo da interface, rodada 3 (arquivada)

As rodadas anteriores estão em [rodada 1](estudo-interface-rodada-1.md) e [rodada 2](estudo-interface-rodada-2.md); regras e dados, em [estudo.md](estudo.md).

São dois exemplos do mesmo desenho, os dois funcionando dentro da ficha local. Nada é salvo, e a ficha de verdade não foi alterada.

- **Com ícones:** `http://localhost:4173/prototipos/inventario/`
- **Com gravuras:** `http://localhost:4173/prototipos/inventario/?gravuras`

| Ícones | Gravuras |
|---|---|
| ![Ícones](esbocos/rodada-3/01-bolsa-com-icones.jpg) | ![Gravuras](esbocos/rodada-3/02-bolsa-com-gravuras.jpg) |

## 1. O que você disse e como ficou

| Você disse | Como ficou |
|---|---|
| Marca de uso só em armadura e vestimenta | Só elas mostram "vestindo". O resto vale por estar na ficha |
| Nada de 3D | Sacolinha, moedas, coroa, pontos e bolsos em cor chapada |
| Sem broche ("bottom") | A Hierarquia é o ícone e o nome, soltos |
| Sem costura | Saiu |
| Topo sem tanto estilo | O topo é o mesmo couro do corpo, com um fio embaixo |
| Bolinhas não podem vazar | O espaço entre elas se ajusta à quantidade. Medi de 24 a 67 bolinhas em três larguras: nenhuma sai |
| Busca esquisita | Lupa, texto e um traço, como a busca do Grimório |
| Losango no lugar da janelinha | Losango da cor da raridade |
| Jogador não escolhe a moldura | Vem da raridade, com a cor junto |
| Lista simples para a etiqueta | Um clique desce a lista, outro escolhe |
| Imagem com muito mais destaque | Quase metade do pergaminho. Imagem deitada ocupa a largura toda |
| Cartão parecia de Arcanismo | Um pergaminho que se desenrola embaixo do item |
| Imagem só por URL | Só aceita `http://` ou `https://`, e avisa se o link não abrir |
| Só os espaços que cabem | Um bolso vazio para cada espaço livre |

## 2. Gravuras: eram limitadas?

Menos do que eu tinha dito. Baixei a lista completa do acervo (4.594 arquivos, domínio público) e procurei os 62 itens do livro um por um.

- **44 dos 62 têm gravura.** A maioria é o objeto exato: florete, montante, alabarda, manopla, cabeça de Medusa, ampulheta.
- **Algumas são aproximações.** O Lampião Carmesim é um incensário com dragão, a Espada Longa é um sabre, a Fonte é um cristal bruto e a Kusarigama é uma foice de mão sem corrente.
- **18 ficam com o ícone:** Arco Longo, Arco Curto, Armadura Média, Cajado, Marreta, Katana, Foice, Balestra Leve, Balestra Grande, Shuriken, Arma Improvisada, Amolador, Bomba, Utensílio, Vestimenta, Capa Anti-queda, Pedra Magno e Pó de Sumiço.

![Os 62 itens](esbocos/rodada-3/13-gravuras-dos-62-itens.jpg)

O limite que sobra é o item inventado pelo jogador: ele escolhe um ícone ou cola uma imagem.

**Minha recomendação é a versão com gravuras.** Ela dá ao item aberto uma ilustração de verdade mesmo quando ninguém colou imagem. O custo são os 18 ícones, mais pesados que as gravuras ao lado, e cerca de 25 KB por item na primeira vez que ele aparece.

## 3. O item aberto

![Item com imagem](esbocos/rodada-3/03-item-com-imagem.jpg)

![Item com gravura](esbocos/rodada-3/04-item-com-gravura.jpg)

- O rolo de baixo desce e o papel aparece atrás dele. Tocar de novo enrola. [Meio do movimento](esbocos/rodada-3/09-pergaminho-abrindo.jpg).
- Tocar na figura troca o ícone ou abre o campo do link. [Imagem deitada](esbocos/rodada-3/06-imagem-deitada.jpg).
- Todo texto se edita onde está. "+ Campo" e "+ Melhoria" ficam onde a linha nova vai aparecer.
- **Vestir segue o livro:** uma armadura por vez e até duas vestimentas. Vestir outra armadura tira a primeira; uma terceira vestimenta é recusada, com o motivo escrito.

![Trocar a raridade](esbocos/rodada-3/05-trocar-raridade.jpg)

## 4. Espaços

![Espaços livres e sobrecarga](esbocos/rodada-3/10-espacos.jpg)

- **À esquerda:** 9 de 17 espaços usados, 8 bolsos vazios.
- **À direita:** 26 de 24. Nenhum bolso vazio, dois pontos viram X e uma frase diz a penalidade.
- **Um item pesado ainda ocupa um bolso só.** O Montante pesa 5, então pegá-lo tira cinco bolsos vazios da grade. Ao apontar para um item, os pontos dele ficam acesos e os outros recuam.

## 5. Outras telas

[Celular](esbocos/rodada-3/07-celular.jpg), [temas](esbocos/rodada-3/08-temas.jpg), [busca](esbocos/rodada-3/11-busca.jpg) e [dinheiro](esbocos/rodada-3/12-dinheiro.jpg).

## 6. O que foi testado

30 verificações automáticas passaram, com e sem animação: arrastar com mouse, dedo e teclado, dinheiro, busca, criar item, raridade, moldura, link de imagem, usos, edição, exclusão, Hierarquia, bolsos vazios, sobrecarga e vestir. Conferi telas de 1280, 768, 390 e 360 px e quatro temas.

**Não testei:** celular de verdade (o toque foi simulado) e leitor de tela. O link de imagem depende do site de origem: se ele bloquear ou apagar a foto, a ficha volta a mostrar o ícone ou a gravura.

## 7. Fases

| Fase | Entrega | Precisa de você |
|---|---|---|
| **1. A bolsa** | O protótipo ligado aos dados da ficha, com os itens das fichas atuais e as correções de peso, Defesa e nome | Escolher ícones ou gravuras |
| **2. Usar** | Recargas e munição ligada ao ataque | Nada |
| **3. Melhorar** | Modificações e encantamentos na lista de melhorias | Quantas cabem por item; se dá para melhorar um Lendário |
| **4. Depois** | Sacos e carga da Besta; entregar item a outra ficha | Se interessa |

O protótipo serve de modelo e não entra pronto: falta salvar, desfazer, aplicar os bônus e abrir as fichas antigas.

Créditos: ícones do Game Icons (CC BY 3.0, pedem crédito), gravuras em domínio público e couro CC0. A lista está em `actual-development/prototipos/inventario/bolsa/LICENCA.txt` e `gravuras/LICENCA.txt`.
