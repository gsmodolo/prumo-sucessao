// Fronteira com o armazenamento para as leis novas: as propostas de regra e a decisão de cada uma.
// Ao carregar, cada proposta guardada passa de novo pelo motor (proporRegras, aprovar, recusar), na ordem
// em que veio: dado velho ou adulterado não entra nas regras. Se uma falhar, a demo volta às regras de partida.
import { type PropostaDeRegra, type Regra, aplicarPropostas, aprovarProposta, proporRegras, recusarProposta } from "../dominio";
import { type Guarda, gravar, lerConferido } from "./armazenamento";

export const CHAVE_LEIS = "prumo:leis:v1";

function refazer(bruto: unknown, base: readonly Regra[]): PropostaDeRegra[] | null {
  if (!Array.isArray(bruto)) return null;
  const propostas: PropostaDeRegra[] = [];
  for (const g of bruto as Partial<PropostaDeRegra>[]) {
    if (typeof g !== "object" || g === null) return null;
    const vigor = aplicarPropostas(base, propostas);
    const p = proporRegras(
      {
        id: String(g.id),
        textoDaLei: typeof g.textoDaLei === "string" ? g.textoDaLei : "",
        sugestao: { pais: g.pais, nome: g.nome, regras: g.regras },
        origem: g.origem === "llm" ? "llm" : "exemplo",
        data: String(g.propostaEm),
      },
      vigor,
    );
    if (!p.ok) return null;
    const decisao = { por: String(g.decididaPor), data: String(g.decididaEm) };
    const r =
      g.estado === "aprovada"
        ? aprovarProposta(p.proposta, vigor, decisao)
        : g.estado === "recusada"
          ? recusarProposta(p.proposta, decisao)
          : g.estado === "pendente"
            ? p
            : null;
    if (!r?.ok) return null;
    propostas.push(r.proposta);
  }
  return propostas;
}

export function carregarPropostas(base: readonly Regra[], guarda?: Guarda | null): PropostaDeRegra[] {
  return lerConferido(CHAVE_LEIS, (bruto) => refazer(bruto, base), [], guarda);
}

export function guardarPropostas(propostas: readonly PropostaDeRegra[], guarda?: Guarda | null): void {
  gravar(CHAVE_LEIS, propostas.length === 0 ? null : propostas, guarda);
}
