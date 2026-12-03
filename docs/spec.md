# Spec: "A vida mudou, o plano não", ensaio da herança + cartório digital (D-6)

- **Status:** rascunho 1 (30/11).
- **Decisão:** `decisoes/002-solucao.md`.
- **Ideia completa:** `planejamento/ideias/2026-11-30-ensaio-da-heranca-v2.md`, seção v2.1.
- **Domínio:** `dominio.md`.
- **Plano de execução:** `planejamento/plano-implementacao.md`.

**Todos os nomes, países (A, B, C) e regras são FICTÍCIOS.**

## 1. Problema
- O plano de herança não quebra no dia da morte. Ele quebra em silêncio, quando a vida muda e ninguém percebe:
  - união estável sem escritura, ou separação que não chega ao plano;
  - nascimento de filho ou neto;
  - herdeiro que se muda de país;
  - lei nova.
- A maioria das famílias **nem tem plano**.
- A família só descobre isso tarde demais: dinheiro preso, briga, custo.

## 2. Público
- **Usuário principal:** o assessor de investimentos, que é parceiro da Glina (modelo B2B2C).
- **Usuários secundários:**
  - o titular e a família, que leem o ensaio explicado pela Lina;
  - os herdeiros, que entram no cartório quando a morte acontece;
  - os papéis do cartório: confirmadores, analista e estrutura.

## 3. O que o sistema faz (escopo)
1. **Carteira.** A lista de famílias do assessor, cada uma com o estado do plano e a frase "último evento confirmado em [data]". O sistema nunca diz "plano em dia". **Toda família abre** na simulação, na família e no plano, que o assessor corrige ali (versão nova, guardada no navegador); mudanças, cartório e auditoria são da Rivera. A Ibiapina é a segunda família em outro país (titular no país B). O assessor cadastra uma **família nova** em 3 passos (pessoas, bens, plano opcional); ela entra "sem plano", com "Cadastro em [data]", e já abre na simulação. O assessor também pode **colar um texto**: a IA lê, o motor só aceita o que está copiado no texto, a árvore e o formulário aparecem preenchidos, e ele completa o que falta antes de cadastrar.
2. **Ficha da família.** Pessoas, vínculos (inclusive união com ou sem escritura), bens com o país de cada um e o plano versionado: beneficiários com %, instruções, tutores em ordem.
3. **Ensaio "e se fosse hoje?".** O motor de regras roda **sem LLM**, pela função `ensaiar(família, plano, regras, data)`. Para cada herdeiro, ele mostra:
   - o que a pessoa recebe;
   - **quando** recebe, em faixa;
   - o custo, em faixa;
   - os documentos que faltam;
   - os alertas, cada um citando a regra.

   Funciona **sem plano**, mostrando a regra padrão, e **com plano**. Mostra as versões lado a lado (antes e depois da correção).
4. **Checagens "e se".** Testes de propriedade rodam por trás (morte simultânea, tutor único, herdeiro no exterior) e só aparecem quando quebram algo. A base é o protótipo da v6.
5. **Sensores de "a vida mudou"** (suspeita → o assessor confirma com 1 toque):
   - **Suitability:** um bloco "família e vida" com 4 perguntas na revisão periódica (Res. CVM 30);
   - **Reunião:** o assessor cola uma anotação, e a LLM extrai **suspeitas** de evento, cada uma com o trecho de origem;
   - nada altera o plano sem a confirmação humana. Depois de confirmar, o sistema refaz o ensaio.
6. **Lei nova.** O assessor ou o admin cola o texto de uma lei do país C fictício. A LLM **propõe** a regra estruturada, o validador confere o formato e roda os testes, e um humano aprova. O sistema refaz o ensaio da carteira e avisa: "3 famílias mudaram".
7. **Cartório digital** (núcleo do D-6). Um caso sucessório com estados explícitos:
   - comunicação ao herdeiro, inclusive a quem não sabia que era herdeiro;
   - verificação: **certidão de óbito conferida no registro civil** do país do titular (simulado), biometria simulada, **2 de 3 confirmações** de pessoas distintas, de fora do plano;
   - prazo de contestação e revogação;
   - parecer por jurisdição (aprova, nega ou pede documentos), citando a regra;
   - manter o investimento, ou receber em dinheiro com custo fictício calculado e explicado;
   - **no máximo uma execução**.
