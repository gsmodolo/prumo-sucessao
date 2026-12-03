// Seam: validador de regra (JSON). Invariante 11: uma jurisdição nova entra como dado.
import { describe, expect, it } from "vitest";
import { validarJurisdicao, validarRegra } from "../index";

const representanteB = {
  id: "B-3",
  pais: "B",
  versao: 1,
  vigenteDesde: "2020-01-01",
  titulo: "Representante local",
  texto: "Herdeiro que mora no país B só recebe bens de fora por meio de representante local.",
  ficticia: true,
  efeito: {
    tipo: "exige-representante-local",
    prazoExtraMeses: { min: 3, max: 6 },
    custoExtraPercentual: { min: 1, max: 2 },
    documento: "Procuração para representante local no país B",
  },
};

describe("validador de regra", () => {
  it("aceita uma regra bem formada e devolve a regra tipada", () => {
    const r = validarRegra(representanteB);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.regra.id).toBe("B-3");
  });

  it("recusa um efeito que o motor não conhece", () => {
    const r = validarRegra({ ...representanteB, efeito: { tipo: "teletransporte" } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erros.join(" ")).toMatch(/efeito/);
  });

  it("recusa, sem quebrar, um tipo de efeito que nem texto é (contraexemplo do fast-check, CI de 02/12)", () => {
    const r = validarRegra({ ...representanteB, efeito: { tipo: { toString: 0 } } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erros.join(" ")).toMatch(/efeito.tipo desconhecido/);
  });

  it("recusa faixa com mínimo maior que o máximo", () => {
    const efeito = { ...representanteB.efeito, prazoExtraMeses: { min: 6, max: 3 } };
    expect(validarRegra({ ...representanteB, efeito }).ok).toBe(false);
  });

  it("recusa id que não começa pelo país da regra", () => {
    expect(validarRegra({ ...representanteB, id: "A-3" }).ok).toBe(false);
  });

  it("recusa data de vigência inválida", () => {
    expect(validarRegra({ ...representanteB, vigenteDesde: "31/12/2020" }).ok).toBe(false);
    expect(validarRegra({ ...representanteB, vigenteDesde: "2026-02-31" }).ok).toBe(false);
    expect(validarRegra({ ...representanteB, vigenteDesde: "2023-02-29" }).ok).toBe(false);
    expect(validarRegra({ ...representanteB, vigenteDesde: "2024-02-29" }).ok).toBe(true);
  });

  it("exige fonte (artigo e link) de toda regra que não seja fictícia", () => {
    expect(validarRegra({ ...representanteB, ficticia: false }).ok).toBe(false);
    expect(
      validarRegra({ ...representanteB, ficticia: false, fonte: { artigo: "Art. 1", link: "https://exemplo.org/lei" } }).ok,
    ).toBe(true);
  });

  it("guarda de onde veio a regra fictícia: a lei real que a inspirou ou a exigência do desafio", () => {
    const r = validarRegra({ ...representanteB, inspiracao: "Exigência do desafio D-6." });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.regra.inspiracao).toBe("Exigência do desafio D-6.");
    const sem = validarRegra(representanteB);
    if (sem.ok) expect(sem.regra).not.toHaveProperty("inspiracao");
    expect(validarRegra({ ...representanteB, inspiracao: 3 }).ok).toBe(false);
    expect(validarRegra({ ...representanteB, inspiracao: "  " }).ok).toBe(false);
  });

  it("recusa o que nem é objeto", () => {
    expect(validarRegra(null).ok).toBe(false);
    expect(validarRegra("B-3").ok).toBe(false);
  });

  it("valida uma jurisdição inteira e recusa a mesma regra na mesma versão duas vezes", () => {
    const ok = validarJurisdicao({ pais: "B", nome: "País B", regras: [representanteB] });
    expect(ok.ok).toBe(true);
    const repetida = validarJurisdicao({ pais: "B", nome: "País B", regras: [representanteB, representanteB] });
    expect(repetida.ok).toBe(false);
  });

  it("recusa jurisdição com código de país fora do formato", () => {
    expect(validarJurisdicao({ pais: "b", nome: "País b", regras: [] }).ok).toBe(false);
  });

  it("recusa regra de outro país dentro da jurisdição", () => {
    const r = validarJurisdicao({ pais: "A", nome: "País A", regras: [representanteB] });
    expect(r.ok).toBe(false);
  });
});

