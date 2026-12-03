// Seam: transição pura do caso sucessório, (caso, comando) → (caso, eventos). Invariantes 3, 5, 12 e 18.
// História da demo com a família Rivera (FICTÍCIA); os valores esperados vêm da spec e da regra A-6.
import { describe, expect, it } from "vitest";
import { CODIGO_DA_CERTIDAO, CODIGO_FALSO, certidaoDoCarlos, familiaRivera, planoRiveraV1, regrasDemo } from "../../dados";
import { type Caso, type Comando, abrirCaso, planoTravado, transicionar } from "../index";

const ABERTURA = "2026-12-02";

function abrir(over: Partial<Parameters<typeof abrirCaso>[0]> = {}) {
  return abrirCaso({
    id: "caso-1",
    familia: familiaRivera,
    plano: planoRiveraV1,
    regras: regrasDemo,
    data: ABERTURA,
    solicitanteId: "bruno",
    confirmadores: ["marta", "jorge", "paulo"],
    analistaId: "analista",
    executorId: "operacoes",
    canal: "whatsapp",
    ...over,
  });
}

function casoAberto(): Caso {
  const r = abrir();
  if (!r.ok) throw new Error(r.motivo);
  return r.caso;
}

function aplicar(caso: Caso, ...comandos: Comando[]): Caso {
  return comandos.reduce((c, cmd) => {
    const r = transicionar(c, cmd);
    if (!r.ok) throw new Error(`${cmd.tipo}: ${r.motivo}`);
    return r.caso;
  }, caso);
}

const certidao: Comando = { tipo: "conferir-certidao", codigo: CODIGO_DA_CERTIDAO, registro: certidaoDoCarlos(ABERTURA), por: "bruno", data: "2026-12-02" };
const certidaoFalsa: Comando = { tipo: "conferir-certidao", codigo: CODIGO_FALSO, registro: null, por: "bruno", data: "2026-12-02" };
const biometria: Comando = { tipo: "biometria", por: "bruno", data: "2026-12-02" };
const confirma = (por: string, data = "2026-12-03"): Comando => ({ tipo: "confirmar", por, data });

function emContestacao(): Caso {
  return aplicar(casoAberto(), certidao, biometria, confirma("jorge"), confirma("marta"));
}

describe("caso sucessório: abertura e aviso", () => {
  it("abre o caso com o plano travado na versão 1 e a regra A-6 citada", () => {
    const caso = casoAberto();
    expect(caso.estado).toBe("aberto");
    expect(caso.planoVersao).toBe(1);
    expect(caso.regra).toEqual({ id: "A-6", versao: 1 });
    expect(caso.confirmacoesExigidas).toBe(2);
    expect(planoTravado(caso)).toBe(true);
  });

  it("avisa cada herdeiro do plano uma vez, pelo canal escolhido", () => {
    const r = abrir();
    if (!r.ok) throw new Error(r.motivo);
    const avisados = r.eventos.filter((e) => e.tipo === "HerdeiroAvisado").map((e) => e.herdeiroId);
    expect(avisados.sort()).toEqual(["ana", "bruno", "helena", "sofia"]);
    expect(r.caso.avisos.every((a) => a.canal === "whatsapp" && a.data === ABERTURA)).toBe(true);
    expect(r.eventos[0]?.tipo).toBe("CasoAberto");
  });

  it("sem plano, avisa quem a regra padrão alcança, inclusive quem não sabia que era herdeiro", () => {
    const r = abrir({ plano: null });
    if (!r.ok) throw new Error(r.motivo);
    expect(r.caso.planoVersao).toBeNull();
    expect(r.caso.avisos.map((a) => a.herdeiroId).sort()).toEqual(["ana", "bruno", "helena"]);
  });

  it("guarda o registro oficial da regra A-6 e começa sem certidão", () => {
    const caso = casoAberto();
    expect(caso.fonteDoObito).toBe("registro civil do país A");
    expect(caso.titularNoRegistro).toEqual({ pais: "A", nome: "Carlos Rivera", nascimento: "1957-03-12" });
    expect(caso.certidao).toBeNull();
  });

  it("recusa abrir quando o analista é quem pediu ou um dos confirmadores", () => {
    expect(abrir({ analistaId: "bruno" }).ok).toBe(false);
    expect(abrir({ analistaId: "marta" }).ok).toBe(false);
  });

  it("recusa abrir quando, sem quem pediu, não sobram confirmadores para a regra", () => {
    expect(abrir({ confirmadores: ["bruno", "helena", "helena"] }).ok).toBe(false);
  });
});

