// A carteira em propriedade, sobre famílias e planos gerados (FICTÍCIOS). Oráculo independente: o próprio
// ensaio da ficha. Sinal pendente nunca deixa a família "ok"; sem sinal, "quebrado" é exatamente ter alerta
// grave no ensaio; e nenhum texto diz que o plano está "em dia".
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { regrasDemo } from "../../dados";
import { familiaArb, planoArb } from "../../provas/geradores";
import { ensaiar } from "../index";
import { avaliarCarteira } from "./index";

const DATA = "2026-12-01";
const entradaArb = familiaArb.chain((familia) =>
  fc.record({
    familia: fc.constant(familia),
    plano: planoArb(familia).filter((p) => p !== null),
    planoDesde: fc.constant("2025-01-15"),
    ultimoEvento: fc.constantFrom(null, "2026-03-02"),
    sinaisPendentes: fc.nat(3),
  }),
);

describe("carteira (propriedades)", () => {
  it("o estado segue o ensaio e os sinais, cada família conta uma vez e nada diz \"em dia\"", () => {
    fc.assert(
      fc.property(fc.array(entradaArb, { minLength: 1, maxLength: 6 }), (entradas) => {
        const c = avaliarCarteira(entradas, regrasDemo, DATA);
        expect(c.total).toBe(entradas.length);
        expect(Object.values(c.contagem).reduce((a, b) => a + b, 0)).toBe(entradas.length);
        c.linhas.forEach((linha, i) => {
          const e = entradas[i]!;
          const grave = ensaiar(e.familia, e.plano, regrasDemo, DATA).alertas.some((a) => a.gravidade === "alta");
          const esperado = e.sinaisPendentes > 0 ? "pode-estar-velho" : grave ? "quebrado" : "ok-ate-ultimo-evento";
          expect(linha.estado).toBe(esperado);
          expect(linha.motivo).not.toMatch(/em dia/i);
        });
        expect(c.resumo).not.toMatch(/em dia/i);
      }),
      { numRuns: 100 },
    );
  });
});
