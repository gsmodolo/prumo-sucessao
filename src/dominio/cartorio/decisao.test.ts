// Seam: decisão e execução do caso sucessório. Parecer por jurisdição (invariante 7), saída com penalidade
// da regra, execução = ensaio (invariante 6) e no máximo uma execução (invariante 4).
// Família Rivera (FICTÍCIA), plano v1. Valores esperados tirados das regras A-7 (3%) e A-8 (1%).
import { describe, expect, it } from "vitest";
import { CODIGO_DA_CERTIDAO, certidaoDoCarlos, familiaRivera, planoRiveraV1, regrasDemo } from "../../dados";
import { type Caso, type Comando, abrirCaso, aplicarPropostas, aprovarProposta, emitirParecer, ensaiar, executarSaida, parecerDasRegras, proporRegras, regrasDoPais, transicionar } from "../index";

const ABERTURA = "2026-12-02";
const DECISAO = "2027-01-05";
const contexto = { familia: familiaRivera, plano: planoRiveraV1, regras: regrasDemo };

function aplicar(caso: Caso, ...comandos: Comando[]): Caso {
  return comandos.reduce((c, cmd) => {
    const r = transicionar(c, cmd);
    if (!r.ok) throw new Error(`${cmd.tipo}: ${r.motivo}`);
    return r.caso;
  }, caso);
}

function abrir(): Caso {
  const r = abrirCaso({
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
  });
  if (!r.ok) throw new Error(r.motivo);
  return r.caso;
}

function emDecisaoSemDocumentos(): Caso {
  return aplicar(
    abrir(),
    { tipo: "conferir-certidao", codigo: CODIGO_DA_CERTIDAO, registro: certidaoDoCarlos("2026-12-02"), por: "bruno", data: ABERTURA },
    { tipo: "biometria", por: "bruno", data: ABERTURA },
    { tipo: "confirmar", por: "jorge", data: ABERTURA },
    { tipo: "confirmar", por: "marta", data: ABERTURA },
    { tipo: "encerrar-prazo", data: "2027-01-02" },
  );
}

const ESCRITURA = "Escritura pública de união estável";
const PROCURACAO = "Procuração para representante local no país B";

/** Em decisão, com a escritura (A-5) e a procuração (B-3) já pedidas pelo parecer e entregues: o caminho da Rivera v1. */
function emDecisao(): Caso {
  let caso = emDecisaoSemDocumentos();
  for (const [pais, regra, documento, por] of [["A", "A-5", ESCRITURA, "helena"], ["B", "B-3", PROCURACAO, "ana"]] as const) {
    const r = emitirParecer(caso, { pais, decisao: "pede-documentos", regras: [{ id: regra, versao: 1 }], documentos: [documento], justificativa: `Falta a ${documento}.`, por: "analista", data: DECISAO }, regrasDemo);
    if (!r.ok) throw new Error(r.motivo);
    caso = aplicar(r.caso, { tipo: "enviar-documento", documento, por, data: DECISAO });
  }
  return caso;
}

const aprovaA = { pais: "A", decisao: "aprova" as const, regras: [{ id: "A-2", versao: 1 }], justificativa: "Inventário pela regra A-2.", por: "analista", data: DECISAO };
const aprovaB = { pais: "B", decisao: "aprova" as const, regras: [{ id: "B-2", versao: 1 }], justificativa: "Imposto de entrada pela regra B-2.", por: "analista", data: DECISAO };

function aprovadoSemProva(): Caso {
  let caso = emDecisao();
  for (const p of [aprovaA, aprovaB]) {
    const r = emitirParecer(caso, p, regrasDemo);
    if (!r.ok) throw new Error(r.motivo);
    caso = r.caso;
  }
  return caso;
}

/** Aprovado, e os quatro herdeiros já provaram quem são (a Sofia, pelo responsável). */
function aprovado(): Caso {
  return aplicar(aprovadoSemProva(), ...["helena", "ana", "bruno", "sofia"].map((por) => ({ tipo: "identificar" as const, por, data: DECISAO })));
}

