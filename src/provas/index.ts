// As provas do cartório, prontas para rodar no navegador (aba "Provas") e nos testes.
// Os mesmos geradores e os mesmos oráculos: o que o CI roda é o que o avaliador roda na demo.
import fc from "fast-check";
import { type Cenario, cenarioArb } from "./geradores";
import { type Invariantes, type Rodada, rodar, verificar } from "./verificar";

export { ABERTURA, type Cenario, cenarioArb } from "./geradores";
export { type Invariantes, type Rodada, iguais, rodar, verificar } from "./verificar";

/** Casos gerados por propriedade no CI (`src/provas/provas.test.ts`). */
export const CASOS_NO_CI = 1000;

export type Marca = "executado" | "parado" | "falha";

export interface Resumo {
  semente: number;
  casos: number;
  executados: number;
  revogados: number;
  /** Pedidos de execução mandados (ao menos dois por caso); só um por caso pode passar. */
  pedidosDeExecucao: number;
  /** Execuções em que uma versão nova de regra já valia e mudaria a distribuição: o ensaio venceu. */
  regraNovaIgnorada: number;
  semPlano: number;
  duasJurisdicoes: number;
  /** Saídas executadas (herdeiro × bem), conferidas centavo a centavo. */
  transferencias: number;
  /** Uma marca por caso, na ordem: executado, parou antes ou quebrou alguma invariante. */
  marcas: Marca[];
  falhas: Record<keyof Invariantes, number>;
  /** A primeira violação encontrada, para reproduzir com a semente. */
  primeiraFalha: { invariante: keyof Invariantes; motivo: string } | null;
  /** Um caso executado desta rodada, para mostrar. */
  exemplo: Rodada | null;
}

export function resumoVazio(semente: number): Resumo {
  return {
    semente,
    casos: 0,
    executados: 0,
    revogados: 0,
    pedidosDeExecucao: 0,
    regraNovaIgnorada: 0,
    semPlano: 0,
    duasJurisdicoes: 0,
    transferencias: 0,
    marcas: [],
    falhas: { "4": 0, "6": 0, "13": 0 },
    primeiraFalha: null,
    exemplo: null,
  };
}

export function somar(resumo: Resumo, r: Rodada): Resumo {
  const v = verificar(r);
  const falhas = { ...resumo.falhas };
  let primeiraFalha = resumo.primeiraFalha;
  for (const k of ["4", "6", "13"] as const) {
    if (v[k].length === 0) continue;
    falhas[k]++;
    primeiraFalha ??= { invariante: k, motivo: v[k][0]! };
  }
  const executado = r.caso?.estado === "executado";
  const falhou = v["4"].length + v["6"].length + v["13"].length > 0;
  return {
    ...resumo,
    casos: resumo.casos + 1,
    executados: resumo.executados + (executado ? 1 : 0),
    revogados: resumo.revogados + (r.caso?.estado === "revogado" ? 1 : 0),
    pedidosDeExecucao: resumo.pedidosDeExecucao + r.pedidosDeExecucao,
    regraNovaIgnorada: resumo.regraNovaIgnorada + (r.regraNovaMudaria ? 1 : 0),
    semPlano: resumo.semPlano + (r.cenario.plano ? 0 : 1),
    duasJurisdicoes: resumo.duasJurisdicoes + ((r.caso?.jurisdicoes.length ?? 0) > 1 ? 1 : 0),
    transferencias: resumo.transferencias + (r.caso?.execucao?.saidas.length ?? 0),
    marcas: [...resumo.marcas, falhou ? "falha" : executado ? "executado" : "parado"],
    falhas,
    primeiraFalha,
    exemplo: executado && (!resumo.exemplo || r.regraNovaMudaria) ? r : resumo.exemplo,
  };
}

/**
 * Gera `casos` cenários com a semente dada e confere as invariantes 4, 6 e 13 em cada um, em lotes,
 * para a tela seguir respondendo. A mesma semente gera os mesmos cenários.
 */
export async function rodarProvas(casos: number, semente: number, aoAvancar: (r: Resumo) => void, lote = 50): Promise<Resumo> {
  let resumo = resumoVazio(semente);
  for (let i = 0; i < casos; i += lote) {
    // Gera lote a lote, com semente derivada da rodada, para a tela não travar na geração.
    const cenarios: Cenario[] = fc.sample(cenarioArb, { numRuns: Math.min(lote, casos - i), seed: (semente * 1009 + i) | 0 });
    for (const c of cenarios) resumo = somar(resumo, rodar(c));
    aoAvancar(resumo);
    await new Promise((pronto) => setTimeout(pronto, 0));
  }
  return resumo;
}
