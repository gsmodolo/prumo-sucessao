// A rota POST /api/propostas, sem dependência da plataforma: recebe o texto de uma lei (FICTÍCIA) e devolve
// a sugestão de regras escrita pela LLM. Mesma ordem da rota de suspeitas: formato do pedido → chave →
// limite (reserva o pior custo) → LLM → formato da resposta. Qualquer resposta que não seja 200 faz o
// navegador usar a proposta de exemplo. Quem confere a sugestão de verdade é o motor (`proporRegras`),
// e nada vale antes de uma pessoa aprovar. Nada daqui importa de src/.
import type { Limite } from "../_suspeitas/limite.js";

export interface PedidoDeLei {
  texto: string;
  /** As regras que já existem, como "id@versão": a LLM escolhe ids e versões que não colidem. */
  existentes: string[];
}
export type ChamarLLMDaLei = (pedido: PedidoDeLei, chave: string) => Promise<{ json: unknown; custoUsd: number }>;

export const LIMITES_DA_LEI = { textoMax: 6000, existentesMax: 100, campoMax: 20, regrasMax: 10 } as const;

export interface DepsDaRotaDePropostas {
  chave: string | undefined;
  chamarLLM: ChamarLLMDaLei;
  limite: Limite;
  agora: () => number;
  custoMaximoUsd?: (pedido: PedidoDeLei) => number;
}

const responder = (status: number, corpo: unknown, extras: Record<string, string> = {}) =>
  Response.json(corpo, { status, headers: { "cache-control": "no-store", ...extras } });

type Lido = { ok: true; pedido: PedidoDeLei } | { ok: false; status: 400 | 413; erro: string };

function lerPedido(corpo: unknown): Lido {
  const c = corpo as { texto?: unknown; existentes?: unknown } | null;
  if (typeof c !== "object" || c === null) return { ok: false, status: 400, erro: "Corpo deve ser um objeto JSON." };
  if (typeof c.texto !== "string" || c.texto.trim() === "") return { ok: false, status: 400, erro: "Falta o texto da lei." };
  if (c.texto.length > LIMITES_DA_LEI.textoMax) return { ok: false, status: 413, erro: "Texto longo demais." };
  const existentes = c.existentes ?? [];
  if (!Array.isArray(existentes)) return { ok: false, status: 400, erro: "existentes deve ser uma lista." };
  if (existentes.length > LIMITES_DA_LEI.existentesMax) return { ok: false, status: 413, erro: "Regras demais." };
  if (!existentes.every((e) => typeof e === "string" && e.length <= LIMITES_DA_LEI.campoMax)) {
    return { ok: false, status: 400, erro: "existentes deve listar textos curtos." };
  }
  return { ok: true, pedido: { texto: c.texto, existentes: existentes as string[] } };
}

/** Só a casca: um objeto com uma lista curta de regras. O conteúdo de cada regra é o motor quem confere. */
function aparar(json: unknown): Record<string, unknown> | null {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return null;
  const { pais, nome, regras } = json as Record<string, unknown>;
  if (!Array.isArray(regras) || regras.length === 0 || regras.length > LIMITES_DA_LEI.regrasMax) return null;
  return { pais, nome, regras };
}

const ipDe = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "desconhecido";

export function criarRotaDePropostas({ chave, chamarLLM, limite, agora, custoMaximoUsd = () => 0.002 }: DepsDaRotaDePropostas) {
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
    if (!segredo) return responder(503, { erro: "LLM não configurada; use a proposta de exemplo." });

    const reserva = limite.reservar(ipDe(req), custoMaximoUsd(lido.pedido), agora());
    if (!reserva.ok) {
      return responder(429, { erro: "Limite de uso da LLM atingido; use a proposta de exemplo.", motivo: reserva.motivo }, { "retry-after": String(reserva.tenteEmS) });
    }

    let custo = 0;
    try {
      const resposta = await chamarLLM(lido.pedido, segredo);
      custo = resposta.custoUsd;
      const sugestao = aparar(resposta.json);
      if (!sugestao) return responder(502, { erro: "A LLM respondeu fora do contrato." });
      return responder(200, { sugestao });
    } catch {
      return responder(502, { erro: "A LLM não respondeu." });
    } finally {
      reserva.acertar(custo);
    }
  };
}
