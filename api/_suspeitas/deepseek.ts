// Adaptador da DeepSeek (API no formato da OpenAI): modelo `deepseek-flash`, sem modo de raciocínio
// (responde em ~1 a 3 s; o navegador desiste em 8 s), saída em JSON e teto de tokens.
// A chave chega por parâmetro e só vai no cabeçalho Authorization.
import type { ChamarLLM, PedidoDeLeitura } from "./rota.js";

const URL_DA_API = "https://api.deepseek.com/chat/completions";
const MODELO = "deepseek-flash";
export const MAX_TOKENS_SAIDA = 600;
const TEMPO_LIMITE_MS = 7000;

/** Preço de pico, o pior caso (US$ 0,30 por milhão de tokens de entrada e US$ 1,20 por milhão de saída). */
export const PRECO_USD_POR_TOKEN = { entrada: 0.3 / 1e6, saida: 1.2 / 1e6 };

export const INSTRUCOES = `Você lê anotações de reunião de um assessor de investimentos e aponta eventos de vida que podem mudar o planejamento sucessório de uma família.
Responda SOMENTE com JSON, neste formato:
{"suspeitas":[{"tipo":"mudanca-de-pais","pessoaId":"ana","pais":"B","trecho":"a Ana vai morar no país B"}]}

Regras:
- "tipo" é um destes: "mudanca-de-pais", "uniao", "separacao", "nascimento", "obito".
- "pessoaId" é o "id" de uma das pessoas da lista recebida. Se o evento não for de alguém da lista, ignore.
- "pais" só aparece em "mudanca-de-pais": a letra ou o nome do país de destino, como está no texto.
- "trecho" é uma cópia literal e curta do texto da anotação que mostra o evento. Nunca reescreva nem resuma.
- Só aponte o que o texto diz. Na dúvida, não aponte. Sem eventos, responda {"suspeitas":[]}.
- Você não dá conselho nem recomendação; só aponta suspeitas para o assessor confirmar.`;

const mensagemDoUsuario = ({ texto, pessoas }: PedidoDeLeitura) =>
  `Pessoas da família (JSON): ${JSON.stringify(pessoas)}\n\nAnotação:\n"""\n${texto}\n"""`;

/** Pior custo: entrada estimada com folga (2 caracteres por token) e o teto inteiro de saída. */
export function custoMaximoUsd(pedido: PedidoDeLeitura): number {
  const tokensDeEntrada = Math.ceil((INSTRUCOES.length + mensagemDoUsuario(pedido).length) / 2);
  return tokensDeEntrada * PRECO_USD_POR_TOKEN.entrada + MAX_TOKENS_SAIDA * PRECO_USD_POR_TOKEN.saida;
}

interface Conclusao {
  choices?: { message?: { content?: string } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

export function criarChamadaDeepSeek(buscar: typeof fetch): ChamarLLM {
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
    // Sem o uso informado, cobra o pior caso: o orçamento nunca vaza.
    const uso = dados.usage;
    const custoUsd =
      typeof uso?.prompt_tokens === "number" && typeof uso.completion_tokens === "number"
        ? uso.prompt_tokens * PRECO_USD_POR_TOKEN.entrada + uso.completion_tokens * PRECO_USD_POR_TOKEN.saida
        : custoMaximoUsd(pedido);
    return { json, custoUsd };
  };
}
