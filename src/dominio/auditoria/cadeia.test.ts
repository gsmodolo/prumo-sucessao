// Seam: cadeia de auditoria, anexar e verificar (invariante 9). O hash entra por parâmetro: aqui, o SHA-256
// do Node. História completa do caso Rivera (FICTÍCIO), da abertura à execução.
import { createHash } from "node:crypto";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CODIGO_DA_CERTIDAO, certidaoDoCarlos, familiaRivera, planoRiveraV1, regrasDemo } from "../../dados";
import {
  type Caso,
  type Comando,
  type EstadoCaso,
  type EventoCaso,
  type Lancamento,
  type Registro,
  GENESE,
  abrirCaso,
  anexar,
  conferirEventos,
  emitirParecer,
  executarSaida,
  lancamentosDoCaso,
  transicionar,
  verificar,
} from "../index";

const sha256 = (texto: string) => createHash("sha256").update(texto, "utf8").digest("hex");
/** O segredo do cartório: sem ele, ninguém refaz os pseudônimos por tentativa. */
const SEGREDO = "segredo-de-teste-do-cartorio";

/** A história inteira: abertura, verificação, uma contestação negada, prazo, pareceres e execução. */
function historiaCompleta(): { caso: Caso; eventos: EventoCaso[]; estados: EstadoCaso[] } {
  const r = abrirCaso({
    id: "rivera-1",
    familia: familiaRivera,
    plano: planoRiveraV1,
    regras: regrasDemo,
    data: "2026-12-02",
    solicitanteId: "bruno",
    confirmadores: ["marta", "jorge", "paulo"],
    analistaId: "analista",
    executorId: "operacoes",
    canal: "whatsapp",
  });
  if (!r.ok) throw new Error(r.motivo);
  let caso = r.caso;
  const eventos = [...r.eventos];
  const estados: EstadoCaso[] = [caso.estado];
  const passo = (res: ReturnType<typeof transicionar>) => {
    if (!res.ok) throw new Error(res.motivo);
    caso = res.caso;
    eventos.push(...res.eventos);
    estados.push(caso.estado);
  };
  const comandos: Comando[] = [
    { tipo: "conferir-certidao", codigo: CODIGO_DA_CERTIDAO, registro: certidaoDoCarlos("2026-12-02"), por: "bruno", data: "2026-12-02" },
    { tipo: "pedir-documento", documento: "Procuração para representante local no país B", por: "analista", data: "2026-12-03" },
    { tipo: "enviar-documento", documento: "Procuração para representante local no país B", por: "ana", data: "2026-12-04" },
    { tipo: "pedir-documento", documento: "Escritura pública de união estável", por: "analista", data: "2026-12-03" },
    { tipo: "enviar-documento", documento: "Escritura pública de união estável", por: "helena", data: "2026-12-04" },
    { tipo: "biometria", por: "bruno", data: "2026-12-04" },
    { tipo: "confirmar", por: "jorge", data: "2026-12-05" },
    { tipo: "confirmar", por: "marta", data: "2026-12-05" },
    { tipo: "contestar", motivo: "Quero conferir a certidão do meu pai", por: "ana", data: "2026-12-10" },
    { tipo: "decidir-contestacao", contestacao: 1, procedente: false, por: "analista", data: "2026-12-12" },
    { tipo: "encerrar-prazo", data: "2027-01-05" },
    ...["helena", "ana", "bruno", "sofia"].map((por): Comando => ({ tipo: "identificar", por, data: "2027-01-05" })),
  ];
  for (const cmd of comandos) passo(transicionar(caso, cmd));
  for (const pais of ["A", "B"]) {
    passo(emitirParecer(caso, { pais, decisao: "aprova", regras: [{ id: `${pais}-2`, versao: 1 }], justificativa: "Conferido.", por: "analista", data: "2027-01-06" }, regrasDemo));
  }
  passo(
    executarSaida(
      caso,
      { por: "operacoes", data: "2027-01-07", escolhas: [{ herdeiroId: "helena", bemId: "previdencia", tipo: "resgate" }] },
      { familia: familiaRivera, plano: planoRiveraV1, regras: regrasDemo },
    ),
  );
  return { caso, eventos, estados };
}

function cadeiaDa(h = historiaCompleta()): Registro[] {
  return lancamentosDoCaso(h.caso, h.eventos, sha256, SEGREDO).reduce<Registro[]>((c, l) => anexar(c, l, sha256), []);
}

