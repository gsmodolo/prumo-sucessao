// A história da demo: a família Rivera (FICTÍCIA) com as regras A e B (FICTÍCIAS), em 30/11/2026.
// Valores esperados calculados à mão a partir do texto das regras em src/dados/regras/*.json.
import { describe, expect, it } from "vitest";
import { ensaiar, validarJurisdicao } from "../dominio";
import { familiaRivera, planoRiveraV1, regrasDemo } from "./index";
import paisA from "./regras/A.json";
import paisB from "./regras/B.json";

const HOJE = "2026-11-30";

describe("regras dos países A e B", () => {
  it.each([["A", paisA], ["B", paisB]])("o país %s passa pelo validador e toda regra é FICTÍCIA", (_, json) => {
    const r = validarJurisdicao(json);
    expect(r.ok ? [] : r.erros).toEqual([]);
    if (r.ok) {
      expect(r.jurisdicao.nome).toMatch(/FICTÍCIO/);
      expect(r.jurisdicao.regras.every((regra) => regra.ficticia)).toBe(true);
    }
  });
});

describe("família Rivera, plano v1", () => {
  const e = ensaiar(familiaRivera, planoRiveraV1, regrasDemo, HOJE);
  const de = (id: string) => e.recebimentos.find((r) => r.herdeiroId === id);

  it("gera os três alertas da demo: B-3 (Ana), A-5 (Helena) e tutor reserva ausente (Sofia)", () => {
    const resumo = e.alertas.map((a) => [a.tipo, a.herdeiroId, a.regra.id]).sort();
    expect(resumo).toEqual([
      ["representante-local-ausente", "ana", "B-3"],
      ["tutor-reserva-ausente", "sofia", "A-4"],
      ["uniao-sem-escritura", "helena", "A-5"],
    ]);
  });

  it("a Ana, no país B, recebe R$ 525 mil em 9 a 18 meses, com custo de R$ 47.250 a R$ 78.750", () => {
    expect(de("ana")?.valor).toBe(525_000);
    expect(de("ana")?.prazoMeses).toEqual({ min: 9, max: 18 });
    expect(de("ana")?.custo).toEqual({ min: 47_250, max: 78_750 });
    expect(de("ana")?.documentosFaltando).toEqual(["Procuração para representante local no país B"]);
  });

  it("a Helena recebe a previdência em 1 a 2 meses, mas a parte do inventário espera o reconhecimento da união", () => {
    expect(de("helena")?.valor).toBe(1_440_000);
    expect(de("helena")?.parcelas.find((p) => p.bemId === "previdencia")?.prazoMeses).toEqual({ min: 1, max: 2 });
    expect(de("helena")?.parcelas.find((p) => p.bemId === "investimentos")?.prazoMeses).toEqual({ min: 18, max: 36 });
    expect(de("helena")?.custo).toEqual({ min: 75_600, max: 140_400 });
  });

  it("o Bruno e a Sofia recebem pelo inventário em 6 a 12 meses", () => {
    expect(de("bruno")?.valor).toBe(525_000);
    expect(de("sofia")?.valor).toBe(210_000);
    expect(de("sofia")?.prazoMeses).toEqual({ min: 6, max: 12 });
  });
});

describe("família Rivera, sem plano", () => {
  it("segue a regra padrão do país A: metade à companheira, metade aos filhos; a neta não recebe", () => {
    const e = ensaiar(familiaRivera, null, regrasDemo, HOJE);
    const valores = Object.fromEntries(e.recebimentos.map((r) => [r.herdeiroId, r.valor]));
    expect(valores).toEqual({ helena: 1_650_000, ana: 525_000, bruno: 525_000 });
    expect(e.alertas.map((a) => a.regra.id).sort()).toEqual(["A-5", "B-3"]);
  });
});
