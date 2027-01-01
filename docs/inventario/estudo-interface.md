# Inventário: estudo da interface, rodada 4

Rodadas anteriores: [1](estudo-interface-rodada-1.md), [2](estudo-interface-rodada-2.md) e [3](estudo-interface-rodada-3.md). Regras e dados: [estudo.md](estudo.md).

O protótipo funciona dentro da ficha local, em `http://localhost:4173/prototipos/inventario/`. Nada é salvo, e a ficha de verdade não foi alterada.

![A bolsa](esbocos/rodada-4/01-bolsa.jpg)

## 1. O que você disse e como ficou

| Você disse | Como ficou |
|---|---|
| Voltar ao catálogo da primeira rodada, com as imagens completas | Quatro quadros com gravuras. 55 dos 62 itens do livro têm a sua |
| O item abre um cartão de papel velho, sem hastes | Folha rasgada nas bordas, que se abre a partir da linha tocada |
| O texto começa ao lado da imagem e continua embaixo dela | Rótulos, valores e descrição correm como num documento. O tamanho da imagem se ajusta ao texto |
| Cabeçalho alto demais | De 475 para 248 px até a busca, no computador |
| A$ dentro do saco, num círculo | O campo fica no círculo aberto no bojo. Cabem até A$ 99.999 |
| A Balestra Grande está ruim | Agora é uma besta de manivela, e a Leve, uma besta de alavanca |
| Dados sem cor especial | Seguem a cor do texto, na lista e no papel |
| Raridades mais bem definidas | Nome, quantidade, limite e losangos. Comprados e anulados aparecem à parte ("+3 fora") |
| Marca de Anulado | Marca no rodapé, carimbo na etiqueta e saída da conta da Hierarquia |
| Editar a imagem como no Retrato | Tocar nela abre a mesma janela: foco, zoom, arredondamento e molduras |
| Sugestões ao nomear uma melhoria | A lista abre com o que cabe no item e muda os números sozinha |
| Ícone próprio nas melhorias | Cada uma tem o seu, e o jogador pode trocar |

## 2. O item aberto

![Item aberto](esbocos/rodada-4/02-item-aberto.jpg)

[Imagem do jogador](esbocos/rodada-4/03-imagem-do-jogador.jpg), [edição da imagem](esbocos/rodada-4/07-editar-a-imagem.jpg), [Balestra Grande](esbocos/rodada-4/06-balestra-grande.jpg), [Anulado em outro tema](esbocos/rodada-4/08-anulado-e-outro-tema.jpg) e [o papel abrindo](esbocos/rodada-4/14-papel-abrindo.jpg).

## 3. Melhorias

![Sugestões](esbocos/rodada-4/04-sugestoes-de-melhoria.jpg)

- **A lista depende do item.** Arma recebe 12 opções; armadura e escudo, 8; acessório e vestimenta, 5; cetro e fonte, 3. O livro não traz melhoria para consumível e ferramenta, e a lista diz isso.
- **O que não cabe não aparece.** Pesada some quando o dado já é d12, Discreta some na Armadura Pesada, Da Sorte só surge depois da Aprimorada, e uma arma leva no máximo dois encantamentos.
- **Escolher muda o item.** Brutal no Revólver leva o dano de 3d6 a 4d6, sobe a raridade um passo e troca moldura, etiqueta e contagem. O que mudou brilha por meio segundo.
- **Tirar desfaz só a parte dela.** Se o jogador editou o dano depois, a edição fica.
- **Melhoria própria continua livre.** Enter aceita o nome escrito, sem mexer nos números.
- **O custo só é avisado.** A ficha mostra quanto o livro cobra pela evolução e não desconta o dinheiro.

![Brutal aplicada](esbocos/rodada-4/05-melhoria-aplicada.jpg)

## 4. Outras telas

[Tablet](esbocos/rodada-4/09-tablet.jpg), [celular](esbocos/rodada-4/10-celular.jpg), [item no celular](esbocos/rodada-4/11-celular-item.jpg), [melhorias no celular](esbocos/rodada-4/12-celular-melhorias.jpg) e [moedas saindo do saco](esbocos/rodada-4/13-moedas-saindo.jpg).

No tablet e no celular a etiqueta desce para baixo da imagem. Ali os dados preenchem o lado da imagem, e a descrição às vezes só começa embaixo.

## 5. Para você decidir

1. **Cruel e Letal estão trocadas no livro.** A tabela diz Cruel +0.5 no crítico e Letal +2 na margem; as descrições dizem o contrário. O protótipo segue as descrições. Com Absoluta e Da Sorte acontece o mesmo.
2. **Item Lendário não sobe mais.** O protótipo aceita a melhoria e mantém a raridade.

## 6. O que foi testado

94 verificações automáticas passaram: arrastar com mouse, dedo e teclado, dinheiro, busca, raridade, imagem, estados, vestir, edição, exclusão e melhorias. O contorno do texto foi medido nos 16 itens com gravura, foto em pé e foto deitada, em três larguras: 144 casos, nada vaza, e o maior vazio ao lado da imagem tem duas linhas.

**Não testei:** celular de verdade (o toque foi simulado) e leitor de tela.

**Sem gravura, com ícone:** Cajado, Katana, Arco Curto, Shuriken, Arma Improvisada, Bomba e Pedra Magno.

## 7. Fases

| Fase | Entrega | Precisa de você |
|---|---|---|
| **1. A bolsa** | O protótipo ligado aos dados da ficha, com os itens das fichas atuais e as correções de peso, Defesa e nome | Aprovar este desenho |
| **2. Melhorar** | Sugestões de melhoria salvas na ficha e somadas em Combate e Perícias | Cruel e Letal |
| **3. Usar** | Recargas e munição ligadas ao ataque | Nada |
| **4. Depois** | Sacos e carga da Besta; entregar item a outra ficha | Se interessa |

O protótipo serve de modelo e não entra pronto: falta salvar, desfazer, levar os bônus às outras abas e abrir as fichas antigas.

Créditos: ícones do Game Icons (CC BY 3.0, pedem crédito), gravuras em domínio público e couro CC0. A lista está em `actual-development/prototipos/inventario/bolsa/LICENCA.txt` e `gravuras/LICENCA.txt`.

## Implementado na ficha (30/12/2026)

O protótipo aprovado virou a aba Inventário da ficha. O que mudou em relação a ele:

- Tudo é salvo, inclusive a ordem dos itens e dos quadros, e as fichas antigas abrem com os mesmos itens.
- Quadros mudam de lugar pela alça, como na aba Combate. Linhas de item não têm ícone: segurar em qualquer parte já move.
- A Fonte é um caderno com a textura da Deusa que ela segue; sem Deusa, uma capa neutra.
- As moedas caem por trás da boca do saco e somem ali, sem passar pelas partes vazadas do desenho.

Onde a tabela e a descrição do livro discordam (Cruel, Letal, Absoluta e Da Sorte), a ficha segue a descrição. Recargas ligadas ao ataque e melhorias somadas sozinhas em Combate e Perícias ficam para a fase seguinte.
