// Contexto cartorio: Caso sucessório, Confirmação, Contestação, Parecer e Saída.
// Interface pública do contexto: outros contextos importam só deste arquivo.
export type { Aviso, Canal, Caso, Comando, Confirmacao, Contestacao, EstadoCaso, EventoCaso, ResultadoCaso } from "./tipos";
export { type AberturaDeCaso, abrirCaso, planoTravado, somarDias, transicionar } from "./caso";
