// Contexto regras: Jurisdição, Regra (dado, não código) e Proposta de regra.
// Interface pública do contexto: outros contextos importam só deste arquivo.
export type { Citacao, Efeito, Faixa, Jurisdicao, Regra, TipoBem, TipoEfeito } from "./tipos";
export { TIPOS_DE_BEM } from "./tipos";
export type { ResultadoJurisdicao, ResultadoRegra } from "./validador";
export { ehDataIso, validarJurisdicao, validarRegra } from "./validador";
export { regrasVigentes } from "./vigencia";
export type { EstadoDaProposta, OrigemDaProposta, PropostaDeRegra, ResultadoProposta } from "./proposta";
export { aplicarPropostas, aprovarProposta, proporRegras, recusarProposta } from "./proposta";
