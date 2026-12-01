// Como a tela escreve o que o motor calculou. Nenhuma regra aqui: só texto a partir do ensaio.
// O ensaio nunca promete número exato; a formatação também não.
import type { Alerta, Citacao, Ensaio, Faixa, Familia, Parcela, Vinculo } from "../dominio";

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

/** Nomes ditos como se fala: "Helena, Ana e Sofia". */
export function juntar(nomes: readonly string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? "";
  return `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`;
}

export const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;

/** O prazo em que o último herdeiro termina de receber: onde cai o fio de prumo. */
export const ultimoMes = (ensaio: Ensaio) => Math.max(0, ...ensaio.recebimentos.map((r) => r.prazoMeses.max));

export const custoTotal = (ensaio: Ensaio): Faixa =>
  ensaio.recebimentos.reduce((s, r) => ({ min: s.min + r.custo.min, max: s.max + r.custo.max }), { min: 0, max: 0 });

/**
 * A resposta à pergunta da tela ("e se fosse hoje?") em duas frases: o resumo e o que pede atenção.
 * Só lê o ensaio; não julga nem recomenda.
 */
export function veredito(ensaio: Ensaio, familia: Familia): { resumo: string; atencao: string; dados: string[] } {
  const total = ensaio.recebimentos.reduce((s, r) => s + r.valor, 0);
  const n = ensaio.recebimentos.length;
  const resumo =
    `Se ${primeiroNome(familia.titular.nome)} faltasse hoje, ${reais(total)} ${reais(total).endsWith("milhão") ? "chegaria" : "chegariam"} ` +
    `a ${n} ${n === 1 ? "pessoa" : "pessoas"} em até ${ultimoMes(ensaio)} meses, com custo de ${faixaDeReais(custoTotal(ensaio))}.`;

  const nomes = (g: Alerta["gravidade"]) => [
    ...new Set(ensaio.alertas.filter((a) => a.gravidade === g).map((a) => primeiroNome(nomeNaFamilia(familia, a.herdeiroId)))),
  ];
  const recebem = new Set(ensaio.recebimentos.map((r) => r.herdeiroId));
  const fora = familia.pessoas.filter((p) => !recebem.has(p.id)).map((p) => primeiroNome(p.nome));
  const atrasam = nomes("alta");
  const risco = nomes("media");

  const frases: string[] = [];
  if (atrasam.length) frases.push(`${juntar(atrasam)} ${atrasam.length === 1 ? "recebe" : "recebem"} com atraso.`);
  if (risco.length) frases.push(`${juntar(risco)} ${risco.length === 1 ? "fica" : "ficam"} em risco.`);
  if (fora.length) frases.push(`${juntar(fora)} não ${fora.length === 1 ? "recebe" : "recebem"} neste cenário.`);
  if (!frases.length) frases.push("Nenhuma pendência: todos recebem no prazo normal das regras.");
  const pessoas = `${n} ${n === 1 ? "pessoa" : "pessoas"}`;
  return { resumo, atencao: frases.join(" "), dados: [reais(total), pessoas, `${ultimoMes(ensaio)} meses`, faixaDeReais(custoTotal(ensaio))] };
}

/**
 * O que muda do cenário que está na tela para o outro: custo, prazo final e quem entra ou sai.
 * É a diferença que o plano faz, dita sem julgamento.
 */
export function comparar(atual: Ensaio, outro: Ensaio, familia: Familia): string {
  const condicao = outro.modo === "sem-plano" ? "Sem o plano" : "Com o plano atual";
  const a = custoTotal(atual);
  const b = custoTotal(outro);
  const d = [b.min - a.min, b.max - a.max].sort((x, y) => x - y) as [number, number];
  const custo =
    d[0] >= 0 && d[1] > 0
      ? `a família pagaria de ${faixaDeReais({ min: d[0], max: d[1] })} a mais`
      : d[1] <= 0 && d[0] < 0
        ? `a família pagaria de ${faixaDeReais({ min: -d[1], max: -d[0] })} a menos`
        : "a família pagaria quase o mesmo";
  const meses = ultimoMes(outro) - ultimoMes(atual);
  const prazo =
    meses === 0 ? "o último a receber esperaria o mesmo tempo" : `o último a receber esperaria ${Math.abs(meses)} ${Math.abs(meses) === 1 ? "mês" : "meses"} ${meses > 0 ? "a mais" : "a menos"}`;

  const ids = (e: Ensaio) => new Set(e.recebimentos.map((r) => r.herdeiroId));
  const [emA, emB] = [ids(atual), ids(outro)];
  const nome = (id: string) => primeiroNome(nomeNaFamilia(familia, id));
  const saem = [...emA].filter((id) => !emB.has(id)).map(nome);
  const entram = [...emB].filter((id) => !emA.has(id)).map(nome);
  const partes = [custo, prazo];
  if (saem.length) partes.push(`${juntar(saem)} ${saem.length === 1 ? "ficaria" : "ficariam"} de fora`);
  if (entram.length) partes.push(`${juntar(entram)} ${entram.length === 1 ? "passaria" : "passariam"} a receber`);
  return `${condicao}, ${juntar(partes)}.`;
}
