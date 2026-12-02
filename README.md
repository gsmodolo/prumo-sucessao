<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/marca/prumo-horizontal-branco.svg">
  <img src="docs/marca/prumo-horizontal-claro.svg" alt="Prumo" width="240">
</picture>

# Prumo: a vida mudou, o plano não (Hacklab Glina 2026 · Desafio D-6)

Ensaio da herança + cartório digital.

> **Demo:** https://project-prumoo.vercel.app abre no navegador, sem login · **Vídeo:** _(a publicar até 04/12)_ · Todos os nomes, países e regras são **FICTÍCIOS**.

## O problema
O plano de herança quebra em silêncio quando a vida muda: união sem escritura, herdeiro que se muda de país, filho ou neto novo, herdeiro que aparece, separação que não chega ao plano, lei nova. A maioria das famílias nem tem plano. A família só descobre no pior momento.

## A solução
Uma ferramenta do assessor de investimentos.
- **Carteira:** a demo abre nas 50 famílias (FICTÍCIAS) do assessor, cada uma com o estado do plano calculado pelo mesmo ensaio da ficha: "A rever" (há mudança que ninguém conferiu), "Pendência grave" (o ensaio acusa problema grave) ou "Ok até a última mudança". Nunca "em dia". O resumo responde quem precisa de atenção: "11 de 50 famílias pedem atenção" (7 com mudança por conferir e 4 com pendência grave).
- **Ensaio "e se fosse hoje?":** mostra quem recebe o quê, quando, quanto custa e o que falta. Funciona com plano e sem plano.
- **Sensores de "a vida mudou":** a anotação da reunião e o bloco "família e vida" do suitability (Res. CVM 30) geram **suspeitas**, cada uma com o trecho de origem, e o assessor confirma ou descarta com 1 toque. ✅ Só o evento confirmado muda a família e refaz o ensaio (invariante 2: [propriedade, 1000 casos](src/dominio/sinais/propriedades.test.ts); [exemplos](src/dominio/sinais/sinais.test.ts)); o motor recusa sugestão cujo trecho não está no texto, pessoa fora da família ou país sem regras; em teste o extrator nunca usa a rede, e sem LLM ou com falha a demo segue na leitura de reserva ([teste](src/adaptadores/extrator.test.ts)); "a Ana vai morar no país B" → suspeita → confirmar → alerta B-3 ([teste](src/dados/rivera-sinais.test.ts)). Aba Sinais: [suspeita](docs/prints/fatia-8-suspeita-desktop.webp), [confirmada](docs/prints/fatia-8-confirmada-desktop.webp).
- **Cartório digital:** executa **o mesmo plano ensaiado**. O motor executa a mesma conta da simulação. Na demo, o calendário é simulado: o prazo que a simulação dá é o de um inventário de verdade, e o dia anda num toque. A tela diz isso ao lado do pagamento, com o prazo e os documentos tirados da simulação ([teste](src/ui/formatoCartorio.test.ts)).

Regra da IA: a IA suspeita e explica; o motor calcula; o humano confirma e decide.

## Como testar (avaliador, 3 cliques)
1. Abra a demo e entre como **Renata Quintela**, a assessora (1 clique, sem senha): a carteira mostra "11 de 50 famílias pedem atenção". Toque em **Rivera** (FICTÍCIA): aparece o ensaio "e se fosse hoje?" pelo plano atual, com as pendências e a tabela de distribuição. O menu com o nome, no canto do cabeçalho, troca de conta (assessora, titular, pessoa de confiança, analista, herdeira), e **Reiniciar demonstração** volta tudo ao começo.
2. Em **Cenário**, escolha **Sem plano**: vale a partilha padrão do país A, a neta deixa de receber e as barras de prazo se movem.
3. Em **Pendências**, toque em **Ver regra B-3** para ler a explicação e a regra citada. Na tabela, toque no nome de um herdeiro para ver o que ele recebe de cada bem. A aba **Família** mostra a árvore, os bens e o plano.
4. Na aba **Mudanças**, a anotação da última reunião está por ler (é a mudança que a carteira contou). Toque em **Ler esta anotação**: aparece, para conferir, "Ana muda para o país B", com o trecho marcado na anotação. **Confirmar** refaz a simulação e acende a pendência B-3. Na aba **Plano**, **Salvar como versão 2** mostra as duas versões lado a lado e o que muda para cada herdeiro.
5. Na aba **Provas**, o navegador gera 1.000 famílias inventadas e confere em cada uma que o cartório executa o que o ensaio mostrou, uma vez só, sem nenhuma transferência fora das regras. **Rodar outras 1.000 famílias** repete com outra semente.

