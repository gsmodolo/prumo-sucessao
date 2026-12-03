// Versionar o plano: (histórico, mudanças) → nova versão ou recusa. Invariantes 1 e 10.
// Família e plano mínimos, FICTÍCIOS, escritos aqui para o teste não depender do seed da demo.
import { describe, expect, it } from "vitest";
import { regrasDemo } from "../../dados";
import { type Familia, type Plano, ensaiar, iniciarHistorico, versionar } from "../index";

const familia: Familia = {
  id: "f",
  nome: "Teste",
  titular: { id: "t", nome: "Titular Teste", nascimento: "1950-01-01", residencia: "A" },
  pessoas: [
    { id: "c", nome: "Clara", nascimento: "1960-01-01", residencia: "A" },
    { id: "d", nome: "Davi", nascimento: "1985-01-01", residencia: "B" },
    { id: "e", nome: "Eva", nascimento: "2019-01-01", residencia: "A" },
  ],
  vinculos: [
    { pessoaId: "c", tipo: "companheiro", comEscritura: false },
    { pessoaId: "d", tipo: "filho" },
    { pessoaId: "e", tipo: "neto", filhoDe: "d" },
  ],
  bens: [{ id: "x", descricao: "Conta", tipo: "conta", pais: "A", valor: 1000 }],
};

const plano: Plano = {
  versao: 1,
  beneficiarios: [
    { pessoaId: "c", percentual: 50 },
    { pessoaId: "d", percentual: 30 },
    { pessoaId: "e", percentual: 20 },
  ],
  tutores: ["d"],
  representantes: [],
  instrucoes: [],
  pessoasDeConfianca: ["m1", "m2", "m3"],
};

function inicio() {
  const r = iniciarHistorico(familia, plano, "2026-11-30");
  if (!r.ok) throw new Error(r.motivos.join("; "));
  return r.historico;
}

