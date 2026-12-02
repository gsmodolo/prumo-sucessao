// A carteira da demo: a Rivera com o estado vivo (histórico de versões e sinais guardados no navegador)
// mais as outras 49 famílias FICTÍCIAS. Quem decide o estado de cada uma é o motor (`avaliarCarteira`).
import { carregarHistorico } from "../adaptadores/historico";
import { carregarSinais } from "../adaptadores/sinais";
import { dataPlanoRiveraV1, familiaRiveraCadastrada, planoRiveraV1 } from "../dados";
import { outrasFamiliasDaCarteira } from "../dados/carteira";
import { type FamiliaNaCarteira, type Historico, type Sinais, aplicarEventos } from "../dominio";

/**
 * A Rivera na carteira. Enquanto ninguém leu a anotação da reunião (nenhuma suspeita registrada), ela conta
 * como um sinal pendente; depois, cada suspeita aberta conta um.
 */
export function entradaRivera(historico: Historico, sinais: Sinais): FamiliaNaCarteira {
  const { familia, plano, data } = historico.at(-1)!;
  const anotacaoNaoLida = sinais.suspeitas.length === 0 ? 1 : 0;
  const abertas = sinais.suspeitas.filter((s) => s.estado === "aberta").length;
  return {
    familia,
    plano,
    planoDesde: data,
    ultimoEvento: sinais.eventos.at(-1)?.confirmadoEm ?? null,
    sinaisPendentes: anotacaoNaoLida + abertas,
  };
}

export function entradasDaCarteira(historico: Historico, sinais: Sinais): FamiliaNaCarteira[] {
  return [entradaRivera(historico, sinais), ...outrasFamiliasDaCarteira];
}

/**
 * As famílias da carteira como estão agora no navegador: a Rivera com os eventos confirmados e as versões
 * do plano, mais as outras. É o único lugar que monta a lista; a carteira e a tela de leis a recebem pronta.
 */
export function lerEntradasDaCarteira(): FamiliaNaCarteira[] {
  const sinais = carregarSinais();
  const historico = carregarHistorico(aplicarEventos(familiaRiveraCadastrada, sinais.eventos), planoRiveraV1, dataPlanoRiveraV1);
  return entradasDaCarteira(historico, sinais);
}