## Atendimento ao desafio (rastreabilidade)
Status: ✅ teste passando e tela no ar · 🟡 só um dos dois · ❌ ainda não.

| Item esperado no D-6 | Função | Teste | Evidência | Status |
|---|---|---|---|---|
| Cadastro de beneficiários, %, instruções, histórico | Ficha + plano versionado (`versionar`) + aba Plano (versões) | Soma ≠ 100% é recusada; beneficiário duplicado é recusado; a versão nova preserva a anterior ([exemplos](src/dominio/cadastro/versionar.test.ts); [propriedades, 4 × 200 casos](src/dominio/cadastro/versionar.propriedades.test.ts)). A correção da família Rivera zera as 3 pendências e o prazo máximo cai de 36 para 12 meses ([teste](src/dados/rivera-v2.test.ts)). A Lina explica a diferença sem recomendar e sem inventar causa ([teste e propriedade, 200 casos](src/dados/lina.test.ts)). **Família nova** (fatia 12): o cadastro em 3 passos recusa, junto ao campo, o que o motor não sabe simular (data que não existe, idade acima de 120 anos, pai ou mãe com menos de 12 anos de diferença para o filho, país sem regra, neto sem filho), e toda família aceita pode ser simulada, sem plano e com plano válido (invariante 14: [exemplos](src/dominio/cadastro/cadastrar.test.ts); [propriedades, 2 × 1000 casos](src/dominio/cadastro/cadastrar.propriedades.test.ts)); recarregar mantém a família e reiniciar a apaga ([teste](src/adaptadores/familias.test.ts)) | Aba Plano: [corrigir](docs/prints/fatia-3-versoes-corrigir-desktop.webp), [v1 × v2](docs/prints/fatia-3-versoes-v1-x-v2-desktop.webp), [celular](docs/prints/fatia-3-versoes-v1-x-v2-celular.webp); família nova: [recusa](docs/prints/fatia-12-cadastro-recusa-desktop.webp), [carteira](docs/prints/fatia-12-carteira-sem-plano-desktop.webp), [simulação](docs/prints/fatia-12-ensaio-familia-nova-desktop.webp) | ✅ |
| Comunicação do evento, inclusive ao beneficiário que não sabia | Caso → aviso ao herdeiro + página de entrada sem conta | Todo herdeiro do plano recebe exatamente 1 aviso, com plano ou sem plano ([propriedade, 200 casos](src/dominio/cartorio/propriedades.test.ts)); o aviso alcança quem o ensaio alcança, inclusive o beneficiário designado ([teste](src/dominio/cartorio/caso.test.ts)) | Aba Cartório (herdeiros avisados) e página "você foi indicado" sem conta: [cartório](docs/prints/fatia-4-cartorio-desktop.webp), [herdeiro](docs/prints/fatia-4-indicado-desktop.webp), [celular](docs/prints/fatia-4-indicado-celular.webp) | ✅ |
| Verificação: documentos, biometria simulada, 2 de 3, contestação | Estados do caso (transição pura) + regra A-6 em JSON | A mesma pessoa conta 1 (300 casos); no máximo uma verificação concluída, um prazo encerrado e uma revogação, com estado final coerente (1000 casos); mudar o plano com o caso aberto é recusado, com oráculo pelo registro (300); a cadeia de estados do registro não tem salto (500); o prazo só abre com certidão, biometria e 2 pessoas distintas (oráculo pelo registro, 300); quem pede ≠ quem confirma ≠ quem decide (300); provas em qualquer ordem dão o mesmo resultado (200). **Conflito entre partes:** quem não é herdeiro contesta por parentesco, o prazo não se encerra até o analista decidir e, se aceita, o inventário é negado sem pagamento e com o plano travado (1000 casos). Comandos aleatórios em ordem aleatória: [propriedades](src/dominio/cartorio/propriedades.test.ts), [exemplos](src/dominio/cartorio/caso.test.ts) | Aba Cartório: trilho dos estados, verificação, contestação e registro do caso; disputa: [desktop](docs/prints/disputa-contestacao-desktop.webp), [celular](docs/prints/disputa-contestacao-celular.webp) | ✅ |
| Máquina de jurisdições + parecer com justificativa | Regras como dado (A, B, C) + parecer por país (`emitirParecer`) citando regra e versão | Todo parecer cita só regras que existem, do próprio país, na versão vigente na abertura (invariante 7: [exemplos](src/dominio/cartorio/decisao.test.ts); [propriedade, 300 casos](src/dominio/cartorio/decisao.propriedades.test.ts)); pedir documento segura a aprovação até ele chegar; negar encerra o caso. Todo alerta do ensaio cita a regra vigente ([propriedade, 200 casos](src/dominio/ensaio/propriedades.test.ts)); um país novo entra só como dado ([teste](src/dominio/ensaio/propriedades.test.ts)); as regras passam pelo [validador](src/dominio/regras/validador.test.ts) ([JSON](src/dados/regras/)) | Aba Cartório, "Parecer por país": [desktop](docs/prints/fatia-5-parecer-e-saida-desktop.webp), [celular](docs/prints/fatia-5-cartorio-celular.webp) | ✅ |
| Portabilidade ou resgate com penalidade | Saída do caso (`executarSaida`, `calcularSaidas`) + regras A-7, A-8 e B-7 em JSON | Penalidade = percentual da regra do país do bem; por bem, as posições somam o valor do bem, e penalidade + líquido = posição, em centavos exatos, com oráculo lido do JSON ([propriedade, 300 casos](src/dominio/cartorio/decisao.propriedades.test.ts)); Helena resgata a previdência: 3% de R$ 600.000 = R$ 18.000 pela A-7; imóvel sem regra de resgate só se transfere ([exemplos](src/dominio/cartorio/decisao.test.ts)); só Operações executa, e quem decide não executa | Aba Cartório, "Saída": [executado](docs/prints/fatia-5-executado-desktop.webp) | ✅ |
| Trilha de auditoria | Cadeia SHA-256 (`anexar`, `verificar`, `conferirEventos`) com âncora fora da trilha, hash por parâmetro | Qualquer campo adulterado em qualquer registro quebra a cadeia exatamente nele (invariante 9, [propriedade, 300 casos](src/dominio/auditoria/cadeia.test.ts)); refazer o hash do adulterado quebra no seguinte; com a âncora, apagar o fim, refazer o último ou refazer a cadeia inteira é detectado; mudar o valor de uma saída guardada não bate com o hash de conteúdo; todo evento vira registro e todo estado alcançado aparece na cadeia; nenhum nome, id de pessoa, família ou motivo escrito no registro público, e sem o segredo do cartório um dicionário de nomes não refaz os pseudônimos ([exemplos](src/dominio/auditoria/cadeia.test.ts)); o SHA-256 do navegador bate com o do Node ([teste, 300 casos](src/adaptadores/sha256.test.ts)) | Aba Auditoria: [cadeia adulterada](docs/prints/fatia-5-auditoria-adulterada-desktop.webp) | ✅ |
| Estados, testes, documento "tecnologia × lei" | Máquina de estados + [`docs/tecnologia-x-lei.md`](docs/tecnologia-x-lei.md) + aba **Provas** (os mesmos testes rodando no navegador) | **Ensaio = execução** com famílias, planos e versões novas de regra gerados: a distribuição executada é a do ensaio na data do óbito, feito antes de o caso existir ([propriedade, 1000 casos](src/provas/provas.test.ts); e [1000 casos da Rivera](src/dominio/cartorio/decisao.propriedades.test.ts)); **no máximo 1 execução**, com dois pedidos de execução e comandos de todos os papéis em qualquer ordem ([propriedade, 1000 casos](src/provas/provas.test.ts); e [1000 da Rivera](src/dominio/cartorio/decisao.propriedades.test.ts)); mudança depois de iniciada a análise é recusada ([propriedade, 300 casos](src/dominio/cartorio/propriedades.test.ts)); o selo "Pago exatamente como na simulação" compara o pagamento com a simulação guardada na abertura, e diz "difere" se uma parcela não bate ([teste](src/ui/formatoCartorio.test.ts)); a conta é a mesma, o calendário é simulado na demo: ao lado do selo, o prazo de um inventário de verdade e de quem a parte ficaria parada por documento, tirados da simulação ([teste](src/ui/formatoCartorio.test.ts)) | CI verde, aba Provas, este README; [selo do pagamento](docs/prints/fatia-5-executado-desktop.webp) | ✅ |
| Difícil: menor, revogação, guardiões substituíveis, país novo sem reprogramar | Tutores em ordem, revogação, lei nova via proposta + aprovação | **Nenhuma transferência fora das regras** (invariante 13): nada sai antes da verificação, do prazo de contestação e do parecer de cada país; cada centavo vai para quem o plano ou a regra indica, com a penalidade da regra do país do bem. Oráculo lê o JSON das regras, sem o motor ([propriedade, 1000 casos](src/provas/provas.test.ts), com testes de dente que adulteram a execução). **Menor e guardiões substituíveis, checados "e se":** o motor refaz o ensaio com o titular morrendo no mesmo evento que cada pessoa da família; só aparece o que quebra, citando a regra. Na Rivera v1, "se Bruno morrer junto, Sofia fica sem tutor (A-4)"; na v2, com Helena de reserva, nada quebra ([exemplos](src/dados/rivera-checagens.test.ts)); toda checagem cita a regra vigente (invariante 7) e nunca repete um alerta de hoje ([propriedades, 4 × 200 casos](src/dominio/ensaio/propriedades.test.ts); [herdeiro no exterior, união e parte sem destino](src/dominio/ensaio/checagens.test.ts)). **País novo sem reprogramar** (fatia 9): na aba Leis, o texto da lei do país C vira uma proposta de regra (LLM ou leitura de reserva) que o validador confere; nada vale antes da aprovação humana, e nenhuma proposta recusada muda as regras ([exemplos](src/dominio/regras/proposta.test.ts); [propriedades, 500 e 200 casos](src/dominio/regras/proposta.propriedades.test.ts); [rota da LLM](api/_propostas/rota.test.ts)); aprovada, a carteira refaz as simulações e muda Holanda, Toledo e Novaes, e só elas ([exemplos e propriedade, 300 casos](src/dominio/carteira/reensaiar.test.ts)). **Revogação:** o titular vivo revoga o inventário em qualquer estado antes do pagamento ([exemplos](src/dominio/cartorio/caso.test.ts)) | Testes, aba Provas; ensaio, "E se alguém morrer junto?": [v1](docs/prints/fatia-10-checagem-v1-desktop.webp), [v2](docs/prints/fatia-10-checagem-v2-desktop.webp), [celular](docs/prints/fatia-10-checagem-v1-celular.webp); lei nova: [proposta](docs/prints/fatia-9-lei-proposta-desktop.webp), [3 famílias mudaram](docs/prints/fatia-9-carteira-3-familias-mudaram-desktop.webp), [celular](docs/prints/fatia-9-lei-proposta-celular.webp) | ✅ |
| Duas famílias fictícias em países diferentes, com exceções | Rivera (titular no país A) e Moura (titular no país B, em **Nova família** > **Preencher com exemplo**) | Menor com um só tutor (A-4) e regra local que impede o recebimento direto (B-3) na Rivera ([exemplos](src/dominio/ensaio/ensaiar.test.ts)); conflito entre partes ([exemplos](src/dominio/cartorio/caso.test.ts)); Moura: partilha B-1 e representante B-3 ([teste](src/ui/formularioDeFamilia.test.ts)); verificação do óbito pela B-6, com 3 confirmações e 60 dias ([teste](src/dominio/cartorio/caso.test.ts)) | Na tela, o cartório roda para a Rivera; o de um titular do país B é coberto por teste | ✅ |
| Demo sem login (checklist 9.2-A) | Carteira (`avaliarCarteira`), entrada com cinco contas (`Entrada`), menu da conta e "Reiniciar demonstração" | O estado de cada família segue o ensaio e os sinais, cada família conta uma vez e nenhum texto diz "em dia" ([propriedade, 100 casos](src/dominio/carteira/propriedades.test.ts)); a Rivera vai de "pode estar velho" a "quebrado" e a "ok até o último evento" ([exemplos](src/dominio/carteira/carteira.test.ts)); a demo abre com "11 de 50 famílias pedem atenção" ([teste](src/ui/carteiraDemo.test.ts)); cada conta entra com 1 clique, sem senha ([teste](src/ui/rota.test.ts)); reiniciar apaga o que a demo guardou ([teste](src/adaptadores/reiniciar.test.ts)) | Entrada: [desktop](docs/prints/entrada-desktop.webp), [celular](docs/prints/entrada-celular.webp); [menu da conta](docs/prints/menu-da-conta-desktop.webp); carteira: [desktop](docs/prints/fatia-7-carteira-desktop.webp), [celular](docs/prints/fatia-7-carteira-celular.webp) | ✅ |

