# Modelo de domínio

O glossário registra os termos usados nas telas, nas regras e no código. A [especificação](spec.md) descreve o escopo. Todos os dados de exemplo são FICTÍCIOS.

## Glossário
| Termo | Significado |
|---|---|
| **Titular** | A pessoa dona do patrimônio, cliente do assessor |
| **Família** | O titular e as pessoas ligadas a ele por **vínculos** |
| **Vínculo** | cônjuge · companheiro (`comEscritura: boolean`) · filho · neto · outro |
| **Bem** | Algo que o titular tem: previdência, conta, investimento, imóvel. Tem país e, às vezes, um beneficiário designado (previdência) |
| **Plano** | O que o titular quer: beneficiários com %, instruções, tutores em ordem. É **versionado** |
| **Sem plano** | A família ainda não tem plano. O ensaio usa a **regra padrão** da jurisdição |
| **Jurisdição** | País fictício A, B ou C, com as suas **regras** |
| **Regra** | Um dado, não código: id (ex.: `B-3`), versão, texto, condição e efeito (registro que confere a certidão, documentos, confirmações, prazo de contestação, prazo de recebimento por tipo de bem, exige representante local, reconhece união sem escritura, custo de receber em dinheiro) |
| **Proposta de regra** | As regras sugeridas (pela LLM ou a proposta de exemplo, gravada) a partir do texto de uma lei. Estados: `pendente → aprovada | recusada`, uma vez só. Só a regra de uma proposta aprovada entra no motor |
| **Ensaio** | O resultado de aplicar as regras a (família, plano em uma versão, data-base). Lista **recebimentos** e **alertas** |
| **Recebimento** | Por herdeiro: o que recebe, **quando** (faixa), custo (faixa), documentos que faltam, regra citada |
| **Parcela** | A parte de um bem que chega a um herdeiro: fração, valor, prazo e custo em faixa, regras citadas. Um recebimento soma as parcelas |
| **Faixa** | Intervalo `{ min, max }` de prazo (meses) ou de custo. O ensaio nunca promete número exato |
| **Efeito** | O que uma regra faz, num vocabulário fixo que o motor interpreta: `partilha-padrao`, `prazo-de-recebimento`, `exige-representante-local`, `imposto-de-entrada`, `uniao-sem-escritura`, `menor-exige-tutor`, `verificacao-do-obito` (registro oficial que confere a certidão, documentos a mais, confirmações e prazo de contestação do caso). Vale no país do titular, do bem ou de residência do herdeiro, conforme o efeito. Um país novo combina esses efeitos em JSON (invariante 11) |
| **Alerta** | Um problema achado pelo ensaio ou por uma checagem: tipo, gravidade, regra citada, explicação |
| **Checagem "e se"** | Uma propriedade testada sobre futuros de morte simultânea (tutor único, herdeiro no exterior, união, parte sem destino). Só aparece quando quebra |
| **Sinal** | Algo que pode indicar mudança de vida. As fontes previstas são suitability, reunião, cliente, lei e base de óbitos |
| **Suspeita** | Um evento de vida **possível**, extraído de um sinal, com o trecho de origem. Nunca altera nada sozinha |
| **Evento de vida** | Uma suspeita **confirmada pelo assessor**. Dispara um novo ensaio. Gera "último evento confirmado em [data]" |
| **Carteira** | As famílias de um assessor, cada uma com o estado do plano: `sem-plano` · `ok-até-último-evento` · `pode-estar-velho` · `quebrado` |
| **Cadastro de família** | O rascunho que o assessor preenche (titular, pessoas com o vínculo, bens). `cadastrarFamilia` o aceita como **Família** ou o recusa com **recusas**, cada uma com o campo e o motivo |
| **Rascunho lido de um texto** | O que a IA leu no texto do assessor, conferido pelo motor (`conferirRascunho`): só entra o que está copiado no texto. Traz lacunas, os campos **a conferir** e o que ficou **de fora** (vontade do titular, outro assunto, acima do limite). Preenche o formulário do cadastro; nunca vira Família sozinho |
| **Pedido de ajuda** | A pergunta entendida, só por ids: **tema**, pessoa, regra e **recado** (`conselho`, `acao` ou `fora`, o que a ajuda não responde nem faz). Quem responde é o motor (`responder`), com o contexto recortado pelo papel (`contextoDaAjuda`) |
| **Caso sucessório** | A execução no cartório depois do óbito (simulado) |
| **Registro civil** | O registro oficial de óbitos do país do titular (a `fonte` da regra de verificação). O cartório o consulta pela porta `RegistroCivil`, pelo código da certidão; na demo, um registro simulado, sem rede, com dados FICTÍCIOS |
| **Certidão conferida** | A certidão de óbito que o registro civil do país do titular devolveu: o código existe, é do país do titular e é do titular (nome e nascimento). A que não passa é **recusada** e fica no registro |
| **Confirmador** | Uma das pessoas de confiança do plano, que confirma o óbito. As pessoas de confiança fazem parte do plano e **mudam por versão** (o titular, em vida, troca quem quiser, com histórico); o caso usa as da versão em que abriu, e com o inventário aberto não se troca mais (inv. 5). **A mesma pessoa conta 1**; quem pediu a abertura não confirma. Na Rivera, são de fora do plano (Marta, amiga; Jorge, contador; Paulo, sócio), porque quem herda não confirma o próprio inventário |
| **Aviso** | A mensagem ao herdeiro que o ensaio alcança, uma por caso (invariante 12), pelo canal `whatsapp` ou `e-mail`. Leva o link da página do herdeiro e o do edital. O herdeiro menor (regra de tutor do país do titular) recebe pelo primeiro tutor do plano |
| **Contestação** | Uma objeção feita dentro do prazo da regra. Suspende o caso. Fundamento **parentesco**: quem não está entre os herdeiros diz ter parte na herança |
| **Edital** | Página pública que mostra de quem é o inventário, quando abriu e até quando recebe pedidos. O caso aparece quando a verificação conclui e expõe apenas esses dados. Quem ficou de fora faz o pedido sem conta. Filho, filha, cônjuge ou companheiro podem contestar por parentesco |
| **Parecer** | A decisão por jurisdição: `aprova | nega | pede-documentos`, com a justificativa citando regra e versão |
| **Saída** | manter o investimento (`portabilidade` no código: a parte continua aplicada, no nome do herdeiro, sem custo) ou receber em dinheiro (`resgate` no código: o investimento é vendido, com custo fictício calculado pela regra `penalidade-de-resgate` do país do bem) |
| **Registro de auditoria** | caso (código), ator (pseudônimo), papel, ação, instante, estado anterior, estado novo, regras com versão, hash anterior, hash |

