// A página pública do edital: sem conta e sem senha. Renderização no servidor, família Rivera FICTÍCIA.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { familiaRivera, planoRiveraV1, regrasDemo } from "../dados";
import { abrirCasoDemo, enviarCertidaoDemo, executar, reiniciarCaso } from "./casoDemo";
import { CODIGO_DA_CERTIDAO } from "../dados";
import { Edital } from "./Edital";

const pagina = () => renderToStaticMarkup(createElement(Edital));
const verificar = () => {
  enviarCertidaoDemo(CODIGO_DA_CERTIDAO);
  executar({ tipo: "biometria", por: "bruno", data: "" });
  executar({ tipo: "confirmar", por: "marta", data: "" });
  executar({ tipo: "confirmar", por: "jorge", data: "" });
};

describe("edital público", () => {
  beforeEach(() => reiniciarCaso());

  it("sem inventário, diz que não há nenhum aberto", () => {
    expect(pagina()).toContain("Nenhum inventário aberto agora.");
  });

  it("antes de o óbito ser conferido, avisa que o edital sai depois", () => {
    expect(abrirCasoDemo(familiaRivera, planoRiveraV1, regrasDemo, "2026-12-02")).toBeNull();
    const html = pagina();
    expect(html).toContain("O edital sai quando o óbito for conferido.");
    expect(html).not.toContain("Enviar o pedido");
  });

  it("com o prazo correndo, mostra o inventário e o pedido já preenchido com Renato", () => {
    expect(abrirCasoDemo(familiaRivera, planoRiveraV1, regrasDemo, "2026-12-02")).toBeNull();
    verificar();
    const html = pagina();
    expect(html).toContain("O edital torna o inventário público para quem não foi avisado e acha que tem direito.");
    expect(html).toContain("Carlos Rivera");
    expect(html).toContain("01/01/2027");
    expect(html).toContain("Acho que tenho direito a esta herança");
    expect(html).toContain('value="Renato Lopes"');
    expect(html).toContain("Enviar o pedido");
    // O edital é público: nada de valor, plano ou herdeiros.
    expect(html).not.toContain("R$");
    expect(html).not.toContain("Helena");
  });

  it("depois do pedido, diz que recebeu e que o pagamento fica parado", () => {
    expect(abrirCasoDemo(familiaRivera, planoRiveraV1, regrasDemo, "2026-12-02")).toBeNull();
    verificar();
    executar({ tipo: "contestar", fundamento: "parentesco", motivo: "Diz ser filho de Carlos.", por: "renato", data: "" });
    const html = pagina();
    expect(html).toContain("Recebido. O pagamento fica parado até o analista decidir. Você recebe a resposta no contato informado.");
    expect(html).not.toContain("Enviar o pedido");
  });
});
