// A pessoa de confiança vê só o que lhe cabe: o pedido, quem já confirmou e o botão de confirmar.
// Sem pareceres, pagamento nem casos-limite, que são do analista e de Operações. Renderização no servidor, sem navegador.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { familiaRivera, planoRiveraV1, regrasDemo } from "../dados";
import { Cartorio } from "./Cartorio";
import { abrirCasoDemo, reiniciarCaso } from "./casoDemo";

const tela = (papel?: "confirmador") =>
  renderToStaticMarkup(createElement(Cartorio, { familia: familiaRivera, plano: planoRiveraV1, regras: regrasDemo, data: "2026-12-02", papel }));

describe("Cartório, visto pela pessoa de confiança", () => {
  it("sem inventário, diz que não há pedido e não oferece abrir um", () => {
    reiniciarCaso();
    const html = tela("confirmador");
    expect(html).toContain("Nenhum pedido de inventário para Carlos.");
    expect(html).not.toContain("abre o inventário");
  });

  it("com o inventário aberto, mostra o pedido e quem confirma, sem as ações do analista", () => {
    reiniciarCaso();
    expect(abrirCasoDemo(familiaRivera, planoRiveraV1, regrasDemo, "2026-12-02")).toBeNull();
    const html = tela("confirmador");
    expect(html).toContain("Bruno pediu o inventário de Carlos");
    expect(html).toContain("Marta confirma");
    expect(html).toContain("Duas de três bastam: se uma pessoa não puder confirmar, o inventário segue com as outras duas.");
    expect(html).not.toContain("Ver casos-limite");
    expect(html).not.toContain("Recomeçar o inventário");
    expect(html).not.toContain("Bruno envia");
    // O assessor e o analista continuam vendo o inventário inteiro.
    expect(tela()).toContain("Recomeçar o inventário");
    reiniciarCaso();
  });
});
