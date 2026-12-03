// Propriedades da decisão e da saída (fast-check), sobre a família Rivera (FICTÍCIA) com valores e planos
// gerados. Oráculos independentes: o `ensaiar` chamado pelo teste, a tabela de percentuais lida do JSON e o
// registro de eventos. numRuns: 1000 nas invariantes 4 e 6; 300 nas demais.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CODIGO_DA_CERTIDAO, certidaoDoCarlos, familiaRivera, regrasDemo } from "../../dados";
import paisA from "../../dados/regras/A.json";
import paisB from "../../dados/regras/B.json";
import {
  type Caso,
  type Citacao,
  type EscolhaDeSaida,
  type EventoCaso,
  type Familia,
  type Plano,
  abrirCaso,
  emitirParecer,
  ensaiar,
  executarSaida,
  parecerDasRegras,
  regrasDoPais,
  transicionar,
} from "../index";

const ABERTURA = "2026-12-02";
const DECISAO = "2027-01-05";
const HERDEIROS = ["helena", "ana", "bruno", "sofia"];
const BENS = ["previdencia", "investimentos", "apartamento"];
const PROCURACAO = "Procuração da Ana";

/** Oráculo da penalidade: lido direto do JSON, sem passar pelo motor. */
const PERCENTUAL: Record<string, Record<string, number>> = {};
for (const r of [...paisA.regras, ...paisB.regras]) {
  if (r.efeito.tipo !== "penalidade-de-resgate") continue;
  for (const t of r.efeito.tiposDeBem as string[]) (PERCENTUAL[r.pais] ??= {})[t] = r.efeito.percentual as number;
}
const EXISTENTES = new Set([...paisA.regras, ...paisB.regras].map((r) => `${r.id}@${r.versao}@${r.pais}`));

const plano: fc.Arbitrary<Plano> = fc
  .tuple(fc.integer({ min: 1, max: 97 }), fc.integer({ min: 1, max: 97 }), fc.integer({ min: 1, max: 97 }))
  .map((cortes) => {
    const [a, b, c] = [...cortes].sort((x, y) => x - y) as [number, number, number];
    const partes = [a, Math.max(b - a, 0), Math.max(c - b, 0), 100 - c];
    return {
      versao: 1,
      beneficiarios: HERDEIROS.map((pessoaId, i) => ({ pessoaId, percentual: partes[i]! })).filter((x) => x.percentual > 0),
      tutores: ["bruno", "helena"],
      representantes: [],
      instrucoes: [],
    };
  })
  .filter((p) => p.beneficiarios.reduce((s, b) => s + b.percentual, 0) === 100);

const familia: fc.Arbitrary<Familia> = fc
  .tuple(fc.integer({ min: 1, max: 5_000_000_00 }), fc.integer({ min: 1, max: 5_000_000_00 }), fc.integer({ min: 1, max: 5_000_000_00 }))
  .map((centavos) => ({ ...familiaRivera, bens: familiaRivera.bens.map((b, i) => ({ ...b, valor: centavos[i]! / 100 })) }));

/** Quase sempre resgates possíveis (previdência da Helena, investimentos); às vezes qualquer par, para exercitar a recusa. */
const tipoSaida = fc.constantFrom("portabilidade" as const, "resgate" as const, "resgate" as const);
const escolha: fc.Arbitrary<EscolhaDeSaida> = fc.oneof(
  { weight: 3, arbitrary: fc.record({ herdeiroId: fc.constant("helena"), bemId: fc.constant("previdencia"), tipo: tipoSaida }) },
  { weight: 3, arbitrary: fc.record({ herdeiroId: fc.constantFrom(...HERDEIROS), bemId: fc.constant("investimentos"), tipo: tipoSaida }) },
  { weight: 1, arbitrary: fc.record({ herdeiroId: fc.constantFrom(...HERDEIROS), bemId: fc.constantFrom(...BENS), tipo: tipoSaida }) },
);
const escolhas = fc.array(escolha, { maxLength: 4 });

