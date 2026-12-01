// Seam: ensaiar(família, plano, regras, data) → ensaio. Invariante 7.
// Os valores esperados são literais tirados das regras de teste abaixo, não recalculados pelo código.
import { describe, expect, it } from "vitest";
import { type Familia, type Plano, type Regra, ensaiar } from "../index";

const fic = { ficticia: true, vigenteDesde: "2020-01-01", versao: 1 } as const;

const REGRAS: Regra[] = [
  { ...fic, id: "A-1", pais: "A", titulo: "Partilha padrão", texto: "Metade ao cônjuge, metade aos filhos.", efeito: { tipo: "partilha-padrao", fracaoConjuge: 0.5 } },
  {
    ...fic, id: "A-2", pais: "A", titulo: "Inventário", texto: "Bens sem beneficiário passam por inventário.",
    efeito: { tipo: "prazo-de-recebimento", tiposDeBem: ["conta", "investimento", "imovel", "previdencia"], comBeneficiarioDesignado: false, prazoMeses: { min: 6, max: 12 }, custoPercentual: { min: 6, max: 10 } },
  },
  {
    ...fic, id: "A-3", pais: "A", titulo: "Previdência", texto: "Previdência com beneficiário sai fora do inventário.",
    efeito: { tipo: "prazo-de-recebimento", tiposDeBem: ["previdencia"], comBeneficiarioDesignado: true, prazoMeses: { min: 1, max: 2 }, custoPercentual: { min: 0, max: 1 } },
  },
];

const titular = { id: "t", nome: "Titular", nascimento: "1950-01-01", residencia: "A" };
const pessoa = (id: string, residencia = "A", nascimento = "1980-01-01") => ({ id, nome: id.toUpperCase(), nascimento, residencia });

const familiaSimples: Familia = {
  id: "f",
  nome: "Teste",
  titular,
  pessoas: [pessoa("c"), pessoa("f1"), pessoa("f2")],
  vinculos: [
    { pessoaId: "c", tipo: "conjuge" },
    { pessoaId: "f1", tipo: "filho" },
    { pessoaId: "f2", tipo: "filho" },
  ],
  bens: [{ id: "inv", descricao: "Investimentos", tipo: "investimento", pais: "A", valor: 1000 }],
};

describe("ensaiar sem plano", () => {
  it("distribui pela regra padrão do país do titular, com prazo e custo em faixa", () => {
    const e = ensaiar(familiaSimples, null, REGRAS, "2026-11-30");
    expect(e.modo).toBe("sem-plano");
    const porPessoa = Object.fromEntries(e.recebimentos.map((r) => [r.herdeiroId, r]));
    expect(porPessoa.c?.valor).toBe(500);
    expect(porPessoa.f1?.valor).toBe(250);
    expect(porPessoa.f2?.valor).toBe(250);
    expect(porPessoa.c?.prazoMeses).toEqual({ min: 6, max: 12 });
    expect(porPessoa.c?.custo).toEqual({ min: 30, max: 50 });
    expect(porPessoa.c?.parcelas[0]?.regras).toContainEqual({ id: "A-1", versao: 1 });
    expect(e.alertas).toEqual([]);
  });
});

const planoBase: Plano = {
  versao: 1,
  beneficiarios: [
    { pessoaId: "c", percentual: 40 },
    { pessoaId: "f1", percentual: 60 },
  ],
  tutores: [],
  representantes: [],
  instrucoes: [],
};

describe("ensaiar com plano", () => {
  it("segue os percentuais do plano, e a previdência com beneficiário designado vai a ele fora do inventário", () => {
    const familia: Familia = {
      ...familiaSimples,
      bens: [
        ...familiaSimples.bens,
        { id: "prev", descricao: "Previdência", tipo: "previdencia", pais: "A", valor: 300, beneficiarioDesignado: "f2" },
      ],
    };
    const e = ensaiar(familia, planoBase, REGRAS, "2026-11-30");
    expect(e.modo).toBe("com-plano");
    expect(e.planoVersao).toBe(1);
    const porPessoa = Object.fromEntries(e.recebimentos.map((r) => [r.herdeiroId, r]));
    expect(porPessoa.c?.valor).toBe(400);
    expect(porPessoa.f1?.valor).toBe(600);
    expect(porPessoa.f2?.valor).toBe(300);
    expect(porPessoa.f2?.prazoMeses).toEqual({ min: 1, max: 2 });
    expect(porPessoa.f2?.custo).toEqual({ min: 0, max: 3 });
    expect(porPessoa.f2?.regras).toEqual([{ id: "A-3", versao: 1 }]);
  });
});

