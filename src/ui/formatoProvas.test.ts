import { describe, expect, it } from "vitest";
import { type Resumo, resumoVazio, rodarProvas } from "../provas";
import { descreverExemplo, fraseDasProvas, garantias } from "./formatoProvas";

const pronto = (x: Partial<Resumo>): Resumo => ({ ...resumoVazio(1), casos: 1000, marcas: Array(1000).fill("executado"), ...x });

describe("texto da aba Provas", () => {
  it("durante a rodada, diz quantos casos já foram conferidos", () => {
    const f = fraseDasProvas({ ...resumoVazio(1), casos: 350 }, 1000);
    expect(f.resumo).toBe("Gerando famílias e conferindo cada caso: 350 de 1.000.");
    expect(f.dados).toEqual(["350 de 1.000"]);
  });

  it("sem falha, diz que nenhuma garantia quebrou, com os números em destaque", () => {
    const f = fraseDasProvas(pronto({ executados: 479 }), 1000);
    expect(f.resumo).toBe(
      "Em 1.000 famílias inventadas agora, nenhuma garantia do cartório quebrou: 479 casos executados, cada um uma vez só, igual ao ensaio e dentro das regras.",
    );
    for (const d of f.dados) expect(f.resumo).toContain(d);
  });

  it("com falha, diz quantos casos quebraram, sem esconder", () => {
    const marcas = Array(1000).fill("executado");
    marcas[3] = "falha";
    expect(fraseDasProvas(pronto({ marcas }), 1000).resumo).toBe("Em 1.000 famílias inventadas agora, 1 caso quebrou uma garantia do cartório.");
  });

  it("as três garantias trazem a medida da rodada", () => {
    const g = garantias(pronto({ executados: 2, pedidosDeExecucao: 5, transferencias: 7, regraNovaIgnorada: 1 }));
    expect(g.map((x) => x.invariante)).toEqual(["6", "4", "13"]);
    expect(g[1]!.medida).toBe("5 pedidos de execução; 2 aceitos, nunca dois no mesmo caso.");
    expect(g[2]!.medida).toContain("7 transferências conferidas");
  });

  it("o exemplo da rodada descreve um caso executado igual ao ensaio", async () => {
    const r = await rodarProvas(100, 3, () => {});
    const linhas = descreverExemplo(r);
    expect(linhas.map((l) => l.rotulo)).toContain("Família");
    expect(linhas.at(-1)).toEqual({ rotulo: "Distribuição executada", valor: "igual à do ensaio, centavo por centavo" });
  });
});
