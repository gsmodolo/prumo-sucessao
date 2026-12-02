// Proposta de regra: o caminho de uma lei nova até o motor. A sugestão (da LLM ou a de exemplo, gravada)
// passa pelo mesmo validador das regras em JSON e pela conferência contra as regras de hoje; vira uma
// proposta pendente, que só vale depois que uma pessoa a aprova (pendente → aprovada | recusada, uma vez só).
// Invariante 11: o país novo entra como dado, sem mudar código.
import type { Regra, TipoEfeito } from "./tipos";
import { validarJurisdicao } from "./validador";

export type EstadoDaProposta = "pendente" | "aprovada" | "recusada";
/** De onde veio a sugestão: lida pela LLM ou a de exemplo, gravada (a reserva sem rede). */
export type OrigemDaProposta = "llm" | "exemplo";

export interface PropostaDeRegra {
  id: string;
  pais: string;
  nome: string;
  /** O texto da lei como foi colado: a tela o mostra ao lado das regras propostas. */
  textoDaLei: string;
  regras: Regra[];
  origem: OrigemDaProposta;
  estado: EstadoDaProposta;
  /** Data ISO. */
  propostaEm: string;
  decididaEm?: string;
  decididaPor?: string;
}

export type ResultadoProposta = { ok: true; proposta: PropostaDeRegra } | { ok: false; erros: string[] };

/** Efeitos que um país só pode ter uma vez: duas regras destas no mesmo país deixariam o motor sem saber qual vale. */
const UM_POR_PAIS: ReadonlySet<TipoEfeito> = new Set<TipoEfeito>([
  "partilha-padrao",
  "exige-representante-local",
  "imposto-de-entrada",
  "uniao-sem-escritura",
  "menor-exige-tutor",
  "verificacao-do-obito",
]);

/** O que impede as regras propostas de conviver com as de hoje. */
function conflitos(propostas: readonly Regra[], atuais: readonly Regra[]): string[] {
  const erros: string[] = [];
  for (const r of propostas) {
    if (atuais.some((a) => a.id === r.id && a.versao === r.versao)) erros.push(`a regra ${r.id} versão ${r.versao} já existe`);
  }
  const ids = new Map<string, Set<string>>();
  for (const r of [...atuais, ...propostas]) {
    if (!UM_POR_PAIS.has(r.efeito.tipo)) continue;
    const chave = `${r.pais}|${r.efeito.tipo}`;
    ids.set(chave, (ids.get(chave) ?? new Set()).add(r.id));
  }
  for (const [chave, conjunto] of ids) {
    if (conjunto.size < 2) continue;
    const [pais, tipo] = chave.split("|");
    if (!propostas.some((r) => conjunto.has(r.id))) continue;
    erros.push(`o país ${pais} teria duas regras de ${tipo}: ${[...conjunto].sort().join(" e ")}`);
  }
  return erros;
}

export function proporRegras(
  entrada: { id: string; textoDaLei: string; sugestao: unknown; origem: OrigemDaProposta; data: string },
  regrasAtuais: readonly Regra[],
): ResultadoProposta {
  const erros: string[] = [];
  if (entrada.textoDaLei.trim() === "") erros.push("falta o texto da lei");
  const j = validarJurisdicao(entrada.sugestao);
  if (!j.ok) return { ok: false, erros: [...erros, ...j.erros] };
  if (j.jurisdicao.regras.length === 0) erros.push("a proposta não traz nenhuma regra");
  // A lei colada vira regra de um país inventado: a LLM não pode promover nada a regra real, nem com fonte.
  for (const r of j.jurisdicao.regras) {
    if (r.ficticia !== true) erros.push(`a regra ${r.id} precisa ser FICTÍCIA: a demonstração não afirma regra de país real`);
  }
  erros.push(...conflitos(j.jurisdicao.regras, regrasAtuais));
  if (erros.length > 0) return { ok: false, erros };
  return {
    ok: true,
    proposta: {
      id: entrada.id,
      pais: j.jurisdicao.pais,
      nome: j.jurisdicao.nome,
      textoDaLei: entrada.textoDaLei,
      regras: j.jurisdicao.regras,
      origem: entrada.origem,
      estado: "pendente",
      propostaEm: entrada.data,
    },
  };
}

type Decisao = { por: string; data: string };

const jaDecidida = (p: PropostaDeRegra): ResultadoProposta => ({
  ok: false,
  erros: [`a proposta já foi ${p.estado}`],
});

/** Aprovar confere de novo contra as regras de hoje: outra lei pode ter sido aprovada desde a proposta. */
export function aprovarProposta(proposta: PropostaDeRegra, regrasAtuais: readonly Regra[], { por, data }: Decisao): ResultadoProposta {
  if (proposta.estado !== "pendente") return jaDecidida(proposta);
  const erros = conflitos(proposta.regras, regrasAtuais);
  if (erros.length > 0) return { ok: false, erros };
  return { ok: true, proposta: { ...proposta, estado: "aprovada", decididaEm: data, decididaPor: por } };
}

export function recusarProposta(proposta: PropostaDeRegra, { por, data }: Decisao): ResultadoProposta {
  if (proposta.estado !== "pendente") return jaDecidida(proposta);
  return { ok: true, proposta: { ...proposta, estado: "recusada", decididaEm: data, decididaPor: por } };
}

/** As regras em vigor: as de partida mais as das propostas aprovadas, na ordem em que vieram. Pendente e recusada não contam. */
export function aplicarPropostas(base: readonly Regra[], propostas: readonly PropostaDeRegra[]): Regra[] {
  return [...base, ...propostas.filter((p) => p.estado === "aprovada").flatMap((p) => p.regras)];
}
