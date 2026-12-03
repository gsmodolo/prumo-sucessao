// A prova técnica do cartório, com famílias, planos e regras gerados (FICTÍCIOS), e comandos de várias
// pessoas intercalados em qualquer ordem. numRuns: 1000 (CASOS_NO_CI) em cada uma das invariantes 4, 6 e 13.
// Os oráculos (verificar.ts) leem as regras direto do JSON e as condições só do registro de eventos.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { regrasDemo } from "../dados";
import { type EventoCaso, ensaiar } from "../dominio";
import { regraNovaArb } from "./geradores";
import { CASOS_NO_CI, type Rodada, cenarioArb, rodar, rodarProvas, verificar } from "./index";

describe("provas do cartório com famílias geradas", () => {
  it("ensaio = execução: a distribuição executada é a do ensaio na data do óbito, feito antes de o caso existir, mesmo com regra nova vigente na execução (invariante 6)", () => {
    let executados = 0;
    let regraNovaMudaria = 0;
    fc.assert(
      fc.property(cenarioArb, (c) => {
        const r = rodar(c);
        expect(verificar(r)["6"]).toEqual([]);
        if (r.caso?.execucao) executados++;
        if (r.regraNovaMudaria) regraNovaMudaria++;
      }),
      { numRuns: CASOS_NO_CI },
    );
    // A propriedade não é vazia: muitos casos executam, e em dezenas a regra nova mudaria o dinheiro (quem recebe quanto ou a penalidade).
    expect(executados).toBeGreaterThan(CASOS_NO_CI * 0.3);
    expect(regraNovaMudaria).toBeGreaterThan(CASOS_NO_CI * 0.05);
  });

  it("no máximo uma execução por caso, com dois pedidos de execução e comandos de todos os papéis em qualquer ordem no registro do caso (invariante 4)", () => {
    let disputados = 0;
    fc.assert(
      fc.property(cenarioArb, (c) => {
        const r = rodar(c);
        expect(verificar(r)["4"]).toEqual([]);
        if (r.caso?.estado === "executado" && r.pedidosDeExecucao >= 2) disputados++;
      }),
      { numRuns: CASOS_NO_CI },
    );
    expect(disputados).toBeGreaterThan(CASOS_NO_CI * 0.3);
  });

  it("nenhuma transferência fora das regras: quando, para quem, quanto e com que penalidade (invariante 13)", () => {
    let saidas = 0;
    let resgates = 0;
    fc.assert(
      fc.property(cenarioArb, (c) => {
        const r = rodar(c);
        expect(verificar(r)["13"]).toEqual([]);
        saidas += r.caso?.execucao?.saidas.length ?? 0;
        resgates += r.caso?.execucao?.saidas.filter((s) => s.tipo === "resgate").length ?? 0;
      }),
      { numRuns: CASOS_NO_CI },
    );
    expect(saidas).toBeGreaterThan(CASOS_NO_CI);
    expect(resgates).toBeGreaterThan(CASOS_NO_CI * 0.1);
  });

  it("a rodada da demo, com a mesma semente, gera os mesmos casos e não acha falha", async () => {
    const avancos: number[] = [];
    const a = await rodarProvas(200, 7, (x) => avancos.push(x.casos));
    const b = await rodarProvas(200, 7, () => {});
    expect(avancos).toEqual([50, 100, 150, 200]);
    expect(a.falhas).toEqual({ "4": 0, "6": 0, "13": 0 });
    expect({ ...a, exemplo: null }).toEqual({ ...b, exemplo: null });
    expect(a.exemplo?.caso?.estado).toBe("executado");
  });
});

/** Um caso gerado que executou com resgate, para adulterar nos testes de dente. */
function casoExecutado(): Rodada {
  for (const c of fc.sample(cenarioArb, { numRuns: 500, seed: 2026 })) {
    const r = rodar(c);
    const s = r.caso?.execucao?.saidas ?? [];
    if (s.some((x) => x.tipo === "resgate") && new Set(s.map((x) => x.herdeiroId)).size >= 2) return r;
  }
  throw new Error("nenhum caso executado com resgate e dois herdeiros");
}

