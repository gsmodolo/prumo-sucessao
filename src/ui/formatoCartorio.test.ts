// Textos do cartório: frases montadas só a partir do caso que o motor devolveu (sem recomendar nada).
import { describe, expect, it } from "vitest";
import { CODIGO_DA_CERTIDAO, certidaoDoCarlos, cartorioRivera, correcaoRivera, familiaRivera, planoRiveraV1, regrasDemo } from "../dados";
import { type Caso, type Comando, abrirCaso, calcularSaidas, ensaiar, emitirParecer, executarSaida, iniciarHistorico, linguagemDeRecomendacao, transicionar, verificar, versionar } from "../dominio";
import { quantasBastam, andamentoParaOHerdeiro, faltaParaOHerdeiro, pagoComoSimulado, partesParadas, prazoDaSimulacao, quandoParaOHerdeiro, dinheiro, eventoPorExtenso, faltasDoCaso, justificativaDoParecer, resumoDaCadeia, resumoDoCaso } from "./formatoCartorio";

const nomeDe = (id: string) =>
  ({ carlos: "Carlos", helena: "Helena", ana: "Ana", bruno: "Bruno", sofia: "Sofia", marta: "Marta", renato: "Renato", analista: "o analista" })[id] ?? id;

function caso(...cmds: Comando[]): Caso {
  const r = abrirCaso({ id: "c", familia: familiaRivera, plano: planoRiveraV1, regras: regrasDemo, data: "2026-12-02", ...cartorioRivera });
  if (!r.ok) throw new Error(r.motivo);
  return cmds.reduce((c, cmd) => {
    const t = transicionar(c, cmd);
    if (!t.ok) throw new Error(t.motivo);
    return t.caso;
  }, r.caso);
}
const certidao: Comando = { tipo: "conferir-certidao", codigo: CODIGO_DA_CERTIDAO, registro: certidaoDoCarlos("2026-12-02"), por: "bruno", data: "2026-12-02" };
const bio: Comando = { tipo: "biometria", por: "bruno", data: "2026-12-02" };
const conf = (por: string): Comando => ({ tipo: "confirmar", por, data: "2026-12-03" });

