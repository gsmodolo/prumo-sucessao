// Textos do cartório: frases montadas só a partir do caso que o motor devolveu (sem recomendar nada).
import { describe, expect, it } from "vitest";
import { cartorioRivera, familiaRivera, planoRiveraV1, regrasDemo } from "../dados";
import { type Caso, type Comando, abrirCaso, emitirParecer, executarSaida, linguagemDeRecomendacao, transicionar, verificar } from "../dominio";
import { dinheiro, eventoPorExtenso, faltasDoCaso, justificativaDoParecer, resumoDaCadeia, resumoDoCaso } from "./formatoCartorio";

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

  it("descreve o parecer e a saída no registro", () => {
    const base = { data: "2027-01-05", de: "em-decisao" as const, para: "em-decisao" as const };
    expect(eventoPorExtenso({ ...base, tipo: "ParecerEmitido", por: "analista", pais: "B", decisao: "pede-documentos", regras: [{ id: "B-3", versao: 1 }] }, nomeDe)).toBe(
      "Parecer do país B: pede documentos (B-3)",
    );
    expect(eventoPorExtenso({ ...base, para: "executado", tipo: "SaidaExecutada", por: "Operações", planoVersao: 1, regras: [{ id: "A-7", versao: 1 }], saidas: [] }, nomeDe)).toBe(
      "Saída executada por Operações, com resgate pela regra A-7",
    );
  });
});

describe("textos da decisão, da saída e da auditoria", () => {
  const emDecisao = () => caso(certidao, bio, conf("helena"), conf("marta"), { tipo: "encerrar-prazo", data: "2027-01-03" });
  const regra = (id: string) => regrasDemo.find((r) => r.id === id)!;

  it("a justificativa do parecer cita as regras pelo id, em uma frase curta, sem recomendar nada", () => {
    // Título e versão de cada regra ficam na lista de regras citadas, logo abaixo do parecer.
    const aprova = justificativaDoParecer("A", "aprova", [regra("A-6"), regra("A-2")]);
    expect(aprova).toBe("No país A, o inventário atende às regras A-6 e A-2.");
    const pede = justificativaDoParecer("B", "pede-documentos", [regra("B-3")], ["Procuração para representante local no país B"]);
    expect(pede).toBe("No país B, falta a procuração para representante local no país B, pedida pela regra B-3.");
    expect(justificativaDoParecer("B", "nega", [regra("B-2")])).toBe("No país B, o inventário não atende à regra B-2.");
    for (const t of [aprova, pede, justificativaDoParecer("B", "nega", [regra("B-2")])]) expect(linguagemDeRecomendacao(t)).toEqual([]);
  });

  it("resume o caso em decisão, executado e negado", () => {
    expect(resumoDoCaso(emDecisao(), nomeDe)).toBe("Prazo de contestação encerrado. Falta o parecer do país A e do país B.");
    let c = emDecisao();
    for (const pais of ["A", "B"]) {
      const r = emitirParecer(c, { pais, decisao: "aprova", regras: [{ id: `${pais}-2`, versao: 1 }], justificativa: "ok", por: "analista", data: "2027-01-05" }, regrasDemo);
      if (!r.ok) throw new Error(r.motivo);
      c = r.caso;
    }
    expect(resumoDoCaso(c, nomeDe)).toBe("Pareceres aprovados em A e em B. A saída aguarda Operações.");
    const x = executarSaida(c, { por: "operacoes", data: "2027-01-06", escolhas: [{ herdeiroId: "helena", bemId: "previdencia", tipo: "resgate" }] }, { familia: familiaRivera, plano: planoRiveraV1, regras: regrasDemo });
    if (!x.ok) throw new Error(x.motivo);
    expect(resumoDoCaso(x.caso, nomeDe)).toBe("Executado em 6 de janeiro de 2027: R$ 2,68 milhões a 4 pessoas, depois de R$ 18 mil de penalidade de resgate.");
    const n = emitirParecer(emDecisao(), { pais: "B", decisao: "nega", regras: [{ id: "B-2", versao: 1 }], justificativa: "x", por: "analista", data: "2027-01-05" }, regrasDemo);
    if (!n.ok) throw new Error(n.motivo);
    expect(resumoDoCaso(n.caso, nomeDe)).toBe("Negado no parecer do país B, em 5 de janeiro de 2027. Nada foi executado.");
  });

  it("valores da saída saem exatos, em reais com centavos", () => {
    expect(dinheiro(18_000)).toBe("R$ 18.000,00");
    expect(dinheiro(296_999.99)).toBe("R$ 296.999,99");
  });

  it("a frase da auditoria diz se a cadeia está íntegra ou onde quebrou", () => {
    expect(resumoDaCadeia(verificar([], (t) => t))).toBe("Cadeia íntegra: 0 registros conferidos, do primeiro ao último hash.");
    expect(resumoDaCadeia({ ok: false, n: 6, motivo: "O registro 6 não aponta o hash do registro anterior." })).toBe(
      "Cadeia quebrada no registro 6. O registro 6 não aponta o hash do registro anterior.",
    );
  });
});