## Contextos (bounded contexts)
1. **Cadastro** (Família, Bem, Plano e versões)
2. **Regras** (Jurisdição, Regra, Proposta de regra)
3. **Ensaio** (Ensaio, Recebimento, Alerta, Checagens)
4. **Sinais** (Sinal, Suspeita, Evento de vida)
5. **Carteira** (estado de cada família)
6. **Cartório** (Caso sucessório, Certidão conferida, Confirmação, Contestação, Parecer, Saída)
7. **Auditoria** (cadeia de registros)
8. **Explicação** (Lina: transforma o resultado em texto e responde à ajuda, sem recomendar)

O Ensaio calcula a distribuição. O Cartório usa a mesma operação no pagamento, com o plano e as versões de regra registradas na abertura. A propriedade "ensaio = execução" verifica a equivalência.

## Estados do caso sucessório
```
aberto → em-verificação → em-contestação → em-decisão → executado
                ↘ pendente (faltam documentos ou o analista em B)   ↘ negado
qualquer estado antes de "executado" ou "negado" → revogado (só se o titular estiver vivo; óbito simulado e contestado)
```
Papéis separados: **quem solicita ≠ quem confirma ≠ quem decide (analista) ≠ quem executa (Operações).**

Precisões (fatia 4, `src/dominio/cartorio/`):
- **A regra manda:** o registro que confere a certidão, os documentos a mais, quantas confirmações e o prazo de contestação vêm da regra `verificacao-do-obito` do país do titular (A-6: registro civil do país A, 2 de 3 e 30 dias; B-6: registro civil do país B, 3 de 3 e 60 dias), não do código.
- **Certidão conferida** (fatia 15): quem envia manda o código; a tela consulta o registro civil (porta `RegistroCivil`) e manda o que ele devolveu no comando `conferir-certidao`. O motor continua puro e só confere: o registro existe e tem o mesmo código, é do país do titular e é do titular (nome e nascimento). Se passa, `CertidaoConferida`; se não, `CertidaoRecusada` com o motivo, **sem mudar a etapa** (a tentativa de fraude também é fato e vai para a auditoria). O analista não envia certidão. Sem certidão conferida, a verificação não conclui (invariante 18).
- **Mudar o plano** com o caso aberto é recusado pela própria transição (`versionar-plano`).
- **aberto → em-verificação** na primeira prova (certidão conferida, documento, biometria de quem pediu ou confirmação). Com tudo o que a regra pede, a verificação conclui e abre o prazo (`em-contestação`, até a data + N dias, inclusive).
- **pendente:** o analista pediu um documento; volta para em-verificação quando ele chega.
- **Contestação** suspende sem mudar de estado: o prazo não se encerra enquanto houver uma aberta. Procedente → revogado; improcedente → o prazo segue. **Por parentesco** (só de quem não é herdeiro), procedente → **negado**: nada se paga e o plano segue travado, porque o óbito não foi desmentido e o cartório não decide filiação.
- **A análise começa na abertura:** do caso aberto até a revogação, o plano fica travado (`planoTravado`), e o caso guarda a versão em que abriu.
- Os **herdeiros avisados** são os que o ensaio alcança (com ou sem plano), inclusive quem tem bem com beneficiário designado.
- **Quem confirma** está entre as pessoas de confiança indicadas e não pediu a abertura; **quem decide** (analista) não pediu nem confirma; só o titular vivo ou o analista revogam.