describe("cadeia de auditoria", () => {
  const ancoraDe = (c: Registro[]) => ({ registros: c.length, ultimo: c.at(-1)!.hash });

  it("com a âncora guardada fora, apagar os últimos registros é detectado", () => {
    const cadeia = cadeiaDa();
    expect(verificar(cadeia.slice(0, -2), sha256).ok).toBe(true); // sem âncora, o corte no fim passa
    expect(verificar(cadeia.slice(0, -2), sha256, ancoraDe(cadeia)).ok).toBe(false);
  });

  it("com a âncora, adulterar o último registro e refazer o hash dele é detectado", () => {
    const cadeia = cadeiaDa();
    const n = cadeia.length - 1;
    const refeita = anexar(cadeia.slice(0, n), { ...cadeia[n]!, instante: "2026-11-01" }, sha256);
    expect(verificar(refeita, sha256).ok).toBe(true);
    expect(verificar(refeita, sha256, ancoraDe(cadeia))).toMatchObject({ ok: false, n });
  });

  it("com a âncora, adulterar no meio e refazer todos os hashes até o fim é detectado", () => {
    const cadeia = cadeiaDa();
    const falsos = cadeia.map((r, i) => (i === 5 ? { ...r, instante: "2026-11-01" } : r));
    const refeita = falsos.reduce<Registro[]>((c, l) => anexar(c, l, sha256), []);
    expect(verificar(refeita, sha256).ok).toBe(true);
    expect(verificar(refeita, sha256, ancoraDe(cadeia)).ok).toBe(false);
  });

  it("sem o segredo, o dicionário com os nomes do caso não reverte nenhum pseudônimo", () => {
    const cadeia = cadeiaDa();
    const ids = ["carlos", "helena", "ana", "bruno", "sofia", "marta", "analista", "operacoes"];
    const palpites = new Set(ids.flatMap((id) => [sha256(`pessoa|rivera-1|${id}`), sha256(`pessoa||rivera-1|${id}`)].map((h) => `p-${h.slice(0, 8)}`)));
    for (const r of cadeia) expect(palpites.has(r.ator)).toBe(false);
  });

  it("mudar o conteúdo de um evento guardado, como o valor de uma saída, é detectado ao conferir com a cadeia", () => {
    const h = historiaCompleta();
    const cadeia = cadeiaDa(h);
    expect(conferirEventos(cadeia, h.caso, h.eventos, sha256, SEGREDO)).toEqual({ ok: true });
    const eventos = h.eventos.map((e) =>
      e.tipo === "SaidaExecutada" ? { ...e, saidas: e.saidas.map((s, i) => (i === 0 ? { ...s, liquido: s.liquido + 1000 } : s)) } : e,
    );
    expect(conferirEventos(cadeia, h.caso, eventos, sha256, SEGREDO)).toMatchObject({ ok: false, n: cadeia.length - 1 });
  });

  it("uma cadeia íntegra verifica: o primeiro registro parte da gênese e cada um aponta o hash do anterior", () => {
    const cadeia = cadeiaDa();
    expect(cadeia[0]!.hashAnterior).toBe(GENESE);
    cadeia.slice(1).forEach((r, i) => expect(r.hashAnterior).toBe(cadeia[i]!.hash));
    expect(verificar(cadeia, sha256)).toEqual({ ok: true, registros: cadeia.length, ultimo: cadeia.at(-1)!.hash });
  });

  it("todo evento vira um registro, e todo estado por onde o caso passou aparece na cadeia", () => {
    const h = historiaCompleta();
    const cadeia = cadeiaDa(h);
    expect(cadeia).toHaveLength(h.eventos.length);
    const alcancados = new Set(cadeia.map((r) => r.para));
    for (const e of h.estados) expect(alcancados.has(e)).toBe(true);
    expect(h.estados.at(-1)).toBe("executado");
    expect(cadeia.at(-1)).toMatchObject({ acao: "SaidaExecutada", papel: "operacoes", de: "em-decisao", para: "executado", regras: ["A-7@1"] });
  });

  it("o registro guarda papel, ação, instante, estados e regra; o parecer cita a regra que usou", () => {
    const parecer = cadeiaDa().find((r) => r.acao === "ParecerEmitido")!;
    expect(parecer).toMatchObject({ papel: "analista", instante: "2027-01-06", de: "em-decisao", para: "em-decisao", regras: ["A-2@1"] });
  });

  it("o registro público não tem dado pessoal: nem nome, nem id de pessoa, nem família, nem o motivo escrito", () => {
    const texto = JSON.stringify(cadeiaDa()).toLowerCase();
    for (const proibido of ["carlos", "helena", "ana\"", "bruno", "sofia", "marta", "rivera", "conferir a certidão", "procuração"]) {
      expect(texto).not.toContain(proibido);
    }
  });

  it("a mesma pessoa tem o mesmo pseudônimo no caso inteiro", () => {
    const cadeia = cadeiaDa();
    const doSolicitante = new Set(cadeia.filter((r) => r.papel === "solicitante").map((r) => r.ator));
    expect(doSolicitante.size).toBe(1);
    expect(new Set(cadeia.filter((r) => r.papel === "analista").map((r) => r.ator)).size).toBe(1);
  });

  it("adulterar um campo de um registro quebra a cadeia exatamente nele (invariante 9)", () => {
    const cadeia = cadeiaDa();
    const adulterada = cadeia.map((r, i) => (i === 5 ? { ...r, para: "executado" as const } : r));
    expect(verificar(adulterada, sha256)).toMatchObject({ ok: false, n: 5 });
  });

  it("refazer o hash do registro adulterado não esconde: a quebra aparece no seguinte", () => {
    const cadeia = cadeiaDa();
    const falso = { ...cadeia[5]!, instante: "2026-11-01" };
    const refeito = anexar(cadeia.slice(0, 5), falso, sha256)[5]!;
    const adulterada = [...cadeia.slice(0, 5), refeito, ...cadeia.slice(6)];
    expect(verificar(adulterada, sha256)).toMatchObject({ ok: false, n: 6 });
  });

  it("apagar ou trocar a ordem de registros quebra a cadeia", () => {
    const cadeia = cadeiaDa();
    expect(verificar([...cadeia.slice(0, 3), ...cadeia.slice(4)], sha256).ok).toBe(false);
    expect(verificar([cadeia[1]!, cadeia[0]!, ...cadeia.slice(2)], sha256).ok).toBe(false);
  });
});