function emDecisao(f: Familia, p: Plano): Caso {
  const r = abrirCaso({
    id: "caso-p",
    familia: f,
    plano: p,
    regras: regrasDemo,
    data: ABERTURA,
    solicitanteId: "bruno",
    confirmadores: ["marta", "jorge", "paulo"],
    analistaId: "analista",
    executorId: "operacoes",
    canal: "whatsapp",
  });
  if (!r.ok) throw new Error(r.motivo);
  let caso = r.caso;
  for (const cmd of [
    { tipo: "conferir-certidao", codigo: CODIGO_DA_CERTIDAO, registro: certidaoDoCarlos("2026-12-02"), por: "bruno", data: ABERTURA },
    { tipo: "biometria", por: "bruno", data: ABERTURA },
    { tipo: "confirmar", por: "jorge", data: ABERTURA },
    { tipo: "confirmar", por: "marta", data: ABERTURA },
    { tipo: "encerrar-prazo", data: "2027-01-02" },
  ] as const) {
    const t = transicionar(caso, cmd);
    if (!t.ok) throw new Error(t.motivo);
    caso = t.caso;
  }
  // O que as regras pedem (escritura da A-5, procuração da B-3) chega, e cada herdeiro prova quem é.
  for (const pais of caso.jurisdicoes) {
    const d = parecerDasRegras(caso, regrasDemo, pais);
    if (d.decisao !== "pede-documentos") continue;
    const regras = d.regras.map((x) => ({ id: x.id, versao: x.versao }));
    const r = emitirParecer(caso, { pais, decisao: "pede-documentos", regras, documentos: d.documentos, justificativa: "falta", por: "analista", data: DECISAO }, regrasDemo);
    if (!r.ok) throw new Error(r.motivo);
    caso = r.caso;
    for (const documento of d.documentos) {
      const t = transicionar(caso, { tipo: "enviar-documento", documento, por: "bruno", data: DECISAO });
      if (!t.ok) throw new Error(t.motivo);
      caso = t.caso;
    }
  }
  for (const por of caso.herdeiros) {
    const t = transicionar(caso, { tipo: "identificar", por, data: DECISAO });
    if (!t.ok) throw new Error(t.motivo);
    caso = t.caso;
  }
  return caso;
}

function aprovar(caso: Caso): Caso {
  for (const pais of caso.jurisdicoes) {
    const regras = regrasDoPais(caso, regrasDemo, pais).map((x) => ({ id: x.id, versao: x.versao }));
    const r = emitirParecer(caso, { pais, decisao: "aprova", regras, justificativa: "ok", por: "analista", data: DECISAO }, regrasDemo);
    if (!r.ok) throw new Error(r.motivo);
    caso = r.caso;
  }
  return caso;
}

/** Ações em qualquer ordem, com atores e citações às vezes errados, para exercitar as recusas. */
/** Citações quase sempre certas para o país do parecer; às vezes inexistentes, de versão errada ou de outro país. */
const VALIDAS: Record<string, string[]> = { A: ["A-2", "A-6"], B: ["B-2"], C: ["C-1"] };
const citacoesPara = (pais: string): fc.Arbitrary<Citacao[]> =>
  fc.oneof(
    { weight: 5, arbitrary: fc.array(fc.record({ id: fc.constantFrom(...VALIDAS[pais]!), versao: fc.constant(1) }), { minLength: 1, maxLength: 2 }) },
    {
      weight: 1,
      arbitrary: fc.array(fc.record({ id: fc.constantFrom("A-1", "A-7", "A-99", "B-2", "C-1"), versao: fc.constantFrom(1, 2) }), { maxLength: 2 }),
    },
  );
type Acao =
  | { tipo: "parecer"; pais: string; decisao: "aprova" | "nega" | "pede-documentos"; regras: Citacao[]; por: string }
  | { tipo: "executar"; por: string; escolhas: EscolhaDeSaida[] }
  | { tipo: "documento" }
  | { tipo: "revogar"; por: string };