/** Troca o evento da execução por outro, como faria um motor com defeito. */
function adulterar(r: Rodada, mudar: (e: Extract<EventoCaso, { tipo: "SaidaExecutada" }>) => EventoCaso[]): Rodada {
  const eventos = r.eventos.flatMap((e) => (e.tipo === "SaidaExecutada" ? mudar(e) : [e]));
  return { ...r, eventos };
}

describe("os oráculos têm dente: um motor com defeito seria pego", () => {
  const r = casoExecutado();

  it("o caso de partida passa nas três", () => {
    expect(verificar(r)).toEqual({ "4": [], "6": [], "13": [] });
  });

  it("transferência para quem não está no plano nem na regra (13)", () => {
    const x = adulterar(r, (e) => [{ ...e, saidas: [...e.saidas, { ...e.saidas[0]!, herdeiroId: "c1", posicao: 0, penalidade: 0, liquido: 0 }] }]);
    expect(verificar(x)["13"].join()).toMatch(/c1 recebe .* sem regra nem plano/);
  });

  it("um centavo de um herdeiro para outro (13)", () => {
    const x = adulterar(r, (e) => {
      const s = e.saidas.map((y) => ({ ...y }));
      const a = s[0]!;
      const b = s.find((y) => y.bemId === a.bemId && y.herdeiroId !== a.herdeiroId) ?? s[1]!;
      for (const [y, d] of [[a, 0.01], [b, -0.01]] as const) {
        y.posicao = Math.round((y.posicao + d) * 100) / 100;
        y.liquido = Math.round((y.liquido + d) * 100) / 100;
      }
      return [{ ...e, saidas: s }];
    });
    expect(verificar(x)["13"].length).toBeGreaterThan(0);
  });

  it("penalidade de resgate fora do percentual da regra (13)", () => {
    const x = adulterar(r, (e) => [
      { ...e, saidas: e.saidas.map((s) => (s.tipo === "resgate" ? { ...s, penalidade: s.penalidade + 1, liquido: s.liquido - 1 } : s)) },
    ]);
    expect(verificar(x)["13"].join()).toMatch(/fora dos \d+% da regra/);
  });

  it("execução antes do fim do prazo de contestação (13)", () => {
    const x = { ...r, eventos: r.eventos.filter((e) => e.tipo !== "PrazoEncerrado") };
    expect(verificar(x)["13"]).toContain("executou antes do fim do prazo de contestação");
  });

  it("pagamento a quem não provou quem é (13)", () => {
    const x = { ...r, eventos: r.eventos.filter((e) => e.tipo !== "HerdeiroIdentificado") };
    expect(verificar(x)["13"].join()).toMatch(/recebeu sem provar quem é/);
  });

  it("aprovação sem o documento que a regra exige (13)", () => {
    const x = { ...r, eventos: r.eventos.filter((e) => e.tipo !== "DocumentoRecebido") };
    expect(verificar(x)["13"].join()).toMatch(/que a regra [AB]-\d exige/);
  });

  it("duas execuções no mesmo caso (4)", () => {
    const x = adulterar(r, (e) => [e, e]);
    expect(verificar(x)["4"]).toContain("2 execuções no mesmo caso");
  });

  it("execução recalculada pela data de hoje, com a regra nova (6)", () => {
    const nova = fc.sample(regraNovaArb.filter((g) => g.id === "A-1" || g.id === "B-1"), { numRuns: 1, seed: 1 })[0]!;
    const hoje = ensaiar(r.cenario.familia, r.cenario.plano, [...regrasDemo, { ...nova, vigenteDesde: "2026-12-03" }], "2027-06-01");
    const x: Rodada = { ...r, caso: { ...r.caso!, execucao: { ...r.caso!.execucao!, distribuicao: hoje } } };
    expect(verificar(x)["6"]).toContain("a distribuição executada difere do ensaio da abertura");
  });
});