describe("textos do cartório", () => {
  it("diz quantas pessoas de confiança bastam e o que acontece se uma faltar", () => {
    expect(quantasBastam(2, 3)).toBe("Duas de três bastam: se uma pessoa não puder confirmar, o inventário segue com as outras duas.");
    expect(quantasBastam(3, 3)).toBe("As três precisam confirmar.");
    expect(quantasBastam(2, 4)).toBe("Duas de quatro bastam: se duas pessoas não puderem confirmar, o inventário segue com as outras duas.");
  });

  it("lista o que falta para a verificação, com a contagem de confirmações", () => {
    expect(faltasDoCaso(caso(), nomeDe)).toEqual(["a certidão de óbito", "a biometria de Bruno", "2 confirmações"]);
    expect(faltasDoCaso(caso(certidao, conf("jorge")), nomeDe)).toEqual(["a biometria de Bruno", "1 confirmação"]);
  });

  it("resume o caso em uma frase por estado", () => {
    expect(resumoDoCaso(caso(), nomeDe)).toBe("Faltam a certidão de óbito, a biometria de Bruno e 2 confirmações.");
    expect(resumoDoCaso(caso(certidao), nomeDe)).toBe("Faltam a biometria de Bruno e 2 confirmações.");
    expect(resumoDoCaso(caso(certidao, bio, conf("jorge")), nomeDe)).toBe("Falta 1 confirmação.");
    expect(resumoDoCaso(caso(certidao, bio), nomeDe)).toBe("Faltam 2 confirmações.");
    expect(resumoDoCaso(caso(certidao, bio, conf("jorge"), conf("marta")), nomeDe)).toBe("Qualquer interessado pode contestar até 02/01/2027.");
    expect(resumoDoCaso(caso(certidao, bio, conf("jorge"), conf("marta")), nomeDe, "2027-01-03")).toBe(
      "O prazo para contestar acabou em 02/01/2027. Já pode ir para os pareceres.",
    );
    const contestado = caso(certidao, bio, conf("jorge"), conf("marta"), { tipo: "contestar", por: "ana", motivo: "Quero conferir", data: "2026-12-05" });
    expect(resumoDoCaso(contestado, nomeDe)).toBe("Ana contestou. O prazo fica parado até o analista decidir.");
    const deFora: Comando = { tipo: "contestar", fundamento: "parentesco", por: "renato", motivo: "Sou filho de Carlos", data: "2026-12-05" };
    const disputa = caso(certidao, bio, conf("jorge"), conf("marta"), deFora);
    expect(resumoDoCaso(disputa, nomeDe)).toBe("Renato diz ter parte na herança. Nada é pago até o analista decidir.");
    const aceita = caso(certidao, bio, conf("jorge"), conf("marta"), deFora, { tipo: "decidir-contestacao", contestacao: 1, procedente: true, por: "analista", data: "2026-12-06" });
    expect(resumoDoCaso(aceita, nomeDe)).toBe("O analista aceitou a contestação de Renato em 06/12/2026. Nada foi pago. Quem é herdeiro, a Justiça decide.");
    const revogado = caso({ tipo: "revogar", por: "carlos", motivo: "Estou vivo", data: "2026-12-04" });
    expect(resumoDoCaso(revogado, nomeDe)).toBe('Carlos revogou o inventário em 04/12/2026 ("Estou vivo"). O plano pode mudar de novo.');
  });

  it("descreve cada evento do registro em português", () => {
    expect(eventoPorExtenso({ tipo: "ConfirmacaoRecebida", por: "helena", data: "2026-12-03", de: "em-verificacao", para: "em-verificacao" }, nomeDe)).toBe(
      "Helena confirmou o óbito",
    );
    expect(eventoPorExtenso({ tipo: "HerdeiroAvisado", herdeiroId: "ana", canal: "whatsapp", data: "2026-12-02", de: null, para: "aberto" }, nomeDe)).toBe(
      "Aviso a Ana por WhatsApp",
    );
    expect(eventoPorExtenso({ tipo: "CasoAberto", por: "bruno", regra: { id: "A-6", versao: 1 }, data: "2026-12-02", de: null, para: "aberto" } as never, nomeDe)).toBe(
      "Bruno abriu o inventário",
    );
  });

  it("descreve o parecer e a saída no registro", () => {
    const base = { data: "2027-01-05", de: "em-decisao" as const, para: "em-decisao" as const };
    expect(eventoPorExtenso({ ...base, tipo: "ParecerEmitido", por: "analista", pais: "B", decisao: "pede-documentos", regras: [{ id: "B-3", versao: 1 }] }, nomeDe)).toBe(
      "O analista pediu documentos no país B",
    );
    expect(eventoPorExtenso({ ...base, tipo: "ParecerEmitido", por: "analista", pais: "A", decisao: "aprova", regras: [{ id: "A-2", versao: 1 }] }, nomeDe)).toBe(
      "O analista aprovou o país A",
    );
    expect(eventoPorExtenso({ ...base, para: "executado", tipo: "SaidaExecutada", por: "Operações", planoVersao: 1, regras: [{ id: "A-7", versao: 1 }], saidas: [] }, nomeDe)).toBe(
      "Operações pagou os herdeiros, com custo pela regra A-7",
    );
  });
});

