// Chamada comum à DeepSeek: o modelo e o formato da leitura de anotações (`../_suspeitas/deepseek.ts`). As
// instruções, fixas, vão primeiro, e o que muda por último: o começo repetido sai mais barato pelo cache do provedor.
// A chave chega por parâmetro e só vai no cabeçalho Authorization.
import type { Chamada } from "./rota.js";

const URL_DA_API = "https://api.deepseek.com/chat/completions";
const MODELO = "deepseek-flash";
/** Preço de pico; o desconto do cache não entra na conta, para errar sempre para mais. */
const PRECO_USD_POR_TOKEN = { entrada: 0.3 / 1e6, saida: 1.2 / 1e6 };

interface Conclusao {
  choices?: { message?: { content?: string } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

export interface ConfigDaChamada<P> {
  instrucoes: string;
  mensagem: (pedido: P) => string;
  maxTokens: number;
  tempoLimiteMs: number;
}

/** Entrada estimada com folga (2 caracteres por token) mais o teto de saída. */
export const custoMaximo =
  <P>({ instrucoes, mensagem, maxTokens }: ConfigDaChamada<P>) =>
  (pedido: P): number =>
    Math.ceil((instrucoes.length + mensagem(pedido).length) / 2) * PRECO_USD_POR_TOKEN.entrada + maxTokens * PRECO_USD_POR_TOKEN.saida;

export function criarChamada<P>(buscar: typeof fetch, config: ConfigDaChamada<P>): Chamada<P> {
  return async (pedido, chave) => {
    const r = await buscar(URL_DA_API, {
      method: "POST",
      headers: { authorization: `Bearer ${chave}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: MODELO,
        messages: [
          { role: "system", content: config.instrucoes },
          { role: "user", content: config.mensagem(pedido) },
        ],
        thinking: { type: "disabled" },
        response_format: { type: "json_object" },
        max_tokens: config.maxTokens,
        temperature: 0,
        stream: false,
      }),
      signal: AbortSignal.timeout(config.tempoLimiteMs),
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
        : custoMaximo(config)(pedido);
    return { json, custoUsd };
  };
}
