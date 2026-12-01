// Como a tela escreve o que o motor calculou. Nenhuma regra aqui: só texto a partir do ensaio.
// O ensaio nunca promete número exato; a formatação também não.
import type { Citacao, Faixa, Familia, Parcela, Vinculo } from "../dominio";

const decimal = (v: number, casas: number) =>
  v.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: casas });

export function faixaDeMeses({ min, max }: Faixa): string {
  if (min === max) return `cerca de ${min} ${min === 1 ? "mês" : "meses"}`;
  return `${min} a ${max} meses`;
}

/** Valor por extenso curto: R$ 800, R$ 525 mil, R$ 1,44 milhão. */
export function reais(v: number, arredondar: (x: number) => number = Math.round): string {
  if (v >= 1_000_000) {
    const milhoes = arredondar(v / 10_000) / 100;
    return `R$ ${decimal(milhoes, 2)} ${milhoes < 2 ? "milhão" : "milhões"}`;
  }
  if (v >= 1_000) return `R$ ${decimal(arredondar(v / 1_000), 0)} mil`;
  return `R$ ${decimal(arredondar(v), 0)}`;
}

/** Arredonda para fora: a faixa escrita contém a faixa calculada. */
export function faixaDeReais({ min, max }: Faixa): string {
  if (max === 0) return "sem custo";
  if (min === 0) return `até ${reais(max, Math.ceil)}`;
  return `${reais(min, Math.floor)} a ${reais(max, Math.ceil)}`;
}

export const citacao = (c: Citacao) => `${c.id}, versão ${c.versao}`;

/** Parcelas que chegam no mesmo intervalo de tempo, juntas: um "momento" na linha do tempo. */
export interface Momento {
  prazoMeses: Faixa;
  descricoes: string[];
  valor: number;
  custo: Faixa;
  regras: Citacao[];
}

export function agruparPorPrazo(parcelas: readonly Parcela[]): Momento[] {
  const grupos = new Map<string, Momento>();
  for (const p of parcelas) {
    const chave = `${p.prazoMeses.min}-${p.prazoMeses.max}`;
    const g = grupos.get(chave);
    if (!g) {
      grupos.set(chave, { prazoMeses: p.prazoMeses, descricoes: [p.descricao], valor: p.valor, custo: { ...p.custo }, regras: [...p.regras] });
      continue;
    }
    g.descricoes.push(p.descricao);
    g.valor += p.valor;
    g.custo = { min: g.custo.min + p.custo.min, max: g.custo.max + p.custo.max };
    for (const r of p.regras) if (!g.regras.some((x) => x.id === r.id && x.versao === r.versao)) g.regras.push(r);
  }
  return [...grupos.values()].sort((a, b) => a.prazoMeses.min - b.prazoMeses.min || a.prazoMeses.max - b.prazoMeses.max);
}

/** O vínculo dito como o assessor diria. Sem gênero no cadastro, a forma é neutra. */
export function vinculoPorExtenso(v: Vinculo | undefined, nomeDe: (id: string) => string): string {
  if (!v) return "Sem vínculo cadastrado";
  switch (v.tipo) {
    case "conjuge":
      return "Cônjuge";
    case "companheiro":
      return v.comEscritura ? "União estável com escritura" : "União estável sem escritura";
    case "filho":
      return "Filho(a)";
    case "neto":
      return `Neto(a), filho(a) de ${nomeDe(v.filhoDe)}`;
    case "outro":
      return "Outro vínculo";
  }
}

export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes.at(-1)![0] : "")).toUpperCase();
}

export function idadeEm(nascimento: string, data: string): number {
  const anos = Number(data.slice(0, 4)) - Number(nascimento.slice(0, 4));
  return data.slice(5) < nascimento.slice(5) ? anos - 1 : anos;
}

export function dataPorExtenso(iso: string): string {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

/** O nome de quem está na família, titular incluído. */
export function nomeNaFamilia(familia: Familia, id: string): string {
  if (id === familia.titular.id) return familia.titular.nome;
  return familia.pessoas.find((p) => p.id === id)?.nome ?? id;
}
