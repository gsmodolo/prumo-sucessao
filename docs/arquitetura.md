# Arquitetura

Rascunho 1 (30/11). Domínio: `dominio.md`. Decisão: `decisoes/004-arquitetura.md` (repositório de planejamento).

**Princípio:** *Domain first. AI second. Architecture always.* O domínio é um **motor puro** em `src/dominio/`. Todo o resto é casca fina em volta dele.

```mermaid
flowchart LR
  UI["ui/ (React, telas por papel)"] --> M["dominio/index.ts<br/>(interface pública do motor)"]
  UI --> AD["adaptadores/<br/>(LLM, armazenamento, relógio)"]
  AD --> M
  DADOS["dados/<br/>(família Rivera e regras A, B, C em JSON, FICTÍCIOS)"] --> M
  FN["api/<br/>(Vercel Function: proxy da LLM com limite)"] -.HTTP.-> AD
```

## Pastas
| Pasta | O que vive ali | Pode importar |
|---|---|---|
| `src/dominio/<contexto>/` | Um contexto do domínio; a interface é o `index.ts` | Só o próprio motor, e outros contextos pelo `index.ts` |
| `src/dados/` | Seed FICTÍCIO e regras como dado (JSON) | `dominio/index.ts` |
| `src/adaptadores/` | Fronteira com o mundo: LLM (rede ou resposta gravada), `localStorage`, relógio | `dominio/index.ts` |
| `src/ui/` | React: carteira, ficha, ensaio, cartório, seletor de papel | `dominio/index.ts`, `adaptadores/`, `dados/` |
| `api/` | Vercel Function: proxy da LLM (chegará na fatia 9), com a chave numa variável de ambiente da Vercel | Nada do `src/` |

## Contextos e interfaces (o desenho exato sai do TDD de cada fatia)
| Contexto | Interface pública prevista | Invariantes | Depende de |
|---|---|---|---|
| cadastro | versionar o plano: (plano, mudança) → nova versão ou recusa | 1, 5, 10 | nada |
| regras | validar uma regra ou proposta (JSON) | 7, 11 | nada |
| ensaio | `ensaiar(família, plano, regras, data)` → recebimentos e alertas | 7 | cadastro, regras |
| sinais | confirmar ou descartar uma suspeita; a porta `ExtratorDeSuspeitas` | 2 | cadastro |
| carteira | reensaiar a carteira: (famílias, regras) → famílias que mudaram | 7 | ensaio |
| cartorio | transição: (caso, comando) → (caso, eventos); executar → distribuição | 3, 4, 5, 6, 12, 13 | ensaio, cadastro, regras |
| auditoria | anexar e verificar a cadeia | 9 | nada |
| explicacao | a Lina: (ensaio ou parecer) → texto | 8 | ensaio, cartorio |

- **Ensaio = execução** (invariante 6) é arquitetura, não só teste: o cartório **chama a mesma função** do ensaio para distribuir. Não existe um segundo cálculo.
- A transição do caso devolve **eventos de domínio** com os nomes do `dominio.md`. A auditoria anexa um registro por evento.
- **Tempo, aleatoriedade, LLM e hash** entram por parâmetro: a data-base, o gerador, a porta do extrator e a função de hash. Por isso o motor é determinístico e testável com fast-check.
- O hash do navegador é `src/adaptadores/sha256.ts` (SHA-256 síncrono, porque o `crypto.subtle` é assíncrono), conferido contra o SHA-256 do Node em teste. Nos testes do motor, o hash é o do Node.

## Guardas automáticas (`src/arquitetura.test.ts`, rodam no CI)
1. O motor só importa o próprio motor: nada de React, UI, adaptadores ou pacotes.
2. O motor é puro: sem `Date.now()`, `new Date()` sem argumento, `Math.random()`, `fetch` ou APIs do navegador.
3. Um contexto importa outro só pelo `index.ts`.
4. Fora do motor, importa-se só `dominio/index.ts`.
5. Nenhum texto do produto tem linguagem de recomendação (checagem estática da invariante 8).
6. Nenhum dado parece um CPF.

Também roda no CI: `npm run licencas`, que falha com qualquer dependência fora da lista permissiva, inclusive as indiretas.

## Commits (regra dura)
- **Nenhum commit leva coautoria** (`Co-Authored-By`).
- O hook `.githooks/commit-msg` (ligado pelo `npm install`) e o passo "Commits sem coautoria" do CI (`scripts/sem-coautoria.mjs`) verificam as mensagens. Nunca usar `--no-verify`.
- A Vercel (plano Hobby, repositório privado) só publica commits do dono da conta. Por isso o PR de outra pessoa entra na `main` só por **merge commit feito pelo P1**, nunca por squash ou rebase.

## Execução e deploy
- **Navegador:** o estado fica em memória, salvo em `localStorage` por um adaptador. "Reiniciar demo" recarrega o seed.
- **Vercel:** detecta o Vite sozinha (build `npm run build`, saída `dist`), com Node 24 pelo `engines` do `package.json`. Cada PR ganha uma URL de preview, mas **o preview pede login da Vercel** (Standard Protection). Por isso, a demo entregue é sempre o domínio de produção (`<projeto>.vercel.app`), que é público.
- **LLM:** é opcional. O adaptador (`src/adaptadores/extrator.ts`) tenta a Vercel Function `POST /api/suspeitas` (`{ texto, pessoas }` → `{ suspeitas: [{ tipo, pessoaId, pais?, trecho }] }`) só quando o build tem `VITE_EXTRATOR_LLM=1`; sem isso, ou com falha, demora (8 s), limite estourado ou resposta fora do contrato, usa a leitura de reserva, sem rede, e a tela mostra "modo demonstração". Assim não há 404 no console antes de a rota existir (fatia 9).