## Arquitetura e domínio
- [`docs/dominio.md`](docs/dominio.md): glossário (linguagem ubíqua), contextos, estados, eventos e invariantes.
- [`docs/arquitetura.md`](docs/arquitetura.md): o motor puro, os contextos e as regras de dependência, verificadas por teste em `src/arquitetura.test.ts`.
- [`docs/spec.md`](docs/spec.md): escopo, fora do escopo e a história da demo.
- [`docs/design.md`](docs/design.md): a direção de design (humano, explicável, acessível).

## Testes realizados
- **Automatizados:** `npm test` (Vitest + fast-check): 389 testes passando em 47 arquivos (2 pulados: chamam a LLM ao vivo e só rodam com chave).
- **Provas do cartório** ([`src/provas/provas.test.ts`](src/provas/provas.test.ts)): famílias de 1 a 6 pessoas, titular em A ou B, bens nos dois países, com plano ou sem plano, uma versão nova de regra que entra no meio do caso e comandos de todos os papéis em ordem sorteada. `numRuns: 1000` em cada invariante, a cada envio:
  ```
  # saída do vitest, resumida
  ✓ ensaio = execução: a distribuição executada é a do ensaio na data do óbito, feito antes de o caso existir, mesmo com regra nova vigente na execução (invariante 6)
  ✓ no máximo uma execução por caso, com dois pedidos de execução e comandos de todos os papéis em qualquer ordem no registro do caso (invariante 4)
  ✓ nenhuma transferência fora das regras: quando, para quem, quanto e com que penalidade (invariante 13)
  ✓ os oráculos têm dente: transferência a quem não herda, um centavo trocado, penalidade errada, execução antes do prazo,
    duas execuções e execução recalculada pela regra nova são todas pegas
  ```
  Medido com as sementes 1 a 5 (`fc.sample` + `rodar`): cerca de 630 dos 1000 casos chegam à execução (todos com dois pedidos), cerca de 3.000 transferências são conferidas centavo a centavo, e em 104 a 133 casos a regra nova mudaria o dinheiro se a execução não usasse o ensaio. A aba **Provas** da demo roda o mesmo código no navegador.