const lancamento: fc.Arbitrary<Lancamento> = fc.record({
  caso: fc.constantFrom("c-1a2b3c4d"),
  conteudo: fc.constantFrom("aa11", "bb22"),
  ator: fc.constantFrom("p-0000aaaa", "p-1111bbbb", "sistema"),
  papel: fc.constantFrom("solicitante", "confirmador", "analista", "operacoes", "interessado", "sistema"),
  acao: fc.constantFrom("CasoAberto", "ConfirmacaoRecebida", "ParecerEmitido", "SaidaExecutada"),
  instante: fc.constantFrom("2026-12-02", "2026-12-03", "2027-01-05"),
  de: fc.constantFrom(null, "aberto", "em-decisao"),
  para: fc.constantFrom("aberto", "em-verificacao", "em-decisao", "executado"),
  regras: fc.array(fc.constantFrom("A-2@1", "A-7@1", "B-2@1"), { maxLength: 2 }),
});
const CAMPOS = ["caso", "conteudo", "ator", "papel", "acao", "instante", "de", "para", "regras", "n", "hashAnterior", "hash"] as const;

describe("propriedades da cadeia de auditoria", () => {
  it("qualquer campo adulterado em qualquer registro quebra a cadeia exatamente nele (invariante 9)", () => {
    fc.assert(
      fc.property(
        fc.array(lancamento, { minLength: 1, maxLength: 12 }),
        fc.nat(),
        fc.constantFrom(...CAMPOS),
        fc.string({ minLength: 1, maxLength: 6 }),
        (lancamentos, i, campo, lixo) => {
          const cadeia = lancamentos.reduce<Registro[]>((c, l) => anexar(c, l, sha256), []);
          expect(verificar(cadeia, sha256).ok).toBe(true);
          const alvo = i % cadeia.length;
          const original = cadeia[alvo]![campo];
          const novo = campo === "n" ? (original as number) + 1 : campo === "regras" ? [...(original as string[]), lixo] : `${String(original)}${lixo}`;
          const adulterada = cadeia.map((r, k) => (k === alvo ? ({ ...r, [campo]: novo } as Registro) : r));
          expect(verificar(adulterada, sha256)).toMatchObject({ ok: false, n: alvo });
        },
      ),
      { numRuns: 300 },
    );
  });
});
