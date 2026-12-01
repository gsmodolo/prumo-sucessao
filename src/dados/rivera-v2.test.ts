// A história da demo, passo 4: assessor e titular corrigem e nasce a versão 2 (FICTÍCIA).
// Valores esperados calculados à mão a partir do texto das regras em src/dados/regras/*.json.
import { describe, expect, it } from "vitest";
import { ensaiar, iniciarHistorico, versionar } from "../dominio";
import { correcaoRivera, familiaRivera, planoRiveraV1, regrasDemo } from "./index";

const HOJE = "2026-11-30";

function historicoV2() {
  const h1 = iniciarHistorico(familiaRivera, planoRiveraV1, HOJE);
  if (!h1.ok) throw new Error(h1.motivos.join("; "));
  const h2 = versionar(h1.historico, correcaoRivera, HOJE);
  if (!h2.ok) throw new Error(h2.motivos.join("; "));
  return h2.historico;
}

describe("família Rivera, plano v2", () => {
  const [v1, v2] = historicoV2();
  const e1 = ensaiar(v1!.familia, v1!.plano, regrasDemo, HOJE);
  const e2 = ensaiar(v2!.familia, v2!.plano, regrasDemo, HOJE);
  const de = (id: string) => e2.recebimentos.find((r) => r.herdeiroId === id);

  it("a v1 continua com as três pendências e a v2 não tem nenhuma", () => {
    expect(e1.alertas).toHaveLength(3);
    expect(e2.alertas).toEqual([]);
    expect(e2.planoVersao).toBe(2);
  });

  it("com representante no país B, a Ana recebe em 6 a 12 meses, com custo de R$ 42.000 a R$ 68.250", () => {
    expect(de("ana")?.prazoMeses).toEqual({ min: 6, max: 12 });
    expect(de("ana")?.custo).toEqual({ min: 42_000, max: 68_250 });
    expect(de("ana")?.documentosFaltando).toEqual([]);
  });

  it("com a escritura, a parte do inventário da Helena sai em 6 a 12 meses", () => {
    expect(de("helena")?.parcelas.find((p) => p.bemId === "investimentos")?.prazoMeses).toEqual({ min: 6, max: 12 });
  });

  it("ninguém espera mais de 12 meses na v2 (na v1, até 36)", () => {
    expect(Math.max(...e1.recebimentos.map((r) => r.prazoMeses.max))).toBe(36);
    expect(Math.max(...e2.recebimentos.map((r) => r.prazoMeses.max))).toBe(12);
  });
});