describe("caso sucessório: verificação (certidão e 2 de 3)", () => {
  it("a primeira prova recebida põe o caso em verificação", () => {
    expect(aplicar(casoAberto(), certidao).estado).toBe("em-verificacao");
  });

  it("a mesma pessoa confirmando duas vezes conta como uma", () => {
    const caso = aplicar(casoAberto(), certidao, biometria, confirma("jorge"), confirma("jorge", "2026-12-04"));
    expect(caso.confirmacoes.map((c) => c.pessoaId)).toEqual(["jorge"]);
    expect(caso.estado).toBe("em-verificacao");
    const r = transicionar(aplicar(casoAberto(), confirma("jorge")), confirma("jorge"));
    expect(r.ok && r.eventos).toEqual([]);
  });

  it("com a certidão conferida, a biometria e 2 pessoas distintas, abre o prazo de 30 dias para contestar", () => {
    const r = transicionar(aplicar(casoAberto(), certidao, biometria, confirma("jorge")), confirma("marta"));
    if (!r.ok) throw new Error(r.motivo);
    expect(r.caso.estado).toBe("em-contestacao");
    expect(r.caso.prazoContestacaoAte).toBe("2027-01-02");
    expect(r.eventos.map((e) => [e.tipo, e.de, e.para])).toEqual([
      ["ConfirmacaoRecebida", "em-verificacao", "em-verificacao"],
      ["VerificacaoConcluida", "em-verificacao", "em-contestacao"],
    ]);
  });

  it("a prova que abre o caso e já conclui a verificação encadeia os estados sem salto", () => {
    const quase = aplicar(casoAberto(), biometria, confirma("jorge"), confirma("marta"));
    expect(quase.estado).toBe("em-verificacao");
    const r = transicionar({ ...quase, estado: "pendente", documentosPedidos: [] }, certidao);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.eventos.map((e) => [e.tipo, e.de, e.para])).toEqual([
      ["CertidaoConferida", "pendente", "em-verificacao"],
      ["VerificacaoConcluida", "em-verificacao", "em-contestacao"],
    ]);
  });

  it("quem pediu a abertura não confirma o óbito", () => {
    expect(transicionar(casoAberto(), confirma("bruno")).ok).toBe(false);
  });

  it("quem herda pelo plano não confirma o óbito: só as pessoas de confiança indicadas", () => {
    expect(transicionar(casoAberto(), confirma("helena")).ok).toBe(false);
    expect(transicionar(casoAberto(), confirma("ana")).ok).toBe(false);
  });

  it("só confirma quem foi indicado como pessoa de confiança", () => {
    expect(transicionar(casoAberto(), confirma("sofia")).ok).toBe(false);
  });

  it("a biometria é de quem pediu a abertura", () => {
    expect(transicionar(casoAberto(), { ...biometria, por: "ana" }).ok).toBe(false);
  });

  it("o analista pede um documento: o caso fica pendente até ele chegar", () => {
    const pedido: Comando = { tipo: "pedir-documento", documento: "Procuração da Ana", por: "analista", data: "2026-12-03" };
    const pendente = aplicar(casoAberto(), certidao, pedido);
    expect(pendente.estado).toBe("pendente");
    const volta = aplicar(pendente, { tipo: "enviar-documento", documento: "Procuração da Ana", por: "ana", data: "2026-12-04" });
    expect(volta.estado).toBe("em-verificacao");
  });

  it("só o analista pede documento", () => {
    expect(transicionar(casoAberto(), { tipo: "pedir-documento", documento: "X", por: "helena", data: "2026-12-03" }).ok).toBe(false);
  });
});