const REGRAS_COM_ALERTAS: Regra[] = [
  ...REGRAS,
  {
    ...fic, id: "A-4", pais: "A", titulo: "Menor e tutor", texto: "Herdeiro menor recebe por tutor indicado.",
    efeito: { tipo: "menor-exige-tutor", maioridade: 18, prazoExtraSemTutorMeses: { min: 6, max: 12 } },
  },
  {
    ...fic, id: "A-5", pais: "A", titulo: "União sem escritura", texto: "Sem escritura, a união depende de reconhecimento judicial.",
    efeito: { tipo: "uniao-sem-escritura", prazoExtraMeses: { min: 12, max: 24 }, custoExtraPercentual: { min: 3, max: 6 }, documento: "Escritura de união estável" },
  },
  {
    ...fic, id: "B-2", pais: "B", titulo: "Imposto de entrada", texto: "Herança vinda de fora paga imposto de entrada em B.",
    efeito: { tipo: "imposto-de-entrada", custoExtraPercentual: { min: 2, max: 3 } },
  },
  {
    ...fic, id: "B-3", pais: "B", titulo: "Representante local", texto: "Quem mora em B recebe bem de fora só por representante local.",
    efeito: { tipo: "exige-representante-local", prazoExtraMeses: { min: 3, max: 6 }, custoExtraPercentual: { min: 1, max: 2 }, documento: "Procuração para representante local no país B" },
  },
];

describe("alertas do ensaio", () => {
  const comFilhaEmB: Familia = { ...familiaSimples, pessoas: [pessoa("c"), pessoa("f1", "B"), pessoa("f2")] };

  it("herdeiro que mora em B sem representante local gera alerta B-3, atrasa e cobra o imposto de entrada", () => {
    const e = ensaiar(comFilhaEmB, planoBase, REGRAS_COM_ALERTAS, "2026-11-30");
    expect(e.alertas).toEqual([
      expect.objectContaining({ tipo: "representante-local-ausente", gravidade: "alta", herdeiroId: "f1", regra: { id: "B-3", versao: 1 } }),
    ]);
    const f1 = e.recebimentos.find((r) => r.herdeiroId === "f1");
    expect(f1?.prazoMeses).toEqual({ min: 9, max: 18 });
    // 600 × (6% a 10% do inventário + 2% a 3% de entrada + 1% a 2% do representante)
    expect(f1?.custo).toEqual({ min: 54, max: 90 });
    expect(f1?.documentosFaltando).toEqual(["Procuração para representante local no país B"]);
    expect(f1?.regras).toEqual(expect.arrayContaining([{ id: "B-2", versao: 1 }, { id: "B-3", versao: 1 }]));
  });

  it("com representante local no plano, o B-3 deixa de alertar e de atrasar", () => {
    const plano = { ...planoBase, representantes: [{ herdeiroId: "f1", pais: "B", nome: "Representante FICTÍCIO" }] };
    const e = ensaiar(comFilhaEmB, plano, REGRAS_COM_ALERTAS, "2026-11-30");
    expect(e.alertas).toEqual([]);
    expect(e.recebimentos.find((r) => r.herdeiroId === "f1")?.prazoMeses).toEqual({ min: 6, max: 12 });
  });

  it("companheiro sem escritura gera alerta A-5 no inventário, mas não na previdência designada", () => {
    const familia: Familia = {
      ...familiaSimples,
      vinculos: [{ pessoaId: "c", tipo: "companheiro", comEscritura: false }, ...familiaSimples.vinculos.slice(1)],
      bens: [...familiaSimples.bens, { id: "prev", descricao: "Previdência", tipo: "previdencia", pais: "A", valor: 300, beneficiarioDesignado: "c" }],
    };
    const e = ensaiar(familia, null, REGRAS_COM_ALERTAS, "2026-11-30");
    expect(e.alertas).toEqual([
      expect.objectContaining({ tipo: "uniao-sem-escritura", gravidade: "alta", herdeiroId: "c", regra: { id: "A-5", versao: 1 } }),
    ]);
    const c = e.recebimentos.find((r) => r.herdeiroId === "c");
    const inventario = c?.parcelas.find((p) => p.bemId === "inv");
    const previdencia = c?.parcelas.find((p) => p.bemId === "prev");
    expect(inventario?.prazoMeses).toEqual({ min: 18, max: 36 });
    expect(previdencia?.prazoMeses).toEqual({ min: 1, max: 2 });
    expect(c?.prazoMeses).toEqual({ min: 1, max: 36 });
    expect(c?.documentosFaltando).toEqual(["Escritura de união estável"]);
  });

  it("companheiro com escritura não gera alerta", () => {
    const familia: Familia = {
      ...familiaSimples,
      vinculos: [{ pessoaId: "c", tipo: "companheiro", comEscritura: true }, ...familiaSimples.vinculos.slice(1)],
    };
    expect(ensaiar(familia, null, REGRAS_COM_ALERTAS, "2026-11-30").alertas).toEqual([]);
  });

  describe("herdeiro menor", () => {
    const comNeta: Familia = {
      ...familiaSimples,
      pessoas: [...familiaSimples.pessoas, pessoa("n", "A", "2018-06-02")],
      vinculos: [...familiaSimples.vinculos, { pessoaId: "n", tipo: "neto", filhoDe: "f2" }],
    };
    const comBeneficiariaMenor = (tutores: string[]): Plano => ({
      ...planoBase,
      beneficiarios: [{ pessoaId: "c", percentual: 90 }, { pessoaId: "n", percentual: 10 }],
      tutores,
    });

    it("com um só tutor, alerta que falta o tutor reserva (A-4)", () => {
      const e = ensaiar(comNeta, comBeneficiariaMenor(["f2"]), REGRAS_COM_ALERTAS, "2026-11-30");
      expect(e.alertas).toEqual([
        expect.objectContaining({ tipo: "tutor-reserva-ausente", gravidade: "media", herdeiroId: "n", regra: { id: "A-4", versao: 1 } }),
      ]);
      expect(e.recebimentos.find((r) => r.herdeiroId === "n")?.prazoMeses).toEqual({ min: 6, max: 12 });
    });

    it("sem tutor, alerta grave e o juiz nomeia, o que atrasa (A-4)", () => {
      const e = ensaiar(comNeta, comBeneficiariaMenor([]), REGRAS_COM_ALERTAS, "2026-11-30");
      expect(e.alertas).toEqual([expect.objectContaining({ tipo: "tutor-ausente", gravidade: "alta", herdeiroId: "n" })]);
      expect(e.recebimentos.find((r) => r.herdeiroId === "n")?.prazoMeses).toEqual({ min: 12, max: 24 });
    });

    it("com tutor e reserva, não alerta; e quem já fez 18 anos na data-base não precisa de tutor", () => {
      expect(ensaiar(comNeta, comBeneficiariaMenor(["f2", "f1"]), REGRAS_COM_ALERTAS, "2026-11-30").alertas).toEqual([]);
      expect(ensaiar(comNeta, comBeneficiariaMenor([]), REGRAS_COM_ALERTAS, "2036-06-02").alertas).toEqual([]);
    });
  });
});