describe("versionar o plano", () => {
  it("recusa percentuais que não somam 100", () => {
    const r = versionar(inicio(), [{ tipo: "percentuais", beneficiarios: [{ pessoaId: "c", percentual: 50 }, { pessoaId: "d", percentual: 40 }] }], "2026-12-01");
    expect(r).toEqual({ ok: false, motivos: ["Os percentuais somam 90%, e não 100%."] });
  });

  it("recusa o mesmo beneficiário duas vezes, mesmo com a soma em 100", () => {
    const r = versionar(inicio(), [{ tipo: "percentuais", beneficiarios: [{ pessoaId: "c", percentual: 50 }, { pessoaId: "c", percentual: 50 }] }], "2026-12-01");
    expect(r).toEqual({ ok: false, motivos: ["Clara aparece duas vezes entre os beneficiários."] });
  });

  it("recusa beneficiário que não é da família e percentual que não é positivo", () => {
    const r = versionar(
      inicio(),
      [{ tipo: "percentuais", beneficiarios: [{ pessoaId: "zz", percentual: 110 }, { pessoaId: "d", percentual: -10 }] }],
      "2026-12-01",
    );
    expect(r).toEqual({
      ok: false,
      motivos: ["zz não está na família.", "O percentual de Davi precisa ser maior que zero."],
    });
  });

  it("a versão nova preserva a anterior, intacta, e o histórico só cresce", () => {
    const h1 = inicio();
    const retrato = structuredClone(h1);
    const r = versionar(h1, [{ tipo: "percentuais", beneficiarios: [{ pessoaId: "c", percentual: 60 }, { pessoaId: "d", percentual: 40 }] }], "2026-12-01");
    if (!r.ok) throw new Error(r.motivos.join("; "));
    expect(h1).toEqual(retrato);
    expect(r.historico).toHaveLength(2);
    expect(r.historico[0]).toEqual(retrato[0]);
    expect(r.historico[1]).toMatchObject({
      versao: 2,
      data: "2026-12-01",
      plano: { versao: 2, beneficiarios: [{ pessoaId: "c", percentual: 60 }, { pessoaId: "d", percentual: 40 }] },
    });
  });

  it("o titular revoga a indicação anterior: Eva sai do plano na versão 2, e a versão 1, com ela, continua no histórico", () => {
    const r = versionar(inicio(), [{ tipo: "percentuais", beneficiarios: [{ pessoaId: "c", percentual: 60 }, { pessoaId: "d", percentual: 40 }] }], "2026-12-01");
    if (!r.ok) throw new Error(r.motivos.join("; "));
    expect(r.historico.map((v) => v.plano.beneficiarios.map((b) => b.pessoaId))).toEqual([["c", "d", "e"], ["c", "d"]]);
    const ensaioV2 = ensaiar(r.historico[1]!.familia, r.historico[1]!.plano, regrasDemo, "2026-12-02");
    expect(ensaioV2.recebimentos.map((x) => x.herdeiroId)).not.toContain("e");
  });

  it("recusa uma correção que não muda nada", () => {
    expect(versionar(inicio(), [], "2026-12-01")).toEqual({ ok: false, motivos: ["Nada mudou em relação à versão 1."] });
    expect(versionar(inicio(), [{ tipo: "tutores", tutores: ["d"] }], "2026-12-01")).toEqual({
      ok: false,
      motivos: ["Nada mudou em relação à versão 1."],
    });
  });

  it("a correção da reunião: tutor reserva, representante no exterior, escritura da união e instrução", () => {
    const r = versionar(
      inicio(),
      [
        { tipo: "tutores", tutores: ["d", "c"] },
        { tipo: "representante", herdeiroId: "d", pais: "B", nome: "  Escritório Fictício B  " },
        { tipo: "escritura-da-uniao", pessoaId: "c" },
        { tipo: "instrucoes", instrucoes: ["Avisar primeiro pela assessoria.", "   "] },
      ],
      "2026-12-01",
    );
    if (!r.ok) throw new Error(r.motivos.join("; "));
    const v2 = r.historico[1]!;
    expect(v2.plano.tutores).toEqual(["d", "c"]);
    expect(v2.plano.representantes).toEqual([{ herdeiroId: "d", pais: "B", nome: "Escritório Fictício B" }]);
    expect(v2.plano.instrucoes).toEqual(["Avisar primeiro pela assessoria."]);
    expect(v2.familia.vinculos.find((v) => v.pessoaId === "c")).toEqual({ pessoaId: "c", tipo: "companheiro", comEscritura: true });
    expect(r.historico[0]!.familia.vinculos.find((v) => v.pessoaId === "c")).toEqual({ pessoaId: "c", tipo: "companheiro", comEscritura: false });
  });

  it("recusa tutor de fora da família, tutor repetido e o próprio titular como tutor", () => {
    const r = versionar(inicio(), [{ tipo: "tutores", tutores: ["d", "d", "zz", "t"] }], "2026-12-01");
    expect(r).toEqual({
      ok: false,
      motivos: ["Davi aparece duas vezes entre os tutores.", "zz não está na família.", "O titular não pode ser tutor no próprio plano."],
    });
  });

  it("recusa representante sem nome ou para quem não é da família, e escritura onde não há união sem escritura", () => {
    const r = versionar(
      inicio(),
      [
        { tipo: "representante", herdeiroId: "d", pais: "B", nome: " " },
        { tipo: "representante", herdeiroId: "zz", pais: "B", nome: "Fulano" },
        { tipo: "escritura-da-uniao", pessoaId: "d" },
      ],
      "2026-12-01",
    );
    expect(r).toEqual({
      ok: false,
      motivos: ["Davi não tem união sem escritura com o titular.", "O representante de Davi precisa de um nome.", "zz não está na família."],
    });
  });

  it("um representante novo para o mesmo herdeiro e país substitui o anterior", () => {
    const r1 = versionar(inicio(), [{ tipo: "representante", herdeiroId: "d", pais: "B", nome: "Primeiro" }], "2026-12-01");
    if (!r1.ok) throw new Error(r1.motivos.join("; "));
    const r2 = versionar(r1.historico, [{ tipo: "representante", herdeiroId: "d", pais: "B", nome: "Segundo" }], "2026-12-02");
    if (!r2.ok) throw new Error(r2.motivos.join("; "));
    expect(r2.historico.map((v) => v.plano.representantes)).toEqual([
      [],
      [{ herdeiroId: "d", pais: "B", nome: "Primeiro" }],
      [{ herdeiroId: "d", pais: "B", nome: "Segundo" }],
    ]);
  });

  it("recusa começar o histórico com um plano inválido", () => {
    const r = iniciarHistorico(familia, { ...plano, beneficiarios: [{ pessoaId: "c", percentual: 100 }, { pessoaId: "c", percentual: 0 }] }, "2026-11-30");
    expect(r.ok).toBe(false);
  });
});