describe("textos da decisão, da saída e da auditoria", () => {
  const emDecisao = () => caso(certidao, bio, conf("jorge"), conf("marta"), { tipo: "encerrar-prazo", data: "2027-01-03" });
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
    expect(resumoDoCaso(emDecisao(), nomeDe)).toBe("Faltam os pareceres dos países A e B.");
    let c = emDecisao();
    // As regras A-5 e B-3 pedem a escritura e a procuração; elas chegam antes da aprovação.
    for (const [pais, regra, documento] of [["A", "A-5", "Escritura pública de união estável"], ["B", "B-3", "Procuração para representante local no país B"]] as const) {
      const r = emitirParecer(c, { pais, decisao: "pede-documentos", regras: [{ id: regra, versao: 1 }], documentos: [documento], justificativa: "x", por: "analista", data: "2027-01-05" }, regrasDemo);
      if (!r.ok) throw new Error(r.motivo);
      const t = transicionar(r.caso, { tipo: "enviar-documento", documento, por: "bruno", data: "2027-01-05" });
      if (!t.ok) throw new Error(t.motivo);
      c = t.caso;
    }
    expect(resumoDoCaso(c, nomeDe)).toBe("Faltam os pareceres dos países A e B.");
    for (const pais of ["A", "B"]) {
      const r = emitirParecer(c, { pais, decisao: "aprova", regras: [{ id: `${pais}-2`, versao: 1 }], justificativa: "ok", por: "analista", data: "2027-01-05" }, regrasDemo);
      if (!r.ok) throw new Error(r.motivo);
      c = r.caso;
    }
    expect(resumoDoCaso(c, nomeDe)).toBe("Os países A e B aprovaram. Faltam Helena, Ana, Bruno e Sofia provarem quem são. Sem isso, ninguém recebe.");
    const identificar = (k: Caso, ...quem: string[]) =>
      quem.reduce((x, por) => {
        const t = transicionar(x, { tipo: "identificar", por, data: "2027-01-05" });
        if (!t.ok) throw new Error(t.motivo);
        return t.caso;
      }, k);
    c = identificar(c, "helena", "ana", "bruno");
    expect(resumoDoCaso(c, nomeDe)).toBe("Os países A e B aprovaram. Falta Sofia provar quem é. Sem isso, ninguém recebe.");
    c = identificar(c, "sofia");
    expect(resumoDoCaso(c, nomeDe)).toBe("Os países A e B aprovaram. Falta Operações pagar.");
    const x = executarSaida(c, { por: "operacoes", data: "2027-01-06", escolhas: [{ herdeiroId: "helena", bemId: "previdencia", tipo: "resgate" }] }, { familia: familiaRivera, plano: planoRiveraV1, regras: regrasDemo });
    if (!x.ok) throw new Error(x.motivo);
    expect(resumoDoCaso(x.caso, nomeDe)).toBe("Pago em 06/01/2027. R$ 2,68 milhões a 4 pessoas, já descontado o custo de R$ 18 mil.");
    // Cada herdeiro vê o que cabe a ele, nunca o total da família.
    expect(andamentoParaOHerdeiro(x.caso, "ana", nomeDe)).toBe("Pago em 06/01/2027. Você recebeu R$ 525 mil.");
    expect(andamentoParaOHerdeiro(x.caso, "helena", nomeDe)).toBe("Pago em 06/01/2027. Você recebeu R$ 1,42 milhão, já descontado o custo de R$ 18 mil.");
    // Antes do pagamento, o andamento é o mesmo para todos.
    expect(andamentoParaOHerdeiro(c, "ana", nomeDe)).toBe(resumoDoCaso(c, nomeDe));
    const n = emitirParecer(emDecisao(), { pais: "B", decisao: "nega", regras: [{ id: "B-2", versao: 1 }], justificativa: "x", por: "analista", data: "2027-01-05" }, regrasDemo);
    if (!n.ok) throw new Error(n.motivo);
    expect(resumoDoCaso(n.caso, nomeDe)).toBe("O país B negou em 05/01/2027. Nada foi pago.");
    // Na tela, o processo é "inventário" e o fim é "pago": nunca "caso" nem "executado" (glossário de design.md).
    for (const k of [emDecisao(), c, x.caso, n.caso, caso(), caso(certidao, bio, conf("jorge"), conf("marta"))])
      expect(resumoDoCaso(k, nomeDe, "2027-01-10")).not.toMatch(/\bcaso\b|xecut/i);
  });

  it("valores da saída saem exatos, em reais com centavos", () => {
    expect(dinheiro(18_000)).toBe("R$ 18.000,00");
    expect(dinheiro(296_999.99)).toBe("R$ 296.999,99");
  });

  it("a frase da auditoria diz se a cadeia está íntegra ou onde quebrou", () => {
    expect(resumoDaCadeia(verificar([], (t) => t))).toBe("Nenhum registro ainda.");
    expect(resumoDaCadeia({ ok: true, registros: 1, ultimo: "x" })).toBe("1 registro conferido. Nenhum foi alterado.");
    expect(resumoDaCadeia({ ok: true, registros: 14, ultimo: "x" })).toBe("14 registros conferidos. Nenhum foi alterado.");
    expect(resumoDaCadeia({ ok: false, n: 6, motivo: "O registro 6 não aponta o hash do registro anterior." })).toBe("Alteração encontrada no registro 6.");
  });
});

