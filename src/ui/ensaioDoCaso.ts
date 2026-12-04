// O ensaio do plano travado no inventário, na data da abertura: a mesma conta para a página do herdeiro e para a ajuda.
import { carregarHistorico } from "../adaptadores/historico";
import { carregarSinais } from "../adaptadores/sinais";
import { dataPlanoRiveraV1 } from "../dados";
import { fatosDaRivera } from "./fatosDaRivera";
import { type Caso, type Ensaio, type Regra, EnsaioImpossivel, ensaiar, regrasDoCaso } from "../dominio";

/** A versão do plano travada no caso, com a família daquela versão; `undefined` se ela não está guardada. */
function versaoDoCaso(caso: Caso, regras: readonly Regra[]) {
  // A mesma família que o assessor vê: o cadastro mais os eventos de vida confirmados.
  const partida = fatosDaRivera(carregarSinais().eventos, regras);
  return carregarHistorico(partida.familia, partida.plano, dataPlanoRiveraV1).find((v) => v.plano.versao === caso.planoVersao);
}

/** O que o titular deixou escrito na versão travada do plano. */
export const instrucoesDoCaso = (caso: Caso, regras: readonly Regra[]): string[] => versaoDoCaso(caso, regras)?.plano.instrucoes ?? [];

/** O ensaio da versão do plano travada no caso, ou `null` se ela não está guardada ou não fecha. */
export function ensaioDoCaso(caso: Caso, regras: readonly Regra[]): Ensaio | null {
  if (caso.execucao) return caso.execucao.distribuicao;
  const regrasDaAbertura = regrasDoCaso(caso, regras);
  if (!regrasDaAbertura) return null;
  const versao = versaoDoCaso(caso, regrasDaAbertura);
  if (!versao) return null;
  try {
    return ensaiar(versao.familia, versao.plano, regrasDaAbertura, caso.abertoEm);
  } catch (erro) {
    if (erro instanceof EnsaioImpossivel) return null;
    throw erro;
  }
}
