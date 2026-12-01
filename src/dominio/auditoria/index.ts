// Contexto auditoria: a cadeia de registros com hash.
// Interface pública do contexto: outros contextos importam só deste arquivo.
export type { Ancora, Hash, Lancamento, Papel, Registro, Verificacao } from "./cadeia";
export { GENESE, anexar, conferirEventos, lancamentosDoCaso, verificar } from "./cadeia";
