// "Reiniciar demo" volta ao estado inicial: some tudo o que a demo guardou no navegador, menos o segredo
// do cartório (que não é estado da história, só a chave dos pseudônimos deste navegador).
import { describe, expect, it } from "vitest";
import { reiniciarDemo } from "./reiniciar";

function armazenamento(inicial: Record<string, string>) {
  const m = new Map(Object.entries(inicial));
  return {
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    removeItem: (k: string) => void m.delete(k),
    chaves: () => [...m.keys()].sort(),
  };
}

describe("reiniciar a demo", () => {
  it("apaga sinais, correções e o caso, e mantém o segredo do cartório e o que não é da demo", () => {
    const a = armazenamento({
      "prumo:sinais:v1": "{}",
      "prumo:correcoes:v1": "[]",
      "prumo:caso-rivera:v4": "{}",
      "prumo:segredo-do-cartorio": "abc",
      "outro-site": "x",
    });
    reiniciarDemo(a);
    expect(a.chaves()).toEqual(["outro-site", "prumo:segredo-do-cartorio"]);
  });

  it("sem armazenamento (aba anônima bloqueada), não quebra", () => {
    expect(() => reiniciarDemo(null)).not.toThrow();
  });
});
