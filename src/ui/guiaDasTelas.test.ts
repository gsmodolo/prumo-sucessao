import { describe, expect, it } from "vitest";
import { GUIAS, chaveDaTela, guiaDe } from "./guiaDasTelas";
import { CONTAS, lerRota } from "./rota";

const passos = Object.entries(GUIAS).flatMap(([chave, g]) => g.passos.map((p) => ({ chave, ...p })));
const palavras = (t: string) => t.split(/\s+/).filter(Boolean).length;

describe("guia Como usar", () => {
  it("toda conta da entrada tem guia na tela em que entra", () => {
    for (const c of CONTAS) {
      const rota = lerRota(c.href)!;
      const aba = rota.tela === "familia" ? rota.aba : "ensaio";
      expect(guiaDe(chaveDaTela(rota, aba)), c.nome).not.toBeNull();
    }
    expect(guiaDe(chaveDaTela(lerRota("")!, "ensaio"))).toBe(GUIAS.entrada);
  });

  it("cada guia é curto: de 2 a 5 balões, cada texto com até 30 palavras", () => {
    for (const g of Object.values(GUIAS)) {
      expect(g.passos.length).toBeGreaterThanOrEqual(2);
      expect(g.passos.length).toBeLessThanOrEqual(5);
    }
    for (const p of passos) {
      expect(palavras(p.texto), `${p.chave} › ${p.titulo}`).toBeLessThanOrEqual(30);
      expect(palavras(p.titulo)).toBeLessThanOrEqual(6);
    }
  });

  it("segue a voz da tela: sem exclamação, travessão, 'vamos', 'aqui você pode' nem palavras do código", () => {
    const proibido = /!|—|\bvamos\b|aqui você pode|\bmotor\b|\bensaio\b|\bexecu|\bcaso sucess|\bconfirmador\b|\binvariante/i;
    for (const p of passos) {
      for (const t of [p.titulo, p.texto, ...(p.lista ?? [])]) expect(t, `${p.chave} › ${p.titulo}`).not.toMatch(proibido);
    }
  });

  it("o próximo passo da história sempre leva a uma tela que tem guia", () => {
    for (const [chave, g] of Object.entries(GUIAS)) {
      if (!g.proximo) continue;
      expect(guiaDe(g.proximo.chave), chave).not.toBeNull();
      if ("href" in g.proximo) {
        const rota = lerRota(g.proximo.href)!;
        const aba = rota.tela === "familia" ? rota.aba : "ensaio";
        expect(chaveDaTela(rota, aba), chave).toBe(g.proximo.chave);
      }
    }
  });

  it("a história vai da entrada ao teste do cartório sem laço", () => {
    const vistos: string[] = [];
    let chave: string | undefined = "entrada";
    while (chave && !vistos.includes(chave)) {
      vistos.push(chave);
      chave = guiaDe(chave)?.proximo?.chave;
    }
    expect(chave).toBeUndefined();
    expect(vistos[0]).toBe("entrada");
    expect(vistos.at(-1)).toBe("assessor:provas");
    expect(vistos).toEqual(expect.arrayContaining(["carteira", "assessor:cartorio", "confirmador:cartorio", "edital", "analista:cartorio", "indicado"]));
  });

  it("uma aba sem guia próprio naquela conta usa o da assessora", () => {
    expect(guiaDe("analista:auditoria")).toBe(GUIAS["assessor:auditoria"]);
    expect(guiaDe("titular:versoes")).toBe(GUIAS["assessor:versoes"]);
    expect(guiaDe("nada")).toBeNull();
  });
});
