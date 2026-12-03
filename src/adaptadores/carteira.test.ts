// Toda família da carteira abre e tem o plano corrigível. A correção feita na ficha sobrevive ao recarregar e
// muda o estado da família na carteira; a correção adulterada não entra; o "Reiniciar demo" volta ao plano de partida.
// A Ibiapina é a segunda família da demo em outro país (titular no país B), como pede o D-6. Tudo FICTÍCIO.
import { describe, expect, it } from "vitest";
import { regrasDemo } from "../dados";
import { outrasFamiliasDaCarteira } from "../dados/carteira";
import { avaliarCarteira, ensaiar, versionar } from "../dominio";
import { CHAVE_CARTEIRA, entradasCorrigidas, guardarHistoricoDaCarteira, historicoDaCarteira } from "./carteira";
import { reiniciarDemo } from "./reiniciar";

const HOJE = "2026-12-02";

function guarda(inicial: Record<string, string> = {}) {
  const m = new Map(Object.entries(inicial));
  return {
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    chaves: () => [...m.keys()],
  };
}

const familia = (id: string) => outrasFamiliasDaCarteira.find((e) => e.familia.id === id)!;
const estado = (entradas: typeof outrasFamiliasDaCarteira, id: string) =>
  avaliarCarteira(entradas, regrasDemo, HOJE).linhas.find((l) => l.familiaId === id)!.estado;

/** O Gustavo Leme mora no país B sem representante local: a correção nomeia um. */
function corrigirLeme(g: ReturnType<typeof guarda>) {
  const h = historicoDaCarteira(familia("leme"), g)!;
  const r = versionar(h, [{ tipo: "representante", herdeiroId: "f1", pais: "B", nome: "Teodoro Lago" }], HOJE);
  if (!r.ok) throw new Error(r.motivos.join("; "));
  guardarHistoricoDaCarteira("leme", r.historico, g);
  return r.historico;
}

describe("famílias de partida da carteira", () => {
  it("toda família de partida tem plano válido: a versão 1 do histórico é o plano da carteira", () => {
    for (const e of outrasFamiliasDaCarteira) {
      const h = historicoDaCarteira(e, guarda());
      expect(h, e.familia.nome).not.toBeNull();
      expect(h).toHaveLength(1);
      expect(h![0]!.plano.beneficiarios).toEqual(e.plano!.beneficiarios);
    }
  });

  it("sem correção guardada, a carteira fica como a de partida", () => {
    expect(entradasCorrigidas(outrasFamiliasDaCarteira, guarda())).toEqual(outrasFamiliasDaCarteira);
  });

  it("a correção feita na ficha sobrevive ao recarregar e tira a família da pendência grave", () => {
    const g = guarda();
    expect(estado(outrasFamiliasDaCarteira, "leme")).toBe("quebrado");
    corrigirLeme(g);

    const relido = historicoDaCarteira(familia("leme"), g)!;
    expect(relido.map((v) => v.versao)).toEqual([1, 2]);
    expect(relido[1]!.plano.representantes).toEqual([{ herdeiroId: "f1", pais: "B", nome: "Teodoro Lago" }]);

    const corrigidas = entradasCorrigidas(outrasFamiliasDaCarteira, g);
    expect(estado(corrigidas, "leme")).toBe("ok-ate-ultimo-evento");
    expect(corrigidas.find((e) => e.familia.id === "leme")!.planoDesde).toBe(HOJE);
    // As outras não mudam.
    expect(corrigidas.filter((e) => e.familia.id !== "leme")).toEqual(outrasFamiliasDaCarteira.filter((e) => e.familia.id !== "leme"));
  });

  it("voltar à versão 1 apaga a correção guardada", () => {
    const g = guarda();
    const h = corrigirLeme(g);
    guardarHistoricoDaCarteira("leme", h.slice(0, 1), g);
    expect(g.getItem(CHAVE_CARTEIRA)).toBeNull();
  });

  it("correção adulterada no navegador não entra: o plano fica na última versão que o motor aceita", () => {
    const g = guarda({
      [CHAVE_CARTEIRA]: JSON.stringify({
        leme: [
          { data: HOJE, mudancas: [{ tipo: "representante", herdeiroId: "f1", pais: "B", nome: "Teodoro Lago" }] },
          { data: HOJE, mudancas: [{ tipo: "percentuais", beneficiarios: [{ pessoaId: "c", percentual: 90 }] }] },
        ],
        cardoso: "lixo",
      }),
    });
    expect(historicoDaCarteira(familia("leme"), g)!.map((v) => v.versao)).toEqual([1, 2]);
    expect(historicoDaCarteira(familia("cardoso"), g)).toHaveLength(1);
    expect(historicoDaCarteira(familia("cardoso"), guarda({ [CHAVE_CARTEIRA]: "[1,2]" }))).toHaveLength(1);
  });

  it("o \"Reiniciar demo\" apaga as correções e a carteira volta à de partida", () => {
    const g = guarda();
    corrigirLeme(g);
    reiniciarDemo(g);
    expect(g.chaves()).toEqual([]);
    expect(entradasCorrigidas(outrasFamiliasDaCarteira, g)).toEqual(outrasFamiliasDaCarteira);
  });
});

describe("Ibiapina: a segunda família em outro país (D-6)", () => {
  const ibiapina = familia("ibiapina");

  it("o titular mora no país B e a filha Alice, no país A", () => {
    expect(ibiapina.familia.titular.residencia).toBe("B");
    expect(ibiapina.familia.pessoas.find((p) => p.id === "f2")!.residencia).toBe("A");
  });

  it("sem plano, vale a partilha do país B, e quem mora em B não recebe os investimentos do país A sem representante (B-3)", () => {
    const e = ensaiar(ibiapina.familia, null, regrasDemo, HOJE);
    const conjuge = e.recebimentos.find((r) => r.herdeiroId === "c")!;
    expect(conjuge.regras.map((r) => r.id)).toEqual(expect.arrayContaining(["B-1", "B-3"]));
    expect(conjuge.documentosFaltando).toContain("Procuração para representante local no país B");
  });

  it("com o plano, que já nomeia os representantes, a família fica sem pendência", () => {
    expect(estado(outrasFamiliasDaCarteira, "ibiapina")).toBe("ok-ate-ultimo-evento");
    const e = ensaiar(ibiapina.familia, ibiapina.plano, regrasDemo, HOJE);
    expect(e.recebimentos.flatMap((r) => r.documentosFaltando)).not.toContain("Procuração para representante local no país B");
  });
});
