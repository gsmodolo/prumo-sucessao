# Spec: "A vida mudou, o plano não", ensaio da herança + cartório digital (D-6)

- **Status:** rascunho 1 (30/11).
- **Decisão:** `decisoes/002-solucao.md`.
- **Ideia completa:** `planejamento/ideias/2026-11-30-ensaio-da-heranca-v2.md`, seção v2.1.
- **Domínio:** `dominio.md`.
- **Plano de execução:** `planejamento/plano-implementacao.md`.

**Todos os nomes, países (A, B, C) e regras são FICTÍCIOS.**

## 1. Problema
- O plano de herança não quebra no dia da morte. Ele quebra em silêncio, quando a vida muda e ninguém percebe:
  - divórcio, ou união estável sem escritura;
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
1. **Carteira.** A lista de famílias do assessor, cada uma com o estado do plano e a frase "último evento confirmado em [data]". O sistema nunca diz "plano em dia". O assessor cadastra uma **família nova** em 3 passos (pessoas, bens, plano opcional); ela entra "sem plano", com "Cadastro em [data]", e já abre na simulação.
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
   - verificação: documentos, biometria simulada, **2 de 3 confirmações** de pessoas distintas;
   - prazo de contestação e revogação;
   - parecer por jurisdição (aprova, nega ou pede documentos), citando a regra;
   - portabilidade, ou resgate com penalidade fictícia calculada e explicada;
   - **no máximo uma execução**.
8. **Auditoria.** Uma cadeia de registros com hash, com os campos: caso, ator, papel, ação, instante, estado anterior e novo, versão da regra. Os dados pessoais ficam fora do registro público.
9. **Lina.** Explica o ensaio e o parecer em português simples. **Nunca recomenda** e nunca inventa regra: ela só lê o que o motor produziu.
10. **Demo sem login.** Um seletor de papel com 1 clique (assessor, titular, herdeiro, confirmador, analista) e um botão "reiniciar demo".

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
5. Lei nova no país C: na aba Leis da carteira, o assessor cola o texto, vê ao lado o que entra nas regras e "se aprovar, muda a situação de 3 famílias", aprova, e a carteira avisa "3 famílias mudaram" (Holanda, Toledo e Novaes), com link para cada uma.
6. O titular morre (simulado). O caso é aberto, a Ana recebe o aviso, chegam 2 de 3 confirmações, o prazo de contestação passa, sai o parecer e a execução acontece.
7. **O resultado executado é idêntico ao ensaio da v2**, e a auditoria mostra a cadeia.

## 6. Rastreabilidade (D-6 "Esperado" → função → teste → evidência)
| Esperado D-6 | Função | Teste | Evidência |
|---|---|---|---|
| Cadastro de beneficiários, %, instruções, histórico | Ficha + plano versionado; cadastro de família nova (`cadastrarFamilia`) | soma ≠ 100% é recusada; beneficiário duplicado é recusado; versão nova preserva a anterior; `cadastro/cadastrar.test.ts` (cada recusa com campo e motivo); `cadastro/cadastrar.propriedades.test.ts` (inv. 14: família aceita sempre se ensaia, sem plano e com plano válido, 1000 casos cada); `adaptadores/familias.test.ts` (recarregar mantém família e versões; reiniciar apaga) | Tela da ficha, histórico; `docs/prints/fatia-12-cadastro-recusa-desktop.webp`, `docs/prints/fatia-12-carteira-sem-plano-desktop.webp`, `docs/prints/fatia-12-ensaio-familia-nova-desktop.webp` |
| Comunicação do evento, beneficiário que não sabia | Caso → aviso ao herdeiro (canal: assessor, e-mail ou app simulados) + página de entrada sem conta | Todo herdeiro do plano recebe exatamente 1 aviso | Tela "você foi indicado" |
| Verificação: documentos, biometria simulada, 2 de 3, contestação | Estados do caso | **A mesma pessoa conta 1**; confirmações simultâneas → 1 decisão; contestação × revogação concorrentes → estado consistente | Testes de propriedade |
| Máquina de jurisdições + parecer com justificativa | Regras como dado (A, B, C) + parecer citando regra e versão | Cada parecer cita uma regra existente; país C entra **sem mudar código** | Tela do parecer, regras em JSON |
| Portabilidade ou resgate com penalidade | Saída do caso | Penalidade = fórmula da regra; a soma das saídas = a posição | Tela da saída |
| Trilha de auditoria | Cadeia com hash | Adulterar um registro quebra a cadeia; todo estado novo tem registro | Tela da auditoria |
| Estados, testes, documento "tecnologia × lei" | Máquina de estados + `docs/tecnologia-x-lei.md` | **No máximo 1 execução**; mudança depois de iniciada a análise é recusada; **ensaio = execução** | CI verde, README |
| Difícil: menor, revogação, guardiões substituíveis, país novo sem reprogramar | Tutores em ordem, revogação, lei nova via proposta + aprovação | Propriedade "nenhuma transferência fora das regras"; país novo: `regras/proposta.test.ts` (malformada recusada, nada vale antes da aprovação), `regras/proposta.propriedades.test.ts` (nenhuma proposta recusada muda as regras, 500 casos), `carteira/reensaiar.test.ts` (a lei do país C muda Holanda, Toledo e Novaes, e só elas; propriedade: família sem ninguém e sem bem no país C não muda, 300 casos) | Testes; `docs/prints/fatia-9-lei-proposta-desktop.webp`, `docs/prints/fatia-9-carteira-3-familias-mudaram-desktop.webp` |