describe("dados inconsistentes não passam em silêncio", () => {
  it("recusa plano com beneficiário que não está na família", () => {
    const plano = { ...planoBase, beneficiarios: [{ pessoaId: "fantasma", percentual: 100 }] };
    expect(() => ensaiar(familiaSimples, plano, REGRAS, "2026-11-30")).toThrow(/fantasma/);
  });

  it("recusa plano cujos percentuais não somam 100", () => {
    const plano = { ...planoBase, beneficiarios: [{ pessoaId: "c", percentual: 40 }, { pessoaId: "f1", percentual: 50 }] };
    expect(() => ensaiar(familiaSimples, plano, REGRAS, "2026-11-30")).toThrow(/100/);
  });

  it("o custo nunca passa do valor recebido, mesmo somando regras", () => {
    const caras: Regra[] = REGRAS.map((r) =>
      r.efeito.tipo === "prazo-de-recebimento" ? { ...r, efeito: { ...r.efeito, custoPercentual: { min: 90, max: 100 } } } : r,
    );
    const comEntrada: Regra[] = [
      ...caras,
      { ...fic, id: "B-2", pais: "B", titulo: "Entrada", texto: "Entrada.", efeito: { tipo: "imposto-de-entrada", custoExtraPercentual: { min: 50, max: 50 } } },
    ];
    const familia: Familia = { ...familiaSimples, pessoas: [pessoa("c", "B"), pessoa("f1"), pessoa("f2")] };
    const c = ensaiar(familia, null, comEntrada, "2026-11-30").recebimentos.find((r) => r.herdeiroId === "c");
    expect(c?.custo).toEqual({ min: 500, max: 500 });
  });
});