describe("selo do pagamento: compara com a simulação guardada na abertura, não com uma conta refeita", () => {
  const ensaioNaAbertura = ensaiar(familiaRivera, planoRiveraV1, regrasDemo, "2026-12-02");
  const semDiferencaNasSaidas = { pagas: [], previstas: [] };

  it("diz igual quando o pago é a simulação da abertura, mesmo com as chaves em outra ordem", () => {
    const copia = JSON.parse(JSON.stringify(ensaioNaAbertura));
    const reordenado = Object.fromEntries(Object.entries(copia).reverse());
    expect(pagoComoSimulado(copia, ensaioNaAbertura, semDiferencaNasSaidas)).toBe("igual");
    expect(pagoComoSimulado(reordenado as unknown as typeof ensaioNaAbertura, ensaioNaAbertura, semDiferencaNasSaidas)).toBe("igual");
  });

  it("diz difere quando uma parcela paga não bate com a simulação", () => {
    const pago = JSON.parse(JSON.stringify(ensaioNaAbertura));
    pago.recebimentos[0].valor += 1;
    expect(pagoComoSimulado(pago, ensaioNaAbertura, semDiferencaNasSaidas)).toBe("difere");
  });

  it("diz igual quando uma lei nova entra com o inventário aberto e nenhuma parcela muda", () => {
    const pago = JSON.parse(JSON.stringify(ensaioNaAbertura));
    pago.regrasVigentes.push({ id: "C-1", versao: 1 });
    expect(pagoComoSimulado(pago, ensaioNaAbertura, semDiferencaNasSaidas)).toBe("igual");
  });

  it("detecta diferença na taxa de resgate mesmo quando a distribuição continua igual", () => {
    const previa = calcularSaidas(ensaioNaAbertura, familiaRivera, regrasDemo, [{ herdeiroId: "ana", bemId: "investimentos", tipo: "resgate" }]);
    if (!previa.ok) throw new Error(previa.motivo);
    const pagas = previa.saidas.map((s) => s.tipo === "resgate" ? { ...s, penalidade: s.penalidade + 1, liquido: s.liquido - 1 } : s);
    expect(pagoComoSimulado(ensaioNaAbertura, ensaioNaAbertura, { pagas, previstas: previa.saidas })).toBe("difere");
  });

  it("sem a simulação da abertura guardada, não afirma nada", () => {
    expect(pagoComoSimulado(ensaioNaAbertura, null, semDiferencaNasSaidas)).toBeNull();
    expect(pagoComoSimulado(ensaioNaAbertura, ensaioNaAbertura, { pagas: [], previstas: null })).toBeNull();
  });
});

