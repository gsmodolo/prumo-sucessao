// Adaptador da DeepSeek para leis: o mesmo modelo e o mesmo formato da leitura de anotações
// (`../_suspeitas/deepseek.ts`), com instruções que descrevem o vocabulário fixo de efeitos do motor.
// A chave chega por parâmetro e só vai no cabeçalho Authorization.
import type { ChamarLLMDaLei, PedidoDeLei } from "./rota.js";

const URL_DA_API = "https://api.deepseek.com/chat/completions";
const MODELO = "deepseek-flash";
export const MAX_TOKENS_SAIDA = 1500;
const TEMPO_LIMITE_MS = 12000;
const PRECO_USD_POR_TOKEN = { entrada: 0.3 / 1e6, saida: 1.2 / 1e6 };

export const INSTRUCOES = `Você transforma o texto de uma lei de herança de um país FICTÍCIO em regras estruturadas para um motor de regras.
Responda SOMENTE com JSON, neste formato:
{"pais":"C","nome":"País C (FICTÍCIO)","regras":[{"id":"C-1","pais":"C","versao":1,"vigenteDesde":"2026-12-01","ficticia":true,"titulo":"Representante local","texto":"...","efeito":{...}}]}

Cada regra tem um "efeito", e só existem estes (use exatamente os nomes dos campos):
- {"tipo":"exige-representante-local","prazoExtraMeses":{"min":4,"max":8},"custoExtraPercentual":{"min":1,"max":3},"documento":"..."}: quem mora no país e herda bens de outro país só recebe por representante local.
- {"tipo":"imposto-de-entrada","custoExtraPercentual":{"min":4,"max":6}}: quem mora no país e herda bens de outro país paga imposto.
- {"tipo":"partilha-padrao","fracaoConjuge":0.5}: sem plano, a fração do cônjuge (0 a 1); o resto vai aos filhos.
- {"tipo":"prazo-de-recebimento","tiposDeBem":["conta","investimento","imovel","previdencia"],"comBeneficiarioDesignado":false,"prazoMeses":{"min":6,"max":12},"custoPercentual":{"min":6,"max":10}}: prazo e custo para bens que estão no país.
- {"tipo":"uniao-sem-escritura","prazoExtraMeses":{...},"custoExtraPercentual":{...},"documento":"..."}
- {"tipo":"menor-exige-tutor","maioridade":18,"prazoExtraSemTutorMeses":{...}}
- {"tipo":"verificacao-do-obito","fonte":"registro civil do país C","confirmacoesExigidas":2,"confirmadores":3,"prazoContestacaoDias":30,"documentos":[]}: "fonte" é o registro oficial que confere a certidão de óbito; "documentos" lista só o que a lei pede além dela.
- {"tipo":"penalidade-de-resgate","tiposDeBem":["previdencia"],"percentual":3}

Regras:
- "id" é PAÍS-número (ex.: C-1). Não repita nenhum id@versão da lista de regras existentes recebida; para mudar uma regra existente, use o mesmo id com versão maior.
- "vigenteDesde" é a data AAAA-MM-DD em que a lei passa a valer, como está no texto.
- "ficticia" é sempre true. "texto" explica a regra em português simples, numa ou duas frases.
- Faixas são números com 0 ≤ min ≤ max; percentuais até 100.
- Só escreva o que o texto diz. Se a lei não couber em nenhum efeito, responda {"pais":"","nome":"","regras":[]}.
- Você não dá conselho nem recomendação.`;

const mensagemDoUsuario = ({ texto, existentes }: PedidoDeLei) =>
  `Regras existentes (id@versão): ${JSON.stringify(existentes)}\n\nTexto da lei:\n"""\n${texto}\n"""`;

export function custoMaximoUsd(pedido: PedidoDeLei): number {
  const tokensDeEntrada = Math.ceil((INSTRUCOES.length + mensagemDoUsuario(pedido).length) / 2);
  return tokensDeEntrada * PRECO_USD_POR_TOKEN.entrada + MAX_TOKENS_SAIDA * PRECO_USD_POR_TOKEN.saida;
}

interface Conclusao {
  choices?: { message?: { content?: string } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

export function criarChamadaDeepSeekDaLei(buscar: typeof fetch): ChamarLLMDaLei {
  return async (pedido, chave) => {
    const r = await buscar(URL_DA_API, {
      method: "POST",
      headers: { authorization: `Bearer ${chave}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: MODELO,
        messages: [
          { role: "system", content: INSTRUCOES },
          { role: "user", content: mensagemDoUsuario(pedido) },
        ],
        thinking: { type: "disabled" },
        response_format: { type: "json_object" },
        max_tokens: MAX_TOKENS_SAIDA,
        temperature: 0,
        stream: false,
      }),
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    });
    if (!r.ok) throw new Error(`DeepSeek respondeu ${r.status}`);
    const dados = (await r.json()) as Conclusao;
    const conteudo = dados.choices?.[0]?.message?.content?.trim();
    if (!conteudo) throw new Error("DeepSeek devolveu conteúdo vazio");
    const json: unknown = JSON.parse(conteudo);
    const uso = dados.usage;
    const custoUsd =
      typeof uso?.prompt_tokens === "number" && typeof uso.completion_tokens === "number"
        ? uso.prompt_tokens * PRECO_USD_POR_TOKEN.entrada + uso.completion_tokens * PRECO_USD_POR_TOKEN.saida
        : custoMaximoUsd(pedido);
    return { json, custoUsd };
  };
}
