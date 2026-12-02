// A história da demo com as checagens "e se" (FICTÍCIA): a v1 quebra num futuro de morte simultânea; a v2, não.
// O esperado vem do texto das regras: A-4 diz que o reserva assume se o anterior faltar, e a v1 indica só o Bruno.
import { describe, expect, it } from "vitest";
import { checar, iniciarHistorico, versionar } from "../dominio";
import { correcaoRivera, familiaRivera, planoRiveraV1, regrasDemo } from "./index";

const HOJE = "2026-11-30";

function historicoV2() {
  const h1 = iniciarHistorico(familiaRivera, planoRiveraV1, HOJE);
  if (!h1.ok) throw new Error(h1.motivos.join("; "));
  const h2 = versionar(h1.historico, correcaoRivera, HOJE);
  if (!h2.ok) throw new Error(h2.motivos.join("; "));
  return h2.historico;
}

describe("checagens \"e se\" da família Rivera", () => {
  const [v1, v2] = historicoV2();

  it("na v1, se o Bruno morrer no mesmo evento que o Carlos, a Sofia fica sem tutor (regra A-4)", () => {
    const { quebradas } = checar(v1!.familia, v1!.plano, regrasDemo, HOJE);
    expect(quebradas).toEqual([
      expect.objectContaining({ tipo: "tutor-unico", herdeiroId: "sofia", morremJunto: ["bruno"], regra: { id: "A-4", versao: 1 } }),
    ]);
    expect(quebradas[0]!.explicacao).toBe(
      "Se Bruno e Carlos faltarem juntos, Sofia fica sem tutor. O juiz escolhe um, e a parte de Sofia demora a sair.",
    );
  });

  it("na v2, com a Helena de reserva, nenhuma checagem quebra", () => {
    expect(checar(v2!.familia, v2!.plano, regrasDemo, HOJE).quebradas).toEqual([]);
  });

  it("confere um futuro por pessoa da família que pode morrer junto com o titular", () => {
    expect(checar(v2!.familia, v2!.plano, regrasDemo, HOJE).futuros).toBe(4);
  });
});
