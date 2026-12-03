// Propriedades do caso sucessório: listas de comandos aleatórios, em ordem aleatória, aplicadas ao caso
// Rivera (FICTÍCIO). Comando recusado não muda nada. Os oráculos leem só o registro de eventos.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CODIGO_DA_CERTIDAO, CODIGO_FALSO, certidaoDoCarlos, familiaRivera, planoRiveraV1, regrasDemo } from "../../dados";
import { type Caso, type Comando, type EventoCaso, type RegistroDeObito, abrirCaso, planoTravado, somarDias, transicionar } from "../index";

const ABERTURA = "2026-12-02";
const PESSOAS = ["carlos", "helena", "ana", "bruno", "sofia", "marta", "jorge", "paulo", "renato", "analista"] as const;
const DOCUMENTOS = ["Certidão de óbito", "Procuração da Ana", "Escritura de união"] as const;

function abrir(plano: typeof planoRiveraV1 | null = planoRiveraV1) {
  const r = abrirCaso({
    id: "caso-p",
    familia: familiaRivera,
    plano,
    regras: regrasDemo,
    data: ABERTURA,
    solicitanteId: "bruno",
    confirmadores: ["marta", "jorge", "paulo"],
    analistaId: "analista",
    executorId: "operacoes",
    canal: "whatsapp",
  });
  if (!r.ok) throw new Error(r.motivo);
  return r;
}

const data = fc.integer({ min: 0, max: 90 }).map((d) => somarDias(ABERTURA, d));
/** Sorteia quase sempre um ator plausível, mas às vezes qualquer um (para exercitar as recusas). */
const ator = (...plausiveis: string[]) =>
  fc.oneof({ arbitrary: fc.constantFrom(...plausiveis), weight: 4 }, { arbitrary: fc.constantFrom(...PESSOAS), weight: 1 });
const documento = fc.oneof({ arbitrary: fc.constant(DOCUMENTOS[0]), weight: 3 }, { arbitrary: fc.constantFrom(...DOCUMENTOS), weight: 1 });
/** A certidão do Carlos como o registro civil do país A a guarda: a única que vale. */
const VERDADEIRA = certidaoDoCarlos(ABERTURA);
/** O que o registro pode devolver: a verdadeira, nada (falsa), a de outra pessoa, a de outro país, ou um código trocado. */
const certidaoEnviada: fc.Arbitrary<{ codigo: string; registro: RegistroDeObito | null }> = fc.oneof(
  { weight: 3, arbitrary: fc.constant({ codigo: CODIGO_DA_CERTIDAO, registro: VERDADEIRA }) },
  {
    weight: 2,
    arbitrary: fc.constantFrom(
      { codigo: CODIGO_FALSO, registro: null },
      { codigo: CODIGO_DA_CERTIDAO, registro: { ...VERDADEIRA, pessoa: { nome: "Helena Duarte", nascimento: "1962-08-25" } } },
      { codigo: CODIGO_DA_CERTIDAO, registro: { ...VERDADEIRA, pais: "B" } },
      { codigo: CODIGO_FALSO, registro: VERDADEIRA },
    ),
  },
);
/** Oráculo independente do motor: vale só o código da certidão do Carlos com o registro verdadeiro dela. */
const certidaoValida = (c: { codigo: string; registro: RegistroDeObito | null }) => c.codigo === CODIGO_DA_CERTIDAO && c.registro === VERDADEIRA;
const conferirCertidao = fc
  .tuple(certidaoEnviada, ator("bruno", "ana"), data)
  .map(([c, por, d]): Comando => ({ tipo: "conferir-certidao", ...c, por, data: d }));
const contestacao: fc.Arbitrary<Comando> = fc.oneof(
  fc.record({ tipo: fc.constant("contestar" as const), motivo: fc.constant("objeção"), por: ator("ana", "helena", "sofia"), data }),
  fc.record({ tipo: fc.constant("contestar" as const), fundamento: fc.constant("parentesco" as const), motivo: fc.constant("sou filho"), por: ator("renato", "marta", "jorge"), data }),
);
const comando: fc.Arbitrary<Comando> = fc.oneof(
  { weight: 3, arbitrary: conferirCertidao },
  { weight: 1, arbitrary: fc.record({ tipo: fc.constant("enviar-documento" as const), documento, por: ator("bruno", "ana", "helena"), data }) },
  { weight: 2, arbitrary: fc.record({ tipo: fc.constant("biometria" as const), por: ator("bruno"), data }) },
  { weight: 5, arbitrary: fc.record({ tipo: fc.constant("confirmar" as const), por: ator("marta", "jorge", "paulo"), data }) },
  { weight: 1, arbitrary: fc.record({ tipo: fc.constant("pedir-documento" as const), documento, por: ator("analista"), data }) },
  { weight: 2, arbitrary: fc.record({ tipo: fc.constant("identificar" as const), por: ator("ana", "helena", "sofia"), data }) },
  { weight: 2, arbitrary: contestacao },
  {
    weight: 2,
    arbitrary: fc.record({
      tipo: fc.constant("decidir-contestacao" as const),
      contestacao: fc.integer({ min: 1, max: 3 }),
      procedente: fc.boolean(),
      por: ator("analista"),
      data,
    }),
  },
  { weight: 2, arbitrary: fc.record({ tipo: fc.constant("encerrar-prazo" as const), data }) },
  { weight: 1, arbitrary: fc.record({ tipo: fc.constant("revogar" as const), motivo: fc.constant("vivo"), por: ator("carlos", "analista"), data }) },
  { weight: 1, arbitrary: fc.record({ tipo: fc.constant("versionar-plano" as const), versao: fc.integer({ min: 2, max: 5 }), por: ator("carlos"), data }) },
);