8. **Auditoria.** Uma cadeia de registros com hash, com os campos: caso, ator, papel, ação, instante, estado anterior e novo, versão da regra. Os dados pessoais ficam fora do registro público.
9. **Lina.** Explica o ensaio e o parecer em português simples. **Nunca recomenda** e nunca inventa regra: ela só lê o que o motor produziu. Na aba **Ajuda da Lina**, em toda conta, a IA só entende a pergunta; a resposta vem do motor ou de frases do time, com a regra à vista, só do que a conta pode ver, e leva à tela (invariante 16).
10. **Demo sem senha.** A entrada (`#/`) mostra seis contas (assessora, titular, pessoa de confiança, Renato pelo edital, analista, herdeira), na ordem em que a herança acontece; entrar é 1 clique, sem senha nem cadastro. O menu da conta, no cabeçalho, troca de conta, reinicia a demonstração e sai para a entrada. O link direto (`#/carteira`, `#/analista`) continua abrindo a tela. O **edital público** (`#/edital`) abre sem conta: mostra os inventários com prazo correndo e recebe o pedido de quem acha que tem direito e não foi avisado.

## 4. Fora do escopo (citado como futuro, com rótulo)
- CENSEC, Open Finance, SIRC: conectores reais com o governo ou com cartórios.
- O controle de arrastar o tempo.
- O mercado secundário do D-9.
- Dados reais, países reais e qualquer recomendação de investimento ou de doação.

## 5. A história da demo (uma família, ~2 min de vídeo)
1. Carteira: "11 de 50 famílias pedem atenção": 7 têm mudança por conferir e 4 têm pendência grave.
2. Abrir a família Rivera (FICTÍCIA). Anotação da reunião: "a Ana vai morar no país B". A LLM aponta a suspeita, e o assessor confirma.
3. O ensaio fica vermelho:
   - a Ana precisa de representante no país B (regra B-3);
   - a união do titular não tem escritura (regra A-5);
   - a neta não tem tutor reserva.
4. Assessor e titular corrigem. Nasce a versão 2 do plano, e o ensaio fica verde. A Lina explica.
5. Lei nova no país C: na aba Leis da carteira, o assessor cola o texto, vê ao lado o que entra nas regras e "se aprovar, muda a situação de 3 famílias", com o prazo e o custo de cada herdeiro hoje e com a lei, aprova, e a carteira avisa "3 famílias mudaram" (Holanda, Toledo e Novaes), com link para cada uma.
6. O titular morre (simulado). O caso é aberto, a Ana recebe o aviso, a certidão é conferida no registro civil, chegam 2 de 3 confirmações, o prazo de contestação passa, sai o parecer e a execução acontece.
7. **O resultado executado é idêntico ao ensaio da v2**, e a auditoria mostra a cadeia.

## 6. Rastreabilidade (D-6 "Esperado" → função → teste → evidência)
Os testes citam `arquivo › nome do teste`, com o caminho a partir de `src/dominio/` (os que começam por `provas/`, `ui/` ou `adaptadores/` ficam em `src/`). Rodar: `npm test`.

