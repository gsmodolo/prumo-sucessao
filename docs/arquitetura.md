# Arquitetura

O [modelo de domínio](dominio.md) define a linguagem usada nas interfaces. O motor puro em `src/dominio/` aplica as regras de sucessão. A interface coordena os fluxos por papel, e os adaptadores dão acesso ao navegador e ao servidor.

```mermaid
flowchart LR
  UI["ui/ (React, telas por papel)"] --> M["dominio/index.ts<br/>(interface pública do motor)"]
  UI --> AD["adaptadores/<br/>(LLM, armazenamento, relógio)"]
  AD --> M
  UI --> DADOS["dados/<br/>(famílias e regras iniciais, FICTÍCIAS)"]
  DADOS --> M
  AD -.HTTP.-> FN["api/<br/>(funções da Vercel com limite)"]
```

## Pastas
| Pasta | O que vive ali | Pode importar |
|---|---|---|
| `src/dominio/<contexto>/` | Um contexto do domínio; a interface é o `index.ts` | Só o próprio motor, e outros contextos pelo `index.ts` |
| `src/dados/` | Famílias fictícias, regras iniciais em JSON e dados de exemplo | `dominio/index.ts` |
| `src/adaptadores/` | LLM (rede ou resposta de reserva), `localStorage` e relógio | `dominio/index.ts` e dados de exemplo usados na reserva |
| `src/ui/` | React e composição da demo. `Raiz.tsx` compartilha as regras vigentes, e `casoDemo.ts` liga cartório, relógio, auditoria e persistência | `dominio/index.ts`, `adaptadores/` e `dados/` |
| `api/` | Cinco funções POST para `suspeitas`, `propostas`, `familias`, `ajuda` e `lina`. `_comum/` concentra a sequência de validação e a chamada ao DeepSeek. A chave `DEEPSEEK_API_KEY` fica no servidor | Código de `api/`, com isolamento de `src/` verificado no CI |

## Mapa de contextos

As dependências passam pelo `index.ts` do contexto de destino. O mapa inclui imports usados apenas para tipos.

| Contexto | Operações públicas | Invariantes | Depende de |
|---|---|---|---|
| cadastro | `cadastrarFamilia`, `conferirRascunho`, `versionar` | 1, 5, 10, 14, 15, 19 | regras |
| regras | `validarJurisdicao`, `proporRegras`, `aprovarProposta`, `regrasVigentes` | 7, 11 | — |
| ensaio | `ensaiar` calcula recebimentos e alertas. `checar` avalia cenários de óbito simultâneo | 7 | cadastro, regras |
| sinais | `receberSinal`, `confirmarSuspeita`, `descartarSuspeita` e a porta `ExtratorDeSuspeitas` | 2 | cadastro, ensaio, regras |
| carteira | `avaliarCarteira` e `reensaiarCarteira` mostram quais famílias pedem atenção e de quem muda a parte | 7 | cadastro, ensaio, regras |
| cartorio | `abrirCaso`, `transicionar`, `emitirParecer` e `executarSaida` retornam o caso e os eventos ou o motivo da recusa | 3, 4, 5, 6, 12, 13, 17, 18 | cadastro, ensaio, regras |
| auditoria | `lancamentosDoCaso`, `anexar`, `verificar` e `conferirEventos` | 9 | cartorio, regras (apenas tipos) |
| explicacao | `contextoDaAjuda` recorta a informação por papel. `responder`, `fatosDaAjuda` e `conferirRedacao` sustentam as respostas da Lina | 8, 16, 17 | cadastro, carteira, ensaio, regras |