describe("relógio da demonstração: o pagamento segue a conta da simulação; o prazo é o de um inventário de verdade", () => {
  // v1: Ana mora no país B sem representante (falta a procuração); v2: a correção da reunião, nada faltando.
  const v1 = ensaiar(familiaRivera, planoRiveraV1, regrasDemo, "2026-12-02");
  const h1 = iniciarHistorico(familiaRivera, planoRiveraV1, "2026-11-30");
  if (!h1.ok) throw new Error(h1.motivos.join("; "));
  const h2 = versionar(h1.historico, correcaoRivera, "2026-11-30");
  if (!h2.ok) throw new Error(h2.motivos.join("; "));
  const v2 = ensaiar(h2.historico[1]!.familia, h2.historico[1]!.plano, regrasDemo, "2026-12-02");
  const recebe = (e: typeof v1, id: string) => e.recebimentos.find((r) => r.herdeiroId === id)!;

  it("diz o prazo de quem recebe por último, tirado da simulação (não escrito na tela)", () => {
    expect(prazoDaSimulacao(v2, nomeDe)).toBe("Na simulação, todos recebem em 6 a 12 meses, o prazo de um inventário de verdade. Aqui o tempo passa num toque.");
    expect(prazoDaSimulacao(v1, nomeDe)).toBe("Na simulação, Helena recebe em 18 a 36 meses, o prazo de um inventário de verdade. Aqui o tempo passa num toque.");
    const soAna = { ...v1, recebimentos: [recebe(v1, "ana"), recebe(v1, "bruno")] };
    expect(prazoDaSimulacao(soAna, nomeDe)).toBe("Na simulação, Ana recebe em 9 a 18 meses, o prazo de um inventário de verdade. Aqui o tempo passa num toque.");
    const empate = { ...v1, recebimentos: [recebe(v1, "bruno"), recebe(v1, "sofia"), recebe(v1, "ana")].map((r) => ({ ...r, parcelas: r.parcelas.map((p) => ({ ...p, prazoMeses: { min: 6, max: 18 } })), prazoMeses: { min: 6, max: 18 } })) };
    expect(prazoDaSimulacao({ ...empate, recebimentos: [...empate.recebimentos, recebe(v2, "helena")] }, nomeDe)).toBe(
      "Na simulação, Bruno, Sofia e Ana recebem em 6 a 18 meses, o prazo de um inventário de verdade. Aqui o tempo passa num toque.",
    );
    expect(prazoDaSimulacao({ ...v1, recebimentos: [] }, nomeDe)).toBeNull();
  });

  it("diz de quem a parte ficaria parada, e até chegar qual documento, só se a simulação diz que falta", () => {
    expect(partesParadas(v1, nomeDe)).toEqual([
      "A parte de Helena ficaria parada até chegar a escritura pública de união estável.",
      "A parte de Ana ficaria parada até chegar a procuração para representante local no país B.",
    ]);
    expect(partesParadas(v2, nomeDe)).toEqual([]);
  });

  it("depois que o documento chega ao inventário, diz que a parte esperou por ele, e não que ficaria parada", () => {
    expect(partesParadas(v1, nomeDe, ["Escritura pública de união estável"])).toEqual([
      "A parte de Helena esperou a escritura pública de união estável, que chegou antes do pagamento.",
      "A parte de Ana ficaria parada até chegar a procuração para representante local no país B.",
    ]);
  });

  it("na página do herdeiro, antes de pagar nada muda; depois, o prazo vira o de um inventário de verdade", () => {
    const ana = recebe(v1, "ana");
    expect(quandoParaOHerdeiro(ana, false)).toEqual({ rotulo: "Quando", valor: "9 a 18 meses" });
    expect(quandoParaOHerdeiro(ana, true)).toEqual({ rotulo: "Num inventário de verdade", valor: "9 a 18 meses" });
    expect(faltaParaOHerdeiro(ana, false)).toBe("Falta a procuração para representante local no país B.");
    expect(faltaParaOHerdeiro(ana, true)).toBe("Num inventário de verdade, sua parte ficaria parada até chegar a procuração para representante local no país B.");
  });

  it("herdeiro sem documento faltando: só o prazo muda de nome; nenhuma frase de falta", () => {
    const bruno = recebe(v2, "bruno");
    expect(quandoParaOHerdeiro(bruno, false)).toEqual({ rotulo: "Quando", valor: "6 a 12 meses" });
    expect(quandoParaOHerdeiro(bruno, true)).toEqual({ rotulo: "Num inventário de verdade", valor: "6 a 12 meses" });
    expect(faltaParaOHerdeiro(bruno, false)).toBeNull();
    expect(faltaParaOHerdeiro(bruno, true)).toBeNull();
  });

  it("nenhuma frase nova recomenda investimento", () => {
    const frases = [prazoDaSimulacao(v1, nomeDe)!, ...partesParadas(v1, nomeDe), faltaParaOHerdeiro(recebe(v1, "ana"), true)!];
    for (const f of frases) expect(linguagemDeRecomendacao(f)).toEqual([]);
  });
});