describe("parecer por jurisdição", () => {
  it("o caso abre com as jurisdições que o ensaio alcança: A (titular e bens) e B (onde a Ana mora)", () => {
    expect(abrir().jurisdicoes).toEqual(["A", "B"]);
  });

  it("o parecer só sai com o caso em decisão, e só o analista o emite", () => {
    expect(emitirParecer(abrir(), aprovaA, regrasDemo).ok).toBe(false);
    expect(emitirParecer(emDecisao(), { ...aprovaA, por: "bruno" }, regrasDemo).ok).toBe(false);
    expect(emitirParecer(emDecisao(), { ...aprovaA, por: "operacoes" }, regrasDemo).ok).toBe(false);
    expect(emitirParecer(emDecisao(), aprovaA, regrasDemo).ok).toBe(true);
  });

  it("todo parecer cita uma regra que existe, do próprio país, na versão vigente (invariante 7)", () => {
    const caso = emDecisao();
    const citando = (regras: { id: string; versao: number }[]) => emitirParecer(caso, { ...aprovaA, regras }, regrasDemo);
    expect(citando([]).ok).toBe(false);
    expect(citando([{ id: "A-99", versao: 1 }]).ok).toBe(false);
    expect(citando([{ id: "A-2", versao: 2 }]).ok).toBe(false);
    expect(citando([{ id: "B-2", versao: 1 }]).ok).toBe(false);
    const r = citando([{ id: "A-2", versao: 1 }, { id: "A-5", versao: 1 }]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.eventos).toEqual([
      { tipo: "ParecerEmitido", data: DECISAO, de: "em-decisao", para: "em-decisao", por: "analista", pais: "A", decisao: "aprova", regras: [{ id: "A-2", versao: 1 }, { id: "A-5", versao: 1 }] },
    ]);
  });

  it("o parecer só cita regras que o caso aplicou naquele país: a regra de resgate (A-7) não justifica a sucessão", () => {
    const r = emitirParecer(emDecisao(), { ...aprovaA, decisao: "nega", regras: [{ id: "A-7", versao: 1 }] }, regrasDemo);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toMatch(/A-7/);
  });

  it("as regras de cada país do caso são as que o ensaio da abertura aplicou, mais a verificação do óbito no país do titular", () => {
    const caso = abrir();
    expect(regrasDoPais(caso, regrasDemo, "A").map((r) => r.id)).toEqual(["A-2", "A-3", "A-4", "A-5", "A-6"]);
    expect(regrasDoPais(caso, regrasDemo, "B").map((r) => r.id)).toEqual(["B-2", "B-3"]);
  });

  it("parecer sem justificativa ou de país fora do caso é recusado", () => {
    expect(emitirParecer(emDecisao(), { ...aprovaA, justificativa: "  " }, regrasDemo).ok).toBe(false);
    expect(emitirParecer(emDecisao(), { ...aprovaA, pais: "C" }, regrasDemo).ok).toBe(false);
  });

  it("parecer que nega encerra o caso como negado; depois disso nada mais acontece", () => {
    const r = emitirParecer(emDecisao(), { ...aprovaB, decisao: "nega" }, regrasDemo);
    expect(r.ok && r.caso.estado).toBe("negado");
    if (!r.ok) return;
    expect(r.eventos[0]).toMatchObject({ tipo: "ParecerEmitido", de: "em-decisao", para: "negado" });
    expect(emitirParecer(r.caso, aprovaA, regrasDemo).ok).toBe(false);
    expect(transicionar(r.caso, { tipo: "revogar", motivo: "x", por: "analista", data: DECISAO }).ok).toBe(false);
  });

  it("pedir documentos segura a aprovação daquele país até o documento chegar", () => {
    const procuracao = "Procuração da Ana para o representante no país B";
    const pede = emitirParecer(emDecisao(), { ...aprovaB, decisao: "pede-documentos", documentos: [procuracao] }, regrasDemo);
    if (!pede.ok) throw new Error(pede.motivo);
    expect(pede.caso.estado).toBe("em-decisao");
    expect(pede.caso.documentosPedidos).toEqual([procuracao]);
    expect(emitirParecer(pede.caso, aprovaB, regrasDemo).ok).toBe(false);
    const chegou = aplicar(pede.caso, { tipo: "enviar-documento", documento: procuracao, por: "ana", data: DECISAO });
    expect(chegou.estado).toBe("em-decisao");
    expect(emitirParecer(chegou, aprovaB, regrasDemo).ok).toBe(true);
  });

  it("o documento pedido por um país não segura a aprovação do outro", () => {
    const pedeB = emitirParecer(emDecisao(), { ...aprovaB, decisao: "pede-documentos", documentos: ["Procuração da Ana"] }, regrasDemo);
    if (!pedeB.ok) throw new Error(pedeB.motivo);
    expect(emitirParecer(pedeB.caso, aprovaA, regrasDemo).ok).toBe(true);
  });

  it("pedir documentos sem dizer quais é recusado", () => {
    expect(emitirParecer(emDecisao(), { ...aprovaB, decisao: "pede-documentos" }, regrasDemo).ok).toBe(false);
  });

  it("um país já aprovado não recebe outro parecer", () => {
    const r = emitirParecer(emDecisao(), aprovaA, regrasDemo);
    if (!r.ok) throw new Error(r.motivo);
    expect(emitirParecer(r.caso, { ...aprovaA, decisao: "nega" }, regrasDemo).ok).toBe(false);
  });
});

