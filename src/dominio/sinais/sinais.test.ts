// Sinais: a suspeita nunca muda nada sozinha; só o evento confirmado pelo assessor muda a família (invariante 2).
// Família de teste FICTÍCIA.
import { describe, expect, it } from "vitest";
import type { Familia } from "../cadastro";
import { aplicarEventos, confirmarSuspeita, descartarSuspeita, receberSinal, sinaisVazios, validarSuspeitasExtraidas } from "./index";

const familia: Familia = {
  id: "f",
  nome: "Teste",
  titular: { id: "t", nome: "Tito Teste", nascimento: "1950-01-01", residencia: "A" },
  pessoas: [
    { id: "ana", nome: "Ana Teste", nascimento: "1990-01-01", residencia: "A" },
    { id: "beto", nome: "Beto Teste", nascimento: "1992-01-01", residencia: "A" },
  ],
  vinculos: [
    { pessoaId: "ana", tipo: "filho" },
    { pessoaId: "beto", tipo: "filho" },
  ],
  bens: [],
};
const PAISES = ["A", "B"];
const NOTA = "Reunião de revisão. O cliente contou que a Ana vai morar no país B em março. Sem outras novidades.";

describe("receber um sinal", () => {
  it("cria uma suspeita aberta com o trecho de origem, sem tocar na família", () => {
    const antes = structuredClone(familia);
    const r = receberSinal(sinaisVazios, {
      fonte: "reuniao",
      texto: NOTA,
      extraidas: [{ tipo: "mudanca-de-pais", pessoaId: "ana", pais: "B", trecho: "a Ana vai morar no país B" }],
      familia,
      paises: PAISES,
      data: "2026-12-01",
    });
    expect(r.criadas).toEqual([
      { id: "s1", fonte: "reuniao", tipo: "mudanca-de-pais", pessoaId: "ana", pais: "B", trecho: "a Ana vai morar no país B", recebidaEm: "2026-12-01", estado: "aberta" },
    ]);
    expect(r.sinais.suspeitas).toEqual(r.criadas);
    expect(r.sinais.eventos).toEqual([]);
    expect(familia).toEqual(antes);
  });

  it("recusa a suspeita cujo trecho não está na anotação (a LLM não pode inventar a origem)", () => {
    const r = receberSinal(sinaisVazios, {
      fonte: "reuniao",
      texto: NOTA,
      extraidas: [{ tipo: "mudanca-de-pais", pessoaId: "beto", pais: "B", trecho: "o Beto vai morar no país B" }],
      familia,
      paises: PAISES,
      data: "2026-12-01",
    });
    expect(r.criadas).toEqual([]);
    expect(r.recusadas.map((x) => x.motivo)).toEqual(["O trecho não aparece no texto recebido."]);
  });

  it("recusa pessoa fora da família, país sem regras e mudança para onde a pessoa já mora", () => {
    const trecho = "a Ana vai morar no país B";
    const r = receberSinal(sinaisVazios, {
      fonte: "reuniao",
      texto: NOTA,
      extraidas: [
        { tipo: "mudanca-de-pais", pessoaId: "zeca", pais: "B", trecho },
        { tipo: "mudanca-de-pais", pessoaId: "ana", pais: "Z", trecho },
        { tipo: "mudanca-de-pais", pessoaId: "ana", pais: "A", trecho },
        { tipo: "mudanca-de-pais", pessoaId: "ana", trecho },
      ],
      familia,
      paises: PAISES,
      data: "2026-12-01",
    });
    expect(r.criadas).toEqual([]);
    expect(r.recusadas.map((x) => x.motivo)).toEqual([
      "zeca não está na família.",
      "O país Z não tem regras no Prumo.",
      "Ana Teste já mora no país A.",
      "A mudança de país precisa dizer para qual país.",
    ]);
  });

  it("não repete uma suspeita que já está aberta, nem cria pais em suspeita que não é mudança de país", () => {
    const sinal = {
      fonte: "reuniao" as const,
      texto: "a Ana vai morar no país B. O Beto casou.",
      extraidas: [
        { tipo: "mudanca-de-pais" as const, pessoaId: "ana", pais: "B", trecho: "a Ana vai morar no país B" },
        { tipo: "uniao" as const, pessoaId: "beto", pais: "B", trecho: "O Beto casou" },
      ],
      familia,
      paises: PAISES,
      data: "2026-12-01",
    };
    const r1 = receberSinal(sinaisVazios, sinal);
    expect(r1.criadas.map((s) => [s.id, s.tipo, s.pais])).toEqual([["s1", "mudanca-de-pais", "B"], ["s2", "uniao", undefined]]);
    const r2 = receberSinal(r1.sinais, { ...sinal, data: "2026-12-02" });
    expect(r2.criadas).toEqual([]);
    expect(r2.recusadas.map((x) => x.motivo)).toEqual(["Essa mudança já está na lista para conferir.", "Essa mudança já está na lista para conferir."]);
  });
});

