// O ensaio do plano travado no inventário, na data da abertura: a mesma conta para a página do herdeiro e para a ajuda.
import { carregarHistorico } from "../adaptadores/historico";
import { carregarSinais } from "../adaptadores/sinais";
import { dataPlanoRiveraV1, familiaRiveraCadastrada, planoRiveraV1 } from "../dados";
import { type Caso, type Ensaio, type Regra, EnsaioImpossivel, aplicarEventos, ensaiar } from "../dominio";

/** O ensaio da versão do plano travada no caso, ou `null` se ela não está guardada ou não fecha. */
export function ensaioDoCaso(caso: Caso, regras: readonly Regra[]): Ensaio | null {
  // A mesma família que o assessor vê: o cadastro mais os eventos de vida confirmados.
  const familia = aplicarEventos(familiaRiveraCadastrada, carregarSinais().eventos);
  const versao = carregarHistorico(familia, planoRiveraV1, dataPlanoRiveraV1).find((v) => v.plano.versao === caso.planoVersao);
  if (!versao) return null;
  try {
    return ensaiar(versao.familia, versao.plano, regras, caso.abertoEm);
  } catch (erro) {
    if (erro instanceof EnsaioImpossivel) return null;
    throw erro;
  }
}
