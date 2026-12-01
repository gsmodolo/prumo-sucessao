// Como a tela escreve o que o motor calculou. Nenhuma regra aqui: só texto a partir do ensaio.
import { describe, expect, it } from "vitest";
import { ensaiar } from "../dominio";
import { familiaRivera, planoRiveraV1, regrasDemo } from "../dados";
import { agruparPorPrazo, comparar, faixaDeMeses, faixaDeReais, juntar, reais, veredito } from "./formato";

describe("faixas, nunca número exato", () => {
  it("o prazo sai como intervalo de meses", () => {
    expect(faixaDeMeses({ min: 9, max: 18 })).toBe("9 a 18 meses");
    expect(faixaDeMeses({ min: 1, max: 2 })).toBe("1 a 2 meses");
  });

  it("um prazo de ponta igual vira aproximação, não promessa", () => {
    expect(faixaDeMeses({ min: 6, max: 6 })).toBe("cerca de 6 meses");
    expect(faixaDeMeses({ min: 1, max: 1 })).toBe("cerca de 1 mês");
  });

  it("o custo arredonda para fora: o mínimo para baixo e o máximo para cima", () => {
    expect(faixaDeReais({ min: 47_250, max: 78_750 })).toBe("R$ 47 mil a R$ 79 mil");
    expect(faixaDeReais({ min: 75_600, max: 140_400 })).toBe("R$ 75 mil a R$ 141 mil");
  });

  it("custo que começa em zero vira teto, e custo nulo é dito com todas as letras", () => {
    expect(faixaDeReais({ min: 0, max: 6_000 })).toBe("até R$ 6 mil");
    expect(faixaDeReais({ min: 0, max: 0 })).toBe("sem custo");
  });

  it("valores grandes aparecem em mil e em milhão", () => {
    expect(reais(525_000)).toBe("R$ 525 mil");
    expect(reais(1_440_000)).toBe("R$ 1,44 milhão");
    expect(reais(2_700_000)).toBe("R$ 2,7 milhões");
    expect(reais(800)).toBe("R$ 800");
  });

  it("perto de um milhão, o arredondamento sobe de unidade em vez de escrever mil mil", () => {
    expect(reais(999_600)).toBe("R$ 1 milhão");
    expect(reais(999_001, Math.ceil)).toBe("R$ 1 milhão");
    expect(reais(999_400)).toBe("R$ 999 mil");
    expect(reais(999.6)).toBe("R$ 1 mil");
  });
});

describe("linha do tempo de um herdeiro", () => {
  const e = ensaiar(familiaRivera, planoRiveraV1, regrasDemo, "2026-11-30");
  const de = (id: string) => e.recebimentos.find((r) => r.herdeiroId === id)!;

  it("a Helena tem dois momentos: a previdência em 1 a 2 meses e o inventário em 18 a 36", () => {
    const grupos = agruparPorPrazo(de("helena").parcelas);
    expect(grupos.map((g) => [g.prazoMeses, g.descricoes, g.valor])).toEqual([
      [{ min: 1, max: 2 }, ["Previdência privada"], 600_000],
      [{ min: 18, max: 36 }, ["Carteira de investimentos", "Apartamento da família"], 840_000],
    ]);
  });

  it("o Bruno recebe tudo num só momento", () => {
    expect(agruparPorPrazo(de("bruno").parcelas)).toHaveLength(1);
  });
});

describe("a resposta em uma frase", () => {
  const data = "2026-11-30";
  const comPlano = ensaiar(familiaRivera, planoRiveraV1, regrasDemo, data);
  const semPlano = ensaiar(familiaRivera, null, regrasDemo, data);

  it("junta nomes como se fala: vírgula e 'e' no último", () => {
    expect(juntar(["Ana"])).toBe("Ana");
    expect(juntar(["Helena", "Ana"])).toBe("Helena e Ana");
    expect(juntar(["Helena", "Ana", "Sofia"])).toBe("Helena, Ana e Sofia");
  });

  it("com o plano, diz quanto chega, a quantas pessoas, em quanto tempo e a que custo", () => {
    expect(veredito(comPlano, familiaRivera).resumo).toBe(
      "Se Carlos faltasse hoje, R$ 2,7 milhões chegariam a 4 pessoas em até 36 meses, com custo de R$ 166 mil a R$ 293 mil.",
    );
  });

  it("nomeia quem atrasa e quem fica em risco, sem recomendar nada", () => {
    const { atencao } = veredito(comPlano, familiaRivera);
    expect(atencao).toBe("Helena e Ana recebem com atraso. Sofia fica em risco.");
    expect(atencao).not.toMatch(/recomend|deveria/i);
  });

  it("sem plano, diz também quem fica de fora", () => {
    const v = veredito(semPlano, familiaRivera);
    expect(v.resumo).toContain("a 3 pessoas");
    expect(v.atencao).toBe("Helena e Ana recebem com atraso. Sofia não recebe neste cenário.");
  });
});

describe("a diferença entre os cenários, que é o valor do plano", () => {
  const data = "2026-11-30";
  const comPlano = ensaiar(familiaRivera, planoRiveraV1, regrasDemo, data);
  const semPlano = ensaiar(familiaRivera, null, regrasDemo, data);

  it("vendo o plano, diz o que mudaria sem ele", () => {
    expect(comparar(comPlano, semPlano, familiaRivera)).toBe(
      "Sem o plano, a família pagaria de R$ 6 mil a R$ 13 mil a mais, o último a receber esperaria o mesmo tempo e Sofia ficaria de fora.",
    );
  });

  it("vendo a partilha padrão, diz o que o plano atual muda", () => {
    expect(comparar(semPlano, comPlano, familiaRivera)).toBe(
      "Com o plano atual, a família pagaria de R$ 6 mil a R$ 13 mil a menos, o último a receber esperaria o mesmo tempo e Sofia passaria a receber.",
    );
  });

  it("os números da frase de resposta são marcados para leitura rápida", () => {
    expect(veredito(comPlano, familiaRivera).dados).toEqual(["R$ 2,7 milhões", "4 pessoas", "36 meses", "R$ 166 mil a R$ 293 mil"]);
  });
});
