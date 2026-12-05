# Tecnologia × lei

O que o software do Prumo garante sozinho, como isso se prova e o que continua dependendo da lei e de pessoas.
**Os países A, B e C e todas as regras da demo são FICTÍCIOS**, como o D-6 pede. Nada aqui é orientação jurídica.

## A divisão de trabalho
- **A IA suspeita e explica.** Ela aponta que a vida pode ter mudado e explica o ensaio em linguagem simples. Nunca decide, nunca recomenda.
- **O motor calcula.** É uma função pura, `ensaiar(família, plano, regras, data)`, sem rede, relógio ou sorteio. Um teste de arquitetura garante isso.
- **O humano decide.** O assessor confirma o evento de vida. A regra nova só vale depois de aprovada. As regras geram o parecer de cada país (pedir o documento que falta ou aprovar); o analista confere e assina, e Operações executa.
- **Funções separadas.** Quem pede a abertura não confirma o óbito; quem decide não pede, não confirma e não executa. O caso recusa a abertura que misture os papéis. Na Rivera, as pessoas de confiança são de fora do plano: quem herda não confirma o próprio inventário.

## O que a tecnologia garante, e como se prova
Cada linha é uma invariante de [`dominio.md`](dominio.md), testada a cada envio pelo CI. Uma propriedade roda centenas ou milhares de casos gerados ao acaso. Se um falhar, o fast-check mostra o menor contraexemplo.