describe("caso sucessório: certidão conferida no registro civil (invariante 18)", () => {
  it("a certidão que o registro civil do país A confirma entra no caso e no registro", () => {
    const r = transicionar(casoAberto(), certidao);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.caso.certidao).toEqual({
      codigo: CODIGO_DA_CERTIDAO,
      dataDoObito: ABERTURA,
      cartorio: "1º Ofício de Registro Civil da Capital, país A",
      por: "bruno",
      conferidaEm: "2026-12-02",
    });
    expect(r.eventos).toEqual([
      { tipo: "CertidaoConferida", data: "2026-12-02", de: "aberto", para: "em-verificacao", por: "bruno", codigo: CODIGO_DA_CERTIDAO, pais: "A", dataDoObito: ABERTURA },
    ]);
  });

  it("a certidão que o registro não tem é recusada, e a recusa fica no registro sem mudar a etapa", () => {
    const r = transicionar(casoAberto(), certidaoFalsa);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.caso.certidao).toBeNull();
    expect(r.caso.estado).toBe("aberto");
    expect(r.eventos).toEqual([
      { tipo: "CertidaoRecusada", data: "2026-12-02", de: "aberto", para: "aberto", por: "bruno", codigo: CODIGO_FALSO, motivo: "O registro civil do país A não tem esta certidão." },
    ]);
  });

  it("a certidão de outra pessoa é recusada", () => {
    const daHelena = { ...certidaoDoCarlos(ABERTURA), pessoa: { nome: "Helena Duarte", nascimento: "1962-08-25" } };
    const r = transicionar(casoAberto(), { ...certidao, registro: daHelena });
    expect(r.ok && r.eventos[0]).toMatchObject({ tipo: "CertidaoRecusada", motivo: "A certidão é de outra pessoa." });
  });

  it("a certidão de outro país, ou com código diferente do enviado, não vale", () => {
    const deB = transicionar(casoAberto(), { ...certidao, registro: { ...certidaoDoCarlos(ABERTURA), pais: "B" } });
    expect(deB.ok && deB.eventos[0]).toMatchObject({ tipo: "CertidaoRecusada", motivo: "A certidão é de outro país. Vale a do registro civil do país A." });
    const trocada = transicionar(casoAberto(), { ...certidao, codigo: CODIGO_FALSO });
    expect(trocada.ok && trocada.eventos[0]).toMatchObject({ tipo: "CertidaoRecusada", motivo: "O registro civil do país A não tem esta certidão." });
  });

  it("o analista não envia a certidão, e ela só conta durante a verificação", () => {
    expect(transicionar(casoAberto(), { ...certidao, por: "analista" }).ok).toBe(false);
    expect(transicionar(emContestacao(), certidao).ok).toBe(false);
  });

  it("sem a certidão conferida, biometria e confirmações não abrem o prazo", () => {
    const sem = aplicar(casoAberto(), certidaoFalsa, biometria, confirma("jorge"), confirma("marta"), confirma("paulo"));
    expect(sem.estado).toBe("em-verificacao");
    expect(sem.prazoContestacaoAte).toBeNull();
    const r = transicionar(sem, certidao);
    expect(r.ok && r.caso.estado).toBe("em-contestacao");
  });

  it("enviar de novo a certidão já conferida não muda nada", () => {
    const caso = aplicar(casoAberto(), certidao);
    expect(transicionar(caso, certidao)).toEqual({ ok: true, caso, eventos: [] });
  });
});