Precisões (fatia 5, `src/dominio/cartorio/decisao.ts` e `src/dominio/auditoria/`):
- **Jurisdições do caso:** o país do titular e os países de toda regra que o ensaio da abertura citou (na família Rivera, A e B). Cada uma precisa de parecer.
- **Regras da abertura:** o caso guarda as versões disponíveis na abertura, inclusive as taxas de resgate. Uma lei aprovada depois vale para novos ensaios e inventários. O caso em andamento continua com as versões que registrou. O parecer cita o subconjunto de regras que o ensaio aplicou, incluindo a verificação do óbito.
- **Parecer:** só o analista, só em decisão. Cita só **regras aplicadas pelo caso, do próprio país, vigentes na data da abertura** (a sucessão segue a lei do tempo do óbito, e o ensaio e a execução calculam nessa data). Vale o último parecer de cada país. `pede-documentos` mantém o caso em decisão e acrescenta o pedido; o documento pode chegar em decisão, e só então **aquele** país aprova (o pedido de um país não segura o outro). `nega` encerra o caso como **negado** (o plano segue travado). País aprovado não recebe outro parecer.
- **Saída:** só Operações executa, depois de parecer que aprova em todas as jurisdições e de todos os herdeiros provarem quem são, sobre o **plano em que o caso abriu**. Cada herdeiro escolhe a saída da própria parte. A execução chama `ensaiar(família, plano, regras, data da abertura)`; cada parcela vai por **manter o investimento** (sem custo) ou **receber em dinheiro**, este só se uma regra `penalidade-de-resgate` do país do bem cobre o tipo do bem. A conta é em centavos inteiros: custo = arredondamento de posição × percentual; líquido = posição − custo.
- Quando o caso está **executado**, os herdeiros já se identificaram e podem consultar a própria parte. Repetir a identificação preserva o estado e a trilha. **Negado** e **revogado** também encerram o caso.
- **Ensaio por bem:** cada bem é repartido em centavos exatos (piso de cada parte; os centavos que sobram vão às maiores frações perdidas), então as posições de um bem somam o valor dele sem sobra.
- **Registro de auditoria:** um por evento. Guarda código do caso e pseudônimo do ator (hash com o **segredo do cartório**, que fica fora do registro), papel, ação, data, estado antes e depois, regras como `id@versão` e o **hash do conteúdo** do evento (com valores e motivos, também com o segredo); nunca nome, documento ou motivo escrito. Cada registro guarda o hash do anterior (o primeiro, a gênese de zeros).
- **Âncora:** quantos registros havia e o hash do último, guardados fora da trilha a cada registro legítimo. Com ela, `verificar` acusa também o fim apagado e a cadeia refeita inteira. `conferirEventos` acusa evento guardado que não bate com o hash de conteúdo do registro.
- **Concorrência real** (dois executores ao mesmo tempo): o motor é puro e garante "no máximo uma execução" em qualquer sequência de comandos; a gravação concorrente é trava do adaptador de persistência (gravar só se o caso não mudou desde a leitura). Na demonstração há um só navegador, e a trava não é necessária.

