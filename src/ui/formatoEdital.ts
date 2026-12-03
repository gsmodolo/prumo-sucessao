// O edital público e o pedido de quem acha que tem direito à herança. Só lê o caso que o motor devolveu e monta o
// comando; quem aceita ou recusa o pedido é o motor, e quem decide é o analista.
import type { Caso, Comando } from "../dominio";

export type Edital =
  | { tipo: "nenhum" }
  /** O inventário existe, mas o óbito ainda não foi conferido: o edital não saiu. */
  | { tipo: "aguardando" }
  /** `correndo`: no dia de hoje (simulado), ainda dá para pedir. */
  | { tipo: "aberto"; abertoEm: string; prazoAte: string; correndo: boolean };

/** O que o edital mostra do inventário: só de quem é, quando abriu e o prazo. Nada de valor, plano ou herdeiros. */
export function editalDoCaso(caso: Caso | null, dia: string): Edital {
  if (!caso || caso.estado === "revogado") return { tipo: "nenhum" };
  if (!caso.prazoContestacaoAte) return { tipo: "aguardando" };
  const correndo = caso.estado === "em-contestacao" && dia <= caso.prazoContestacaoAte;
  return { tipo: "aberto", abertoEm: caso.abertoEm, prazoAte: caso.prazoContestacaoAte, correndo };
}

export type VinculoNoEdital = "filho" | "conjuge" | "outro";

export const VINCULOS_DO_EDITAL: { id: VinculoNoEdital; rotulo: string }[] = [
  { id: "filho", rotulo: "Filho ou filha" },
  { id: "conjuge", rotulo: "Cônjuge ou companheiro" },
  { id: "outro", rotulo: "Outro" },
];

export interface PedidoNoEdital {
  nome: string;
  vinculo: VinculoNoEdital;
  prova: string;
  contato: string;
}

/** Quem pede pelo edital, na demo. FICTÍCIO. */
export const RENATO = "renato";

const comPonto = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);

/**
 * O pedido vira contestação de Renato. Filho, filha, cônjuge ou companheiro pedem por parentesco: o pagamento
 * para até o analista decidir. "Outro" vira contestação sem fundamento. O contato não vai para o inventário.
 */
export function pedidoPeloEdital(p: PedidoNoEdital): Comando | { falta: string } {
  if (!p.nome.trim()) return { falta: "Diga o seu nome." };
  if (!p.prova.trim()) return { falta: "Diga o que você pode provar." };
  if (!p.contato.trim()) return { falta: "Diga como falar com você." };
  const prova = `Pode provar: ${comPonto(p.prova.trim())}`;
  if (p.vinculo === "outro") return { tipo: "contestar", motivo: `Diz ter direito à herança de Carlos. ${prova}`, por: RENATO, data: "" };
  const diz = p.vinculo === "filho" ? "Diz ser filho de Carlos." : "Diz ser cônjuge ou companheiro de Carlos.";
  return { tipo: "contestar", fundamento: "parentesco", motivo: `${diz} ${prova}`, por: RENATO, data: "" };
}