| Esperado D-6 | Função | Teste | Evidência |
|---|---|---|---|
| Cadastro de beneficiários, %, instruções, histórico | Ficha + plano versionado; cadastro de família nova (`cadastrarFamilia`) | `cadastro/versionar.test.ts` › "recusa percentuais que não somam 100", "recusa o mesmo beneficiário duas vezes…", "a versão nova preserva a anterior, intacta…"; `cadastro/cadastrar.test.ts` (cada recusa com campo e motivo); `cadastro/cadastrar.propriedades.test.ts` (inv. 14: família aceita sempre se ensaia, sem plano e com plano válido, 1000 casos cada); `adaptadores/familias.test.ts` (recarregar mantém família e versões; reiniciar apaga); texto vira família: `cadastro/rascunhoDeTexto.test.ts` (inv. 15: nada fora do texto entra como nome, data ou valor, 1000 casos; JSON qualquer não lança erro, 1000), `adaptadores/leitorDeFamilia.test.ts` (CPF não sai do navegador; ler não grava família) | `docs/prints/fatia-2-familia-e-plano-desktop.webp`, `docs/prints/fatia-3-versoes-v1-x-v2-desktop.webp`, `docs/prints/fatia-12-cadastro-recusa-desktop.webp`, `docs/prints/fatia-12-carteira-sem-plano-desktop.webp`, `docs/prints/fatia-12-ensaio-familia-nova-desktop.webp`, `docs/prints/fatia-13-texto-vira-familia-desktop.webp`, `docs/prints/fatia-13-texto-vira-familia-celular.webp` |
| Comunicação do evento, beneficiário que não sabia | Caso → aviso ao herdeiro (mensagem pronta para o WhatsApp, com o link da página e o do edital; o menor recebe pelo tutor) + página de entrada sem conta | `cartorio/propriedades.test.ts` › "todo herdeiro recebe exatamente um aviso por caso, com plano ou sem plano (invariante 12)"; `cartorio/caso.test.ts` › "sem plano, avisa quem a regra padrão alcança, inclusive quem não sabia que era herdeiro"; o herdeiro prova quem é antes de ver o valor: `cartorio/propriedades.test.ts` › "provar quem é, em qualquer ordem, não muda etapa… (invariante 17)" e `ui/paginaDoIndicado.test.ts`; a mensagem e o link `wa.me`: `ui/formatoAviso.test.ts`, `ui/cartorio.test.ts` | `docs/prints/herdeira-antes-desktop.webp`, `docs/prints/herdeira-depois-desktop.webp`, `docs/prints/herdeira-antes-celular.webp` |
| Verificação: documentos, biometria simulada, 2 de 3, contestação | Estados do caso + certidão conferida no registro civil (porta `RegistroCivil`, simulada) | `cartorio/propriedades.test.ts` › "o prazo de contestação só abre com a certidão conferida no registro oficial do país do titular (invariante 18)", "a mesma pessoa confirmando várias vezes conta como uma (invariante 3)", "antes da execução, no máximo uma verificação concluída, um prazo encerrado e uma revogação…", "provas da verificação chegando em qualquer ordem…"; `cartorio/caso.test.ts` › "com a certidão conferida, a biometria e 2 pessoas distintas, abre o prazo…", "a certidão que o registro não tem é recusada…", "contestação procedente revoga o caso…" | `docs/prints/fatia-4-cartorio-desktop.webp`, `docs/prints/fatia-5-cartorio-celular.webp` |
| Máquina de jurisdições + parecer com justificativa | Regras como dado (A, B, C) + parecer citando regra e versão | `cartorio/decisao.propriedades.test.ts` › "todo parecer emitido cita só regras que existem, do próprio país, na versão vigente… (invariante 7)"; `ensaio/ensaiar.test.ts` › "um país C só com regras em dado já gera alerta citando C, sem mudar o código"; `regras/validador.test.ts` | `docs/prints/fatia-5-parecer-e-saida-desktop.webp`; regras em `src/dados/regras/` |
| Manter o investimento ou receber em dinheiro, com custo | Saída do caso | `cartorio/decisao.propriedades.test.ts` › "a soma das saídas é a posição… em centavos exatos…"; `cartorio/decisao.test.ts` › "Helena resgata a previdência: penalidade de 3% pela A-7…" | `docs/prints/fatia-5-parecer-e-saida-desktop.webp`, `docs/prints/fatia-5-executado-desktop.webp` |
| Trilha de auditoria | Cadeia com hash | `auditoria/cadeia.test.ts` › "qualquer campo adulterado em qualquer registro quebra a cadeia exatamente nele (invariante 9)", "todo evento vira um registro, e todo estado por onde o caso passou aparece na cadeia", "com a âncora, adulterar no meio e refazer todos os hashes até o fim é detectado" | `docs/prints/fatia-5-auditoria-adulterada-desktop.webp` |
| Estados, testes, documento "tecnologia × lei" | Máquina de estados + `docs/tecnologia-x-lei.md` | `cartorio/decisao.propriedades.test.ts` › "no máximo uma execução por caso… em qualquer ordem (invariante 4)", "ensaio = execução: a distribuição executada é a do ensaio feito na abertura, mesmo com regra nova vigente depois do óbito (invariante 6)"; `cartorio/propriedades.test.ts` › "enquanto o caso existe, mudar o plano é recusado… (invariante 5)"; `ui/formatoCartorio.test.ts` › "selo do pagamento: compara com a simulação guardada na abertura…", "relógio da demonstração: o pagamento segue a conta da simulação; o prazo é o de um inventário de verdade" (o motor executa a mesma conta; o calendário é simulado na demo; prints `docs/prints/c3-cartorio-pago-desktop.webp`, `c3-cartorio-pago-celular.webp`, `c3-ana-paga-desktop.webp`, `c3-ana-paga-celular.webp`) | CI verde (GitHub Actions, `npm run check`); `docs/prints/fatia-5-executado-desktop.webp` (selo "Pago exatamente como na simulação"); aba Provas |
| Difícil: menor, revogação, guardiões substituíveis, país novo sem reprogramar | Tutores em ordem, revogação, lei nova via proposta + aprovação | `provas/provas.test.ts` › "nenhuma transferência fora das regras… (invariante 13)"; menor: `ensaio/ensaiar.test.ts` › "com um só tutor, alerta que falta o tutor reserva (A-4)"; revogação: `cartorio/caso.test.ts` › "o titular vivo revoga o caso em qualquer estado antes da execução"; guardiões substituíveis: `cadastro/versionar.test.ts` › "trocar uma pessoa de confiança nasce como versão nova, e a anterior fica com as três de antes" e `cadastro/versionar.propriedades.test.ts` (nenhuma versão aceita tem herdeiro entre as pessoas de confiança); país novo: `regras/proposta.test.ts` (malformada recusada, nada vale antes da aprovação), `regras/proposta.propriedades.test.ts` (nenhuma proposta recusada muda as regras, 500 casos), `carteira/reensaiar.test.ts` (a lei do país C muda Holanda, Toledo e Novaes, e só elas; propriedade: família sem ninguém e sem bem no país C não muda, 300 casos) | `docs/prints/fatia-10-checagem-v1-desktop.webp` (menor sem tutor), `docs/prints/fatia-9-lei-proposta-desktop.webp`, `docs/prints/fatia-9-carteira-3-familias-mudaram-desktop.webp` |