- **Com pessoas:** 1 conversa com um estudante de Direito, conhecido do time, que não viu a demo. Ela mudou duas coisas no produto, a contestação por parentesco e o aviso da separação, e deixou críticas: [ficha anônima](docs/validacao/entrevistas.md). Usabilidade e mini-teste da LLM: ainda não realizados até 02/12/2026.

## Limitações
- O óbito, a biometria, os documentos e os avisos são **simulados**.
- A separação confirmada fica registrada e a tela diz o que o plano ainda dá a quem se separou, mas a simulação não se refaz sozinha. Só a mudança de país faz isso.
- A disputa de herança não é resolvida pelo Prumo: ele segura o pagamento e registra. Quem é herdeiro, a Justiça decide.
- Na tela, o cartório roda só para a família Rivera.
- Não há conexão com CENSEC, Open Finance ou SIRC (citados como futuro).
- Os países A, B e C e as suas regras são fictícios.
- Nada aqui é aconselhamento jurídico ou de investimento.
- A leitura por IA da anotação é opcional. Sem chave, com limite estourado ou com a LLM fora do ar, a demo usa a leitura por palavras e avisa "modo demonstração". Os limites (anotação: 5 por minuto por IP, 300 por dia e US$ 0,50 por dia; lei nova: 3 por minuto por IP, 100 por dia e US$ 0,25 por dia) vivem na memória das funções; o teto final é o saldo pré-pago da conta da LLM.
- A anotação e o texto da lei vão para um provedor externo de LLM. Na demo, só com dados FICTÍCIOS. Com clientes reais, isso exigiria base legal na LGPD, contrato de tratamento de dados com o provedor e anonimização antes do envio.