Precisões (fatia 8, `src/dominio/sinais/`):
- **Fontes:** a anotação da reunião (lida pela porta `ExtratorDeSuspeitas`: LLM no servidor ou leitura de reserva, sem rede) o bloco "família e vida" do suitability, com 4 perguntas fechadas (mudança de país, união ou separação, nascimento, óbito), lido sem LLM, e a **base de óbitos** (porta `BaseDeObitos`: recebe as pessoas da família e devolve quem consta como falecido e quando; na demo é simulada, sem rede; no Brasil seria a situação do CPF na Receita ou um serviço de alerta de óbito). O sinal da base passa pelo mesmo `receberSinal` e vira suspeita de óbito; o óbito do titular é recusado (é o cartório).
- **O motor confere cada sugestão** antes de ela virar suspeita: o trecho precisa estar no texto recebido, a pessoa precisa ser da família, a mudança precisa de um país com regras e diferente de onde a pessoa já mora, e não pode repetir uma suspeita aberta ou confirmada. A sugestão recusada não deixa rastro.
- **Suspeita:** `aberta → confirmada | descartada`, uma vez só. Descartar não apaga: o histórico só cresce.
- **Fatos da família = cadastro + eventos confirmados** (`aplicarEventosAosFatos`). A mudança de país muda a residência. O **óbito confirmado** tira a pessoa da família, dos tutores, dos representantes e das designações, e a parte dela no plano segue a partilha sem plano do país do titular (a mesma conta de `retirarPessoa`, que as checagens "e se" também usam); sem ninguém para receber a parte, o óbito não é aplicado e a tela diz o motivo. União, separação e nascimento ficam registrados, e a ficha muda pela mão do assessor, porque pedem dados que a anotação não traz.
- **O plano não muda com o evento:** as correções já feitas são refeitas, nas mesmas datas, sobre os fatos novos; o ensaio de toda versão passa a usar os fatos de hoje. Na demo, `familiaRiveraCadastrada` (Ana no país A) + o evento "Ana → país B" = `familiaRivera`.

Precisões (fatia 10, `src/dominio/ensaio/checagens.ts`):
- **Futuros checados:** o titular morre no mesmo evento que **uma** outra pessoa da família, uma de cada vez (um futuro por pessoa), enumerados sem sorteio. Dois ou mais mortos junto com o titular ficam fora (risco residual).
- **No futuro, quem morreu** sai da família, dos tutores, dos representantes e das designações (a previdência dele entra no inventário). A parte dele no plano segue a partilha sem plano do país do titular entre os que ficam (texto da A-1 e da B-1). Sem plano, o próprio ensaio refaz a partilha.
- **Checagem quebrada** = alerta grave que o futuro traz e o ensaio de hoje não tem: `tutor-unico` (menor sem tutor indicado vivo), `herdeiro-no-exterior` (quem mora fora passa a receber sem representante), `uniao-sem-escritura` (o companheiro sem escritura passa a receber pelo inventário) e `morte-simultanea` (a parte fica sem ninguém pela partilha). A checagem cita a regra do alerta. O que passa não aparece.
- **Mudança de país não é futuro checado:** ela chega como sinal e refaz o ensaio; mudar qualquer herdeiro de país quebraria todo plano.

