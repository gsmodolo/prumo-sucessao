// Como a aba "Provas" escreve o resultado de uma rodada. Só texto a partir dos números: nenhuma regra aqui.
import { type Resumo, iguais } from "../provas";
import { dataPorExtenso } from "./formato";

export const numero = (n: number) => n.toLocaleString("pt-BR");
const plural = (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`;

/** A resposta em uma frase, com os números que vão em seminegrito. */
export function fraseDasProvas(r: Resumo, total: number): { resumo: string; dados: string[] } {
  if (r.casos < total) {
    const feitos = `${numero(r.casos)} de ${numero(total)}`;
    return { resumo: `Gerando famílias e conferindo cada caso: ${feitos}.`, dados: [feitos] };
  }
  const familias = plural(total, "família inventada", "famílias inventadas");
  const quebrados = r.marcas.filter((m) => m === "falha").length;
  if (quebrados > 0) {
    const casos = plural(quebrados, "caso quebrou", "casos quebraram");
    return { resumo: `Em ${familias} agora, ${casos} uma garantia do cartório.`, dados: [familias, casos] };
  }
  const executados = plural(r.executados, "caso executado", "casos executados");
  return {
    resumo: `Em ${familias} agora, nenhuma garantia do cartório quebrou: ${executados}, cada um uma vez só, igual ao ensaio e dentro das regras.`,
    dados: [familias, executados],
  };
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
      titulo: "O que se executa é o que se ensaiou",
      explicacao:
        "O cartório paga a distribuição que o assessor viu no ensaio, com as regras do dia do óbito. Uma versão nova de regra que passa a valer depois não muda o caso.",
      medida: `${plural(r.executados, "execução conferida", "execuções conferidas")} contra o ensaio; em ${numero(r.regraNovaIgnorada)}, uma versão nova de regra já valia e mudaria a conta.`,
    },
    {
      invariante: "4",
      titulo: "Uma execução por caso",
      explicacao:
        "A execução é pedida mais de uma vez, e confirmações, contestações, revogações e pareceres chegam em qualquer ordem ao registro do caso. Só um pedido passa.",
      medida: `${plural(r.pedidosDeExecucao, "pedido de execução", "pedidos de execução")}; ${plural(r.executados, "aceito", "aceitos")}, nunca dois no mesmo caso.`,
    },
    {
      invariante: "13",
      titulo: "Nenhuma transferência fora das regras",
      explicacao:
        "Nada sai antes da certidão, da biometria, das confirmações, do prazo de contestação e do parecer de cada país. Cada centavo vai para quem o plano ou a regra indica, com a penalidade da regra do país do bem.",
      medida: `${plural(r.transferencias, "transferência conferida", "transferências conferidas")} centavo a centavo, contra as regras lidas direto do arquivo.`,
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
      valor: `${plural(familia.pessoas.length + 1, "pessoa", "pessoas")}; o titular mora no país ${familia.titular.residencia}`,
    },
    {
      rotulo: "Plano",
      valor: plano ? `versão ${plano.versao}, ${plural(plano.beneficiarios.length, "beneficiário", "beneficiários")}` : "sem plano: vale a regra padrão do país",
    },
    { rotulo: "Bens", valor: `${numero(familia.bens.length)}, ${paises.length === 1 ? `no país ${paises[0]}` : `nos países ${paises.join(" e ")}`}` },
    { rotulo: "Pedidos de execução", valor: `${numero(x.pedidosDeExecucao)}; ${x.pedidosDeExecucao === 1 ? "aceito" : "só um aceito"}` },
  ];
  if (regraNova && x.regraNovaMudaria) {
    linhas.push({
      rotulo: "Regra nova",
      valor: `${regraNova.id}, versão ${regraNova.versao}, vale desde ${dataPorExtenso(regraNova.vigenteDesde)}; ficou de fora, porque o óbito foi em ${dataPorExtenso(x.caso.abertoEm)}`,
    });
  }
  const igual = iguais(x.caso.execucao.distribuicao, x.ensaioNaAbertura);
  linhas.push({ rotulo: "Distribuição executada", valor: igual ? "igual à do ensaio, centavo por centavo" : "diferente da do ensaio" });
  return linhas;
}
