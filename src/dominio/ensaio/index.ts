// Contexto ensaio: Ensaio, Recebimento, Alerta e Checagens "e se".
// Interface pública do contexto: outros contextos importam só deste arquivo.
export type { Alerta, Ensaio, Parcela, Recebimento, TipoAlerta } from "./tipos";
export { EnsaioImpossivel, ensaiar } from "./ensaiar";