describe("confirmar ou descartar uma suspeita", () => {
  const recebido = receberSinal(sinaisVazios, {
    fonte: "reuniao",
    texto: NOTA,
    extraidas: [{ tipo: "mudanca-de-pais", pessoaId: "ana", pais: "B", trecho: "a Ana vai morar no país B" }],
    familia,
    paises: PAISES,
    data: "2026-12-01",
  }).sinais;

  it("a suspeita aberta não muda a família; confirmada, vira evento de vida e a Ana passa a morar no país B", () => {
    expect(aplicarEventos(familia, recebido.eventos)).toEqual(familia);
    const r = confirmarSuspeita(recebido, "s1", "2026-12-02");
    if (!r.ok) throw new Error(r.motivo);
    expect(r.evento).toEqual({ suspeitaId: "s1", fonte: "reuniao", tipo: "mudanca-de-pais", pessoaId: "ana", pais: "B", trecho: "a Ana vai morar no país B", confirmadoEm: "2026-12-02" });
    expect(r.sinais.suspeitas[0]!.estado).toBe("confirmada");
    const depois = aplicarEventos(familia, r.sinais.eventos);
    expect(depois.pessoas.find((p) => p.id === "ana")!.residencia).toBe("B");
    expect({ ...depois, pessoas: depois.pessoas.filter((p) => p.id !== "ana") }).toEqual({ ...familia, pessoas: familia.pessoas.filter((p) => p.id !== "ana") });
  });

  it("descartada, a suspeita não deixa rastro na família", () => {
    const r = descartarSuspeita(recebido, "s1");
    if (!r.ok) throw new Error(r.motivo);
    expect(r.sinais.suspeitas[0]!.estado).toBe("descartada");
    expect(r.sinais.eventos).toEqual([]);
    expect(aplicarEventos(familia, r.sinais.eventos)).toEqual(familia);
  });

  it("só se decide uma suspeita aberta que existe", () => {
    const confirmada = confirmarSuspeita(recebido, "s1", "2026-12-02");
    if (!confirmada.ok) throw new Error(confirmada.motivo);
    expect(confirmarSuspeita(confirmada.sinais, "s1", "2026-12-03")).toEqual({ ok: false, motivo: "A suspeita s1 já foi confirmada." });
    expect(descartarSuspeita(confirmada.sinais, "s1")).toEqual({ ok: false, motivo: "A suspeita s1 já foi confirmada." });
    expect(confirmarSuspeita(recebido, "s9", "2026-12-02")).toEqual({ ok: false, motivo: "A suspeita s9 não existe." });
  });

  it("evento sem efeito no cadastro (união, nascimento) fica registrado, mas a ficha muda só pelo assessor", () => {
    const r = receberSinal(sinaisVazios, { fonte: "reuniao", texto: "O Beto casou.", extraidas: [{ tipo: "uniao", pessoaId: "beto", trecho: "O Beto casou" }], familia, paises: PAISES, data: "2026-12-01" });
    const c = confirmarSuspeita(r.sinais, "s1", "2026-12-01");
    if (!c.ok) throw new Error(c.motivo);
    expect(c.sinais.eventos).toHaveLength(1);
    expect(aplicarEventos(familia, c.sinais.eventos)).toEqual(familia);
  });
});

describe("formato da saída do extrator", () => {
  it("aceita só a lista no contrato e diz por que recusa o resto", () => {
    expect(validarSuspeitasExtraidas({ suspeitas: [{ tipo: "mudanca-de-pais", pessoaId: "ana", pais: "B", trecho: "a Ana vai morar no país B" }] })).toEqual({
      ok: true,
      extraidas: [{ tipo: "mudanca-de-pais", pessoaId: "ana", pais: "B", trecho: "a Ana vai morar no país B" }],
    });
    expect(validarSuspeitasExtraidas({ suspeitas: [] })).toEqual({ ok: true, extraidas: [] });
    expect(validarSuspeitasExtraidas("texto solto").ok).toBe(false);
    expect(validarSuspeitasExtraidas({ suspeitas: [{ tipo: "promocao", pessoaId: "ana", trecho: "x" }] }).ok).toBe(false);
    expect(validarSuspeitasExtraidas({ suspeitas: [{ tipo: "uniao", pessoaId: 3, trecho: "x" }] }).ok).toBe(false);
    expect(validarSuspeitasExtraidas({ suspeitas: [{ tipo: "uniao", pessoaId: "ana" }] }).ok).toBe(false);
  });
});
