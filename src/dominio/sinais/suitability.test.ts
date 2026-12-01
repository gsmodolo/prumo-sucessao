// Bloco "família e vida" do suitability (revisão periódica, Res. CVM 30): 4 perguntas que viram
// suspeitas sem LLM. Família FICTÍCIA.
import { describe, expect, it } from "vitest";
import type { Familia } from "../cadastro";
import { PERGUNTAS_FAMILIA_E_VIDA, lerSuitability, receberSinal, sinaisVazios } from "./index";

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

describe("suitability: bloco família e vida", () => {
  it("tem 4 perguntas", () => {
    expect(PERGUNTAS_FAMILIA_E_VIDA.map((p) => p.id)).toEqual(["mudanca-de-pais", "uniao-ou-separacao", "nascimento", "obito"]);
  });

  it("tudo 'não' não gera suspeita", () => {
    const r = lerSuitability([], familia);
    expect(r.extraidas).toEqual([]);
    expect(r.texto).toContain("Não");
  });

  it("cada 'sim' vira uma suspeita cujo trecho é a resposta registrada, e o motor aceita todas", () => {
    const r = lerSuitability(
      [
        { pergunta: "mudanca-de-pais", pessoaId: "ana", pais: "B" },
        { pergunta: "uniao-ou-separacao", pessoaId: "beto", tipo: "separacao" },
        { pergunta: "nascimento", pessoaId: "ana" },
      ],
      familia,
    );
    expect(r.extraidas.map((s) => [s.tipo, s.pessoaId, s.pais])).toEqual([
      ["mudanca-de-pais", "ana", "B"],
      ["separacao", "beto", undefined],
      ["nascimento", "ana", undefined],
    ]);
    expect(r.extraidas[0]!.trecho).toBe("Alguém da família mudou ou vai mudar de país? Sim: Ana Teste, para o país B.");
    const recebido = receberSinal(sinaisVazios, { fonte: "suitability", ...r, familia, paises: ["A", "B"], data: "2026-12-01" });
    expect(recebido.recusadas).toEqual([]);
    expect(recebido.criadas).toHaveLength(3);
  });
});
