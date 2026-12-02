// O endereço decide o papel e a tela: trocar de papel é seguir um link, sem login nem cadastro.
import { describe, expect, it } from "vitest";
import { PAPEIS, lerRota, rotaDaAncora } from "./rota";

describe("rota da demo", () => {
  it("sem endereço, a demo abre na carteira do assessor", () => {
    expect(lerRota("")).toEqual({ papel: "assessor", tela: "carteira" });
    expect(lerRota("#/carteira")).toEqual({ papel: "assessor", tela: "carteira" });
    expect(lerRota("#/qualquer-coisa")).toEqual({ papel: "assessor", tela: "carteira" });
  });

  it("as leis dos países ficam na carteira do assessor", () => {
    expect(lerRota("#/leis")).toEqual({ papel: "assessor", tela: "leis" });
  });

  it("uma âncora dentro da página (como #pendencia-ana) não é rota: a tela fica onde está", () => {
    expect(lerRota("#pendencia-ana")).toBeNull();
    expect(lerRota("#indicado-titulo")).toBeNull();
  });

  it("os links antigos das abas continuam abrindo a família", () => {
    expect(lerRota("#cartorio")).toMatchObject({ papel: "assessor", tela: "familia", aba: "cartorio" });
    expect(lerRota("#/familia")).toMatchObject({ papel: "assessor", tela: "familia", aba: "ensaio" });
  });

  it("cada papel tem um link de 1 clique que leva de volta a ele", () => {
    for (const p of PAPEIS) expect(lerRota(p.href)?.papel).toBe(p.id);
    expect(PAPEIS.map((p) => p.id)).toEqual(["assessor", "titular", "herdeiro", "confirmador", "analista"]);
  });

  it("o herdeiro vê só a página dele; os outros papéis veem só as abas que lhes cabem", () => {
    expect(lerRota("#/indicado/ana")).toEqual({ papel: "herdeiro", tela: "indicado", herdeiroId: "ana" });
    expect(lerRota("#/titular")).toEqual({ papel: "titular", tela: "familia", aba: "ensaio", abas: ["ensaio", "familia", "versoes"] });
    expect(lerRota("#/confirmador")).toEqual({ papel: "confirmador", tela: "familia", aba: "cartorio", abas: ["cartorio"] });
    expect(lerRota("#/analista")).toEqual({ papel: "analista", tela: "familia", aba: "cartorio", abas: ["cartorio", "auditoria"] });
  });

  it("a família cadastrada abre pelo código dela; o cadastro tem endereço próprio", () => {
    expect(lerRota("#/familia/moura")).toEqual({ papel: "assessor", tela: "familia", aba: "ensaio", familiaId: "moura" });
    expect(lerRota("#/familia/moura-2")).toMatchObject({ familiaId: "moura-2" });
    expect(lerRota("#/nova-familia")).toEqual({ papel: "assessor", tela: "nova-familia" });
  });

  it("recarregar numa âncora da carteira (#familia-holanda) abre a carteira; as outras âncoras são da ficha", () => {
    expect(rotaDaAncora("#familia-holanda")).toEqual({ papel: "assessor", tela: "carteira" });
    expect(rotaDaAncora("#pendencia-ana")).toEqual({ papel: "assessor", tela: "familia", aba: "ensaio" });
  });
});
