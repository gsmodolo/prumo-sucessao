// Seam: dados das regras da demo. Toda regra FICTÍCIA diz de onde veio: a lei real que a inspirou ou a
// exigência do desafio D-6. Nenhuma fica sem origem.
import { describe, expect, it } from "vitest";
import { regrasDemo } from "./index";

describe("origem das regras da demo", () => {
  it("toda regra dos países A e B diz de onde veio", () => {
    const sem = regrasDemo.filter((r) => !r.inspiracao?.trim()).map((r) => r.id);
    expect(sem).toEqual([]);
  });

  it("a regra inventada só para o desafio diz isso, sem fingir base legal", () => {
    for (const id of ["A-6", "B-6"]) {
      expect(regrasDemo.find((r) => r.id === id)?.inspiracao).toMatch(/desafio D-6/);
    }
  });
});
