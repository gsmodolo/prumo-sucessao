// A carteira da demo: a Rivera com o estado vivo (histórico de versões e sinais guardados no navegador)
// mais as outras 49 famílias FICTÍCIAS. Quem decide o estado de cada uma é o motor (`avaliarCarteira`).
import { outrasFamiliasDaCarteira } from "../dados/carteira";
import type { FamiliaNaCarteira, Historico, Sinais } from "../dominio";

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
