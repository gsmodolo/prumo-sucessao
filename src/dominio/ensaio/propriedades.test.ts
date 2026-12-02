// Propriedades do ensaio (fast-check). numRuns: 200 em cada uma, também nas checagens "e se".
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { type Bem, type Citacao, type Familia, type Plano, type Regra, type Vinculo, checar, ensaiar } from "../index";

const NUM_RUNS = 200;
const fic = { ficticia: true } as const;

/** Regras com versões que mudam no tempo: B-3 v2 (2027) e A-5 v2 (2028). */
const REGRAS: Regra[] = [
  { ...fic, id: "A-1", pais: "A", versao: 1, vigenteDesde: "2020-01-01", titulo: "Partilha", texto: "Partilha padrão.", efeito: { tipo: "partilha-padrao", fracaoConjuge: 0.5 } },
  { ...fic, id: "A-2", pais: "A", versao: 1, vigenteDesde: "2020-01-01", titulo: "Inventário", texto: "Inventário.", efeito: { tipo: "prazo-de-recebimento", tiposDeBem: ["conta", "investimento", "imovel", "previdencia"], comBeneficiarioDesignado: false, prazoMeses: { min: 6, max: 12 }, custoPercentual: { min: 6, max: 10 } } },
  { ...fic, id: "A-3", pais: "A", versao: 1, vigenteDesde: "2020-01-01", titulo: "Previdência", texto: "Previdência.", efeito: { tipo: "prazo-de-recebimento", tiposDeBem: ["previdencia"], comBeneficiarioDesignado: true, prazoMeses: { min: 1, max: 2 }, custoPercentual: { min: 0, max: 1 } } },
  { ...fic, id: "A-4", pais: "A", versao: 1, vigenteDesde: "2020-01-01", titulo: "Tutor", texto: "Tutor.", efeito: { tipo: "menor-exige-tutor", maioridade: 18, prazoExtraSemTutorMeses: { min: 6, max: 12 } } },
  { ...fic, id: "A-5", pais: "A", versao: 1, vigenteDesde: "2020-01-01", titulo: "União", texto: "União.", efeito: { tipo: "uniao-sem-escritura", prazoExtraMeses: { min: 12, max: 24 }, custoExtraPercentual: { min: 3, max: 6 }, documento: "Escritura" } },
  { ...fic, id: "A-5", pais: "A", versao: 2, vigenteDesde: "2028-01-01", titulo: "União", texto: "União, v2.", efeito: { tipo: "uniao-sem-escritura", prazoExtraMeses: { min: 6, max: 12 }, custoExtraPercentual: { min: 2, max: 4 }, documento: "Escritura" } },
  { ...fic, id: "B-2", pais: "B", versao: 1, vigenteDesde: "2020-01-01", titulo: "Entrada", texto: "Entrada.", efeito: { tipo: "imposto-de-entrada", custoExtraPercentual: { min: 2, max: 3 } } },
  { ...fic, id: "B-3", pais: "B", versao: 1, vigenteDesde: "2020-01-01", titulo: "Representante", texto: "Representante.", efeito: { tipo: "exige-representante-local", prazoExtraMeses: { min: 3, max: 6 }, custoExtraPercentual: { min: 1, max: 2 }, documento: "Procuração B" } },
  { ...fic, id: "B-3", pais: "B", versao: 2, vigenteDesde: "2027-01-01", titulo: "Representante", texto: "Representante, v2.", efeito: { tipo: "exige-representante-local", prazoExtraMeses: { min: 4, max: 8 }, custoExtraPercentual: { min: 1, max: 2 }, documento: "Procuração B" } },
  { ...fic, id: "B-4", pais: "B", versao: 1, vigenteDesde: "2020-01-01", titulo: "Prazo em B", texto: "Prazo em B.", efeito: { tipo: "prazo-de-recebimento", tiposDeBem: ["conta", "investimento", "imovel", "previdencia"], comBeneficiarioDesignado: false, prazoMeses: { min: 2, max: 4 }, custoPercentual: { min: 1, max: 2 } } },
  { ...fic, id: "B-5", pais: "B", versao: 1, vigenteDesde: "2020-01-01", titulo: "Previdência em B", texto: "Previdência em B.", efeito: { tipo: "prazo-de-recebimento", tiposDeBem: ["previdencia"], comBeneficiarioDesignado: true, prazoMeses: { min: 1, max: 1 }, custoPercentual: { min: 0, max: 0 } } },
];

const DATAS = ["2020-01-01", "2026-11-30", "2027-01-01", "2027-06-15", "2028-01-01", "2031-12-31"];
const pais = fc.constantFrom("A", "B");
const nascimento = fc.constantFrom("1950-05-10", "1985-02-01", "2010-07-20", "2018-06-02", "2024-12-31");

