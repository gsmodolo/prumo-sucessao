// A carteira da demo: a Rivera com o estado vivo (histórico de versões e sinais guardados no navegador),
// as outras 49 famílias FICTÍCIAS (com as correções de plano que a assessora fez) e as que ela cadastrar. Quem decide o estado de cada uma é o motor (`avaliarCarteira`).
import { entradasCorrigidas } from "../adaptadores/carteira";
import { carregarFamilias, entradaDaCarteira } from "../adaptadores/familias";
import { carregarHistorico } from "../adaptadores/historico";
import { carregarSinais } from "../adaptadores/sinais";
import { dataPlanoRiveraV1 } from "../dados";
import { outrasFamiliasDaCarteira } from "../dados/carteira";
import { fatosDaRivera } from "./fatosDaRivera";
import { type FamiliaNaCarteira, type Historico, type Regra, type Sinais } from "../dominio";

/**
 * O que a Rivera tem por conferir. Enquanto ninguém leu a anotação da reunião (nenhuma suspeita registrada), ela
 * conta como uma pendência; depois, cada suspeita aberta conta uma. A carteira e a aba Mudanças usam esta mesma conta.
 */
export function pendenciasDaRivera(sinais: Sinais): { anotacaoPorLer: boolean; abertas: number; total: number } {
  const anotacaoPorLer = sinais.suspeitas.length === 0;
  const abertas = sinais.suspeitas.filter((s) => s.estado === "aberta").length;
  return { anotacaoPorLer, abertas, total: abertas + (anotacaoPorLer ? 1 : 0) };
}

/** A Rivera na carteira, com as pendências de `pendenciasDaRivera`. */
export function entradaRivera(historico: Historico, sinais: Sinais): FamiliaNaCarteira {
  const { familia, plano, data } = historico.at(-1)!;
  return {
    familia,
    plano,
    planoDesde: data,
    ultimoEvento: sinais.eventos.at(-1)?.confirmadoEm ?? null,
    sinaisPendentes: pendenciasDaRivera(sinais).total,
  };
}

export function entradasDaCarteira(historico: Historico, sinais: Sinais): FamiliaNaCarteira[] {
  return [entradaRivera(historico, sinais), ...outrasFamiliasDaCarteira];
}

/**
 * As famílias da carteira como estão agora no navegador: a Rivera com os eventos confirmados e as versões
 * do plano, as outras de partida e as cadastradas pela assessora (refeitas pelo cadastro com as regras em
 * vigor). É o único lugar que monta a lista; a carteira, a tela de leis e o cadastro a recebem pronta.
 */
export function lerEntradasDaCarteira(regras: readonly Regra[]): FamiliaNaCarteira[] {
  const sinais = carregarSinais();
  const partida = fatosDaRivera(sinais.eventos, regras);
  const historico = carregarHistorico(partida.familia, partida.plano, dataPlanoRiveraV1);
  const [rivera, ...outras] = entradasDaCarteira(historico, sinais);
  return [rivera!, ...entradasCorrigidas(outras), ...carregarFamilias(regras).map(entradaDaCarteira)];
}
