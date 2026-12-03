// Propriedades do versionamento do plano (fast-check). Invariantes 1 e 10. numRuns: 200 em cada uma.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { type Familia, type Historico, type Mudanca, type Plano, iniciarHistorico, versionar } from "../index";

const NUM_RUNS = 200;
const IDS = ["p0", "p1", "p2", "p3", "p4"];

const familia: Familia = {
  id: "f",
  nome: "Gerada",
  titular: { id: "t", nome: "Titular", nascimento: "1950-01-01", residencia: "A" },
  pessoas: IDS.map((id, i) => ({ id, nome: `Pessoa ${i}`, nascimento: "1980-01-01", residencia: i % 2 ? "B" : "A" })),
  vinculos: [
    { pessoaId: "p0", tipo: "companheiro", comEscritura: false },
    ...IDS.slice(1).map((pessoaId) => ({ pessoaId, tipo: "filho" as const })),
  ],
  bens: [{ id: "b", descricao: "Conta", tipo: "conta", pais: "A", valor: 1000 }],
};
const planoInicial: Plano = {
  versao: 1,
  beneficiarios: [{ pessoaId: "p0", percentual: 50 }, { pessoaId: "p1", percentual: 50 }],
  tutores: [],
  representantes: [],
  instrucoes: [],
  pessoasDeConfianca: ["m1", "m2", "m3"],
};

/** Ids da família, com intrusos ("zz" e o titular) para gerar também mudanças inválidas. */
const id = fc.constantFrom(...IDS, "zz", "t");
const percentuaisValidos = fc
  .uniqueArray(fc.constantFrom(...IDS), { minLength: 1, maxLength: 5 })
  .chain((ids) =>
    fc.array(fc.integer({ min: 1, max: 100 }), { minLength: ids.length, maxLength: ids.length }).map((pesos) => {
      // Inteiros que somam exatamente 100: o último fica com o resto.
      const total = pesos.reduce((s, p) => s + p, 0);
      const partes = pesos.map((p) => Math.max(1, Math.floor((p / total) * 100)));
      partes[partes.length - 1] = 100 - partes.slice(0, -1).reduce((s, p) => s + p, 0);
      return ids.map((pessoaId, i) => ({ pessoaId, percentual: partes[i]! }));
    }),
  );
const percentuaisQuaisquer = fc.array(fc.record({ pessoaId: id, percentual: fc.integer({ min: -10, max: 110 }) }), { maxLength: 5 });

const mudanca: fc.Arbitrary<Mudanca> = fc.oneof(
  percentuaisValidos.map((beneficiarios) => ({ tipo: "percentuais" as const, beneficiarios })),
  percentuaisQuaisquer.map((beneficiarios) => ({ tipo: "percentuais" as const, beneficiarios })),
  fc.array(id, { maxLength: 3 }).map((tutores) => ({ tipo: "tutores" as const, tutores })),
  fc.record({ herdeiroId: id, pais: fc.constantFrom("A", "B"), nome: fc.constantFrom("Rep. FICTÍCIO", " ", "Outro") }).map((r) => ({ tipo: "representante" as const, ...r })),
  fc.array(fc.constantFrom("Avisar primeiro.", "  ", "Doar os livros."), { maxLength: 2 }).map((instrucoes) => ({ tipo: "instrucoes" as const, instrucoes })),
  fc.array(fc.constantFrom(...IDS, "t", "m1", "m2", "m3", "m4"), { minLength: 3, maxLength: 3 }).map((pessoas) => ({ tipo: "pessoas-de-confianca" as const, pessoas })),
  id.map((pessoaId) => ({ tipo: "escritura-da-uniao" as const, pessoaId })),
);
const correcoes = fc.array(fc.array(mudanca, { minLength: 1, maxLength: 3 }), { minLength: 1, maxLength: 8 });

function inicio(): Historico {
  const r = iniciarHistorico(familia, planoInicial, "2026-11-30");
  if (!r.ok) throw new Error(r.motivos.join("; "));
  return r.historico;
}

/** Aplica as correções em ordem; uma recusa deixa o histórico como estava. */
function aplicarTodas(lotes: Mudanca[][]): { historicos: Historico[]; recusas: number } {
  const historicos = [inicio()];
  let recusas = 0;
  for (const [i, lote] of lotes.entries()) {
    const r = versionar(historicos.at(-1)!, lote, `2026-12-${String(i + 1).padStart(2, "0")}`);
    if (r.ok) historicos.push(r.historico);
    else recusas++;
  }
  return { historicos, recusas };
}

describe("propriedades do versionamento", () => {
  it("o histórico só cresce: cada versão aceita acrescenta uma, e as anteriores ficam idênticas (inv. 10)", () => {
    fc.assert(
      fc.property(correcoes, (lotes) => {
        const { historicos } = aplicarTodas(lotes);
        for (let i = 1; i < historicos.length; i++) {
          const antes = historicos[i - 1]!;
          const depois = historicos[i]!;
          expect(depois.length).toBe(antes.length + 1);
          expect(depois.slice(0, antes.length)).toEqual(antes);
        }
        const final = historicos.at(-1)!;
        expect(final.map((v) => v.versao)).toEqual(final.map((_, i) => i + 1));
        expect(final.every((v) => v.plano.versao === v.versao)).toBe(true);
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("versionar não altera o histórico recebido, nem quando recusa", () => {
    fc.assert(
      fc.property(correcoes, (lotes) => {
        const h = inicio();
        const retrato = structuredClone(h);
        for (const lote of lotes) versionar(h, lote, "2026-12-01");
        expect(h).toEqual(retrato);
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("toda versão do histórico soma 100%, sem beneficiário duplicado nem de fora da família (inv. 1)", () => {
    fc.assert(
      fc.property(correcoes, (lotes) => {
        for (const v of aplicarTodas(lotes).historicos.at(-1)!) {
          const ids = v.plano.beneficiarios.map((b) => b.pessoaId);
          const soma = v.plano.beneficiarios.reduce((s, b) => s + b.percentual, 0);
          expect(Math.abs(soma - 100)).toBeLessThan(1e-6);
          expect(new Set(ids).size).toBe(ids.length);
          expect(ids.every((x) => IDS.includes(x))).toBe(true);
          expect(v.plano.beneficiarios.every((b) => b.percentual > 0)).toBe(true);
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("nenhuma versão aceita tem quem herda, o titular ou alguém repetido entre as pessoas de confiança (inv. 19)", () => {
    fc.assert(
      fc.property(correcoes, (lotes) => {
        for (const v of aplicarTodas(lotes).historicos.at(-1)!) {
          const confianca = v.plano.pessoasDeConfianca ?? [];
          const herdeiros = new Set(v.plano.beneficiarios.map((b) => b.pessoaId));
          expect(confianca.some((c) => herdeiros.has(c) || c === "t")).toBe(false);
          expect(new Set(confianca).size).toBe(confianca.length);
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("percentuais que não somam 100, ou com alguém repetido, são sempre recusados", () => {
    fc.assert(
      fc.property(percentuaisQuaisquer, (beneficiarios) => {
        const soma = beneficiarios.reduce((s, b) => s + b.percentual, 0);
        const ids = beneficiarios.map((b) => b.pessoaId);
        fc.pre(soma !== 100 || new Set(ids).size !== ids.length);
        expect(versionar(inicio(), [{ tipo: "percentuais", beneficiarios }], "2026-12-01").ok).toBe(false);
      }),
      { numRuns: NUM_RUNS },
    );
  });
});