- O caso guarda o ID e a versão de cada regra vigente na abertura. Parecer, prévia e execução consultam essas mesmas versões, inclusive para calcular o resgate. Na leitura de um caso já salvo, a demo recupera as versões do ensaio que guardou. Se faltar alguma versão, o motor segura a decisão e o pagamento.
- O selo compara a distribuição com o ensaio guardado e confere as saídas previstas para as escolhas dos herdeiros, incluindo taxa e líquido.
- O cartório emite eventos tipados quando registra uma ação. Repetir uma confirmação aceita preserva a trilha. A composição em `casoDemo.ts` anexa um registro por evento e salva caso, trilha e âncora no mesmo registro da demo. Veja a [jornada da Rivera](dominio.md#jornada-da-rivera-em-eventos).
- **Tempo, aleatoriedade, LLM e hash** entram por parâmetro: a data-base, o gerador, a porta do extrator e a função de hash. Por isso o motor é determinístico e testável com fast-check.
- O hash do navegador é `src/adaptadores/sha256.ts` (SHA-256 síncrono, porque o `crypto.subtle` é assíncrono), conferido contra o SHA-256 do Node em teste. Nos testes do motor, o hash é o do Node.

## Guardas automáticas (`src/arquitetura.test.ts`, rodam no CI)
1. O motor só importa o próprio motor: nada de React, UI, adaptadores ou pacotes.
2. O motor é puro: sem `Date.now()`, `new Date()` sem argumento, `Math.random()`, `fetch` ou APIs do navegador.
3. Um contexto importa outro pelo `index.ts` do destino e nas direções do mapa. O ponto de entrada geral do motor é reservado às camadas externas.
4. Fora do motor, importa-se só `dominio/index.ts`.
5. Nenhum texto do produto tem linguagem de recomendação (checagem estática da invariante 8).
6. Nenhum dado parece um CPF.

Também roda no CI: `npm run licencas`, que falha com qualquer dependência fora da lista permissiva, inclusive as indiretas.

## Commits (regra dura)
- **Nenhum commit leva coautoria** (`Co-Authored-By`).
- O hook `.githooks/commit-msg` (ligado pelo `npm install`) e o passo "Commits sem coautoria" do CI (`scripts/sem-coautoria.mjs`) verificam as mensagens. Nunca usar `--no-verify`.
- A Vercel (plano Hobby, repositório privado) só publica commits do dono da conta. Por isso o PR de outra pessoa entra na `main` só por **merge commit feito pelo P1**, nunca por squash ou rebase.

## Estado comum da demo (fatia 9; base da fatia 12)
- `useEstadoDaDemo` aplica as propostas aprovadas às regras iniciais. O `Raiz` passa as **regras em vigor** à carteira, à ficha e à página do herdeiro. As famílias da carteira vêm de `lerEntradasDaCarteira`, que reúne as famílias iniciais e as cadastradas no navegador.
- **Armazenamento:** `src/adaptadores/armazenamento.ts` (`ler`, `lerConferido`, `gravar`, todos com um `Guarda` injetável para teste e try/catch). Chaves `prumo:<nome>:v<n>`; dado que não passa na conferência volta ao seed. As leis ficam em `prumo:leis:v1` (`src/adaptadores/leis.ts`), refeitas pelo motor ao carregar.
- **"Reiniciar demonstração"** apaga toda chave `prumo:` (menos o segredo do cartório): leis, famílias cadastradas e o que vier depois com o mesmo prefixo.
- **Famílias cadastradas (fatia 12):** `src/adaptadores/familias.ts`, chave `prumo:familias:v1`. Guarda só o rascunho, a data do cadastro, o plano da versão 1 e as correções; ao carregar, cada família passa de novo por `cadastrarFamilia`, `iniciarHistorico` e `versionar` (a adulterada fica de fora, as outras ficam). `lerEntradasDaCarteira(regras)` as acrescenta à carteira. Rotas: `#/nova-familia` (cadastro em 3 passos, `NovaFamilia.tsx`) e `#/familia/<código>` (`FichaCadastrada.tsx`: "E se fosse hoje?", Família e Plano; mudanças, cartório e auditoria seguem só na Rivera). O cabeçalho da ficha é o mesmo componente nas duas (`CabecalhoDaFamilia.tsx`). Recarregar numa âncora da carteira (`#familia-holanda`) abre a carteira (`rotaDaAncora`).

## Dívidas conhecidas
- Algumas telas em `src/ui/` passam de 500 linhas (`Ensaio.tsx`, `Cartorio.tsx`, `NovaFamilia.tsx`). Não há regra de domínio nelas (a guarda acima impede), mas a divisão em componentes menores é o próximo passo.
- `src/ui/casoDemo.ts` compõe cartório, relógio, auditoria e persistência para a demo. Num produto, essa composição iria para uma camada de aplicação própria.
- O limite de requisições das funções vive na memória de cada instância. Em produção, iria para um armazenamento compartilhado.

## Execução e deploy
- **Navegador:** o estado fica em memória, salvo em `localStorage` por um adaptador. "Reiniciar demonstração" recarrega o seed.
- A [demo pública](https://prumo-sucessao.vercel.app/) usa o deploy de produção da branch `main`. A Vercel faz o build com `npm run build`, publica `dist` e lê a versão do Node no [`package.json`](../package.json). A chave `DEEPSEEK_API_KEY` fica no servidor. As opções `VITE_EXTRATOR_LLM` e `VITE_PROPOSTA_LLM` valem `1` no build de produção.
- **Cache depois de um deploy:** `vercel.json` manda o HTML (`/`, `/index.html`) com `Cache-Control: no-cache` e os `assets/*` com hash com `public, max-age=31536000, immutable`; `/api/*` fica de fora. Uma aba aberta antes do deploy ainda pede o bundle antigo (404): o script `recarga` do `index.html` recarrega a página **uma vez** quando um script ou CSS de `/assets/` falha ou quando a parte preguiçosa (Provas) dá `vite:preloadError`; a trava fica no `sessionStorage` e o `src/main.tsx` a apaga quando o bundle executa, então nunca entra em laço. Prova: `src/recarga.test.ts`.
- **LLM:** é opcional. O adaptador (`src/adaptadores/extrator.ts`) tenta a Vercel Function `POST /api/suspeitas` (`{ texto, pessoas }` → `{ suspeitas: [{ tipo, pessoaId, pais?, trecho }] }`) só quando o build tem `VITE_EXTRATOR_LLM=1`; sem isso, ou com falha, demora (8 s), limite estourado ou resposta fora do contrato, usa a leitura de reserva, sem rede, e a tela mostra "modo demonstração". O flag existe para não haver erro no console quando a rota não tem chave.
- **Lei nova (fatia 9):** `src/adaptadores/leitorDeLeis.ts` tenta `POST /api/propostas` (`{ texto, existentes: ["A-1@1", …] }` → `{ sugestao: { pais, nome, regras } }`) só com `VITE_PROPOSTA_LLM=1` no build; sem isso, ou com falha, demora (15 s) ou limite, usa a proposta de exemplo gravada (só para a lei de exemplo do país C) e a tela mostra "Proposta de exemplo". A rota (`api/_propostas/`) segue a mesma ordem e a mesma `DEEPSEEK_API_KEY` da de suspeitas, com limite próprio: 3 por minuto por IP, 100 por dia, US$ 0,25 por dia, até 1 500 tokens de saída, 12 s. A rota só apara a casca; quem confere cada regra é `proporRegras`, e nada vale antes de uma pessoa aprovar. Ao vivo (02/12): a lei do país C vira C-1 e C-2 aceitos pelo motor em ~2,2 s (`api/_propostas/deepseek.vivo.test.ts`).
- **Texto vira família (fatia 13):** `src/adaptadores/leitorDeFamilia.ts` tenta `POST /api/familias` (`{ texto }` → `{ leitura: { sobrenome, titular, pessoas, bens, fora } }`) com o mesmo `VITE_EXTRATOR_LLM=1`; o texto de exemplo tem leitura gravada e nunca chama a rede. Texto com CPF, e-mail ou telefone, com menos de 20 ou mais de 4 000 caracteres não sai do navegador; o mesmo texto lido de novo vem da memória. A rota (`api/_familias/`) segue a ordem comum (`api/_comum/rota.ts`): 3 por minuto por IP, 60 por dia, US$ 0,10 por dia, até 1 500 tokens de saída, 12 s (15 s no navegador). Nela só se apara a casca; quem confere é `conferirRascunho`, e quem aceita a família é `cadastrarFamilia`, depois que uma pessoa conferiu. Ao vivo (02/12): 4 textos FICTÍCIOS em 1 a 1,6 s (`api/_familias/deepseek.vivo.test.ts`).
- **Ajuda da Lina (fatia 14):** `src/adaptadores/entenderPergunta.ts` tenta `POST /api/ajuda` (`{ pergunta, pessoas, regras }` → `{ tema, pessoa, regra, recado }`, só ids das listas enviadas) com o mesmo `VITE_EXTRATOR_LLM=1`; sem isso, ou com falha, demora (7 s) ou limite, valem as palavras-chave, e a tela diz. Perguntas prontas e id de regra na pergunta não chamam a rede; a mesma pergunta vem da memória; CPF, e-mail e telefone não saem do navegador. A rota (`api/_ajuda/`) segue a ordem comum: pergunta até 300 caracteres, 60 tokens, 5 s, 10 por minuto por IP, 300 por dia, US$ 0,10 por dia. Quem responde é `responder` (motor), com o contexto lido na hora e recortado pelo papel. A conversa mora no `Raiz`: sobrevive à troca de tela e some ao trocar de conta. A guarda em `src/arquitetura.test.ts` proíbe que ela importe o que grava, confirma, aprova ou paga. Ao vivo (02/12): 20 de 20 perguntas escritas pelo time, mediana de 0,6 s (`api/_ajuda/deepseek.vivo.test.ts`); é viabilidade, não validação.
- **Pergunta livre da Lina (03/12):** quando o `/api/ajuda` não acha tema e não é conselho nem ordem, `src/adaptadores/redigirResposta.ts` manda `POST /api/lina` com `{ pergunta, fatos }`. A ficha (`fatosDaAjuda`, em `src/dominio/explicacao/fatos.ts`) sai do contexto já recortado pelo papel: a herdeira só leva a própria parte; a pessoa de confiança e o analista, só o processo e as regras. A LLM devolve `{ texto, fatos, recado }`; o servidor apara (fatos que existem, números que estão neles) e o navegador confere de novo com `conferirRedacao` (números, números por extenso, nomes, recomendação). Recusou, a tela diz "não sei", como antes, e a resposta aceita mostra "De onde veio". Economia: cascata (o roteador de 60 tokens resolve os temas; só a pergunta de fora paga a ficha), instruções fixas, depois a ficha, depois a pergunta (o prefixo repetido entra no cache da DeepSeek, a ~2% do preço), sem histórico, 300 tokens de saída, mesma pergunta com a mesma ficha vem da memória. Limite: 6 por minuto por IP, 300 por dia, US$ 0,30 por dia. Ao vivo (03/12, `api/_lina/deepseek.vivo.test.ts`): 8 de 8 perguntas fora dos temas respondidas e conferidas; conselho, assunto de fora, injeção, soma pedida à IA e valor de outro herdeiro nunca viraram texto errado.
- **Rota da LLM (fatia 11):** a ordem é formato do pedido (texto até 4 000 caracteres, até 20 pessoas) → chave (sem ela, 503) → limite → DeepSeek (`deepseek-flash`, sem raciocínio, JSON, até 600 tokens de saída, 7 s) → formato da resposta (só os campos do contrato, até 10 suspeitas). Qualquer status diferente de 200 faz o navegador usar a reserva; a conferência de trecho, pessoa e país continua no motor (`receberSinal`).
  - **Limite:** 5 leituras por minuto por IP, 300 por dia e US$ 0,50 por dia. O custo é reservado pelo pior caso (preço de pico, entrada estimada com folga e o teto de saída) antes da chamada e acertado pelo uso real depois. Recusa: 429 com `Retry-After`, sem chamar a LLM.
  - **Limitação honesta:** o contador vive na memória da instância da função; instâncias paralelas da Vercel não o dividem. O teto final é o saldo pré-pago da conta da DeepSeek, sem recarga automática.
  - **Segredo:** a chave nunca vai ao navegador (sem prefixo `VITE_`; `src/arquitetura.test.ts` recusa `process.env` e `VITE_` com cara de chave no `src/`) nem ao repositório (`scripts/sem-segredos.mjs`, no `npm run check` e no CI). As respostas de erro não repetem a mensagem da LLM.
