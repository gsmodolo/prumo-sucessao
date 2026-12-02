// A ordem comum das rotas que chamam a LLM: formato do pedido → chave → limite (reserva o pior custo) → LLM →
// formato da resposta. Qualquer resposta que não seja 200 faz o navegador usar a reserva. Nada daqui importa de src/.
import type { Limite } from "../_suspeitas/limite.js";

export type Lido<P> = { ok: true; pedido: P } | { ok: false; status: 400 | 413; erro: string };
/** Chama a LLM e devolve o JSON que ela escreveu e quanto custou, em dólar. */
export type Chamada<P> = (pedido: P, chave: string) => Promise<{ json: unknown; custoUsd: number }>;

export interface DepsDaRota<P> {
  /** A chave da LLM, lida só de variável de ambiente do servidor. Ausente ou vazia: 503. */
  chave: string | undefined;
  chamarLLM: Chamada<P>;
  limite: Limite;
  agora: () => number;
  /** Pior custo da chamada (entrada estimada + teto de saída), reservado antes de chamar. */
  custoMaximoUsd: (pedido: P) => number;
}

const responder = (status: number, corpo: unknown, extras: Record<string, string> = {}) =>
  Response.json(corpo, { status, headers: { "cache-control": "no-store", ...extras } });

/** O IP do cliente: o primeiro item do x-forwarded-for (a Vercel o preenche). */
const ipDe = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "desconhecido";

export function criarRotaDaLLM<P>(lerPedido: (corpo: unknown) => Lido<P>, aparar: (json: unknown, pedido: P) => unknown, { chave, chamarLLM, limite, agora, custoMaximoUsd }: DepsDaRota<P>) {
  return async (req: Request): Promise<Response> => {
    if (req.method !== "POST") return responder(405, { erro: "Use POST." }, { allow: "POST" });
    let corpo: unknown;
    try {
      corpo = await req.json();
    } catch {
      return responder(400, { erro: "Corpo não é JSON." });
    }
    const lido = lerPedido(corpo);
    if (!lido.ok) return responder(lido.status, { erro: lido.erro });

    const segredo = chave?.trim();
    if (!segredo) return responder(503, { erro: "LLM não configurada." });

    const reserva = limite.reservar(ipDe(req), custoMaximoUsd(lido.pedido), agora());
    if (!reserva.ok) return responder(429, { erro: "Limite de uso da LLM atingido.", motivo: reserva.motivo }, { "retry-after": String(reserva.tenteEmS) });

    let custo = 0;
    try {
      const resposta = await chamarLLM(lido.pedido, segredo);
      custo = resposta.custoUsd;
      const leitura = aparar(resposta.json, lido.pedido);
      if (!leitura) return responder(502, { erro: "A LLM respondeu fora do contrato." });
      return responder(200, leitura);
    } catch {
      // Sem detalhe do erro na resposta: ele pode citar cabeçalhos ou a chave.
      return responder(502, { erro: "A LLM não respondeu." });
    } finally {
      reserva.acertar(custo);
    }
  };
}
