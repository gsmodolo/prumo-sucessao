// O endereço decide a conta e a tela: entrar ou trocar de conta é seguir um link, sem senha nem cadastro.
import { describe, expect, it } from "vitest";
import { cartorioRivera, familiaRivera } from "../dados";
import { outrasFamiliasDaCarteira } from "../dados/carteira";
import { ehFamiliaDaCarteira } from "./FichaDaCarteira";
import { CONTAS, MOMENTOS, lerRota, rotaDaAncora } from "./rota";

describe("rota da demo", () => {
  it("sem endereço, ou com um endereço que não existe, a demo abre na entrada", () => {
    expect(lerRota("")).toEqual({ tela: "entrada" });
    expect(lerRota("#/")).toEqual({ tela: "entrada" });
    expect(lerRota("#/qualquer-coisa")).toEqual({ tela: "entrada" });
  });

  it("o link direto da carteira pula a entrada", () => {
    expect(lerRota("#/carteira")).toEqual({ papel: "assessor", tela: "carteira" });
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

  it("cada conta entra com 1 clique no papel dela", () => {
    for (const c of CONTAS) expect(lerRota(c.href)).toMatchObject({ papel: c.id });
    expect(CONTAS.map((c) => c.id)).toEqual(["assessor", "titular", "confirmador", "interessado", "analista", "herdeiro"]);
  });

  it("as contas seguem a ordem da herança: planejar, confirmar e decidir, receber", () => {
    expect(MOMENTOS.map((m) => m.id)).toEqual(["plano", "inventario", "recebimento"]);
  });

  it("os nomes das contas são os da família e do cartório da demonstração", () => {
    const nomes = new Map(CONTAS.map((c) => [c.id, c.nome]));
    expect(nomes.get("titular")).toBe(familiaRivera.titular.nome);
    expect(familiaRivera.pessoas.find((p) => p.id === "ana")?.nome).toBe(nomes.get("herdeiro"));
    expect(cartorioRivera.deFora.find((p) => p.id === "marta")?.nome).toBe(nomes.get("confirmador"));
    expect(cartorioRivera.confirmadores).toContain("marta");
    expect(cartorioRivera.deFora.find((p) => p.id === "analista")?.nome).toBe(nomes.get("analista"));
    expect(cartorioRivera.deFora.find((p) => p.id === "renato")?.nome).toBe(nomes.get("interessado"));
  });

  it("o edital é público: abre sem conta, e é por ele que Renato pede a parte dele", () => {
    expect(lerRota("#/edital")).toEqual({ papel: "interessado", tela: "edital" });
    expect(CONTAS.find((c) => c.id === "interessado")).toMatchObject({ nome: "Renato Lopes", papel: "Diz ser filho de Carlos", href: "#/edital" });
  });

  it("o herdeiro vê só a página dele; os outros papéis veem só as abas que lhes cabem", () => {
    expect(lerRota("#/indicado/ana")).toEqual({ papel: "herdeiro", tela: "indicado", herdeiroId: "ana" });
    expect(lerRota("#/titular")).toEqual({ papel: "titular", tela: "familia", aba: "ensaio", abas: ["ensaio", "familia", "versoes"] });
    expect(lerRota("#/confirmador")).toEqual({ papel: "confirmador", tela: "familia", aba: "cartorio", abas: ["cartorio"] });
    expect(lerRota("#/analista")).toEqual({ papel: "analista", tela: "familia", aba: "cartorio", abas: ["cartorio", "auditoria"] });
  });

  it("a ajuda leva à aba: cada conta abre só as dela", () => {
    expect(lerRota("#/titular/versoes")).toMatchObject({ papel: "titular", aba: "versoes" });
    expect(lerRota("#/analista/auditoria")).toMatchObject({ papel: "analista", aba: "auditoria" });
    expect(lerRota("#/confirmador/auditoria")).toMatchObject({ papel: "confirmador", aba: "cartorio" });
    expect(lerRota("#/familia/moura/versoes")).toMatchObject({ familiaId: "moura", aba: "versoes" });
  });

  it("a família cadastrada abre pelo código dela; o cadastro tem endereço próprio", () => {
    expect(lerRota("#/familia/moura")).toEqual({ papel: "assessor", tela: "familia", aba: "ensaio", familiaId: "moura" });
    expect(lerRota("#/familia/moura-2")).toMatchObject({ familiaId: "moura-2" });
    expect(lerRota("#/nova-familia")).toEqual({ papel: "assessor", tela: "nova-familia" });
  });

  it("toda família da carteira abre pelo código dela, na ficha das famílias de partida", () => {
    for (const { familia } of outrasFamiliasDaCarteira) {
      expect(lerRota(`#/familia/${familia.id}`), familia.nome).toMatchObject({ tela: "familia", familiaId: familia.id });
      expect(ehFamiliaDaCarteira(familia.id)).toBe(true);
    }
    expect(ehFamiliaDaCarteira("moura")).toBe(false);
    expect(ehFamiliaDaCarteira("rivera")).toBe(false);
  });

  it("recarregar numa âncora da carteira (#familia-holanda) abre a carteira; as outras âncoras são da ficha", () => {
    expect(rotaDaAncora("#familia-holanda")).toEqual({ papel: "assessor", tela: "carteira" });
    expect(rotaDaAncora("#pendencia-ana")).toEqual({ papel: "assessor", tela: "familia", aba: "ensaio" });
  });
});
