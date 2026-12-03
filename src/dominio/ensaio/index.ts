// Contexto ensaio: Ensaio, Recebimento, Alerta e Checagens "e se".
// Interface pública do contexto: outros contextos importam só deste arquivo.
export type { Alerta, Checagem, Checagens, Ensaio, Parcela, Recebimento, TipoAlerta, TipoChecagem } from "./tipos";
export { EnsaioImpossivel, ensaiar } from "./ensaiar";
export { checar, partilhaPadraoDe, retirarPessoa } from "./checagens";
