// Versionar o plano: cada correção gera uma versão nova e a anterior fica no histórico (invariante 10).
// Uma versão guarda o retrato da família e do plano, porque a escritura da união muda a família.
// Função pura: recebe a data por parâmetro.
import type { Familia, Plano, Vinculo } from "./index";

/** Uma correção pedida pelo assessor e pelo titular. */
export type Mudanca =
  | { tipo: "percentuais"; beneficiarios: { pessoaId: string; percentual: number }[] }
  | { tipo: "tutores"; tutores: string[] }
  | { tipo: "representante"; herdeiroId: string; pais: string; nome: string }
  | { tipo: "instrucoes"; instrucoes: string[] }
  | { tipo: "pessoas-de-confianca"; pessoas: string[] }
  | { tipo: "escritura-da-uniao"; pessoaId: string };

export interface VersaoDoPlano {
  versao: number;
  /** Data ISO em que a versão nasceu. */
  data: string;
  familia: Familia;
  plano: Plano;
  /** O que mudou em relação à versão anterior (vazio na primeira). */
  mudancas: Mudanca[];
}

/** O histórico só cresce: a versão n está na posição n − 1. */
export type Historico = readonly VersaoDoPlano[];

export type ResultadoVersionar = { ok: true; historico: Historico } | { ok: false; motivos: string[] };

const TOLERANCIA = 1e-6;

/** Os motivos pelos quais o plano não vale para a família (invariante 1). Vazio quando vale. */
export function validarPlano(familia: Familia, plano: Plano): string[] {
  const motivos: string[] = [];
  const nomeDe = nomes(familia);
  const vistos = new Set<string>();
  for (const b of plano.beneficiarios) {
    const nome = nomeDe.get(b.pessoaId);
    if (!nome) motivos.push(`${b.pessoaId} não está na família.`);
    if (!(Number.isFinite(b.percentual) && b.percentual > 0)) motivos.push(`O percentual de ${nome ?? b.pessoaId} precisa ser maior que zero.`);
    if (vistos.has(b.pessoaId)) motivos.push(`${nome ?? b.pessoaId} aparece duas vezes entre os beneficiários.`);
    vistos.add(b.pessoaId);
  }
  const soma = plano.beneficiarios.reduce((s, b) => s + b.percentual, 0);
  if (Math.abs(soma - 100) > TOLERANCIA) motivos.push(`Os percentuais somam ${arredondar(soma)}%, e não 100%.`);

  const tutores = new Set<string>();
  for (const t of plano.tutores) {
    if (t === familia.titular.id) motivos.push("O titular não pode ser tutor no próprio plano.");
    else if (!nomeDe.has(t)) motivos.push(`${t} não está na família.`);
    else if (tutores.has(t)) motivos.push(`${nomeDe.get(t)} aparece duas vezes entre os tutores.`);
    tutores.add(t);
  }
  for (const r of plano.representantes) {
    if (!nomeDe.has(r.herdeiroId)) motivos.push(`${r.herdeiroId} não está na família.`);
    else if (r.nome.trim() === "") motivos.push(`O representante de ${nomeDe.get(r.herdeiroId)} precisa de um nome.`);
    else if (r.pais.trim() === "") motivos.push(`O representante de ${nomeDe.get(r.herdeiroId)} precisa do país.`);
  }
  const confianca = plano.pessoasDeConfianca ?? [];
  const herdam = new Set([...plano.beneficiarios.map((b) => b.pessoaId), ...familia.bens.flatMap((b) => (b.beneficiarioDesignado ? [b.beneficiarioDesignado] : []))]);
  const vistas = new Set<string>();
  const avisadas = new Set<string>();
  for (const c of confianca) {
    const quem = nomeDe.get(c) ?? c;
    if (c === familia.titular.id) motivos.push("O titular não pode ser pessoa de confiança no próprio plano.");
    else if (vistas.has(c)) {
      if (!avisadas.has(c)) motivos.push(`${quem} aparece duas vezes entre as pessoas de confiança.`);
      avisadas.add(c);
    } else if (herdam.has(c)) motivos.push(`${quem} herda pelo plano e não pode confirmar o óbito.`);
    vistas.add(c);
  }
  return motivos;
}

export function iniciarHistorico(familia: Familia, plano: Plano, data: string): ResultadoVersionar {
  const motivos = validarPlano(familia, plano);
  if (motivos.length > 0) return { ok: false, motivos };
  return { ok: true, historico: [{ versao: 1, data, familia, plano: { ...plano, versao: 1 }, mudancas: [] }] };
}

export function versionar(historico: Historico, mudancas: readonly Mudanca[], data: string): ResultadoVersionar {
  const atual = historico.at(-1);
  if (!atual) return { ok: false, motivos: ["O histórico está vazio: comece pela versão 1."] };
  let { familia, plano } = atual;
  const motivos: string[] = [];
  for (const m of mudancas) {
    const r = aplicar(familia, plano, m);
    if ("motivo" in r) motivos.push(r.motivo);
    else ({ familia, plano } = r);
  }
  motivos.push(...validarPlano(familia, plano));
  if (motivos.length > 0) return { ok: false, motivos };
  if (igual(familia, atual.familia) && igual(plano, atual.plano)) {
    return { ok: false, motivos: [`Nada mudou em relação à versão ${atual.versao}.`] };
  }
  const versao = atual.versao + 1;
  return {
    ok: true,
    historico: [...historico, { versao, data, familia, plano: { ...plano, versao }, mudancas: structuredClone([...mudancas]) }],
  };
}

function aplicar(familia: Familia, plano: Plano, m: Mudanca): { familia: Familia; plano: Plano } | { motivo: string } {
  switch (m.tipo) {
    case "percentuais":
      return { familia, plano: { ...plano, beneficiarios: m.beneficiarios.map((b) => ({ ...b })) } };
    case "tutores":
      return { familia, plano: { ...plano, tutores: [...m.tutores] } };
    case "instrucoes":
      return { familia, plano: { ...plano, instrucoes: m.instrucoes.map((t) => t.trim()).filter((t) => t !== "") } };
    case "pessoas-de-confianca":
      return { familia, plano: { ...plano, pessoasDeConfianca: [...m.pessoas] } };
    case "representante": {
      const novo = { herdeiroId: m.herdeiroId, pais: m.pais, nome: m.nome.trim() };
      const outros = plano.representantes.filter((r) => !(r.herdeiroId === m.herdeiroId && r.pais === m.pais));
      return { familia, plano: { ...plano, representantes: [...outros, novo] } };
    }
    case "escritura-da-uniao": {
      const v = familia.vinculos.find((x) => x.pessoaId === m.pessoaId);
      if (!(v?.tipo === "companheiro" && !v.comEscritura)) {
        const nome = familia.pessoas.find((p) => p.id === m.pessoaId)?.nome ?? m.pessoaId;
        return { motivo: `${nome} não tem união sem escritura com o titular.` };
      }
      const vinculos = familia.vinculos.map((x): Vinculo => (x.pessoaId === m.pessoaId ? { ...v, comEscritura: true } : x));
      return { familia: { ...familia, vinculos }, plano };
    }
  }
}

/** Nome de cada pessoa da família, sem o titular (ele não herda de si mesmo). */
const nomes = (familia: Familia) => new Map(familia.pessoas.map((p) => [p.id, p.nome]));

const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const arredondar = (n: number) => Math.round(n * 100) / 100;
