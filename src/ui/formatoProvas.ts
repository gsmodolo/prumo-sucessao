// Como a aba "Testes" escreve o resultado de uma rodada. Só texto a partir dos números: nenhuma regra aqui.
// No código, as três checagens são as invariantes 6, 4 e 13; na tela, são o que nunca pode acontecer com um pagamento.
import { type Resumo, iguais } from "../provas";
import { dataPorExtenso } from "./formato";

export const numero = (n: number) => n.toLocaleString("pt-BR");
const plural = (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`;

/** A resposta em uma frase, com os números que vão em seminegrito, e o que ela quer dizer. */
export function fraseDasProvas(r: Resumo, total: number): { resumo: string; dados: string[]; detalhe: string } {
  if (r.casos < total) {
    const feitos = `${numero(r.casos)} de ${numero(total)}`;
    return { resumo: `Testando ${feitos} inventários.`, dados: [feitos], detalhe: "" };
  }
  const testados = plural(total, "inventário testado", "inventários testados");
  const errados = r.marcas.filter((m) => m === "falha").length;
  if (errados > 0) {
    const comErro = plural(errados, "pagamento errado", "pagamentos errados");
    return { resumo: `${testados}. ${comErro}.`, dados: [testados, comErro], detalhe: "O primeiro erro está descrito abaixo." };
  }
  const parados = total - r.executados;
  const pagos = plural(r.executados, "terminou pago", "terminaram pagos");
  const resto =
    parados === 0
      ? ""
      : ` ${parados === 1 ? "O outro parou" : `Os outros ${numero(parados)} pararam`} antes, como deviam: pedido revogado ou negado, contestação aberta ou etapa faltando.`;
  return { resumo: `${testados}. Nenhum pagamento errado.`, dados: [testados, "Nenhum pagamento errado"], detalhe: `${pagos}.${resto}` };
}

export interface Garantia {
  invariante: "4" | "6" | "13";
  titulo: string;
  explicacao: string;
  medida: string;
}

/** O que nunca pode acontecer com um pagamento, dito para quem não é técnico, com o que esta rodada mediu. */
export function garantias(r: Resumo): Garantia[] {
  return [
    {
      invariante: "6",
      titulo: "Pagar diferente do simulado",
      explicacao: "O pagamento segue a simulação do dia do óbito. Uma regra que muda depois não mexe no inventário.",
      medida: `${plural(r.executados, "pagamento comparado", "pagamentos comparados")} com a simulação, ao centavo. Em ${numero(r.regraNovaIgnorada)}, uma regra mudou depois do óbito e o pagamento seguiu a do dia do óbito.`,
    },
    {
      invariante: "4",
      titulo: "Pagar duas vezes",
      explicacao: "Cada inventário recebe dois pedidos de pagamento ou mais, misturados com os outros passos. Só um pode passar.",
      medida: `${plural(r.pedidosDeExecucao, "pedido de pagamento", "pedidos de pagamento")}, ${plural(r.executados, "aceito", "aceitos")}, nunca dois no mesmo inventário.`,
    },
    {
      invariante: "13",
      titulo: "Pagar fora das regras",
      explicacao: "Nada sai sem certidão conferida, confirmações, prazo para contestar e parecer. Cada valor vai para quem o plano ou a regra indica.",
      medida: `${plural(r.transferencias, "transferência conferida", "transferências conferidas")} ao centavo, contra o arquivo de regras.`,
    },
  ];
}

/** Um caso executado da rodada, em linhas curtas. */
export function descreverExemplo(r: Resumo): { rotulo: string; valor: string }[] {
  const x = r.exemplo;
  if (!x?.caso?.execucao) return [];
  const { familia, plano, regraNova } = x.cenario;
  const paises = [...new Set(familia.bens.map((b) => b.pais))].sort();
  const linhas = [
    {
      rotulo: "Família",
      valor: `${plural(familia.pessoas.length + 1, "pessoa", "pessoas")}, titular no país ${familia.titular.residencia}`,
    },
    {
      rotulo: "Plano",
      valor: plano ? `versão ${plano.versao}, ${plural(plano.beneficiarios.length, "herdeiro", "herdeiros")}` : "sem plano, vale a regra do país",
    },
    { rotulo: "Bens", valor: `${numero(familia.bens.length)}, ${paises.length === 1 ? `no país ${paises[0]}` : `nos países ${paises.join(" e ")}`}` },
    { rotulo: "Pedidos de pagamento", valor: `${numero(x.pedidosDeExecucao)}, ${x.pedidosDeExecucao === 1 ? "aceito" : "só um aceito"}` },
  ];
  if (regraNova && x.regraNovaMudaria) {
    linhas.push({
      rotulo: "Regra que mudou",
      valor: `${regraNova.id}, versão ${regraNova.versao}, vale desde ${dataPorExtenso(regraNova.vigenteDesde)}. Ficou de fora, porque o óbito foi em ${dataPorExtenso(x.caso.abertoEm)}`,
    });
  }
  const igual = iguais(x.caso.execucao.distribuicao, x.ensaioNaAbertura);
  linhas.push({ rotulo: "Pagamento", valor: igual ? "igual ao simulado, ao centavo" : "diferente do simulado" });
  return linhas;
}
