// O edital público e o pedido de quem acha que tem direito: só texto e o comando que vai ao motor.
import { describe, expect, it } from "vitest";
import { CODIGO_DA_CERTIDAO, cartorioRivera, certidaoDoCarlos, familiaRivera, planoRiveraV1, regrasDemo } from "../dados";
import { type Caso, type Comando, abrirCaso, transicionar } from "../dominio";
import { editalDoCaso, pedidoPeloEdital } from "./formatoEdital";

function caso(...cmds: Comando[]): Caso {
  const r = abrirCaso({ id: "c", familia: familiaRivera, plano: planoRiveraV1, regras: regrasDemo, data: "2026-12-02", ...cartorioRivera });
  if (!r.ok) throw new Error(r.motivo);
  return cmds.reduce((c, cmd) => {
    const t = transicionar(c, cmd);
    if (!t.ok) throw new Error(t.motivo);
    return t.caso;
  }, r.caso);
}
const d = "2026-12-03";
const verificado = (): Caso =>
  caso(
    { tipo: "conferir-certidao", codigo: CODIGO_DA_CERTIDAO, registro: certidaoDoCarlos("2026-12-02"), por: "bruno", data: d },
    { tipo: "biometria", por: "bruno", data: d },
    { tipo: "confirmar", por: "marta", data: d },
    { tipo: "confirmar", por: "jorge", data: d },
  );

describe("edital público", () => {
  it("sem inventário, não há edital", () => {
    expect(editalDoCaso(null, d)).toEqual({ tipo: "nenhum" });
  });

  it("antes de o óbito ser conferido, o edital ainda não saiu", () => {
    expect(editalDoCaso(caso(), d)).toEqual({ tipo: "aguardando" });
  });

  it("com o prazo correndo, diz de quem é, quando abriu e até quando se pode pedir", () => {
    expect(editalDoCaso(verificado(), d)).toEqual({ tipo: "aberto", abertoEm: "2026-12-02", prazoAte: "2027-01-02", correndo: true });
    expect(editalDoCaso(verificado(), "2027-01-03")).toMatchObject({ tipo: "aberto", correndo: false });
  });

  it("inventário revogado sai do edital", () => {
    expect(editalDoCaso(caso({ tipo: "revogar", por: "carlos", motivo: "vivo", data: d }), d)).toEqual({ tipo: "nenhum" });
  });
});

describe("pedido pelo edital", () => {
  const base = { nome: "Renato Lopes", vinculo: "filho" as const, prova: "Certidão de nascimento com o nome de Carlos", contato: "renato@example.com" };

  it("filho, filha, cônjuge ou companheiro pedem por parentesco, em nome de Renato", () => {
    expect(pedidoPeloEdital(base)).toEqual({
      tipo: "contestar",
      fundamento: "parentesco",
      motivo: "Diz ser filho de Carlos. Pode provar: Certidão de nascimento com o nome de Carlos.",
      por: "renato",
      data: "",
    });
    expect(pedidoPeloEdital({ ...base, vinculo: "conjuge" })).toMatchObject({ fundamento: "parentesco", motivo: expect.stringMatching(/^Diz ser cônjuge ou companheiro de Carlos\./) });
  });

  it("outro vínculo vira contestação sem fundamento", () => {
    const c = pedidoPeloEdital({ ...base, vinculo: "outro", prova: "Contrato de sociedade." });
    expect(c).toEqual({ tipo: "contestar", motivo: "Diz ter direito à herança de Carlos. Pode provar: Contrato de sociedade.", por: "renato", data: "" });
  });

  it("sem nome, prova ou contato, o pedido não sai e diz o que falta", () => {
    expect(pedidoPeloEdital({ ...base, prova: " " })).toEqual({ falta: "Diga o que você pode provar." });
    expect(pedidoPeloEdital({ ...base, contato: "" })).toEqual({ falta: "Diga como falar com você." });
    expect(pedidoPeloEdital({ ...base, nome: "" })).toEqual({ falta: "Diga o seu nome." });
  });
});
