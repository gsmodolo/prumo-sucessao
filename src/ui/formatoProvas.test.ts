import { describe, expect, it } from "vitest";
import { type Resumo, resumoVazio, rodarProvas } from "../provas";
import { descreverExemplo, fraseDasProvas, garantias } from "./formatoProvas";

const pronto = (x: Partial<Resumo>): Resumo => ({ ...resumoVazio(1), casos: 1000, marcas: Array(1000).fill("executado"), ...x });

describe("texto da aba Testes", () => {
  it("durante a rodada, diz quantos casos já foram conferidos", () => {
    const f = fraseDasProvas({ ...resumoVazio(1), casos: 350 }, 1000);
    expect(f.resumo).toBe("Testando 350 de 1.000 inventários.");
    expect(f.dados).toEqual(["350 de 1.000"]);
  });

  it("sem erro, diz que nenhum pagamento saiu errado e explica por que os outros pararam antes", () => {
    const f = fraseDasProvas(pronto({ executados: 479 }), 1000);
    expect(f.resumo).toBe("1.000 inventários testados. Nenhum pagamento errado.");
    expect(f.detalhe).toBe("479 terminaram pagos. Os outros 521 pararam antes, como deviam: pedido revogado ou negado, contestação aberta ou etapa faltando.");
    for (const d of f.dados) expect(f.resumo).toContain(d);
  });

  it("se todos terminam pagos, não fala dos que pararam", () => {
    expect(fraseDasProvas(pronto({ executados: 1000 }), 1000).detalhe).toBe("1.000 terminaram pagos.");
  });

  it("com falha, diz quantos casos quebraram, sem esconder", () => {
    const marcas = Array(1000).fill("executado");
    marcas[3] = "falha";
    expect(fraseDasProvas(pronto({ marcas }), 1000).resumo).toBe("1.000 inventários testados. 1 pagamento errado.");
  });

  it("o que nunca pode acontecer traz a medida da rodada", () => {
    const g = garantias(pronto({ executados: 2, pedidosDeExecucao: 5, transferencias: 7, regraNovaIgnorada: 1 }));
    expect(g.map((x) => x.invariante)).toEqual(["6", "4", "13"]);
    expect(g[1]!.medida).toBe("5 pedidos de pagamento, 2 aceitos, nunca dois no mesmo inventário.");
    expect(g.map((x) => x.titulo)).toEqual(["Pagar diferente do simulado", "Pagar duas vezes", "Pagar fora das regras"]);
    expect(g[2]!.medida).toContain("7 transferências conferidas");
  });

  it("o exemplo da rodada descreve um caso executado igual ao ensaio", async () => {
    const r = await rodarProvas(100, 3, () => {});
    const linhas = descreverExemplo(r);
    expect(linhas.map((l) => l.rotulo)).toContain("Família");
    expect(linhas.at(-1)).toEqual({ rotulo: "Pagamento", valor: "igual ao simulado, ao centavo" });
  });
});
