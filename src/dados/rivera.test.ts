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

  it("cada alerta se explica pela pessoa e pelo efeito, em frases curtas, sem id de regra no meio da frase", () => {
    const texto = (tipo: string) => e.alertas.find((a) => a.tipo === tipo)!.explicacao;
    expect(texto("representante-local-ausente")).toBe(
      "Ana mora no país B e não tem representante local. Sem ele, essa parte da herança fica parada.",
    );
    expect(texto("uniao-sem-escritura")).toBe(
      "A união de Helena com Carlos não tem escritura. Helena só recebe a parte do inventário depois que a Justiça reconhecer a união.",
    );
    expect(texto("tutor-reserva-ausente")).toBe(
      "Sofia tem 8 anos e um só tutor, Bruno. Se Bruno faltar, o juiz escolhe outro e a parte de Sofia demora a sair.",
    );
    for (const a of e.alertas) expect(a.explicacao).not.toMatch(/regra [A-Z]-\d/);
  });

  it("todo alerta cita uma regra dos JSON de A e B, na versão vigente, e o texto da regra sustenta o alerta", () => {
    for (const a of e.alertas) {
      const regra = regrasDemo.find((r) => r.id === a.regra.id && r.versao === a.regra.versao);
      expect(regra, a.regra.id).toBeDefined();
      expect(regra!.vigenteDesde <= HOJE).toBe(true);
    }
    expect(regrasDemo.find((r) => r.id === "A-4")?.texto).toMatch(/reserva/);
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

describe("bens no país B", () => {
  it("um imóvel no país B segue o inventário de B (B-4), e a previdência designada lá segue o B-5", () => {
    const familia = {
      ...familiaRivera,
      bens: [
        { id: "casa-b", descricao: "Casa no país B", tipo: "imovel" as const, pais: "B", valor: 100_000 },
        { id: "prev-b", descricao: "Previdência no país B", tipo: "previdencia" as const, pais: "B", valor: 50_000, beneficiarioDesignado: "ana" },
      ],
    };
    const e = ensaiar(familia, planoRiveraV1, regrasDemo, HOJE);
    const ana = e.recebimentos.find((r) => r.herdeiroId === "ana");
    // A Ana mora em B e os bens estão em B: sem imposto de entrada nem representante.
    expect(ana?.parcelas.find((p) => p.bemId === "casa-b")).toMatchObject({ valor: 25_000, prazoMeses: { min: 3, max: 8 }, custo: { min: 1_000, max: 1_750 }, regras: [{ id: "B-4", versao: 1 }] });
    expect(ana?.parcelas.find((p) => p.bemId === "prev-b")).toMatchObject({ valor: 50_000, prazoMeses: { min: 1, max: 3 }, regras: [{ id: "B-5", versao: 1 }] });
    expect(e.alertas.filter((a) => a.herdeiroId === "ana")).toEqual([]);
  });
});
