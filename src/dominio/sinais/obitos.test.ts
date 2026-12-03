// Base de óbitos: a terceira porta dos sinais. O sinal passa pelo mesmo motor; só o óbito confirmado muda os fatos.
// Família Rivera e datas FICTÍCIAS.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { familiaRivera, planoRiveraV1, regrasDemo } from "../../dados";
import { ensaiar } from "../ensaio";
import { aplicarEventosAosFatos, confirmarSuspeita, receberSinal, sinaisVazios, sinalDaBaseDeObitos } from "./index";

const DATA = "2026-12-02";
const PAISES = ["A", "B"];

const receber = (obitos: { pessoaId: string; data: string }[], sinais = sinaisVazios) =>
  receberSinal(sinais, { ...sinalDaBaseDeObitos(obitos, familiaRivera), familia: familiaRivera, paises: PAISES, data: DATA });

const confirmado = (pessoaId: string) => {
  const r = receber([{ pessoaId, data: "2026-11-28" }]);
  const c = confirmarSuspeita(r.sinais, r.criadas[0]!.id, DATA);
  if (!c.ok) throw new Error(c.motivo);
  return c.sinais;
};

describe("sinal da base de óbitos", () => {
  it("vira uma suspeita aberta de óbito, com a fonte e a data no trecho", () => {
    const r = receber([{ pessoaId: "bruno", data: "2026-11-28" }]);
    expect(r.recusadas).toEqual([]);
    expect(r.criadas).toEqual([
      {
        id: "s1",
        fonte: "base-de-obitos",
        tipo: "obito",
        pessoaId: "bruno",
        trecho: "Situação na base de óbitos: falecido em 28/11/2026",
        recebidaEm: DATA,
        estado: "aberta",
      },
    ]);
  });

  it("não muda a família enquanto a assessora não confirma", () => {
    const r = receber([{ pessoaId: "bruno", data: "2026-11-28" }]);
    const fatos = aplicarEventosAosFatos(familiaRivera, planoRiveraV1, r.sinais.eventos, regrasDemo, DATA);
    expect(fatos.familia).toEqual(familiaRivera);
    expect(fatos.plano).toEqual(planoRiveraV1);
  });

  it("não repete a suspeita aberta nem a já confirmada", () => {
    const r = receber([{ pessoaId: "bruno", data: "2026-11-28" }]);
    expect(receber([{ pessoaId: "bruno", data: "2026-11-28" }], r.sinais).recusadas[0]?.motivo).toMatch(/já está na lista/);
    const c = confirmarSuspeita(r.sinais, "s1", DATA);
    if (!c.ok) throw new Error(c.motivo);
    expect(receber([{ pessoaId: "bruno", data: "2026-11-28" }], c.sinais).recusadas[0]?.motivo).toMatch(/já foi confirmada/);
  });

  it("recusa quem não é da família", () => {
    const r = receber([{ pessoaId: "estranho", data: "2026-11-28" }]);
    expect(r.criadas).toEqual([]);
    expect(r.recusadas[0]?.motivo).toMatch(/não está na família/);
  });

  it("recusa o óbito do titular: esse caminho é o cartório", () => {
    const r = receber([{ pessoaId: "carlos", data: "2026-11-28" }]);
    expect(r.criadas).toEqual([]);
    expect(r.recusadas[0]?.motivo).toMatch(/cartório/);
  });
});