describe("saída do caso", () => {
  const execucao = { por: "operacoes", data: DECISAO, escolhas: [] };

  it("só executa com parecer que aprova em todas as jurisdições do caso", () => {
    const soA = emitirParecer(emDecisao(), aprovaA, regrasDemo);
    if (!soA.ok) throw new Error(soA.motivo);
    expect(executarSaida(soA.caso, execucao, contexto).ok).toBe(false);
    expect(executarSaida(aprovado(), execucao, contexto).ok).toBe(true);
  });

  it("quem executa não é quem decide: só Operações executa", () => {
    expect(executarSaida(aprovado(), { ...execucao, por: "analista" }, contexto).ok).toBe(false);
    expect(executarSaida(aprovado(), { ...execucao, por: "bruno" }, contexto).ok).toBe(false);
  });

  it("executar com outro plano que não o do caso é recusado (o plano estava travado)", () => {
    expect(executarSaida(aprovado(), execucao, { ...contexto, plano: { ...planoRiveraV1, versao: 2 } }).ok).toBe(false);
  });

  it("a execução distribui exatamente o que o ensaio da data do óbito mostrava (invariante 6)", () => {
    const r = executarSaida(aprovado(), execucao, contexto);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.caso.estado).toBe("executado");
    expect(r.caso.execucao!.distribuicao).toEqual(ensaiar(familiaRivera, planoRiveraV1, regrasDemo, ABERTURA));
    expect(r.eventos).toEqual([
      { tipo: "SaidaExecutada", data: DECISAO, de: "em-decisao", para: "executado", por: "operacoes", planoVersao: 1, regras: [], saidas: r.caso.execucao!.saidas },
    ]);
  });

  it("Helena resgata a previdência: penalidade de 3% pela A-7, R$ 18.000, e recebe R$ 582.000", () => {
    const r = executarSaida(aprovado(), { ...execucao, escolhas: [{ herdeiroId: "helena", bemId: "previdencia", tipo: "resgate" }] }, contexto);
    if (!r.ok) throw new Error(r.motivo);
    const s = r.caso.execucao!.saidas.find((x) => x.herdeiroId === "helena" && x.bemId === "previdencia");
    expect(s).toEqual({
      herdeiroId: "helena",
      bemId: "previdencia",
      pais: "A",
      tipo: "resgate",
      posicao: 600_000,
      percentual: 3,
      penalidade: 18_000,
      liquido: 582_000,
      regra: { id: "A-7", versao: 1 },
    });
    expect(r.eventos[0]).toMatchObject({ regras: [{ id: "A-7", versao: 1 }] });
  });

  it("Ana resgata os investimentos (25% de R$ 1,2 milhão): 1% pela A-8, R$ 3.000; o resto é portabilidade, sem custo", () => {
    const r = executarSaida(aprovado(), { ...execucao, escolhas: [{ herdeiroId: "ana", bemId: "investimentos", tipo: "resgate" }] }, contexto);
    if (!r.ok) throw new Error(r.motivo);
    const saidas = r.caso.execucao!.saidas;
    expect(saidas.find((x) => x.herdeiroId === "ana" && x.bemId === "investimentos")).toMatchObject({ posicao: 300_000, penalidade: 3_000, liquido: 297_000 });
    const outras = saidas.filter((x) => !(x.herdeiroId === "ana" && x.bemId === "investimentos"));
    expect(outras.every((x) => x.tipo === "portabilidade" && x.penalidade === 0 && x.liquido === x.posicao && x.regra === null)).toBe(true);
  });

  it("um inventário aberto mantém o parecer e a taxa de resgate mesmo com lei retroativa aprovada depois", () => {
    const caso = emDecisao();
    const a2 = regrasDemo.find((r) => r.id === "A-2")!;
    const a8 = regrasDemo.find((r) => r.id === "A-8")!;
    if (a2.efeito.tipo !== "prazo-de-recebimento" || a8.efeito.tipo !== "penalidade-de-resgate") throw new Error("Regras FICTÍCIAS de A não conferem.");
    const proposta = proporRegras({
      id: "lei-retroativa-ficticia",
      textoDaLei: "Nova lei FICTÍCIA de prazos e resgate no país A.",
      sugestao: {
        pais: "A", nome: "País A", regras: [
          { ...a2, versao: 2, vigenteDesde: ABERTURA, efeito: { ...a2.efeito, prazoMeses: { min: 60, max: 72 } } },
          { ...a8, versao: 2, vigenteDesde: ABERTURA, efeito: { ...a8.efeito, percentual: 7 } },
        ],
      },
      origem: "exemplo",
      data: DECISAO,
    }, regrasDemo);
    if (!proposta.ok) throw new Error(proposta.erros.join(", "));
    const aprovada = aprovarProposta(proposta.proposta, regrasDemo, { por: "assessora", data: DECISAO });
    if (!aprovada.ok) throw new Error(aprovada.erros.join(", "));
    const regras = aplicarPropostas(regrasDemo, [aprovada.proposta]);
    const parecerA = emitirParecer(caso, aprovaA, regras);
    if (!parecerA.ok) throw new Error(parecerA.motivo);
    const parecerB = emitirParecer(parecerA.caso, aprovaB, regras);
    if (!parecerB.ok) throw new Error(parecerB.motivo);
    const identificado = aplicar(parecerB.caso, ...caso.herdeiros.map((por) => ({ tipo: "identificar" as const, por, data: DECISAO })));
    const pago = executarSaida(identificado, { ...execucao, escolhas: [{ herdeiroId: "ana", bemId: "investimentos", tipo: "resgate" }] }, { ...contexto, regras });
    if (!pago.ok) throw new Error(pago.motivo);
    expect(pago.caso.execucao?.distribuicao).toEqual(ensaiar(familiaRivera, planoRiveraV1, regrasDemo, ABERTURA));
    expect(pago.caso.execucao?.saidas.find((s) => s.herdeiroId === "ana" && s.bemId === "investimentos")).toMatchObject({
      percentual: 1,
      penalidade: 3_000,
      liquido: 297_000,
      regra: { id: "A-8", versao: 1 },
    });
  });

  it("recusa o pagamento se uma regra usada na abertura sumiu do catálogo", () => {
    const regras = regrasDemo.filter((r) => r.id !== "A-8");
    expect(executarSaida(aprovado(), execucao, { ...contexto, regras })).toMatchObject({
      ok: false, motivo: expect.stringContaining("regras da abertura"),
    });
  });

  it("o apartamento não tem regra de resgate: só se transfere", () => {
    const r = executarSaida(aprovado(), { ...execucao, escolhas: [{ herdeiroId: "bruno", bemId: "apartamento", tipo: "resgate" }] }, contexto);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toMatch(/em dinheiro/);
  });

  it("escolha de quem não recebe aquele bem é recusada", () => {
    const r = executarSaida(aprovado(), { ...execucao, escolhas: [{ herdeiroId: "sofia", bemId: "previdencia", tipo: "resgate" }] }, contexto);
    expect(r.ok).toBe(false);
  });

  it("no máximo uma execução por caso (invariante 4); depois dela, o caso não muda mais", () => {
    const r = executarSaida(aprovado(), execucao, contexto);
    if (!r.ok) throw new Error(r.motivo);
    expect(executarSaida(r.caso, execucao, contexto).ok).toBe(false);
    expect(transicionar(r.caso, { tipo: "revogar", motivo: "vivo", por: "carlos", data: DECISAO }).ok).toBe(false);
    expect(transicionar(r.caso, { tipo: "contestar", motivo: "x", por: "ana", data: DECISAO }).ok).toBe(false);
  });
});

