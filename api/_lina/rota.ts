// A rota POST /api/lina: pergunta livre, quando nenhum tema da ajuda serve. A LLM redige com a ficha de fatos que
// o navegador manda (já recortada pelo papel) e devolve o texto com os ids dos fatos citados. Daqui só sai o que
// passa na conferência: fatos que existem, todo número do texto num fato citado, sem recomendação. O navegador
// confere de novo (`conferirRedacao`, em src/) antes de mostrar. Pergunta com CPF, e-mail ou telefone é recusada
// antes de qualquer chamada. Nada daqui importa de src/.
import { type Chamada, type DepsDaRota, type Lido, criarRotaDaLLM } from "../_comum/rota.js";
import { dadoPessoalNoTexto } from "../_familias/rota.js";

export interface FatoDaFicha {
  id: string;
  texto: string;
}
export interface PedidoDaLina {
  pergunta: string;
  fatos: FatoDaFicha[];
}
export type ChamarLLMDaLina = Chamada<PedidoDaLina>;

export const LIMITES_DA_LINA = { perguntaMax: 300, fatosMax: 120, fatoMax: 900, fichaMax: 32_000, respostaMax: 640 } as const;
export const RECADOS = ["conselho", "acao", "fora", "sem-fato"] as const;

function lerPedido(corpo: unknown): Lido<PedidoDaLina> {
  const c = corpo as { pergunta?: unknown; fatos?: unknown } | null;
  if (typeof c?.pergunta !== "string" || c.pergunta.trim() === "") return { ok: false, status: 400, erro: "Falta a pergunta." };
  if (c.pergunta.length > LIMITES_DA_LINA.perguntaMax) return { ok: false, status: 413, erro: "Pergunta longa demais." };
  const dado = dadoPessoalNoTexto(c.pergunta);
  if (dado) return { ok: false, status: 400, erro: `Tire o ${dado} da pergunta antes de enviar.` };
  const { fatos } = c;
  if (!Array.isArray(fatos) || fatos.length === 0) return { ok: false, status: 400, erro: "Falta a ficha de fatos." };
  if (fatos.length > LIMITES_DA_LINA.fatosMax) return { ok: false, status: 413, erro: "Ficha longa demais." };
  const ok = fatos.every(
    (f: unknown) =>
      typeof f === "object" && f !== null && /^F\d{1,3}$/.test(String((f as FatoDaFicha).id)) && typeof (f as FatoDaFicha).texto === "string" && (f as FatoDaFicha).texto.length <= LIMITES_DA_LINA.fatoMax,
  );
  if (!ok) return { ok: false, status: 400, erro: "fatos fora do formato." };
  const lista = (fatos as FatoDaFicha[]).map(({ id, texto }) => ({ id, texto: texto.replace(/\s+/g, " ").trim() }));
  if (lista.reduce((s, f) => s + f.texto.length, 0) > LIMITES_DA_LINA.fichaMax) return { ok: false, status: 413, erro: "Ficha longa demais." };
  return { ok: true, pedido: { pergunta: c.pergunta, fatos: lista } };
}

const numeros = (s: string) => s.match(/\d+(?:[.,]\d+)*/g) ?? [];

/** Texto com fatos que existem e números que estão neles; ou só o recado. O resto vira "sem-fato". */
export function aparar(json: unknown, pedido: PedidoDaLina): { texto: string; fatos: string[]; recado: string } {
  const sem = { texto: "", fatos: [], recado: "sem-fato" };
  if (typeof json !== "object" || json === null || Array.isArray(json)) return sem;
  const { texto, fatos, recado } = json as Record<string, unknown>;
  const dado = RECADOS.find((r) => r === recado);
  if (dado) return { texto: "", fatos: [], recado: dado };
  if (typeof texto !== "string" || !Array.isArray(fatos)) return sem;
  const t = texto.replace(/\s+/g, " ").trim();
  if (t === "" || t.length > LIMITES_DA_LINA.respostaMax) return sem;
  const ids = [...new Set(fatos.filter((f): f is string => typeof f === "string"))];
  const citados = pedido.fatos.filter((f) => ids.includes(f.id));
  if (citados.length === 0 || citados.length !== ids.length) return sem;
  const daFonte = new Set(citados.flatMap((f) => numeros(f.texto)));
  if (numeros(t).some((n) => !daFonte.has(n))) return sem;
  return { texto: t, fatos: ids, recado: "" };
}

export const criarRotaDaLina = (deps: DepsDaRota<PedidoDaLina>) => criarRotaDaLLM(lerPedido, aparar, deps);