## Dados fictícios
A família Rivera e as regras dos países A, B e C são inventadas e ficam no código (`src/dados/`). Os dados da demo ficam só no navegador, e um botão reinicia a demo.

## Como rodar localmente
```bash
npm ci
npm run dev     # http://127.0.0.1:5173
npm run check   # segredos + typecheck + testes + licenças + build (o mesmo do CI)
```
A leitura por IA roda em duas Vercel Functions (`api/suspeitas.ts`, a anotação; `api/propostas.ts`, a lei nova), que o `npm run dev` não sobe; localmente a demo usa a leitura de reserva. A chave da LLM vai só em `DEEPSEEK_API_KEY`, numa variável de ambiente da Vercel ou num `.env` local fora do git (modelo em `.env.example`). O CI recusa arquivo versionado com cara de segredo (`scripts/sem-segredos.mjs`).

## Tecnologias, componentes de terceiros e licenças
Tabela gerada por `npm run licencas -- --tabela`. O CI falha se qualquer dependência, inclusive as indiretas, tiver licença fora da lista permissiva.

| Componente | Versão | Licença |
|---|---|---|
| @types/node | 26.6.11 | MIT |
| @types/react | 19.3.3 | MIT |
| @types/react-dom | 19.3.0 | MIT |
| @vitejs/plugin-react | 5.2.0 | MIT |
| fast-check | 4.11.0 | MIT |
| react | 19.3.1 | MIT |
| react-dom | 19.3.1 | MIT |
| typescript | 7.0.2 | Apache-2.0 |
| vite | 7.3.8 | MIT |
| vitest | 5.1.2 | MIT |

**Serviço externo (não é dependência de código):** a API da DeepSeek (modelo `deepseek-flash`), chamada só pelas funções do servidor, por `fetch`, sem SDK.

Dependência indireta com licença que não é de software: `caniuse-lite` (CC-BY-4.0, dados de compatibilidade de navegadores, usada só no build). Licença do projeto: MIT. Nenhum componente copyleft.

**Assets:** a marca (logo, favicon, avatar e capa em `docs/marca/`) é SVG gerado por `docs/marca/gera_marca.py`: o símbolo é desenho próprio (MIT, a licença do projeto) e o nome "Prumo" é o contorno da fonte Droid Serif Regular (Google, Apache-2.0). Nenhum arquivo de fonte é distribuído nem carregado. A mascote Lina (`src/ui/imagens/lina-ola.png`) vem do kit oficial do Hacklab Glina 2026, que permite o uso nos projetos do evento; foi só recortada (sem a sombra) e reduzida, com proporções e cores mantidas.
