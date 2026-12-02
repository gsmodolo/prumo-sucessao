// A carteira na história da demo: a família Rivera (FICTÍCIA) passa por "pode estar velho" (há uma anotação
// de reunião que ninguém leu), "quebrado" (confirmada a mudança da Ana, o ensaio acusa problemas graves) e
// "ok até o último evento" (com a versão 2 do plano). Os estados esperados vêm da spec, não do código.
import { describe, expect, it } from "vitest";
import { correcaoRivera, dataPlanoRiveraV1, familiaRivera, familiaRiveraCadastrada, planoRiveraV1, regrasDemo } from "../../dados";
import { outrasFamiliasDaCarteira } from "../../dados/carteira";
import { type Familia, type Plano, iniciarHistorico, versionar } from "../index";
import { avaliarCarteira, avaliarFamilia } from "./index";

const HOJE = "2026-12-01";

/** A versão 2 da história: a correção também muda os fatos (a união ganha escritura). */
function versao2(): { familia: Familia; plano: Plano } {
  const inicio = iniciarHistorico(familiaRivera, planoRiveraV1, dataPlanoRiveraV1);
  if (!inicio.ok) throw new Error("plano v1 inválido");
  const r = versionar(inicio.historico, correcaoRivera, HOJE);
  if (!r.ok) throw new Error(r.motivos.join("; "));
  const { familia, plano } = r.historico.at(-1)!;
  return { familia, plano };
}

describe("estado do plano na carteira (família Rivera)", () => {
  it("com uma anotação de reunião ainda não lida, o plano pode estar velho", () => {
    const linha = avaliarFamilia(
      { familia: familiaRiveraCadastrada, plano: planoRiveraV1, planoDesde: dataPlanoRiveraV1, ultimoEvento: null, sinaisPendentes: 1 },
      regrasDemo,
      HOJE,
    );
    expect(linha.estado).toBe("pode-estar-velho");
    expect(linha.motivo).toBe("1 mudança por conferir. Já há 1 pendência grave.");
  });

  it("confirmada a mudança da Ana, o ensaio acusa problemas graves e o plano fica quebrado", () => {
    const linha = avaliarFamilia(
      { familia: familiaRivera, plano: planoRiveraV1, planoDesde: dataPlanoRiveraV1, ultimoEvento: HOJE, sinaisPendentes: 0 },
      regrasDemo,
      HOJE,
    );
    expect(linha.estado).toBe("quebrado");
    expect(linha.motivo).toBe("A união de Helena com Carlos não tem escritura, e mais 1 pendência grave.");
  });

  it("com a versão 2 do plano, fica ok até o último evento confirmado", () => {
    const linha = avaliarFamilia(
      { ...versao2(), planoDesde: HOJE, ultimoEvento: HOJE, sinaisPendentes: 0 },
      regrasDemo,
      HOJE,
    );
    expect(linha.estado).toBe("ok-ate-ultimo-evento");
    expect(linha.ultimoEvento).toBe(HOJE);
    expect(linha.motivo).toBe("Nenhuma pendência.");
  });
});

describe("resumo da carteira", () => {
  it("conta quantas famílias pedem atenção entre todas", () => {
    const velha = { familia: familiaRiveraCadastrada, plano: planoRiveraV1, planoDesde: dataPlanoRiveraV1, ultimoEvento: null, sinaisPendentes: 2 };
    const ok = { ...versao2(), planoDesde: HOJE, ultimoEvento: HOJE, sinaisPendentes: 0 };
    const c = avaliarCarteira([velha, ok, ok], regrasDemo, HOJE);
    expect(c.total).toBe(3);
    expect(c.contagem).toEqual({ "sem-plano": 0, "pode-estar-velho": 1, quebrado: 0, "ok-ate-ultimo-evento": 2 });
    expect(c.resumo).toBe("1 de 3 famílias pede atenção.");
  });
});

describe("família recém-cadastrada, sem plano (fatia 12)", () => {
  const nova = { familia: familiaRiveraCadastrada, plano: null, planoDesde: null, ultimoEvento: null, sinaisPendentes: 0, cadastradaEm: HOJE };

  it("aparece como sem plano, com a regra do país do titular e a data do cadastro; nunca como plano em dia", () => {
    const linha = avaliarFamilia(nova, regrasDemo, HOJE);
    expect(linha.estado).toBe("sem-plano");
    expect(linha.motivo).toBe("Sem plano. Vale a regra do país A. Já há 1 pendência grave.");
    expect(linha.planoVersao).toBeNull();
    expect(linha.planoDesde).toBeNull();
    expect(linha.cadastradaEm).toBe(HOJE);
    expect(linha.motivo).not.toMatch(/em dia/);
  });

  it("sem pendência grave, o motivo diz só a regra que vale", () => {
    const { familia } = outrasFamiliasDaCarteira[0]!; // Albuquerque: casal com escritura, filhos adultos no país A
    const linha = avaliarFamilia({ ...nova, familia }, regrasDemo, HOJE);
    expect(linha.motivo).toBe("Sem plano. Vale a regra do país A.");
  });

  it("com mudança por conferir, o que manda é a mudança", () => {
    expect(avaliarFamilia({ ...nova, sinaisPendentes: 1 }, regrasDemo, HOJE).estado).toBe("pode-estar-velho");
  });

  it("família sem plano pede atenção no resumo", () => {
    const ok = { ...versao2(), planoDesde: HOJE, ultimoEvento: HOJE, sinaisPendentes: 0 };
    const c = avaliarCarteira([nova, ok], regrasDemo, HOJE);
    expect(c.contagem).toEqual({ "sem-plano": 1, "pode-estar-velho": 0, quebrado: 0, "ok-ate-ultimo-evento": 1 });
    expect(c.resumo).toBe("1 de 2 famílias pede atenção.");
  });
});
