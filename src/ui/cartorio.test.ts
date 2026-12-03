// A aba Cartório vista pela assessora: certidão conferida no registro civil, edital e avisos pelo WhatsApp.
// Renderização no servidor, família Rivera FICTÍCIA.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { CODIGO_DA_CERTIDAO, CODIGO_FALSO, familiaRivera, planoRiveraV1, regrasDemo } from "../dados";
import { Cartorio } from "./Cartorio";
import { abrirCasoDemo, casoAgora, enviarCertidaoDemo, reiniciarCaso } from "./casoDemo";

const tela = (papel?: "analista") =>
  renderToStaticMarkup(createElement(Cartorio, { familia: familiaRivera, plano: planoRiveraV1, regras: regrasDemo, data: "2026-12-02", papel }));

describe("Cartório, visto pela assessora", () => {
  beforeEach(() => {
    reiniciarCaso();
    expect(abrirCasoDemo(familiaRivera, planoRiveraV1, regrasDemo, "2026-12-02")).toBeNull();
  });

  it("a certidão falsa é recusada e fica no histórico; a verdadeira aparece conferida no registro civil", () => {
    expect(tela()).toContain("Bruno envia a certidão de óbito");
    enviarCertidaoDemo(CODIGO_FALSO);
    expect(casoAgora()?.retorno).toEqual({ tipo: "recusa", texto: "O registro civil do país A não tem esta certidão." });
    expect(tela()).toContain("Bruno enviou uma certidão que não vale. O registro civil do país A não tem esta certidão.");
    enviarCertidaoDemo(CODIGO_DA_CERTIDAO);
    const html = tela();
    expect(html).toContain(`Conferida no registro civil do país A: nº ${CODIGO_DA_CERTIDAO}, falecimento em 02/12/2026.`);
    expect(html).not.toContain("Bruno envia a certidão de óbito");
  });

  it("o Renato não tem botão no cartório: o caminho dele é o edital público", () => {
    const html = tela();
    expect(html).not.toContain("Renato diz ser filho");
    expect(html).toContain('href="#/edital"');
  });

  it("cada herdeiro tem a mensagem pronta para o WhatsApp; a Sofia recebe pelo Bruno", () => {
    const html = tela();
    expect(html.match(/href="https:\/\/wa\.me\/\?text=/g)).toHaveLength(4);
    expect(html).toContain('target="_blank" rel="noopener"');
    expect(html.match(/Copiar mensagem/g)).toHaveLength(4);
    expect(html).toContain("para Bruno, o responsável");
    // Quem fala com a família é a assessora: o analista vê só se o aviso saiu.
    expect(tela("analista")).not.toContain("wa.me");
    expect(tela("analista")).toContain("para Bruno, o responsável");
    expect(html).toContain("Na demo, o botão abre o seu WhatsApp com o texto pronto. Num produto real, a mensagem sai do WhatsApp oficial da corretora e por e-mail.");
  });
});