Precisões (fatia 9, `src/dominio/regras/proposta.ts` e `src/dominio/carteira/carteira.ts`):
- **Proposta:** `proporRegras` passa a sugestão pelo mesmo `validarJurisdicao` das regras em JSON e confere contra as regras de hoje: recusa id e versão que já existem e duas regras do mesmo país para um efeito que só admite uma (partilha, representante, imposto de entrada, união, tutor, verificação do óbito). Precisa do texto da lei e de ao menos uma regra.
- **Aprovar** confere de novo contra as regras de hoje (outra lei pode ter sido aprovada no meio). **Recusar** não apaga: a proposta fica no histórico.
- **Regras em vigor** = as de partida + as das propostas aprovadas, na ordem (`aplicarPropostas`). Pendente e recusada não contam.
- **Reensaiar a carteira** (`reensaiarCarteira`): uma família mudou quando muda o que alguém recebe, quando, quanto custa ou alguma pendência. A lista de regras vigentes do ensaio não conta, porque ela muda para todos quando entra uma lei. Cada família que mudou traz as pessoas que mudaram (`PessoaQueMudou`): o que cada uma recebe antes e depois.

Precisões (fatia 12, `src/dominio/cadastro/cadastrar.ts`):
- **O cadastro recusa o que o motor não sabe ensaiar**, olhando só as regras em vigor na data: pessoa que mora em país sem regra; titular em país sem `partilha-padrao`; bem em país sem `prazo-de-recebimento` para o tipo dele (previdência com designação precisa também da regra sem designação, porque a designação cai se a pessoa faltar); nenhum cônjuge, companheiro ou filho; mais de um cônjuge ou companheiro; neto sem um filho cadastrado de quem venha; designação fora da família, do titular ou em bem que não é previdência; ids repetidos; nome ou descrição vazios; data que não existe ou no futuro; valor ≤ 0; nenhum bem.
- **Família cadastrada nasce sem plano.** Na carteira, o estado é `sem-plano` (pede atenção) e a última mudança é a data do cadastro. O plano nasce como versão 1 (`iniciarHistorico`) e depois só cresce (`versionar`).

Precisões (fatia 13, `src/dominio/cadastro/rascunhoDeTexto.ts`):
- **Conferido campo a campo:** nome, data, valor e descrição precisam estar copiados no texto, inteiros ("800" não vale por "800 mil"); senão, o campo fica em branco e por conferir. Data e valor quem lê é o código. Nada que a IA escreveu por conta própria chega à tela: o motivo do que ficou de fora é um código, e o trecho precisa estar no texto.
- **Ano com dois dígitos:** acima do ano atual vira 19xx, por conferir; até ele, fica em branco. **País** só se o texto o diz. **Vínculo** sem gênero fica por escolher (gênero ausente nunca vira masculino). **Escritura** só se o texto fala dela.
- **O que o motor não confere:** se a IA pôs a data certa na pessoa errada. Por isso uma pessoa confere, com o texto à mão, antes de cadastrar.
- **Dado pessoal:** texto com CPF, e-mail ou telefone não sai do navegador (`dadoPessoalNoTexto`), e o servidor também recusa.

## Jornada da Rivera em eventos

Este recorte de Event Storming acompanha uma família antes do óbito e um caso com contestação. Cada linha liga uma decisão de negócio ao resultado que o produto registra ou calcula.

| Quem age e em que contexto | Comando ou ação | Regra aplicada | Resultado |
|---|---|---|---|
| Assessora · Sinais, Cadastro e Ensaio | Confirmar a mudança da Ana para o país B e corrigir o plano | A suspeita precisa de confirmação. A correção preserva a versão anterior | Evento de vida registrado, ensaio recalculado e versão 2 do plano |
| Bruno · Cartório | Abrir o inventário de Carlos | O ensaio da abertura determina quem deve ser avisado e quais regras o caso usa | `CasoAberto` e um `HerdeiroAvisado` por pessoa alcançada. A demo gera a mensagem para envio |
| Bruno, Marta e Jorge · Cartório | Enviar a certidão, fazer a biometria e confirmar o óbito | A regra A-6 exige certidão conferida, biometria e duas pessoas de confiança distintas | `CertidaoConferida`, `BiometriaConfirmada` e duas `ConfirmacaoRecebida`. A conferência recusada gera `CertidaoRecusada` sem avançar a etapa |
| Cartório | Processar a última prova exigida | A verificação se conclui na mesma transição. A regra A-6 dá 30 dias | `VerificacaoConcluida` e publicação do caso no edital |
| Renato e analista · Cartório | Contestar por parentesco, decidir e, após o prazo, encerrá-lo | Contestação aberta bloqueia o encerramento. Se o pedido de parentesco procede, o caso termina negado com o plano travado | `ContestacaoAberta`, `ContestacaoDecidida` e, se o pedido for improcedente, `PrazoEncerrado` após o prazo |
| Analista · Cartório e Regras | Emitir os pareceres dos países A e B | Cada aprovação confere as regras da abertura e os documentos exigidos | Um `ParecerEmitido` por decisão. A entrega de documento pedido gera `DocumentoRecebido` |
| Herdeiros e Operações · Cartório e Ensaio | Provar a identidade, escolher a saída e pagar | Todos os herdeiros precisam se identificar e todas as jurisdições precisam aprovar. A distribuição usa o ensaio da abertura | `HerdeiroIdentificado` por pessoa e `SaidaExecutada` com a distribuição. A escolha da saída fica no estado da demo |

