// Textos do cartório: frases montadas só a partir do caso que o motor devolveu (sem recomendar nada).
import { describe, expect, it } from "vitest";
import { cartorioRivera, familiaRivera, planoRiveraV1, regrasDemo } from "../dados";
import { type Caso, type Comando, abrirCaso, transicionar } from "../dominio";
import { eventoPorExtenso, faltasDoCaso, resumoDoCaso } from "./formatoCartorio";

const nomeDe = (id: string) =>
  ({ carlos: "Carlos", helena: "Helena", ana: "Ana", bruno: "Bruno", sofia: "Sofia", marta: "Marta", analista: "o analista" })[id] ?? id;

function caso(...cmds: Comando[]): Caso {
  const r = abrirCaso({ id: "c", familia: familiaRivera, plano: planoRiveraV1, regras: regrasDemo, data: "2026-12-02", ...cartorioRivera });
  if (!r.ok) throw new Error(r.motivo);
  return cmds.reduce((c, cmd) => {
    const t = transicionar(c, cmd);
    if (!t.ok) throw new Error(t.motivo);
    return t.caso;
  }, r.caso);
}
const certidao: Comando = { tipo: "enviar-documento", documento: "Certidão de óbito", por: "bruno", data: "2026-12-02" };
const bio: Comando = { tipo: "biometria", por: "bruno", data: "2026-12-02" };
const conf = (por: string): Comando => ({ tipo: "confirmar", por, data: "2026-12-03" });

describe("textos do cartório", () => {
  it("lista o que falta para a verificação, com a contagem de confirmações", () => {
    expect(faltasDoCaso(caso(), nomeDe)).toEqual(["a certidão de óbito", "a biometria de Bruno", "2 confirmações"]);
    expect(faltasDoCaso(caso(certidao, conf("helena")), nomeDe)).toEqual(["a biometria de Bruno", "1 confirmação"]);
  });

  it("resume o caso em uma frase por estado", () => {
    expect(resumoDoCaso(caso(certidao), nomeDe)).toBe("Em verificação. Faltam a biometria de Bruno e 2 confirmações.");
    expect(resumoDoCaso(caso(certidao, bio, conf("helena"), conf("marta")), nomeDe)).toBe(
      "Verificação concluída. Até 2 de janeiro de 2027, qualquer interessado pode contestar.",
    );
    expect(resumoDoCaso(caso(certidao, bio, conf("helena"), conf("marta")), nomeDe, "2027-01-03")).toBe(
      "O prazo de contestação venceu em 2 de janeiro de 2027. O caso pode seguir para decisão.",
    );
    const revogado = caso({ tipo: "revogar", por: "carlos", motivo: "Estou vivo", data: "2026-12-04" });
    expect(resumoDoCaso(revogado, nomeDe)).toBe("Caso revogado em 4 de dezembro de 2026 por Carlos: Estou vivo. O plano volta a poder mudar.");
  });

  it("descreve cada evento do registro em português", () => {
    expect(eventoPorExtenso({ tipo: "ConfirmacaoRecebida", por: "helena", data: "2026-12-03", de: "em-verificacao", para: "em-verificacao" }, nomeDe)).toBe(
      "Helena confirmou o óbito",
    );
    expect(eventoPorExtenso({ tipo: "HerdeiroAvisado", herdeiroId: "ana", canal: "assessor", data: "2026-12-02", de: null, para: "aberto" }, nomeDe)).toBe(
      "Aviso enviado a Ana, pela assessoria",
    );
  });
});
