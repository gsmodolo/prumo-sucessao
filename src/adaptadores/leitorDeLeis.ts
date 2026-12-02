// Fronteira com a LLM para as leis novas: transforma o texto colado numa sugestão de regras. Hoje só há a
// reserva, sem rede: a lei de exemplo do país C tem a proposta gravada. Outro texto não tem leitura.
// Em qualquer caso, o motor confere a sugestão (`proporRegras`) antes de ela virar proposta.
import { sugestaoLeiC, textoLeiC } from "../dados";
import type { OrigemDaProposta } from "../dominio";

export type Leitura = { origem: OrigemDaProposta; sugestao: unknown } | { origem: null };

const normalizar = (s: string) => s.replace(/\s+/g, " ").trim();

export function lerLeiDeExemplo(texto: string): Leitura {
  return normalizar(texto) === normalizar(textoLeiC) ? { origem: "exemplo", sugestao: sugestaoLeiC } : { origem: null };
}