/** Aplica os comandos; devolve o caso final, todos os eventos e o caso depois de cada passo. */
function rodar(comandos: Comando[], plano: typeof planoRiveraV1 | null = planoRiveraV1) {
  const aberto = abrir(plano);
  let caso: Caso = aberto.caso;
  const eventos: EventoCaso[] = [...aberto.eventos];
  const historico: Caso[] = [caso];
  for (const cmd of comandos) {
    const r = transicionar(caso, cmd);
    if (!r.ok) continue;
    caso = r.caso;
    eventos.push(...r.eventos);
    historico.push(caso);
  }
  return { caso, eventos, historico };
}

const conta = (eventos: EventoCaso[], tipo: EventoCaso["tipo"]) => eventos.filter((e) => e.tipo === tipo).length;
// Fase 1: um subconjunto das provas certas, embaralhado com comandos quaisquer (inclusive os recusados).
// Fase 2: contestação, decisão, prazo e revogação. Assim boa parte dos casos chega ao fim do fluxo.
const cedo = fc.integer({ min: 0, max: 5 }).map((d) => somarDias(ABERTURA, d));
const provasCertas = fc.tuple(cedo, cedo, cedo, cedo, cedo).map(([a, b, c, d, e]): Comando[] => [
  { tipo: "conferir-certidao", codigo: CODIGO_DA_CERTIDAO, registro: VERDADEIRA, por: "bruno", data: a },
  { tipo: "biometria", por: "bruno", data: b },
  { tipo: "confirmar", por: "jorge", data: c },
  { tipo: "confirmar", por: "marta", data: d },
  { tipo: "confirmar", por: "paulo", data: e },
]);
const fase1 = fc
  .tuple(provasCertas.chain((p) => fc.subarray(p)), fc.array(comando, { maxLength: 12 }))
  .chain(([certas, ruido]) => fc.shuffledSubarray([...certas, ...ruido], { minLength: certas.length + ruido.length }));
const fase2 = fc.array(
  fc.oneof(
    { weight: 3, arbitrary: contestacao },
    {
      weight: 3,
      arbitrary: fc.record({
        tipo: fc.constant("decidir-contestacao" as const),
        contestacao: fc.integer({ min: 1, max: 3 }),
        procedente: fc.boolean(),
        por: ator("analista"),
        data,
      }),
    },
    { weight: 4, arbitrary: fc.record({ tipo: fc.constant("encerrar-prazo" as const), data }) },
    { weight: 3, arbitrary: comando },
  ),
  { maxLength: 12 },
);
const comandos = fc.tuple(fase1, fase2).map(([a, b]) => [...a, ...b]);