describe("caso sucessório: contestação, prazo e revogação", () => {
  it("o prazo não se encerra antes do fim", () => {
    expect(transicionar(emContestacao(), { tipo: "encerrar-prazo", data: "2027-01-02" }).ok).toBe(false);
  });

  it("passado o prazo sem contestação, o caso vai para decisão", () => {
    const r = transicionar(emContestacao(), { tipo: "encerrar-prazo", data: "2027-01-03" });
    if (!r.ok) throw new Error(r.motivo);
    expect(r.caso.estado).toBe("em-decisao");
    expect(r.eventos.map((e) => e.tipo)).toEqual(["PrazoEncerrado"]);
  });

  it("uma contestação dentro do prazo suspende o caso até o analista decidir", () => {
    const contestado = aplicar(emContestacao(), { tipo: "contestar", por: "ana", motivo: "Quero ver a certidão", data: "2026-12-10" });
    expect(contestado.estado).toBe("em-contestacao");
    expect(transicionar(contestado, { tipo: "encerrar-prazo", data: "2027-01-03" }).ok).toBe(false);
    const decidido = aplicar(contestado, { tipo: "decidir-contestacao", contestacao: 1, procedente: false, por: "analista", data: "2026-12-12" });
    expect(aplicar(decidido, { tipo: "encerrar-prazo", data: "2027-01-03" }).estado).toBe("em-decisao");
  });

  it("contestação fora do prazo é recusada", () => {
    expect(transicionar(emContestacao(), { tipo: "contestar", por: "ana", motivo: "tarde", data: "2027-01-03" }).ok).toBe(false);
  });

  it("contestação procedente revoga o caso e destrava o plano", () => {
    const contestado = aplicar(emContestacao(), { tipo: "contestar", por: "helena", motivo: "O Carlos está vivo", data: "2026-12-05" });
    const r = transicionar(contestado, { tipo: "decidir-contestacao", contestacao: 1, procedente: true, por: "analista", data: "2026-12-06" });
    if (!r.ok) throw new Error(r.motivo);
    expect(r.caso.estado).toBe("revogado");
    expect(r.eventos.map((e) => e.tipo)).toEqual(["ContestacaoDecidida", "CasoRevogado"]);
    expect(planoTravado(r.caso)).toBe(false);
    expect(transicionar(r.caso, confirma("ana", "2026-12-07")).ok).toBe(false);
  });

  it("quem não está entre os herdeiros contesta por parentesco: o prazo não se encerra até o analista decidir", () => {
    const r = transicionar(emContestacao(), { tipo: "contestar", fundamento: "parentesco", por: "renato", motivo: "Sou filho de Carlos", data: "2026-12-10" });
    if (!r.ok) throw new Error(r.motivo);
    expect(r.eventos[0]).toMatchObject({ tipo: "ContestacaoAberta", por: "renato", fundamento: "parentesco" });
    expect(transicionar(r.caso, { tipo: "encerrar-prazo", data: "2027-01-03" }).ok).toBe(false);
    const negada = aplicar(r.caso, { tipo: "decidir-contestacao", contestacao: 1, procedente: false, por: "analista", data: "2026-12-12" });
    expect(aplicar(negada, { tipo: "encerrar-prazo", data: "2027-01-03" }).estado).toBe("em-decisao");
  });

  it("contestação por parentesco aceita nega o caso: nada se paga e o plano continua travado, porque o óbito não foi desmentido", () => {
    const contestado = aplicar(emContestacao(), { tipo: "contestar", fundamento: "parentesco", por: "renato", motivo: "Sou filho de Carlos", data: "2026-12-10" });
    const r = transicionar(contestado, { tipo: "decidir-contestacao", contestacao: 1, procedente: true, por: "analista", data: "2026-12-12" });
    if (!r.ok) throw new Error(r.motivo);
    expect(r.caso.estado).toBe("negado");
    expect(r.caso.revogacao).toBeNull();
    expect(r.eventos).toMatchObject([{ tipo: "ContestacaoDecidida", procedente: true, de: "em-contestacao", para: "negado" }]);
    expect(planoTravado(r.caso)).toBe(true);
    for (const cmd of [confirma("ana", "2026-12-13"), { tipo: "encerrar-prazo", data: "2027-01-03" } as const, { tipo: "revogar", por: "carlos", motivo: "x", data: "2026-12-13" } as const])
      expect(transicionar(r.caso, cmd).ok).toBe(false);
  });

  it("quem já é herdeiro não contesta por parentesco", () => {
    const r = transicionar(emContestacao(), { tipo: "contestar", fundamento: "parentesco", por: "ana", motivo: "Sou filha", data: "2026-12-10" });
    expect(r.ok).toBe(false);
  });

  it("o titular vivo revoga o caso em qualquer estado antes da execução", () => {
    for (const caso of [casoAberto(), emContestacao()]) {
      const r = transicionar(caso, { tipo: "revogar", por: "carlos", motivo: "Estou vivo", data: "2026-12-08" });
      expect(r.ok && r.caso.estado).toBe("revogado");
    }
  });

  it("um herdeiro não revoga o caso", () => {
    expect(transicionar(casoAberto(), { tipo: "revogar", por: "ana", motivo: "x", data: "2026-12-08" }).ok).toBe(false);
  });

  it("mudança no plano depois de aberto o caso é recusada, e a versão do caso não muda (invariante 5)", () => {
    for (const caso of [casoAberto(), emContestacao()]) {
      const r = transicionar(caso, { tipo: "versionar-plano", versao: 2, por: "carlos", data: "2026-12-08" });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.motivo).toMatch(/travado/);
    }
  });

  it("com o caso aberto, trocar as pessoas de confiança (versionar o plano) é recusado e quem confirma não muda", () => {
    const plano = { ...planoRiveraV1, versao: 2, pessoasDeConfianca: ["marta", "jorge", "paulo"] };
    const r = abrir({ plano });
    if (!r.ok) throw new Error(r.motivo);
    const troca = transicionar(r.caso, { tipo: "versionar-plano", versao: 3, por: "carlos", data: "2026-12-08" });
    expect(troca.ok).toBe(false);
    if (!troca.ok) expect(troca.motivo).toBe("Com o inventário aberto, o plano fica travado na versão 2.");
    expect(r.caso.confirmadores).toEqual(["marta", "jorge", "paulo"]);
  });

  it("documento que nem a regra nem o analista pediram é recusado", () => {
    expect(transicionar(casoAberto(), { tipo: "enviar-documento", documento: "Foto da família", por: "bruno", data: "2026-12-02" }).ok).toBe(false);
  });

  it("no país B, a regra B-6 pede as 3 confirmações, o registro civil do país B e 60 dias de contestação", () => {
    const familia = { ...familiaRivera, titular: { ...familiaRivera.titular, residencia: "B" } };
    const r = abrir({ familia });
    if (!r.ok) throw new Error(r.motivo);
    expect(r.caso.regra).toEqual({ id: "B-6", versao: 1 });
    expect(r.caso.confirmacoesExigidas).toBe(3);
    expect(r.caso.prazoContestacaoDias).toBe(60);
    expect(r.caso.fonteDoObito).toBe("registro civil do país B");
  });

  it("comando com data anterior à abertura é recusado", () => {
    expect(transicionar(casoAberto(), { ...biometria, data: "2026-12-01" }).ok).toBe(false);
  });
});