describe("versionar, bordas", () => {
  it("recusa histórico vazio e representante sem país", () => {
    expect(versionar([], [{ tipo: "tutores", tutores: ["d"] }], "2026-12-01")).toEqual({ ok: false, motivos: ["O histórico está vazio: comece pela versão 1."] });
    const r = iniciarHistorico(familia, plano, "2026-11-30");
    if (!r.ok) throw new Error();
    expect(versionar(r.historico, [{ tipo: "representante", herdeiroId: "d", pais: " ", nome: "Fulano" }], "2026-12-01")).toEqual({
      ok: false,
      motivos: ["O representante de Davi precisa do país."],
    });
  });
});

describe("pessoas de confiança do plano (invariante 19)", () => {
  const trocar = (pessoas: string[]) => versionar(inicio(), [{ tipo: "pessoas-de-confianca", pessoas }], "2026-12-01");

  it("trocar uma pessoa de confiança nasce como versão nova, e a anterior fica com as três de antes", () => {
    const r = trocar(["m1", "m2", "m4"]);
    if (!r.ok) throw new Error(r.motivos.join("; "));
    expect(r.historico.map((v) => v.plano.pessoasDeConfianca)).toEqual([["m1", "m2", "m3"], ["m1", "m2", "m4"]]);
    expect(r.historico[1]!.mudancas).toEqual([{ tipo: "pessoas-de-confianca", pessoas: ["m1", "m2", "m4"] }]);
  });

  it("recusa pessoa repetida", () => {
    expect(trocar(["m1", "m2", "m2"])).toEqual({ ok: false, motivos: ["m2 aparece duas vezes entre as pessoas de confiança."] });
  });

  it("recusa o titular", () => {
    expect(trocar(["m1", "m2", "t"])).toEqual({ ok: false, motivos: ["O titular não pode ser pessoa de confiança no próprio plano."] });
  });

  it("recusa quem herda pelo plano", () => {
    expect(trocar(["m1", "m2", "c"])).toEqual({ ok: false, motivos: ["Clara herda pelo plano e não pode confirmar o óbito."] });
  });

  it("recusa quem recebe como beneficiário designado de um bem", () => {
    const f: Familia = { ...familia, bens: [{ ...familia.bens[0]!, tipo: "previdencia", beneficiarioDesignado: "e" }] };
    const h = iniciarHistorico(f, plano, "2026-11-30");
    if (!h.ok) throw new Error(h.motivos.join("; "));
    const r = versionar(h.historico, [{ tipo: "pessoas-de-confianca", pessoas: ["m1", "m2", "e"] }], "2026-12-01");
    expect(r).toEqual({ ok: false, motivos: ["Eva herda pelo plano e não pode confirmar o óbito."] });
  });

  it("incluir na divisão da herança alguém que já é pessoa de confiança também é recusado", () => {
    const r = versionar(
      inicio(),
      [{ tipo: "percentuais", beneficiarios: [{ pessoaId: "c", percentual: 50 }, { pessoaId: "d", percentual: 50 }] }, { tipo: "pessoas-de-confianca", pessoas: ["m1", "m2", "d"] }],
      "2026-12-01",
    );
    expect(r).toEqual({ ok: false, motivos: ["Davi herda pelo plano e não pode confirmar o óbito."] });
  });

  it("trocar pelas mesmas três não muda nada", () => {
    expect(trocar(["m1", "m2", "m3"])).toEqual({ ok: false, motivos: ["Nada mudou em relação à versão 1."] });
  });

  it("recusa começar o histórico com herdeiro entre as pessoas de confiança", () => {
    expect(iniciarHistorico(familia, { ...plano, pessoasDeConfianca: ["m1", "m2", "d"] }, "2026-11-30").ok).toBe(false);
  });

  it("plano sem a lista continua valendo (dados antigos)", () => {
    const { pessoasDeConfianca: _, ...semLista } = plano;
    expect(iniciarHistorico(familia, semLista, "2026-11-30").ok).toBe(true);
  });
});
