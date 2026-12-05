# Validação com pessoas

Até 04 de dezembro de 2026, reunimos nove contribuições à pesquisa exploratória. Foram uma entrevista com um estudante de Direito, seis respostas ao formulário e dois retornos espontâneos à divulgação online. Cinco respostas constavam na planilha e a equipe recuperou a sexta diretamente no Forms. Entre as cinco da planilha, três pessoas já haviam passado por inventário na família e duas declararam trabalhar com herança.

O formulário incluiu participação do Brasil e do Paraguai. Uma das contribuições online trouxe a perspectiva do Chile. O país da outra pessoa ficou sem identificação. A interface da demo está em português e as jurisdições são fictícias. Um piloto em outra jurisdição exigiria adaptar o idioma e revisar as regras com profissionais locais.

## O que ouvimos

| Achado | Como se relaciona com o Prumo |
|---|---|
| **2 das 4 pessoas** que descreveram dificuldades nas cinco respostas da planilha citaram discordâncias ou disputas entre herdeiros. Burocracia e administração de bens até a partilha também apareceram. A sexta resposta trouxe famílias que receberam cobranças após o óbito mesmo sem receber bens. | O cartório dá visibilidade ao que falta e registra o que precisa de decisão antes de pagar. Cobranças de dívidas do falecido e inventário negativo ficam fora da demo. [Parecer e próximos passos](../prints/fatia-5-parecer-e-saida-desktop.webp) |
| **Cinco das seis respostas viram valor na ideia (quatro afirmaram utilidade e uma viu potencial com ressalvas).** A organização e a informação aos herdeiros apareceram como usos. Entre as ressalvas, surgiram diferenças entre casos, como testamentos e antecipação de legítima, e o risco de criar expectativa de direito sem confirmação. | O edital permite que alguém fora do plano apresente um pedido. O pagamento fica bloqueado até a decisão do analista. A apuração de filiação, a busca de testamentos e a descoberta de bens ocultos ficam fora da demo. [Contestação na tela](../prints/disputa-contestacao-desktop.webp) · [Teste do bloqueio](../../src/dominio/cartorio/caso.test.ts) |
| **2 das 5 respostas da planilha** descreveram um planejamento que deixou de servir. Os motivos apontados foram mudanças de regras ao longo do tempo e conflitos após a abertura. | O ensaio ajuda a revisar o plano em vida. Uma vez aberto o inventário, o motor guarda a versão das regras usada na abertura. [Revisão de regra na tela](../prints/lei-antes-depois-desktop.webp) · [Teste da versão usada no pagamento](../../src/dominio/cartorio/decisao.test.ts) |
| **Os 2 retornos da divulgação online** apontaram a consulta a um advogado como caminho. Uma pessoa relatou que, com vários herdeiros, a família precisou repetir uma etapa do inventário. Também questionou a disposição de planejar cedo e viu espaço para orientação simples. | A carteira ajuda a assessora a encontrar a pendência numa conversa que já teria com a família. No inventário, o analista vê qual documento falta, a regra usada e o registro das decisões. O piloto pode medir se isso poupa tempo na triagem. [Carteira](../prints/fatia-7-carteira-desktop.webp) · [Proposta de piloto](../tecnologia-x-lei.md#como-testar-a-aplicação-num-piloto) |

## O que mudou no produto

A entrevista exploratória trouxe o cenário de alguém que aparece no inventário alegando direito à herança. Incorporamos a contestação por parentesco e o aviso para revisar o plano após uma separação. Na demo, Renato faz o pedido pelo edital. Enquanto o pedido aguarda análise, o pagamento fica bloqueado. Quando uma contestação por parentesco é aceita, a execução simulada é encerrada sem pagamento.

## Limites da evidência

A amostra foi pequena e por adesão, um primeiro passo. As respostas e os comentários revelam experiências e percepções. A conclusão autônoma de tarefas, a frequência dos problemas, a adoção por assessores e os ganhos de tempo ou custo ainda precisam ser medidos. Uma tarefa proposta é pedir a alguém que envie a contestação pelo edital fictício e explique o que o envio significa para o direito alegado e para o pagamento.

As pessoas, os documentos e as regras usados na demonstração são fictícios. A proposta de piloto começa pela revisão de planos e pela conferência do fluxo em paralelo à operação de um parceiro. [Tecnologia e lei](../tecnologia-x-lei.md#como-testar-a-aplicação-num-piloto)