describe("propriedades do caso sucessório", () => {
  it("provar quem é, em qualquer ordem, não muda etapa, provas, prazo nem contestação; só vale para quem foi avisado (invariante 17)", () => {
    let comIdentidade = 0;
    fc.assert(
      fc.property(comandos, (cmds) => {
        const com = rodar(cmds);
        const sem = rodar(cmds.filter((c) => c.tipo !== "identificar"));
        expect({ ...com.caso, identificados: [] }).toEqual(sem.caso);
        expect(com.eventos.filter((e) => e.tipo !== "HerdeiroIdentificado")).toEqual(sem.eventos);
        const quem = com.eventos.flatMap((e) => (e.tipo === "HerdeiroIdentificado" ? [e.por] : []));
        const avisados = com.eventos.flatMap((e) => (e.tipo === "HerdeiroAvisado" ? [e.herdeiroId] : []));
        expect(quem.every((q) => avisados.includes(q))).toBe(true);
        expect(new Set(quem).size).toBe(quem.length);
        expect(com.caso.identificados).toEqual(quem);
        if (quem.length > 0) comIdentidade++;
      }),
      { numRuns: 300 },
    );
    expect(comIdentidade).toBeGreaterThan(0);
  });

  it("a mesma pessoa confirmando várias vezes conta como uma (invariante 3)", () => {
    fc.assert(
      fc.property(comandos, (cmds) => {
        const { caso, eventos } = rodar(cmds);
        const quem = eventos.flatMap((e) => (e.tipo === "ConfirmacaoRecebida" ? [e.por] : []));
        expect(new Set(quem).size).toBe(quem.length);
        expect(caso.confirmacoes.map((c) => c.pessoaId)).toEqual(quem);
      }),
      { numRuns: 300 },
    );
  });

  it("todo herdeiro recebe exatamente um aviso por caso, com plano ou sem plano (invariante 12)", () => {
    fc.assert(
      fc.property(comandos, fc.boolean(), (cmds, comPlano) => {
        const { caso, eventos } = rodar(cmds, comPlano ? planoRiveraV1 : null);
        for (const h of caso.herdeiros) {
          expect(eventos.filter((e) => e.tipo === "HerdeiroAvisado" && e.herdeiroId === h)).toHaveLength(1);
        }
        expect(conta(eventos, "HerdeiroAvisado")).toBe(caso.herdeiros.length);
        expect(caso.avisos.map((a) => a.herdeiroId)).toEqual(caso.herdeiros);
      }),
      { numRuns: 200 },
    );
  });

  it("antes da execução, no máximo uma verificação concluída, um prazo encerrado e uma revogação; o estado final é coerente (parte da invariante 4)", () => {
    fc.assert(
      fc.property(comandos, (cmds) => {
        const { caso, eventos } = rodar(cmds);
        expect(conta(eventos, "VerificacaoConcluida")).toBeLessThanOrEqual(1);
        expect(conta(eventos, "PrazoEncerrado")).toBeLessThanOrEqual(1);
        expect(conta(eventos, "CasoRevogado")).toBeLessThanOrEqual(1);
        if (caso.estado === "revogado") {
          expect(caso.revogacao).not.toBeNull();
          expect(eventos.at(-1)?.tipo).toBe("CasoRevogado");
        }
        if (caso.estado === "em-decisao") {
          expect(caso.contestacoes.every((c) => c.decisao !== "aberta")).toBe(true);
          expect(caso.revogacao).toBeNull();
        }
      }),
      { numRuns: 1000 },
    );
  });

  it("enquanto o caso existe, mudar o plano é recusado; o plano do caso não muda (invariante 5)", () => {
    fc.assert(
      fc.property(comandos, (cmds) => {
        const aberto = abrir();
        let caso: Caso = aberto.caso;
        let revogadoNoRegistro = false; // oráculo: lido do registro de eventos, não do estado
        for (const cmd of cmds) {
          const r = transicionar(caso, cmd);
          if (cmd.tipo === "versionar-plano") expect(r.ok).toBe(false);
          if (!r.ok) continue;
          caso = r.caso;
          revogadoNoRegistro ||= r.eventos.some((e) => e.tipo === "CasoRevogado");
          expect(caso.planoVersao).toBe(1);
          expect(planoTravado(caso)).toBe(!revogadoNoRegistro);
        }
      }),
      { numRuns: 300 },
    );
  });

  it("contestação por parentesco: só de quem não é herdeiro; aceita, encerra o caso sem revogar (oráculo pelo registro)", () => {
    let aceitas = 0;
    fc.assert(
      fc.property(comandos, (cmds) => {
        const { caso, eventos } = rodar(cmds);
        const avisados = new Set(eventos.flatMap((e) => (e.tipo === "HerdeiroAvisado" ? [e.herdeiroId] : [])));
        const deParentesco = new Set<number>();
        for (const e of eventos) {
          if (e.tipo !== "ContestacaoAberta" || e.fundamento !== "parentesco") continue;
          expect(avisados.has(e.por)).toBe(false);
          deParentesco.add(e.numero);
        }
        const i = eventos.findIndex((e) => e.tipo === "ContestacaoDecidida" && e.procedente && deParentesco.has(e.numero));
        if (i < 0) return;
        aceitas++;
        expect(i).toBe(eventos.length - 1);
        expect(caso.estado).toBe("negado");
        expect(conta(eventos, "CasoRevogado")).toBe(0);
        expect(conta(eventos, "SaidaExecutada")).toBe(0);
      }),
      { numRuns: 1000 },
    );
    expect(aceitas).toBeGreaterThan(0);
  });

  it("a cadeia de estados do registro não tem salto: cada evento parte de onde o anterior parou", () => {
    fc.assert(
      fc.property(comandos, (cmds) => {
        const { eventos } = rodar(cmds);
        const depoisDaAbertura = eventos.filter((e) => e.de !== null);
        let estado = "aberto";
        for (const e of depoisDaAbertura) {
          expect(e.de).toBe(estado);
          estado = e.para;
        }
      }),
      { numRuns: 500 },
    );
  });

  it("o prazo de contestação só abre com a certidão conferida no registro oficial do país do titular (invariante 18)", () => {
    let abriram = 0;
    let recusadas = 0;
    fc.assert(
      fc.property(comandos, (cmds) => {
        let caso = abrir().caso;
        let valida = false; // oráculo: alguma certidão válida já foi aceita, pela lista de comandos
        for (const cmd of cmds) {
          const r = transicionar(caso, cmd);
          if (!r.ok) continue;
          const tipos = r.eventos.map((e) => e.tipo);
          if (cmd.tipo === "conferir-certidao") {
            if (certidaoValida(cmd)) expect(tipos.filter((t) => t !== "VerificacaoConcluida")).toEqual(valida ? [] : ["CertidaoConferida"]);
            else expect(tipos).toEqual(["CertidaoRecusada"]);
            if (!certidaoValida(cmd)) recusadas++;
            valida ||= certidaoValida(cmd);
          }
          if (tipos.includes("VerificacaoConcluida")) {
            expect(valida).toBe(true);
            abriram++;
          }
          for (const e of r.eventos) if (e.tipo === "CertidaoConferida") expect([e.codigo, e.pais]).toEqual([CODIGO_DA_CERTIDAO, "A"]);
          caso = r.caso;
          expect(caso.certidao !== null).toBe(valida);
        }
      }),
      { numRuns: 300 },
    );
    expect(abriram).toBeGreaterThan(0);
    expect(recusadas).toBeGreaterThan(0);
  });

  it("o prazo só abre com a certidão, a biometria de quem pediu e 2 pessoas distintas (oráculo pelo registro)", () => {
    fc.assert(
      fc.property(comandos, (cmds) => {
        const { eventos } = rodar(cmds);
        const i = eventos.findIndex((e) => e.tipo === "VerificacaoConcluida");
        if (i < 0) return;
        const antes = eventos.slice(0, i);
        const confirmaram = new Set(antes.flatMap((e) => (e.tipo === "ConfirmacaoRecebida" ? [e.por] : [])));
        expect(confirmaram.size).toBeGreaterThanOrEqual(2);
        expect(antes.some((e) => e.tipo === "CertidaoConferida")).toBe(true);
        expect(antes.some((e) => e.tipo === "BiometriaConfirmada" && e.por === "bruno")).toBe(true);
      }),
      { numRuns: 300 },
    );
  });

  it("quem solicita ≠ quem confirma ≠ quem decide; quem herda não confirma", () => {
    fc.assert(
      fc.property(comandos, (cmds) => {
        const { eventos } = rodar(cmds);
        for (const e of eventos) {
          if (e.tipo === "ConfirmacaoRecebida") expect(["marta", "jorge", "paulo"]).toContain(e.por);
          if (e.tipo === "DocumentoPedido" || e.tipo === "ContestacaoDecidida") expect(e.por).toBe("analista");
          if (e.tipo === "BiometriaConfirmada") expect(e.por).toBe("bruno");
        }
      }),
      { numRuns: 300 },
    );
  });

  it("provas da verificação chegando em qualquer ordem, repetidas ou não, dão o mesmo resultado", () => {
    const provas: Comando[] = [
      { tipo: "conferir-certidao", codigo: CODIGO_DA_CERTIDAO, registro: VERDADEIRA, por: "bruno", data: "2026-12-03" },
      { tipo: "conferir-certidao", codigo: CODIGO_FALSO, registro: null, por: "bruno", data: "2026-12-03" },
      { tipo: "biometria", por: "bruno", data: "2026-12-03" },
      { tipo: "confirmar", por: "jorge", data: "2026-12-03" },
      { tipo: "confirmar", por: "jorge", data: "2026-12-03" },
      { tipo: "confirmar", por: "marta", data: "2026-12-03" },
      { tipo: "confirmar", por: "paulo", data: "2026-12-03" },
    ];
    fc.assert(
      fc.property(fc.shuffledSubarray(provas, { minLength: provas.length }), (ordem) => {
        const { caso, eventos } = rodar(ordem);
        expect(caso.estado).toBe("em-contestacao");
        expect(caso.prazoContestacaoAte).toBe("2027-01-02");
        expect(conta(eventos, "VerificacaoConcluida")).toBe(1);
        expect(caso.confirmacoes.length).toBeGreaterThanOrEqual(2);
      }),
      { numRuns: 200 },
    );
  });
});
