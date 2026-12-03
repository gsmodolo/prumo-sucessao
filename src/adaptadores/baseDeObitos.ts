// A base de óbitos da demo: simulada, sem rede, com registros FICTÍCIOS. Quem consulta a porta (`BaseDeObitos`)
// não sabe a diferença. No Brasil, a fonte real seria a situação do CPF na Receita ou um serviço de alerta de óbito.
import type { BaseDeObitos, ObitoEncontrado } from "../dominio";

/** Devolve, entre as pessoas consultadas, só as que constam nos registros. */
export function baseDeObitosSimulada(registros: readonly ObitoEncontrado[]): BaseDeObitos {
  return async (pessoas) => registros.filter((r) => pessoas.some((p) => p.id === r.pessoaId)).map((r) => ({ ...r }));
}

/** O caso de demonstração (FICTÍCIO): a base acusa o óbito de Bruno, filho do titular e único tutor da Sofia. */
export const obitoDeBrunoNaDemo: ObitoEncontrado = { pessoaId: "bruno", data: "2026-11-28" };
