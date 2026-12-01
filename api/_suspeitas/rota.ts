// A rota POST /api/suspeitas, sem dependência da plataforma: recebe um Request e devolve um Response.
// Ordem: formato do pedido → chave → limite (reserva o pior custo) → LLM → formato da resposta.
// Qualquer resposta que não seja 200 faz o navegador usar a leitura de reserva (src/adaptadores/extrator.ts),
// então a demo nunca para por causa da LLM. O motor confere cada suspeita depois (trecho, pessoa, país).
// Nada daqui importa de src/ (regra de docs/arquitetura.md, guardada em src/arquitetura.test.ts).
import type { Limite } from "./limite.js";

export interface PessoaDoPedido {
  id: string;
  nome: string;
  residencia?: string;
}
export interface PedidoDeLeitura {
  texto: string;
  pessoas: PessoaDoPedido[];
}
/** Chama a LLM e devolve o JSON que ela escreveu e quanto custou, em dólar. */
export type ChamarLLM = (pedido: PedidoDeLeitura, chave: string) => Promise<{ json: unknown; custoUsd: number }>;

export const LIMITES_DO_PEDIDO = { textoMax: 4000, pessoasMax: 20, campoMax: 80, suspeitasMax: 10, trechoMax: 400 } as const;
// Cópia dos tipos de `TipoDeEvento` (src/dominio/sinais): a função não importa do src/. Se divergir, o motor
// recusa a suspeita na conferência, então a cópia só apara o formato.
const TIPOS = ["mudanca-de-pais", "uniao", "separacao", "nascimento", "obito"];

export interface DepsDaRota {
  /** A chave da LLM, lida só de variável de ambiente do servidor. Ausente ou vazia: 503. */
  chave: string | undefined;
  chamarLLM: ChamarLLM;
  limite: Limite;
  agora: () => number;
  /** Pior custo da chamada (entrada estimada + teto de saída), reservado antes de chamar. */
  custoMaximoUsd?: (pedido: PedidoDeLeitura) => number;
}

const responder = (status: number, corpo: unknown, extras: Record<string, string> = {}) =>
  Response.json(corpo, { status, headers: { "cache-control": "no-store", ...extras } });

type Lido = { ok: true; pedido: PedidoDeLeitura } | { ok: false; status: 400 | 413; erro: string };

function lerPedido(corpo: unknown): Lido {
  const c = corpo as { texto?: unknown; pessoas?: unknown } | null;
  if (typeof c !== "object" || c === null) return { ok: false, status: 400, erro: "Corpo deve ser um objeto JSON." };
  if (typeof c.texto !== "string" || c.texto.trim() === "") return { ok: false, status: 400, erro: "Falta o texto." };
  if (!Array.isArray(c.pessoas) || c.pessoas.length === 0) return { ok: false, status: 400, erro: "Falta a lista de pessoas." };
  if (c.texto.length > LIMITES_DO_PEDIDO.textoMax) return { ok: false, status: 413, erro: "Texto longo demais." };
  if (c.pessoas.length > LIMITES_DO_PEDIDO.pessoasMax) return { ok: false, status: 413, erro: "Pessoas demais." };
  const curta = (v: unknown) => typeof v === "string" && v.length > 0 && v.length <= LIMITES_DO_PEDIDO.campoMax;
  const pessoas: PessoaDoPedido[] = [];
  for (const p of c.pessoas as { id?: unknown; nome?: unknown; residencia?: unknown }[]) {
    if (typeof p !== "object" || p === null || !curta(p.id) || !curta(p.nome)) return { ok: false, status: 400, erro: "Pessoa sem id ou nome." };
    pessoas.push({ id: p.id as string, nome: p.nome as string, ...(curta(p.residencia) ? { residencia: p.residencia as string } : {}) });
  }
  return { ok: true, pedido: { texto: c.texto, pessoas } };
}

/** Só o formato: tipo conhecido, pessoa e trecho em texto, país opcional. Campos a mais saem; há teto de itens. */
function aparar(json: unknown): { tipo: string; pessoaId: string; pais?: string; trecho: string }[] | null {
  const lista = (json as { suspeitas?: unknown } | null)?.suspeitas;
  if (typeof json !== "object" || json === null || !Array.isArray(lista)) return null;
  return lista
    .filter((s): s is Record<string, unknown> => typeof s === "object" && s !== null)
    .filter((s) => TIPOS.includes(s.tipo as string) && typeof s.pessoaId === "string" && typeof s.trecho === "string")
    .slice(0, LIMITES_DO_PEDIDO.suspeitasMax)
    .map((s) => ({
      tipo: s.tipo as string,
      pessoaId: (s.pessoaId as string).slice(0, LIMITES_DO_PEDIDO.campoMax),
      ...(typeof s.pais === "string" && s.pais !== "" ? { pais: s.pais.slice(0, LIMITES_DO_PEDIDO.campoMax) } : {}),
      trecho: (s.trecho as string).slice(0, LIMITES_DO_PEDIDO.trechoMax),
    }));
}

/** O IP do cliente: o primeiro item do x-forwarded-for (a Vercel o preenche). */
const ipDe = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "desconhecido";

export function criarRota({ chave, chamarLLM, limite, agora, custoMaximoUsd = () => 0.001 }: DepsDaRota) {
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
    if (!segredo) return responder(503, { erro: "LLM não configurada; use a leitura de reserva." });

    const reserva = limite.reservar(ipDe(req), custoMaximoUsd(lido.pedido), agora());
    if (!reserva.ok) {
      return responder(429, { erro: "Limite de uso da LLM atingido; use a leitura de reserva.", motivo: reserva.motivo }, { "retry-after": String(reserva.tenteEmS) });
    }

    let custo = 0;
    try {
      const resposta = await chamarLLM(lido.pedido, segredo);
      custo = resposta.custoUsd;
      const suspeitas = aparar(resposta.json);
      if (!suspeitas) return responder(502, { erro: "A LLM respondeu fora do contrato." });
      return responder(200, { suspeitas });
    } catch {
      // Sem detalhe do erro na resposta: ele pode citar cabeçalhos ou a chave.
      return responder(502, { erro: "A LLM não respondeu." });
    } finally {
      reserva.acertar(custo);
    }
  };
}