O [tipo `EventoCaso`](../src/dominio/cartorio/tipos.ts) lista todos os eventos que entram na trilha do cartório. O [mapa de contextos](arquitetura.md#mapa-de-contextos) mostra as dependências que sustentam a jornada.

## Invariantes (viram testes)
1. A soma dos % do plano é 100; não há beneficiário duplicado.
2. Uma suspeita não altera o plano; só um evento confirmado dispara o ensaio.
3. A mesma pessoa confirmando duas vezes conta como uma.
4. No máximo uma execução por caso, mesmo com confirmações e contestações concorrentes.
5. Não há mudança no plano depois de iniciada a análise do caso.
6. **Ensaio = execução**: para os mesmos fatos e as mesmas versões de regra, a distribuição executada é igual à ensaiada. A saída segue a escolha do herdeiro, com a taxa da abertura. As faixas de prazo são estimativas do cenário fictício, e o calendário do cartório avança por simulação.
7. Todo parecer e todo alerta citam uma regra que existe, na versão vigente.
8. Nenhum texto gerado contém linguagem de recomendação.
9. Adulterar um registro de auditoria quebra a cadeia.
10. Uma versão nova do plano preserva a anterior: o histórico só cresce.
11. Uma jurisdição nova entra como dado (regras aprovadas), sem mudar código.
12. Todo herdeiro do plano recebe exatamente um aviso por caso.
13. Nenhuma transferência acontece fora das regras: nem antes de cada herdeiro provar quem é, nem sem o documento que uma regra aplicada exige (a escritura da A-5, a procuração da B-3). O parecer das regras (`parecerDasRegras`) pede esse documento, e o "aprova" sem ele é recusado.
14. Toda família aceita pelo cadastro pode ser ensaiada: sem plano, e com qualquer plano válido (invariante 1), `ensaiar` e `checar` não lançam erro.
15. O rascunho lido de um texto nunca entra sozinho na carteira, e todo nome, data e valor dele está no texto.
16. A ajuda só diz texto do time ou do motor, e só do que o papel pode ver: a assessora e o titular, a família; a herdeira, a própria parte; a pessoa de confiança, o processo; o analista, processo e regras. Toda regra citada existe e está em vigor (inv. 7). A ajuda não grava, confirma, aprova nem paga. Pergunta que nenhum tema cobre pode ter resposta redigida pela IA, mas só com a **ficha de fatos** da conta (frases do motor e do time, já recortadas pelo papel), e ela só aparece se o verificador aceitar: cita ao menos um fato da ficha; todo número, número por extenso e nome do texto está num fato citado; não há linguagem de recomendação. Senão, a ajuda diz que não sabe.
17. Sem provar quem é, o herdeiro não vê valor na página nem na ajuda. Só quem foi avisado prova (`identificar` → `HerdeiroIdentificado`, uma vez por pessoa, sem mudar a etapa). Operações só paga depois que todos os herdeiros provaram quem são (o menor, pelo responsável). Quem provou escolhe na própria página entre manter o investimento e receber em dinheiro.
18. O prazo de contestação só abre com a certidão conferida no registro oficial do país do titular.
19. Quem herda pelo plano (beneficiário ou beneficiário designado de um bem), o titular e a pessoa repetida não são pessoa de confiança, em nenhuma versão aceita. A troca é uma mudança do plano versionado; o número de pessoas é o que a regra do país pede (A-6: 3), e a tela troca uma por uma, então o número não muda.
