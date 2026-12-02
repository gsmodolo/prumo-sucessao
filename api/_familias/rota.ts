// A rota POST /api/familias: recebe o texto em que o assessor descreve uma família (FICTÍCIA) e devolve o que a LLM
// leu. Texto com CPF, e-mail ou telefone é recusado antes de qualquer chamada. Aqui só se apara a casca: quem confere
// cada campo contra o texto é o motor (`conferirRascunho`), e nada entra na carteira sem uma pessoa cadastrar.
// Nada daqui importa de src/.
import { type Chamada, type DepsDaRota, type Lido, criarRotaDaLLM } from "../_comum/rota.js";

export interface PedidoDeFamilia {
  texto: string;
}
export type ChamarLLMDaFamilia = Chamada<PedidoDeFamilia>;

export const LIMITES_DA_FAMILIA = { textoMin: 20, textoMax: 4000, itensMax: 60 } as const;

/** Cópia de `dadoPessoalNoTexto` (src/dominio/cadastro); o teste da rota confere as duas com os mesmos exemplos. */
export function dadoPessoalNoTexto(texto: string): "CPF" | "e-mail" | "telefone" | null {
  if (/(?<![\d.,])\d{3}[.\s]?\d{3}[.\s]?\d{3}[-\s]?\d{2}(?![\d.,]\d|\d)/.test(texto)) return "CPF";
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(texto)) return "e-mail";
  if (/(?<![\d.,/])(?:\(?\d{2}\)?\s?)?9?\d{4}-\d{4}(?!\d)|(?<![\d.,/])\(\d{2}\)\s?9?\d{4}\s?\d{4}(?!\d)/.test(texto)) return "telefone";
  return null;
}

function lerPedido(corpo: unknown): Lido<PedidoDeFamilia> {
  const texto = (corpo as { texto?: unknown } | null)?.texto;
  if (typeof texto !== "string" || texto.trim().length < LIMITES_DA_FAMILIA.textoMin) return { ok: false, status: 400, erro: "Falta o texto." };
  if (texto.length > LIMITES_DA_FAMILIA.textoMax) return { ok: false, status: 413, erro: "Texto longo demais." };
  const dado = dadoPessoalNoTexto(texto);
  if (dado) return { ok: false, status: 400, erro: `Tire o ${dado} do texto antes de enviar.` };
  return { ok: true, pedido: { texto } };
}

/** Só a casca: um objeto com listas curtas. Campos a mais saem. */
function aparar(json: unknown): { leitura: Record<string, unknown> } | null {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return null;
  const { sobrenome, titular, pessoas, bens, fora } = json as Record<string, unknown>;
  const lista = (v: unknown) => (Array.isArray(v) ? v.slice(0, LIMITES_DA_FAMILIA.itensMax) : []);
  const temTitular = typeof titular === "object" && titular !== null && !Array.isArray(titular);
  if (!temTitular && !Array.isArray(pessoas) && !Array.isArray(bens)) return null;
  return { leitura: { sobrenome, titular: temTitular ? titular : {}, pessoas: lista(pessoas), bens: lista(bens), fora: lista(fora) } };
}

export const criarRotaDeFamilias = (deps: DepsDaRota<PedidoDeFamilia>) => criarRotaDaLLM(lerPedido, aparar, deps);