const acao: fc.Arbitrary<Acao> = fc.oneof(
  {
    weight: 6,
    arbitrary: fc.constantFrom("A", "A", "B", "B", "C").chain((pais) =>
      fc.record({
        tipo: fc.constant("parecer" as const),
        pais: fc.constant(pais),
        decisao: fc.oneof(
          { weight: 8, arbitrary: fc.constant("aprova" as const) },
          { weight: 2, arbitrary: fc.constant("pede-documentos" as const) },
          { weight: 1, arbitrary: fc.constant("nega" as const) },
        ),
        regras: citacoesPara(pais),
        por: fc.constantFrom("analista", "analista", "analista", "analista", "bruno", "operacoes"),
      }),
    ),
  },
  { weight: 3, arbitrary: fc.record({ tipo: fc.constant("executar" as const), por: fc.constantFrom("operacoes", "operacoes", "analista"), escolhas: fc.oneof(fc.constant<EscolhaDeSaida[]>([]), escolhas) }) },
  { weight: 1, arbitrary: fc.constant({ tipo: "documento" as const }) },
  { weight: 1, arbitrary: fc.record({ tipo: fc.constant("revogar" as const), por: fc.constantFrom("carlos", "ana", "ana", "bruno") }) },
);

function rodar(f: Familia, p: Plano, acoes: Acao[]) {
  let caso = emDecisao(f, p);
  const eventos: EventoCaso[] = [];
  for (const a of acoes) {
    const r =
      a.tipo === "parecer"
        ? emitirParecer(caso, { ...a, justificativa: "conferido", documentos: [PROCURACAO], data: DECISAO }, regrasDemo)
        : a.tipo === "executar"
          ? executarSaida(caso, { por: a.por, data: DECISAO, escolhas: a.escolhas }, { familia: f, plano: p, regras: regrasDemo })
          : a.tipo === "documento"
            ? transicionar(caso, { tipo: "enviar-documento", documento: PROCURACAO, por: "ana", data: DECISAO })
            : transicionar(caso, { tipo: "revogar", motivo: "vivo", por: a.por, data: DECISAO });
    if (!r.ok) continue;
    caso = r.caso;
    eventos.push(...r.eventos);
  }
  return { caso, eventos };
}

