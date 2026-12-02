// Como a aba "Provas" escreve o resultado de uma rodada. Só texto a partir dos números: nenhuma regra aqui.
import { type Resumo, iguais } from "../provas";
import { dataPorExtenso } from "./formato";

export const numero = (n: number) => n.toLocaleString("pt-BR");
const plural = (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`;

/** A resposta em uma frase, com os números que vão em seminegrito. */
export function fraseDasProvas(r: Resumo, total: number): { resumo: string; dados: string[] } {
  if (r.casos < total) {
    const feitos = `${numero(r.casos)} de ${numero(total)}`;
    return { resumo: `Conferindo ${feitos} famílias inventadas.`, dados: [feitos] };
  }
  const familias = plural(total, "família inventada", "famílias inventadas");
  const quebrados = r.marcas.filter((m) => m === "falha").length;
  if (quebrados > 0) {
    const falharam = plural(quebrados, "falhou", "falharam");
    return { resumo: `Em ${familias}, ${falharam} numa garantia.`, dados: [familias, falharam] };
  }
  const pagos = plural(r.executados, "chegou ao pagamento", "chegaram ao pagamento");
  return { resumo: `Em ${familias}, nenhuma garantia falhou. ${pagos}.`, dados: [familias, pagos] };
}

export interface Garantia {
  invariante: "4" | "6" | "13";
  titulo: string;
  explicacao: string;
  medida: string;
}

/** As três garantias, ditas para quem não é técnico, com o que esta rodada mediu. */
export function garantias(r: Resumo): Garantia[] {
  return [
    {
      invariante: "6",
      titulo: "Paga o que foi simulado",
      explicacao: "O cartório paga a simulação do dia do óbito. Uma regra nova, que vale depois, não muda o inventário.",
      medida: `${plural(r.executados, "pagamento conferido", "pagamentos conferidos")} contra a simulação. Em ${numero(r.regraNovaIgnorada)}, uma regra nova mudaria a conta e ficou de fora.`,
    },
    {
      invariante: "4",
      titulo: "Um pagamento por inventário",
      explicacao: "O pagamento é pedido mais de uma vez, e os outros passos chegam em qualquer ordem. Só um pedido passa.",
      medida: `${plural(r.pedidosDeExecucao, "pedido de pagamento", "pedidos de pagamento")}, ${plural(r.executados, "aceito", "aceitos")}, nunca dois no mesmo inventário.`,
    },
    {
      invariante: "13",
      titulo: "Nada é pago fora das regras",
      explicacao: "Nada sai antes da verificação, do prazo para contestar e dos pareceres. O dinheiro vai para quem o plano ou a regra indica.",
      medida: `${plural(r.transferencias, "transferência conferida", "transferências conferidas")} ao centavo, contra as regras do arquivo.`,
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
      rotulo: "Regra nova",
      valor: `${regraNova.id}, versão ${regraNova.versao}, vale desde ${dataPorExtenso(regraNova.vigenteDesde)}. Ficou de fora, porque o óbito foi em ${dataPorExtenso(x.caso.abertoEm)}`,
    });
  }
  const igual = iguais(x.caso.execucao.distribuicao, x.ensaioNaAbertura);
  linhas.push({ rotulo: "Pagamento", valor: igual ? "igual ao simulado, ao centavo" : "diferente do simulado" });
  return linhas;
}
