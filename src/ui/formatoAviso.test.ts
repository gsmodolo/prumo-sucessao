// O aviso ao herdeiro: a mensagem pronta para o WhatsApp, escrita a partir da família e do plano (FICTÍCIOS).
import { describe, expect, it } from "vitest";
import { familiaRivera, planoRiveraV1, regrasDemo } from "../dados";
import { destinatarioDoAviso, linkDoWhatsApp, mensagemDoAviso } from "./formatoAviso";

const BASE = "https://prumo.example/";
const ABERTURA = "2026-12-02";
const aviso = (herdeiroId: string) => {
  const d = destinatarioDoAviso(herdeiroId, familiaRivera, planoRiveraV1, regrasDemo, ABERTURA);
  return { d, texto: mensagemDoAviso(d, familiaRivera, "Renata Quintela", BASE) };
};

describe("aviso ao herdeiro", () => {
  it("a herdeira adulta recebe a mensagem dela, com o link da página e o do edital", () => {
    const { d, texto } = aviso("ana");
    expect(d).toEqual({ herdeiroId: "ana", paraId: "ana", responsavel: false });
    expect(texto).toBe(
      "Olá, Ana. Aqui é a Renata Quintela, assessora de investimentos do seu pai, Carlos Rivera. Sinto muito pela perda. " +
        "O Carlos deixou um plano para a herança, e você está nele. Por este link você acompanha o inventário e, depois de confirmar quem é, " +
        "vê o que fica para você: https://prumo.example/#/indicado/ana. Ninguém vai pedir senha nem pagamento. " +
        "Se souber de alguém que pode ter direito e não foi avisado, o edital público está aqui: https://prumo.example/#/edital.",
    );
  });

  it("a companheira é tratada pelo vínculo dela", () => {
    expect(aviso("helena").texto).toMatch(/^Olá, Helena\. Aqui é a Renata Quintela, assessora de investimentos do seu companheiro, Carlos Rivera\./);
  });

  it("a herdeira menor recebe pelo tutor que o plano indica, e a mensagem fala com ele", () => {
    const { d, texto } = aviso("sofia");
    expect(d).toEqual({ herdeiroId: "sofia", paraId: "bruno", responsavel: true });
    expect(texto).toContain("Olá, Bruno. Aqui é a Renata Quintela, assessora de investimentos do seu pai, Carlos Rivera.");
    expect(texto).toContain("O Carlos deixou um plano para a herança, e a Sofia, sua filha, está nele. Como ela é menor de idade, quem acompanha é você.");
    expect(texto).toContain("vê o que fica para ela: https://prumo.example/#/indicado/sofia.");
    expect(texto).not.toMatch(/—/);
  });

  it("o link do WhatsApp leva o texto codificado e deixa a pessoa escolher o contato", () => {
    expect(linkDoWhatsApp("Olá, Ana. R$ 10 & mais: https://x/#/a")).toBe(
      "https://wa.me/?text=Ol%C3%A1%2C%20Ana.%20R%24%2010%20%26%20mais%3A%20https%3A%2F%2Fx%2F%23%2Fa",
    );
  });
});