describe("validador: regra de verificação do óbito (cartório)", () => {
  const verificacaoA = {
    id: "A-6",
    pais: "A",
    versao: 1,
    vigenteDesde: "2020-01-01",
    titulo: "Verificação do óbito",
    texto: "O caso só segue com a certidão conferida no registro civil e 2 de 3 confirmações de pessoas distintas; depois, 30 dias para contestar.",
    ficticia: true,
    efeito: {
      tipo: "verificacao-do-obito",
      fonte: "registro civil do país A",
      confirmacoesExigidas: 2,
      confirmadores: 3,
      prazoContestacaoDias: 30,
      documentos: [],
    },
  };

  it("aceita o registro oficial, o número de confirmações, o prazo de contestação e os documentos como dado", () => {
    const r = validarRegra(verificacaoA);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.regra.efeito).toEqual(verificacaoA.efeito);
  });

  it("recusa exigir mais confirmações do que pessoas indicadas", () => {
    const efeito = { ...verificacaoA.efeito, confirmacoesExigidas: 4 };
    expect(validarRegra({ ...verificacaoA, efeito }).ok).toBe(false);
  });

  it("recusa prazo de contestação que não seja um número inteiro de dias", () => {
    const efeito = { ...verificacaoA.efeito, prazoContestacaoDias: 0 };
    expect(validarRegra({ ...verificacaoA, efeito }).ok).toBe(false);
  });

  it("recusa verificação sem o registro oficial que confere a certidão", () => {
    const { fonte: _, ...semFonte } = verificacaoA.efeito;
    expect(validarRegra({ ...verificacaoA, efeito: semFonte }).ok).toBe(false);
    expect(validarRegra({ ...verificacaoA, efeito: { ...verificacaoA.efeito, fonte: " " } }).ok).toBe(false);
  });

  it("aceita documentos além da certidão, e recusa lista que não seja de textos", () => {
    expect(validarRegra({ ...verificacaoA, efeito: { ...verificacaoA.efeito, documentos: ["Procuração"] } }).ok).toBe(true);
    expect(validarRegra({ ...verificacaoA, efeito: { ...verificacaoA.efeito, documentos: [""] } }).ok).toBe(false);
  });
});

describe("validador: regra de penalidade de resgate (saída do caso)", () => {
  const resgateA = {
    id: "A-7",
    pais: "A",
    versao: 1,
    vigenteDesde: "2020-01-01",
    titulo: "Resgate antecipado da previdência",
    texto: "Quem herda previdência no país A e prefere resgatar em vez de manter a posição paga 3% do valor resgatado.",
    ficticia: true,
    efeito: { tipo: "penalidade-de-resgate", tiposDeBem: ["previdencia"], percentual: 3 },
  };

  it("aceita os tipos de bem e o percentual da penalidade como dado", () => {
    const r = validarRegra(resgateA);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.regra.efeito).toEqual(resgateA.efeito);
  });

  it("recusa percentual negativo ou acima de 100", () => {
    for (const percentual of [-1, 101, Number.NaN]) {
      expect(validarRegra({ ...resgateA, efeito: { ...resgateA.efeito, percentual } }).ok).toBe(false);
    }
  });

  it("recusa penalidade sem tipo de bem conhecido", () => {
    expect(validarRegra({ ...resgateA, efeito: { ...resgateA.efeito, tiposDeBem: ["barco"] } }).ok).toBe(false);
    expect(validarRegra({ ...resgateA, efeito: { ...resgateA.efeito, tiposDeBem: [] } }).ok).toBe(false);
  });
});
