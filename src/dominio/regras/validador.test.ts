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