describe("caso sucessório: o herdeiro prova quem é (invariante 17)", () => {
  const identifica = (por: string, data = "2026-12-03"): Comando => ({ tipo: "identificar", por, data });

  it("registra a identidade de quem foi avisado, sem mudar a etapa", () => {
    const r = transicionar(casoAberto(), identifica("ana"));
    if (!r.ok) throw new Error(r.motivo);
    expect(r.caso.identificados).toEqual(["ana"]);
    expect(r.caso.estado).toBe("aberto");
    expect(r.eventos).toEqual([{ tipo: "HerdeiroIdentificado", data: "2026-12-03", de: "aberto", para: "aberto", por: "ana" }]);
  });

  it("provar duas vezes não muda nada", () => {
    const caso = aplicar(casoAberto(), identifica("ana"));
    expect(transicionar(caso, identifica("ana", "2026-12-04"))).toEqual({ ok: true, caso, eventos: [] });
  });

  it("recusa quem não recebeu aviso", () => {
    expect(transicionar(casoAberto(), identifica("renato")).ok).toBe(false);
    expect(transicionar(casoAberto(), identifica("analista")).ok).toBe(false);
  });

  it("vale depois do pagamento, e não com o inventário revogado ou negado", () => {
    const caso = emContestacao();
    const pago = transicionar({ ...caso, estado: "executado" }, identifica("ana"));
    expect(pago).toMatchObject({ ok: true, caso: { estado: "executado", identificados: ["ana"] } });
    expect(transicionar({ ...caso, estado: "revogado" }, identifica("ana")).ok).toBe(false);
    expect(transicionar({ ...caso, estado: "negado" }, identifica("ana")).ok).toBe(false);
  });
});