/** Família: 1 a 6 pessoas; a primeira pode ser cônjuge ou companheiro; ao menos um filho. */
const familiaArb: fc.Arbitrary<Familia> = fc
  .record({
    n: fc.integer({ min: 1, max: 6 }),
    residencias: fc.array(pais, { minLength: 6, maxLength: 6 }),
    nascimentos: fc.array(nascimento, { minLength: 6, maxLength: 6 }),
    primeiro: fc.constantFrom("conjuge", "companheiro-com", "companheiro-sem", "filho"),
    bens: fc.array(
      fc.record({
        tipo: fc.constantFrom("previdencia", "conta", "investimento", "imovel") as fc.Arbitrary<Bem["tipo"]>,
        pais,
        valor: fc.integer({ min: 1, max: 5_000_000 }),
        designado: fc.option(fc.nat(5), { nil: undefined }),
      }),
      { minLength: 1, maxLength: 4 },
    ),
  })
  .map(({ n, residencias, nascimentos, primeiro, bens }) => {
    const ids = Array.from({ length: n }, (_, i) => `p${i}`);
    const vinculos: Vinculo[] = ids.map((id, i): Vinculo => {
      if (i > 0 || primeiro === "filho" || n === 1) return { pessoaId: id, tipo: "filho" };
      if (primeiro === "conjuge") return { pessoaId: id, tipo: "conjuge" };
      return { pessoaId: id, tipo: "companheiro", comEscritura: primeiro === "companheiro-com" };
    });
    return {
      id: "fam",
      nome: "Gerada",
      titular: { id: "t", nome: "Titular", nascimento: "1950-01-01", residencia: "A" },
      pessoas: ids.map((id, i) => ({ id, nome: id, nascimento: nascimentos[i]!, residencia: residencias[i]! })),
      vinculos,
      bens: bens.map((b, i) => ({
        id: `b${i}`,
        descricao: `Bem ${i}`,
        tipo: b.tipo,
        pais: b.pais,
        valor: b.valor,
        ...(b.tipo === "previdencia" && b.designado !== undefined ? { beneficiarioDesignado: ids[b.designado % n]! } : {}),
      })),
    };
  });

const planoArb = (familia: Familia): fc.Arbitrary<Plano | null> => {
  const ids = familia.pessoas.map((p) => p.id);
  return fc.option(
    fc
      .record({
        pesos: fc.array(fc.integer({ min: 1, max: 100 }), { minLength: ids.length, maxLength: ids.length }),
        usados: fc.subarray(ids, { minLength: 1 }),
        tutores: fc.subarray(ids, { maxLength: Math.min(3, ids.length) }),
        representados: fc.subarray(ids),
      })
      .map(({ pesos, usados, tutores, representados }): Plano => {
        const total = usados.reduce((s, id) => s + pesos[ids.indexOf(id)]!, 0);
        return {
          versao: 1,
          beneficiarios: usados.map((id) => ({ pessoaId: id, percentual: (pesos[ids.indexOf(id)]! / total) * 100 })),
          tutores,
          representantes: representados.map((id) => ({ herdeiroId: id, pais: "B", nome: "Representante" })),
          instrucoes: [],
        };
      }),
    { nil: null },
  );
};

const casoArb = familiaArb.chain((familia) =>
  fc.record({ familia: fc.constant(familia), plano: planoArb(familia), data: fc.constantFrom(...DATAS) }),
);

/** Oráculo da vigência, escrito à parte: a versão de vigenteDesde mais recente que não passa da data. */
function vigenteNoOraculo(id: string, data: string): number | undefined {
  const candidatas = REGRAS.filter((r) => r.id === id && r.vigenteDesde <= data);
  candidatas.sort((a, b) => (a.vigenteDesde === b.vigenteDesde ? b.versao - a.versao : a.vigenteDesde < b.vigenteDesde ? 1 : -1));
  return candidatas[0]?.versao;
}