| Garantia | Como se prova | O que a tecnologia não substitui |
|---|---|---|
| **O que se executa é o que se ensaiou** (inv. 6). A distribuição e as taxas usam as versões de regra registradas na abertura, inclusive quando uma regra aprovada depois tem vigência retroativa. | [Casos gerados](../src/provas/provas.test.ts) e [teste de regressão](../src/dominio/cartorio/decisao.test.ts) com uma mudança retroativa no prazo e na taxa de resgate. | Cabe ao jurista decidir que regra vale para um óbito real. A política da demo mantém as versões registradas na abertura. |
| **Uma execução por caso** (inv. 4): com a execução pedida mais de uma vez e confirmações, contestações, revogações e pareceres em qualquer ordem, só um pedido passa. | 1000 casos gerados, mais 1000 da Rivera. | O teste aplica os comandos em série, na ordem em que chegam ao registro do caso, como a demo faz num navegador só. Com vários servidores gravando ao mesmo tempo, o banco precisa de controle de concorrência (versão do caso a cada gravação). Isso fica para a versão real. |
| **Nenhuma transferência fora das regras** (inv. 13): nada sai antes da certidão, da biometria, das confirmações, do prazo de contestação e do parecer de cada país. Cada centavo vai para quem o plano ou a regra indica, com o custo da regra do país do bem. | 1000 casos gerados. O oráculo lê as regras direto do JSON, sem passar pelo motor. Testes de dente: transferência a quem não herda, um centavo trocado, custo errado e execução antes do prazo são todos pegos. | A transferência de verdade depende de alvará, escritura ou ordem da instituição. Na demo, ela é simulada. |
| Alguém de fora contesta por parentesco, pelo edital público: nada é pago até o analista decidir e, se ele aceita, o inventário termina sem pagamento. | 1000 casos gerados ([`propriedades.test.ts`](../src/dominio/cartorio/propriedades.test.ts)), mais teste da página do edital ([`edital.test.ts`](../src/ui/edital.test.ts)). | A autoridade competente resolve a disputa. No inventário judicial brasileiro, interessados incertos são citados por edital e quem se considera preterido pode pedir admissão antes da partilha. O alcance da retenção depende do caso. O bloqueio integral é uma política da demo. [CPC, arts. 626 e 628](https://planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13105compilada.htm) |
| A mesma pessoa confirmando duas vezes conta uma (inv. 3). | 300 casos. | A identidade de quem confirma (biometria, certificado digital) é simulada. |
| O prazo de contestação só abre com a certidão conferida no registro oficial do país do titular (inv. 18). A certidão falsa é recusada e fica no registro. | 300 casos com certidão verdadeira, falsa, de outra pessoa, de outro país e com código trocado, em qualquer ordem ([`propriedades.test.ts`](../src/dominio/cartorio/propriedades.test.ts)). | O registro civil é simulado. A conferência real seria o QR code da certidão digital, com assinatura ICP-Brasil, conferido no site do registro civil que a emitiu (CRC Nacional), mais a situação "titular falecido" do CPF, consulta pública na Receita. Consultar por sistema exige convênio: banco não acessa o SIRC. |
| O plano não muda depois de iniciada a análise (inv. 5). | 300 casos. | Se a mudança foi válida em vida é questão do caso concreto. |
| Todo parecer e todo alerta citam uma regra que existe, na versão vigente (inv. 7). | 200 a 300 casos. | Se a regra está certa: ver "Regras" abaixo. |
| Nenhum texto recomenda investimento (inv. 8). | Checagem estática em todo o código, mais teste da Lina. | Revisão humana dos textos antes de produção. |
| Adulterar um registro de auditoria quebra a cadeia (inv. 9). | 300 casos; SHA-256 com âncora fora da trilha. | Guarda da âncora em lugar independente (cartório, carimbo de tempo). |
| País novo entra como dado, sem mudar código (inv. 11). | Teste com o país C só em JSON. | Alguém precisa escrever e aprovar a regra do país novo. |
| Todo herdeiro recebe exatamente um aviso por caso (inv. 12). A mensagem fica pronta para o WhatsApp, e o herdeiro menor recebe pelo tutor do plano. | 200 casos, mais teste da mensagem ([`formatoAviso.test.ts`](../src/ui/formatoAviso.test.ts)). | Achar e contatar o herdeiro de verdade. Na demo, o botão abre o WhatsApp de quem usa com o texto pronto (`wa.me`), e a pessoa escolhe o contato. O WhatsApp oficial da corretora (Cloud API) exige a verificação da empresa pela Meta, que leva dias. |
| Sem provar quem é, o herdeiro não vê valor na página nem na ajuda (inv. 17). Provar não muda etapa nem prazo, mas **ninguém recebe sem provar quem é**: o pagamento espera todos os herdeiros. Depois de provar, cada um escolhe na própria página como receber. | 300 casos com a prova em qualquer ordem ([`propriedades.test.ts`](../src/dominio/cartorio/propriedades.test.ts)), mais teste da página e da ajuda. | Documento e biometria são simulados. A prova do menor é feita por quem o representa, e o motor ainda não confere que é o tutor. Uma versão real usaria certificado digital ou a identidade do governo. |

A aba **Testes** da demo roda as três primeiras garantias no navegador de quem avalia: 1000 inventários novos a cada clique, com semente para reproduzir. Na tela, cada garantia aparece como o que nunca pode acontecer ("Pagar diferente do simulado", "Pagar duas vezes", "Pagar fora das regras").

## Três perguntas diferentes (o guia do D-6)
| Pergunta | Quem responde no Prumo | O que a tecnologia não resolve |
|---|---|---|
| **O documento é verdadeiro?** | A certidão é conferida no registro civil do país do titular (simulado); a falsa é recusada e fica no registro. A identidade do herdeiro é a prova simulada de documento e biometria. | Fraude sofisticada e documento de outro país sem convênio. |
| **A regra vale para este caso?** | A regra é um dado com versão e data de vigência; o parecer cita a regra e a versão do dia do óbito. | Se a regra está certa, ou qual lei vale num conflito entre países: isso é do jurista. |
| **A operação está autorizada?** | Papéis separados (quem pede, quem confirma, quem decide e quem paga), 2 de 3 confirmações, prazo de contestação, parecer de cada país e prova de quem recebe. | Disputa de herança: o Prumo segura o pagamento e registra; quem é herdeiro, a Justiça decide. |

Uma assinatura digital prova quem assinou, não quem tem direito à herança.

## Regras dos países A e B, lado a lado (FICTÍCIAS, lidas de `src/dados/regras/`)
| | País A | País B |
|---|---|---|
| Para o inventário seguir | Certidão conferida no registro civil de A, biometria de quem pediu e **2 de 3** pessoas de confiança (A-6) | Certidão conferida no registro civil de B, biometria de quem pediu e **3 de 3** pessoas de confiança (B-6) |
| Prazo para contestar | 30 dias (A-6) | 60 dias (B-6) |
| Documento que a regra exige | Escritura pública da união, se o companheiro herda sem ela (A-5) | Procuração para representante local, se quem mora em B recebe bem de fora sem representante (B-3) |
| Destino sem plano | Metade ao cônjuge ou companheiro, metade aos filhos (A-1) | Um quarto ao cônjuge ou companheiro, o resto aos filhos (B-1) |
| Receber em dinheiro (penalidade) | Previdência: 3% (A-7). Investimentos: 1% (A-8). Imóvel: só se transfere | Previdência e investimentos: 2% (B-7) |
| Outros custos | Inventário: 6% a 10% (A-2) | Inventário: 4% a 7% (B-4); imposto de entrada: 2% a 3% (B-2) |
| Parecer | Gerado pelas regras, conferido e assinado pelo analista | Igual |

## Quem pode o quê (matriz de papéis)
A autorização é conferida no motor, a cada comando; num produto real, a mesma checagem roda no servidor. Cada "não" tem teste.
| Papel | Pode | Não pode |
|---|---|---|
| Titular, em vida | Criar versões do plano (beneficiários, percentuais, instruções, tutores, pessoas de confiança); revogar o inventário aberto por engano | Mudar o plano com o inventário aberto; participar do próprio inventário |
| Quem pede a abertura (família) | Abrir, enviar a certidão e os documentos, fazer a biometria | Confirmar o óbito |
| Pessoa de confiança | Confirmar o óbito, uma vez (contar uma só) | Herdar pelo plano; confirmar sem ter sido indicada |
| Herdeiro avisado | Provar quem é, ver a própria parte, escolher como receber, contestar no prazo | Ver a parte dos outros; receber sem provar quem é |
| Pessoa de fora (edital) | Pedir a parte dela, contestando por parentesco | Contestar por parentesco se já é herdeira |
| Analista | Pedir documento, decidir contestação, assinar o parecer de cada país, revogar | Enviar documento, contestar, aprovar sem o documento da regra, pagar |
| Operações | Pagar, uma vez, depois de todos os pareceres e de todos os herdeiros provarem quem são | Decidir ou pagar duas vezes |

Testes: [`caso.test.ts`](../src/dominio/cartorio/caso.test.ts), [`propriedades.test.ts`](../src/dominio/cartorio/propriedades.test.ts) (papéis separados, 300 casos), [`decisao.test.ts`](../src/dominio/cartorio/decisao.test.ts) e o oráculo da invariante 13 ([`provas.test.ts`](../src/provas/provas.test.ts), 1000 casos).

## Regras: inventadas, mas com inspiração real
O teste confere o plano **contra** a regra, e não a regra em si. As regras de A e B são fictícias, como o D-6 exige. Cada uma diz na tela **de onde vem** (campo `inspiracao` do JSON): a lei brasileira que a inspirou ou, quando não há nenhuma, a exigência do desafio. As confirmações 2 de 3, o prazo para contestar e as penalidades de resgate vêm do D-6 e não têm paralelo na lei. Algumas inspirações, que o time conferiu:
- **Previdência com beneficiário designado sai antes e fora do inventário** (regra A-3). Inspiração: o STF, no Tema 1.214 (2024), afastou o ITCMD sobre VGBL e PGBL pagos ao beneficiário, porque não são herança; a LC 227/2026 (art. 150, III) repetiu isso.
- **Imposto de entrada** (regras B-2 e C-2). Inspiração: a LC 227/2026 passou a regular o ITCMD sobre herança de bens e trusts no exterior, o que o STF exigia desde o Tema 825.
- **Cada país cuida dos seus bens** (prazo e custo saem do país do bem). Inspiração: só a Justiça brasileira partilha bens situados no Brasil (CPC, art. 23, II).
- **Herdeiro menor exige tutor e atrasa a partilha** (regra A-4). Inspiração: a Resolução CNJ 571/2024, que inseriu os arts. 12-A e 12-B na Res. 35/2007 e permite inventário em cartório com menor ou incapaz: o quinhão é pago em parte ideal de cada bem, com manifestação favorável do Ministério Público; sem ela, o caso vai ao juiz. Conferido em 02/12/2026, por fonte secundária ([Colégio Notarial](https://www.notariado.org.br/resolucao-571-24-cnj-inventario-extrajudicial-envolvendo-menores-e-incapazes/)).
- **Custos do inventário pagos antes do fim** (contexto do problema). A Res. CNJ 571/2024 (art. 11-A da Res. 35) permite ao inventariante vender bem por escritura, sem autorização judicial, para pagar ITCMD, honorários e custas, com garantia e pagamento em até 1 ano ([Migalhas](https://www.migalhas.com.br/coluna/migalhas-notariais-e-registrais/461586/)). A Res. CNJ 695/2026, de 26/08/2026, mudou o art. 15 da Res. 35: a escritura de inventário não depende mais de prova do ITCMD pago; o tabelião avisa o fisco em 5 dias, e o registro de imóveis ainda confere o pagamento ([LegisWeb](https://www.legisweb.com.br/legislacao/?id=500110), [IBDFAM](https://ibdfam.org.br/artigos/2661/)). Conferido em 02/12/2026, por fonte secundária: o site do CNJ não abriu.
- **Suitability** (sensores, fatia 8): a Resolução CVM 30 obriga a verificar a adequação do investimento ao perfil do cliente, e o art. 9º, II, pede a revisão do perfil em no máximo 24 meses. O Prumo lê essa atualização como sinal de que a vida pode ter mudado, e não como recomendação.
- **Separação** (aviso na aba Mudanças). Inspiração: pela lei, o divorciado não herda (Código Civil, art. 1.830), mas um testamento que o beneficia é ponto de divergência entre especialistas ([IBDFAM](https://ibdfam.org.br/noticias/8016/)). O Prumo só mostra o que o plano ainda diz. Conferido em 02/12/2026 (Planalto).

**O que o motor não modela.** A partilha sem plano é uma fração fixa para o cônjuge. A lei brasileira também olha o regime de bens (meação), e quem tem filhos, pais ou cônjuge só escolhe livremente o destino de metade do patrimônio: a outra metade é dos herdeiros obrigatórios (Código Civil, arts. 1.789 e 1.846). O Prumo aceita qualquer divisão no plano. Uma versão real precisaria de um tipo de efeito novo no motor para avisar quando o plano passa dessa metade.

Numa versão real, cada regra cita a fonte (lei, artigo, data) e passa por revisão de advogado antes de entrar. É o mesmo fluxo da lei nova: a regra é proposta, validada, aprovada por um humano e só então vale.

## O que a demo simula
- O óbito, o registro civil que confere a certidão, a biometria e as confirmações. O aviso é de verdade até o WhatsApp de quem usa: o botão abre o texto pronto, sem envio automático.
- A execução da saída (manter o investimento ou receber em dinheiro). Nenhum dinheiro se move.
- O custo de receber em dinheiro é um percentual fictício. O motor **não** calcula imposto real (ITCMD, IR): os custos são faixas fictícias.
- Integrações citadas como futuro e não implementadas: consulta por sistema ao registro civil (convênio), CENSEC (testamentos), Open Finance e assinatura digital.

## Como testar a aplicação num piloto

Começar com um assessor parceiro, uma jurisdição revisada por um profissional habilitado e um tipo de posição financeira. O primeiro piloto roda em paralelo ao processo já usado pela instituição, sem movimentar ativos pelo Prumo.

1. **Revisão em vida.** O assessor registra uma mudança comunicada pela família e confirma sua origem. O Prumo mostra que parte do plano seria afetada, guarda a versão e indica o próximo documento ou decisão. O profissional define quais regras podem entrar no piloto e assina a sua revisão.
2. **Abertura e análise.** A equipe autorizada confere a origem da certidão, a identificação e a documentação sucessória pelo canal que já utiliza. O Prumo guarda a referência das evidências, a versão do ensaio, o responsável e o motivo de cada decisão. Possível herdeiro omitido, testamento identificado ou bem fora do cadastro abrem uma pendência para análise competente.
3. **Conferência antes da execução.** O parceiro compara os beneficiários, as posições e as pendências do Prumo com o documento hábil e com a própria operação. Por exemplo, uma escritura pública de inventário e partilha, quando cabível, é título apto à transferência. Antes de integrar execução, seriam necessários acesso por papel no servidor, guarda restrita de documentos, aprovação registrada, operação que resista a reenvios sem duplicar a saída e conciliação da confirmação com o custodiante. [Resolução CNJ nº 35, art. 3º](https://atos.cnj.jus.br/atos/detalhar/1501)

O piloto mede o tempo de triagem, quais pendências foram encontradas antes da execução e quais divergências ficaram para revisão. A contribuição que já aparece na demo é reunir a revisão em vida, a regra versionada e a evidência da decisão no mesmo caso.

## Dados pessoais
A demo não guarda dado pessoal real. A família Rivera e as famílias das provas são inventadas, e o que se cria fica só no navegador de quem usa, com um botão para reiniciar. Uma versão real trataria dados de saúde e de família de pessoas vivas e mortas, e precisaria de base legal na LGPD (Lei 13.709/2018), consentimento do titular para o ensaio e sigilo do caso entre os papéis.
