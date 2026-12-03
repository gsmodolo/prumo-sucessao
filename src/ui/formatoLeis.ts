// Como a tela de leis escreve uma regra proposta, na voz de docs/design.md: fatos curtos, sem nome de
// efeito nem jargão. Nenhuma regra aqui; só texto a partir da regra que o validador já aceitou.
import type { Faixa, Regra, TipoBem } from "../dominio";
import { dataPorExtenso, faixaDeMeses, juntar } from "./formato";

const pct = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

export function faixaDePercentual({ min, max }: Faixa): string {
  if (min === max) return pct(min);
  if (min === 0) return `até ${pct(max)}`;
  return `${pct(min)} a ${pct(max)}`;
}

const BEM: Record<TipoBem, string> = { previdencia: "previdência", conta: "contas", investimento: "investimentos", imovel: "imóveis" };
const bens = (tipos: readonly TipoBem[]) => juntar(tipos.map((t) => BEM[t]));

/** Cada linha é [rótulo, valor]. A tela os mostra como uma ficha ao lado do texto da lei. */
export function fatosDaRegra(r: Regra): [string, string][] {
  const e = r.efeito;
  const daqui = `quem mora no país ${r.pais} e herda bens de fora`;
  const fatos: [string, string][] = (() => {
    switch (e.tipo) {
      case "exige-representante-local":
        return [
          ["Vale para", daqui],
          ["Sem representante, atrasa", faixaDeMeses(e.prazoExtraMeses)],
          ["Custo a mais", faixaDePercentual(e.custoExtraPercentual)],
          ["Documento", e.documento],
        ];
      case "imposto-de-entrada":
        return [
          ["Vale para", daqui],
          ["Imposto", faixaDePercentual(e.custoExtraPercentual)],
        ];
      case "partilha-padrao":
        return [
          ["Vale para", `quem mora no país ${r.pais} e não tem plano`],
          ["Cônjuge ou companheiro", faixaDePercentual({ min: e.fracaoConjuge * 100, max: e.fracaoConjuge * 100 })],
          ["Filhos", "o resto, em partes iguais"],
        ];
      case "prazo-de-recebimento":
        return [
          ["Vale para", `${bens(e.tiposDeBem)} no país ${r.pais}, ${e.comBeneficiarioDesignado ? "que vão direto para alguém" : "pelo inventário"}`],
          ["Prazo", faixaDeMeses(e.prazoMeses)],
          ["Custo", faixaDePercentual(e.custoPercentual)],
        ];
      case "uniao-sem-escritura":
        return [
          ["Vale para", `união sem escritura, no país ${r.pais}`],
          ["Atraso", faixaDeMeses(e.prazoExtraMeses)],
          ["Custo a mais", faixaDePercentual(e.custoExtraPercentual)],
          ["Documento", e.documento],
        ];
      case "menor-exige-tutor":
        return [
          ["Vale para", `herdeiro com menos de ${e.maioridade} anos, no país ${r.pais}`],
          ["Sem tutor, atrasa", faixaDeMeses(e.prazoExtraSemTutorMeses)],
        ];
      case "verificacao-do-obito":
        return [
          ["Vale para", `inventário aberto no país ${r.pais}`],
          ["Certidão conferida no", e.fonte],
          ["Pessoas de confiança", `${e.confirmacoesExigidas} de ${e.confirmadores}`],
          ["Prazo para contestar", `${e.prazoContestacaoDias} dias`],
          ...(e.documentos.length > 0 ? [["Outros documentos", e.documentos.join(", ")] as [string, string]] : []),
        ];
      case "penalidade-de-resgate":
        return [
          ["Vale para", `quem recebe em dinheiro ${bens(e.tiposDeBem)} herdados no país ${r.pais}`],
          ["Custo de receber em dinheiro", pct(e.percentual)],
        ];
    }
  })();
  return [...fatos, ["Desde", dataPorExtenso(r.vigenteDesde)]];
}

const familias = (n: number) => (n === 1 ? "1 família" : `${n} famílias`);

export function previaDaLei(nomes: readonly string[]): string {
  if (nomes.length === 0) return "Se aprovar, nenhuma família da carteira muda.";
  return `Se aprovar, muda a situação de ${familias(nomes.length)}: ${juntar(nomes)}.`;
}

export function avisoDaLei(pais: string, mudaram: number): string {
  const quem = mudaram === 0 ? "Nenhuma família da carteira mudou." : `${familias(mudaram)} ${mudaram === 1 ? "mudou" : "mudaram"}.`;
  return `Lei nova do país ${pais} aprovada. ${quem}`;
}