## 7. Requisitos de qualidade
- A demo abre **sem login** em host público. Os dados ficam no navegador, com seed FICTÍCIO e botão de reiniciar.
- **A LLM é opcional:** se estiver fora do ar ou estourar o limite, a demo usa as respostas gravadas do roteiro, e a tela avisa "modo demonstração". A chave fica só no servidor (Worker), com limite de requisições e de custo.
- Nenhum texto do sistema ou da Lina contém "recomendamos", "você deveria" ou similar (há teste para isso).
- Só licenças permissivas (MIT, Apache-2.0, BSD, ISC). Toda dependência é declarada no README.

## 8. Stack (esqueleto pronto em 30/11; detalhes em `arquitetura.md`)
- **TypeScript 7.** O **motor é puro** (`src/dominio/`, sem UI, rede, relógio ou aleatoriedade), usado no navegador e nos testes. Um teste de arquitetura garante isso.
- **UI:** Vite 7 + React 19 (MIT). Vite 7, e não 8, porque o 8 puxa o `lightningcss` (MPL-2.0, copyleft fraco). O grafo da família em SVG simples, ou React Flow (MIT) se der tempo.
- **Testes:** Vitest (MIT) + **fast-check (MIT)**, reaproveitando as ideias de `produto/prototipo-testamento-testado/`, reescritas no repositório de entrega e não copiadas. A regra 9.6 vale: tudo é escrito durante o evento, e o protótipo foi escrito em 29/11.
- **Deploy:** Vercel (plano Hobby) + 1 Vercel Function em `api/` (mesmo domínio, sem CORS: proxy da LLM, com limite). A demo entregue é o domínio de produção, porque o preview pede login. Deploy no dia 1. **Nunca servir a demo desta VM.**
- **LLM:** DeepSeek (`deepseek-flash`), via Vercel Function (`api/suspeitas` e `api/propostas`), com saída em JSON conferida pelo motor. Detalhes e limites em `arquitetura.md`.

## 9. Validação (o que vai para o README)
- **Testes de propriedade:** "ensaio = execução", no máximo 1 execução, a mesma pessoa conta 1, a soma é 100%, e nenhuma transferência fora da regra. Com o número de casos gerados.
- **Mini-teste da LLM:** de 15 a 20 anotações de reunião **escritas por pessoas de fora do time**. Medimos quantos eventos ela acertou e quantos alarmes falsos deu, com numerador e denominador.
- **Entrevistas:** de 3 a 5 (assessor, advogado, pessoa que passou por inventário), em fichas anônimas P01… em `planejamento/entrevistas/`.
- **Usabilidade** (o manual resume Relevância como "completo e fácil de usar"; decisão 003): uma pessoa de fora do time faz o fluxo principal sem ajuda. Registramos o tempo, os pontos em que travou e o que corrigimos, em ficha anônima.
- **Regras jurídicas conferidas:** cada regra brasileira da demo cita artigo de lei e link; regras de países fictícios aparecem como FICTÍCIAS.