## 7. Requisitos de qualidade
- A demo abre **sem login** em host público. Os dados ficam no navegador, com seed FICTÍCIO e botão de reiniciar.
- **A LLM é opcional:** se estiver fora do ar ou estourar o limite, a demo usa as respostas gravadas do roteiro, e a tela avisa "modo demonstração". A chave fica só no servidor (Vercel Function em `api/`, DeepSeek), com limite de requisições e de custo.
- Nenhum texto do sistema ou da Lina contém "recomendamos", "você deveria" ou similar (há teste para isso).
- Só licenças permissivas (MIT, Apache-2.0, BSD, ISC). Toda dependência é declarada no README.

## 8. Stack (esqueleto pronto em 30/11; detalhes em `arquitetura.md`)
- **TypeScript 7.** O **motor é puro** (`src/dominio/`, sem UI, rede, relógio ou aleatoriedade), usado no navegador e nos testes. Um teste de arquitetura garante isso.
- **UI:** Vite 7 + React 19 (MIT). Vite 7, e não 8, porque o 8 puxa o `lightningcss` (MPL-2.0, copyleft fraco). O grafo da família em SVG simples, ou React Flow (MIT) se der tempo.
- **Testes:** Vitest (MIT) + **fast-check (MIT)**, reaproveitando as ideias de `produto/prototipo-testamento-testado/`, reescritas no repositório de entrega e não copiadas. A regra 9.6 vale: tudo é escrito durante o evento, e o protótipo foi escrito em 29/11.
- **Deploy:** Vercel (plano Hobby) + 1 Vercel Function em `api/` (mesmo domínio, sem CORS: proxy da LLM, com limite). A demo entregue é o domínio de produção, porque o preview pede login. Deploy no dia 1. **Nunca servir a demo desta VM.**
- **LLM:** DeepSeek (`deepseek-flash`), via Vercel Function (`api/suspeitas`, `api/propostas`, `api/familias`, `api/ajuda` e `api/lina`), com saída em JSON conferida pelo motor. Detalhes e limites em `arquitetura.md`.

## 9. Validação (o que vai para o README)
- **Testes de propriedade:** "ensaio = execução" (a mesma conta; na demo, o calendário do cartório é simulado), no máximo 1 execução, a mesma pessoa conta 1, a soma é 100%, e nenhuma transferência fora da regra. Com o número de casos gerados.
- **Mini-teste da LLM:** de 15 a 20 anotações de reunião **escritas por pessoas de fora do time**. Medimos quantos eventos ela acertou e quantos alarmes falsos deu, com numerador e denominador.
- **Entrevistas:** de 3 a 5 (assessor, advogado, pessoa que passou por inventário), em fichas anônimas P01… em `planejamento/entrevistas/`.
- **Usabilidade** (o manual resume Relevância como "completo e fácil de usar"; decisão 003): uma pessoa de fora do time faz o fluxo principal sem ajuda. Registramos o tempo, os pontos em que travou e o que corrigimos, em ficha anônima.
- **Regras jurídicas conferidas:** cada regra brasileira da demo cita artigo de lei e link; regras de países fictícios aparecem como FICTÍCIAS.