describe("óbito confirmado muda os fatos", () => {
  const fatos = () => aplicarEventosAosFatos(familiaRivera, planoRiveraV1, confirmado("bruno").eventos, regrasDemo, DATA);

  it("tira o Bruno da família, dos tutores e do plano", () => {
    const { familia, plano, naoAplicados } = fatos();
    expect(naoAplicados).toEqual([]);
    expect(familia.pessoas.map((p) => p.id)).toEqual(["helena", "ana", "sofia"]);
    expect(familia.vinculos.some((v) => v.pessoaId === "bruno")).toBe(false);
    expect(plano.tutores).toEqual([]);
    expect(plano.beneficiarios.some((b) => b.pessoaId === "bruno")).toBe(false);
  });

  it("a parte do Bruno segue a partilha sem plano e o plano continua somando 100%", () => {
    const { plano } = fatos();
    const soma = plano.beneficiarios.reduce((t, b) => t + b.percentual, 0);
    expect(soma).toBeCloseTo(100, 9);
    const antes = (id: string) => planoRiveraV1.beneficiarios.find((b) => b.pessoaId === id)?.percentual ?? 0;
    const depois = (id: string) => plano.beneficiarios.find((b) => b.pessoaId === id)?.percentual ?? 0;
    // Quem já tinha parte ganha um pedaço dos 25% do Bruno; ninguém perde.
    for (const id of ["helena", "ana", "sofia"]) expect(depois(id)).toBeGreaterThanOrEqual(antes(id));
    expect(depois("helena") + depois("ana") + depois("sofia")).toBeCloseTo(100, 9);
  });

  it("a Sofia fica sem tutor e o ensaio traz o alerta grave", () => {
    const { familia, plano } = fatos();
    const alertas = ensaiar(familia, plano, regrasDemo, DATA).alertas;
    expect(alertas.some((a) => a.tipo === "tutor-ausente" && a.herdeiroId === "sofia" && a.gravidade === "alta")).toBe(true);
  });

  it("sem destino para a parte, o óbito não é aplicado e diz o motivo, sem lançar erro", () => {
    const sozinho = { ...familiaRivera, pessoas: [familiaRivera.pessoas.find((p) => p.id === "bruno")!], vinculos: [{ pessoaId: "bruno", tipo: "filho" as const }], bens: [] };
    const plano = { ...planoRiveraV1, beneficiarios: [{ pessoaId: "bruno", percentual: 100 }], tutores: [] };
    const r = receberSinal(sinaisVazios, { ...sinalDaBaseDeObitos([{ pessoaId: "bruno", data: "2026-11-28" }], sozinho), familia: sozinho, paises: PAISES, data: DATA });
    const c = confirmarSuspeita(r.sinais, "s1", DATA);
    if (!c.ok) throw new Error(c.motivo);
    const f = aplicarEventosAosFatos(sozinho, plano, c.sinais.eventos, regrasDemo, DATA);
    expect(f.familia).toEqual(sozinho);
    expect(f.plano).toEqual(plano);
    expect(f.naoAplicados).toHaveLength(1);
    expect(f.naoAplicados[0]?.motivo).toMatch(/Bruno|bruno/);
  });
});

describe("propriedade: óbito confirmado de qualquer pessoa que não é o titular", () => {
  it("o ensaio continua somando 100% de cada bem, ou o óbito fica de fora com motivo", () => {
    fc.assert(
      fc.property(fc.subarray(["helena", "ana", "bruno", "sofia"], { minLength: 1 }), (mortos) => {
        let sinais = sinaisVazios;
        let familia = familiaRivera;
        for (const id of mortos) {
          if (!familia.pessoas.some((p) => p.id === id)) continue;
          const r = receberSinal(sinais, { ...sinalDaBaseDeObitos([{ pessoaId: id, data: "2026-11-28" }], familia), familia, paises: PAISES, data: DATA });
          const c = confirmarSuspeita(r.sinais, r.criadas[0]!.id, DATA);
          if (!c.ok) throw new Error(c.motivo);
          sinais = c.sinais;
          familia = aplicarEventosAosFatos(familiaRivera, planoRiveraV1, sinais.eventos, regrasDemo, DATA).familia;
        }
        const f = aplicarEventosAosFatos(familiaRivera, planoRiveraV1, sinais.eventos, regrasDemo, DATA);
        expect(f.plano.beneficiarios.reduce((t, b) => t + b.percentual, 0)).toBeCloseTo(100, 6);
        const ensaio = ensaiar(f.familia, f.plano, regrasDemo, DATA);
        for (const bem of f.familia.bens) {
          const total = ensaio.recebimentos.flatMap((r) => r.parcelas).filter((p) => p.bemId === bem.id).reduce((t, p) => t + p.valor, 0);
          expect(total).toBeCloseTo(bem.valor, 4);
        }
      }),
      { numRuns: 100 },
    );
  });
});
