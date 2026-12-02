// Sem provar quem é, o herdeiro não vê valor na página nem na ajuda (invariante 17). Família Rivera FICTÍCIA.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { familiaRivera, planoRiveraV1, regrasDemo } from "../dados";
import { responder } from "../dominio";
import { abrirCasoDemo, executar, reiniciarCaso } from "./casoDemo";
import { lerContexto } from "./contextoDaConversa";
import { PaginaDoIndicado } from "./PaginaDoIndicado";

const DATA = "2026-12-02";
const pagina = () => renderToStaticMarkup(createElement(PaginaDoIndicado, { herdeiroId: "ana", regras: regrasDemo }));
const ajuda = () =>
  responder(
    { tema: "pessoa", pessoaId: "ana", regraId: null, recado: null },
    lerContexto({ papel: "herdeiro", tela: "indicado", herdeiroId: "ana" }, regrasDemo),
  ).texto;

describe("página do herdeiro", () => {
  beforeEach(() => {
    reiniciarCaso();
    expect(abrirCasoDemo(familiaRivera, planoRiveraV1, regrasDemo, DATA)).toBeNull();
  });

  it("antes de provar quem é: o aviso, sem valor, prazo, andamento nem contestação", () => {
    const html = pagina();
    expect(html).toContain("Ana, este aviso é para você.");
    expect(html).toContain("Ana prova quem é");
    expect(html).not.toContain("R$");
    expect(html).not.toContain("O que você recebe");
    expect(html).not.toContain("Andamento");
    expect(html).not.toContain("Se você discordar");
    expect(html).not.toContain("deixou escrito");
  });

  it("antes de provar quem é, a ajuda também não diz valor", () => {
    expect(ajuda()).toBe("A sua parte aparece depois do aviso e de você provar quem é.");
  });

  it("depois de provar, a página e a ajuda mostram a parte; a identidade de um não abre a de outro", () => {
    executar({ tipo: "identificar", por: "bruno", data: "" });
    expect(pagina()).not.toContain("R$");
    executar({ tipo: "identificar", por: "ana", data: "" });
    expect(pagina()).toContain("O que você recebe");
    expect(pagina()).toContain("R$");
    expect(pagina()).toContain("O que Carlos deixou escrito");
    expect(pagina()).toContain("Façam tudo com calma e juntos.");
    expect(ajuda()).toContain("R$");
  });

  it("com o inventário revogado antes de provar, diz só que ele foi encerrado", () => {
    executar({ tipo: "revogar", motivo: "vivo", por: "carlos", data: "" });
    const html = pagina();
    expect(html).toContain("Este inventário foi encerrado.");
    expect(html).not.toContain("prova quem é");
    expect(html).not.toContain("R$");
  });
});
