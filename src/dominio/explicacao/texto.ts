// Números e nomes ditos à moda do Brasil, num lugar só: a Lina (motor) e a tela (src/ui/formato.ts) escrevem
// "R$ 151 mil" e "3 anos" do mesmo jeito. Só formata; não calcula nada do ensaio.
import type { Vinculo } from "../cadastro";
import type { Faixa } from "../regras";

const decimal = (v: number, casas: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: casas });

/** Valor por extenso curto: R$ 800, R$ 525 mil, R$ 1,44 milhão, R$ 126,8 milhões. */
export function reais(v: number, arredondar: (x: number) => number = Math.round): string {
  // A unidade é escolhida depois de arredondar, para 999.600 virar "1 milhão", e não "1.000 mil".
  const mil = arredondar(v / 1_000);
  if (mil >= 1_000) {
    // Até 10 milhões, duas casas ("R$ 1,44 milhão"); depois, uma basta ("R$ 126,8 milhões").
    const milhoes = v >= 10_000_000 ? arredondar(v / 100_000) / 10 : arredondar(v / 10_000) / 100;
    return `R$ ${decimal(milhoes, 2)} ${milhoes < 2 ? "milhão" : "milhões"}`;
  }
  const unidades = arredondar(v);
  if (unidades >= 1_000) return `R$ ${decimal(Math.max(1, mil), 0)} mil`;
  return `R$ ${decimal(unidades, 0)}`;
}

/** Arredonda para fora: a faixa escrita contém a faixa calculada. */
export function faixaDeReais({ min, max }: Faixa): string {
  if (max === 0) return "sem custo";
  if (min === 0) return `até ${reais(max, Math.ceil)}`;
  return `${reais(min, Math.floor)} a ${reais(max, Math.ceil)}`;
}

/** Ano inteiro vira ano ("3 anos"); o resto fica em meses ("18 meses"). */
export function prazoPorExtenso(meses: number): string {
  if (meses >= 12 && meses % 12 === 0) return `${meses / 12} ${meses === 12 ? "ano" : "anos"}`;
  return `${meses} ${meses === 1 ? "mês" : "meses"}`;
}

export const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;

/** O vínculo em poucas palavras, sem gênero: "filho(a)", "neto(a), filho(a) de Bruno". */
export function vinculoCurto(v: Vinculo | undefined, nomeDe: (id: string) => string): string {
  if (!v) return "sem vínculo cadastrado";
  switch (v.tipo) {
    case "conjuge":
      return "cônjuge";
    case "companheiro":
      return `união estável ${v.comEscritura ? "com" : "sem"} escritura`;
    case "filho":
      return "filho(a)";
    case "neto":
      return `neto(a), filho(a) de ${primeiroNome(nomeDe(v.filhoDe))}`;
    case "outro":
      return "outro vínculo";
  }
}