describe("o parecer das regras e a prova de quem recebe", () => {
  const execucao = { por: "operacoes", data: DECISAO, escolhas: [] };

  it("o parecer das regras pede o documento que uma regra aplicada exige: a escritura da A-5 e a procuração da B-3", () => {
    const caso = emDecisaoSemDocumentos();
    expect(parecerDasRegras(caso, regrasDemo, "A")).toMatchObject({ decisao: "pede-documentos", documentos: [ESCRITURA] });
    expect(parecerDasRegras(caso, regrasDemo, "A").regras.map((r) => r.id)).toEqual(["A-5"]);
    expect(parecerDasRegras(caso, regrasDemo, "B")).toMatchObject({ decisao: "pede-documentos", documentos: [PROCURACAO] });
  });

  it("aprovar sem o documento que a regra exige é recusado, citando a regra", () => {
    const r = emitirParecer(emDecisaoSemDocumentos(), aprovaA, regrasDemo);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toMatch(/escritura pública de união estável.*A-5/);
  });

  it("quando o documento pedido chega, o parecer das regras aprova, citando as regras do país", () => {
    const pede = emitirParecer(emDecisaoSemDocumentos(), { ...aprovaA, decisao: "pede-documentos", regras: [{ id: "A-5", versao: 1 }], documentos: [ESCRITURA] }, regrasDemo);
    if (!pede.ok) throw new Error(pede.motivo);
    const chegou = aplicar(pede.caso, { tipo: "enviar-documento", documento: ESCRITURA, por: "helena", data: DECISAO });
    const p = parecerDasRegras(chegou, regrasDemo, "A");
    expect(p.decisao).toBe("aprova");
    expect(p.regras.map((r) => r.id)).toEqual(["A-2", "A-3", "A-4", "A-5", "A-6"]);
    expect(emitirParecer(chegou, aprovaA, regrasDemo).ok).toBe(true);
  });

  it("ninguém recebe sem provar quem é: o pagamento espera o último herdeiro", () => {
    const quase = aplicar(aprovadoSemProva(), ...["helena", "ana", "bruno"].map((por) => ({ tipo: "identificar" as const, por, data: DECISAO })));
    const r = executarSaida(quase, execucao, contexto);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toMatch(/provar quem é/);
    const todos = aplicar(quase, { tipo: "identificar", por: "sofia", data: DECISAO });
    expect(executarSaida(todos, execucao, contexto).ok).toBe(true);
  });
});