describe("propriedades do ensaio", () => {
  it("todo alerta e toda parcela citam uma regra que existe, na versão vigente na data-base (invariante 7)", () => {
    fc.assert(
      fc.property(casoArb, ({ familia, plano, data }) => {
        const e = ensaiar(familia, plano, REGRAS, data);
        const citacoes: Citacao[] = [...e.alertas.map((a) => a.regra), ...e.recebimentos.flatMap((r) => r.parcelas.flatMap((p) => p.regras))];
        for (const c of citacoes) expect(c.versao).toBe(vigenteNoOraculo(c.id, data));
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("cada bem é distribuído inteiro: as frações somam 1 e os valores somam o valor do bem, centavo por centavo", () => {
    fc.assert(
      fc.property(casoArb, ({ familia, plano, data }) => {
        const e = ensaiar(familia, plano, REGRAS, data);
        for (const bem of familia.bens) {
          const parcelas = e.recebimentos.flatMap((r) => r.parcelas).filter((p) => p.bemId === bem.id);
          expect(parcelas.reduce((s, p) => s + p.fracao, 0)).toBeCloseTo(1, 9);
          // Em centavos exatos: o arredondamento de cada parte não pode criar nem sumir com um centavo.
          expect(parcelas.reduce((s, p) => s + Math.round(p.valor * 100), 0)).toBe(Math.round(bem.valor * 100));
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("toda faixa tem mínimo ≤ máximo e nada sai negativo", () => {
    fc.assert(
      fc.property(casoArb, ({ familia, plano, data }) => {
        for (const r of ensaiar(familia, plano, REGRAS, data).recebimentos) {
          for (const f of [r.prazoMeses, r.custo, ...r.parcelas.flatMap((p) => [p.prazoMeses, p.custo])]) {
            expect(f.min).toBeGreaterThanOrEqual(0);
            expect(f.min).toBeLessThanOrEqual(f.max);
          }
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("é determinístico e não altera a família, o plano nem as regras", () => {
    fc.assert(
      fc.property(casoArb, ({ familia, plano, data }) => {
        const antes = structuredClone({ familia, plano, regras: REGRAS });
        const primeiro = ensaiar(familia, plano, REGRAS, data);
        expect(ensaiar(familia, plano, REGRAS, data)).toEqual(primeiro);
        expect({ familia, plano, regras: REGRAS }).toEqual(antes);
      }),
      { numRuns: NUM_RUNS },
    );
  });
});

describe("propriedades das checagens \"e se\"", () => {
  it("toda checagem quebrada cita uma regra que existe, na versão vigente na data-base (invariante 7)", () => {
    fc.assert(
      fc.property(casoArb, ({ familia, plano, data }) => {
        for (const q of checar(familia, plano, REGRAS, data).quebradas) expect(q.regra.versao).toBe(vigenteNoOraculo(q.regra.id, data));
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("só aparece o que quebra num futuro e não já hoje: nenhuma checagem repete um alerta grave do ensaio de hoje", () => {
    fc.assert(
      fc.property(casoArb, ({ familia, plano, data }) => {
        const graves = ensaiar(familia, plano, REGRAS, data).alertas.filter((a) => a.gravidade === "alta");
        for (const q of checar(familia, plano, REGRAS, data).quebradas) {
          expect(graves.some((a) => a.herdeiroId === q.herdeiroId && a.regra.id === q.regra.id)).toBe(false);
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("um futuro por pessoa da família, e cada quebra aponta quem morre junto, sem repetir", () => {
    fc.assert(
      fc.property(casoArb, ({ familia, plano, data }) => {
        const r = checar(familia, plano, REGRAS, data);
        const ids = familia.pessoas.map((p) => p.id);
        expect(r.futuros).toBe(ids.length);
        for (const q of r.quebradas) {
          expect(q.morremJunto.length).toBeGreaterThan(0);
          expect(new Set(q.morremJunto).size).toBe(q.morremJunto.length);
          for (const m of q.morremJunto) expect(ids).toContain(m);
          expect(ids).toContain(q.herdeiroId);
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("é determinístico e não altera a família, o plano nem as regras", () => {
    fc.assert(
      fc.property(casoArb, ({ familia, plano, data }) => {
        const antes = structuredClone({ familia, plano, regras: REGRAS });
        expect(checar(familia, plano, REGRAS, data)).toEqual(checar(familia, plano, REGRAS, data));
        expect({ familia, plano, regras: REGRAS }).toEqual(antes);
      }),
      { numRuns: NUM_RUNS },
    );
  });
});

describe("jurisdição nova entra como dado (invariante 11)", () => {
  it("um país C só com regras em dado já gera alerta citando C, sem mudar o código", () => {
    const paisC: Regra[] = [
      { ...fic, id: "C-1", pais: "C", versao: 1, vigenteDesde: "2026-01-01", titulo: "Representante em C", texto: "Quem mora em C recebe bem de fora só por representante.", efeito: { tipo: "exige-representante-local", prazoExtraMeses: { min: 2, max: 3 }, custoExtraPercentual: { min: 0, max: 1 }, documento: "Procuração em C" } },
    ];
    const familia: Familia = {
      id: "fam", nome: "C", titular: { id: "t", nome: "Titular", nascimento: "1950-01-01", residencia: "A" },
      pessoas: [{ id: "x", nome: "Xis", nascimento: "1980-01-01", residencia: "C" }],
      vinculos: [{ pessoaId: "x", tipo: "filho" }],
      bens: [{ id: "b", descricao: "Conta", tipo: "conta", pais: "A", valor: 100 }],
    };
    const e = ensaiar(familia, null, [...REGRAS, ...paisC], "2026-11-30");
    expect(e.alertas.map((a) => a.regra)).toEqual([{ id: "C-1", versao: 1 }]);
  });
});
