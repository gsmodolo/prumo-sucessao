// Os fatos da Rivera como a assessora os vê: o cadastro mais os eventos de vida confirmados (mudança de país e óbito).
// A conta é do motor (`aplicarEventosAosFatos`); aqui só se juntam os dados da demo e o dia de hoje.
import { hoje } from "../adaptadores/relogio";
import { familiaRiveraCadastrada, planoRiveraV1 } from "../dados";
import { type EventoDeVida, type FatosDaFamilia, type Regra, aplicarEventosAosFatos } from "../dominio";

export function fatosDaRivera(eventos: readonly EventoDeVida[], regras: readonly Regra[]): FatosDaFamilia {
  return aplicarEventosAosFatos(familiaRiveraCadastrada, planoRiveraV1, eventos, regras, hoje());
}