describe("propriedades da decisão e da saída", () => {
  it("ensaio = execução: a distribuição executada é a do ensaio feito na abertura, mesmo com regra nova vigente depois do óbito (invariante 6)", () => {
    // Uma versão 2 da A-2 (inventário mais caro e mais lento) passa a valer entre o óbito e a execução.
    const a2 = regrasDemo.find((r) => r.id === "A-2")!;
    if (a2.efeito.tipo !== "prazo-de-recebimento") throw new Error("A-2 mudou de efeito");
    const a2v2 = { ...a2, versao: 2, vigenteDesde: "2026-12-20", efeito: { ...a2.efeito, prazoMeses: { min: 9, max: 18 }, custoPercentual: { min: 8, max: 14 } } };
    const regrasNaExecucao = [...regrasDemo, a2v2];
    let executados = 0;
    fc.assert(
      fc.property(familia, plano, escolhas, (f, p, e) => {
        // O oráculo é o ensaio que o assessor viu na abertura, antes de a versão 2 existir.
        const naAbertura = ensaiar(f, p, regrasDemo, ABERTURA);
        const r = executarSaida(aprovar(emDecisao(f, p)), { por: "operacoes", data: DECISAO, escolhas: e }, { familia: f, plano: p, regras: regrasNaExecucao });
        if (!r.ok) return; // escolha impossível (resgate de imóvel, parcela que não existe): recusada inteira
        executados++;
        expect(r.caso.execucao!.distribuicao).toEqual(naAbertura);
        // A versão nova mudaria o resultado se a execução usasse a data de hoje: a propriedade tem dente.
        expect(ensaiar(f, p, regrasNaExecucao, DECISAO)).not.toEqual(naAbertura);
      }),
      { numRuns: 1000 },
    );
    expect(executados).toBeGreaterThan(200); // a propriedade não é vazia
  });

  it("a soma das saídas é a posição: por bem, as posições somam o valor do bem, e penalidade + líquido = posição, em centavos exatos, com o percentual da regra do país do bem", () => {
    let resgates = 0;
    fc.assert(
      fc.property(familia, plano, escolhas, (f, p, e) => {
        const r = executarSaida(aprovar(emDecisao(f, p)), { por: "operacoes", data: DECISAO, escolhas: e }, { familia: f, plano: p, regras: regrasDemo });
        const ensaio = ensaiar(f, p, regrasDemo, ABERTURA);
        const parcelas = ensaio.recebimentos.flatMap((x) => x.parcelas.map((q) => ({ herdeiroId: x.herdeiroId, ...q })));
        if (!r.ok) {
          // Só se recusa o que a regra não permite: resgate sem regra de penalidade ou parcela inexistente.
          const impossivel = e.some((x) => {
            const q = parcelas.find((y) => y.herdeiroId === x.herdeiroId && y.bemId === x.bemId);
            const tipo = f.bens.find((b) => b.id === x.bemId)!.tipo;
            return !q || (x.tipo === "resgate" && PERCENTUAL[q.pais]?.[tipo] === undefined);
          });
          expect(impossivel).toBe(true);
          return;
        }
        const saidas = r.caso.execucao!.saidas;
        resgates += saidas.filter((s) => s.tipo === "resgate").length;
        expect(saidas).toHaveLength(parcelas.length);
        const c = (v: number) => Math.round(v * 100);
        for (const s of saidas) {
          expect(c(s.penalidade) + c(s.liquido)).toBe(c(s.posicao));
          const tipo = f.bens.find((b) => b.id === s.bemId)!.tipo;
          const pct = s.tipo === "resgate" ? PERCENTUAL[s.pais]![tipo]! : 0;
          expect(c(s.penalidade)).toBe(Math.round((c(s.posicao) * pct) / 100));
          expect(s.penalidade).toBeGreaterThanOrEqual(0);
        }
        // A posição de cada bem, somada entre os herdeiros, é o valor do bem, centavo por centavo.
        for (const bem of f.bens) {
          expect(saidas.filter((x) => x.bemId === bem.id).reduce((t, x) => t + c(x.posicao), 0)).toBe(c(bem.valor));
        }
      }),
      { numRuns: 300 },
    );
    expect(resgates).toBeGreaterThan(50);
  });

  it("no máximo uma execução por caso, com pareceres, documentos, revogações e execuções em qualquer ordem (invariante 4)", () => {
    let executados = 0;
    fc.assert(
      fc.property(familia, plano, fc.array(acao, { minLength: 12, maxLength: 30 }), (f, p, acoes) => {
        const { caso, eventos } = rodar(f, p, acoes);
        const execucoes = eventos.filter((e) => e.tipo === "SaidaExecutada").length;
        expect(execucoes).toBeLessThanOrEqual(1);
        expect(execucoes === 1).toBe(caso.estado === "executado");
        if (caso.estado === "executado") {
          executados++;
          // Executou só depois de um parecer que aprova em cada jurisdição.
          for (const pais of caso.jurisdicoes) expect(caso.pareceres.filter((x) => x.pais === pais).at(-1)?.decisao).toBe("aprova");
        }
      }),
      { numRuns: 1000 },
    );
    expect(executados).toBeGreaterThan(50);
  });

  it("todo parecer emitido cita só regras que existem, do próprio país, na versão vigente e aplicadas pelo caso (invariante 7)", () => {
    fc.assert(
      fc.property(familia, plano, fc.array(acao, { minLength: 12, maxLength: 30 }), (f, p, acoes) => {
        const { eventos } = rodar(f, p, acoes);
        // Oráculo de pertinência: o que o ensaio da abertura citou, mais a verificação do óbito (A-6).
        const ensaio = ensaiar(f, p, regrasDemo, ABERTURA);
        const aplicadas = new Set(["A-6@1", ...[...ensaio.recebimentos.flatMap((r) => r.regras), ...ensaio.alertas.map((a) => a.regra)].map((c) => `${c.id}@${c.versao}`)]);
        for (const e of eventos) {
          if (e.tipo !== "ParecerEmitido") continue;
          expect(e.regras.length).toBeGreaterThan(0);
          for (const c of e.regras) {
            expect(EXISTENTES.has(`${c.id}@${c.versao}@${e.pais}`)).toBe(true);
            expect(aplicadas.has(`${c.id}@${c.versao}`)).toBe(true);
          }
        }
      }),
      { numRuns: 300 },
    );
  });
});
