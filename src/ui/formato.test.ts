// Como a tela escreve o que o motor calculou. Nenhuma regra aqui: só texto a partir do ensaio.
import { describe, expect, it } from "vitest";
import { ensaiar } from "../dominio";
import { familiaRivera, planoRiveraV1, regrasDemo } from "../dados";
import { agruparPorPrazo, comparar, lugarDosRotulos, prazoDaUltimaParte, inicioDoPrazoFinal, aindaRecebeDepoisDaSeparacao, idadePorExtenso, rotuloDoPrumo,
  faixaDeMeses, faixaDeReais, juntar, prazoPorExtenso, reais, veredito, vinculoPorExtenso } from "./formato";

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

  it("a partir de 10 milhões, uma casa decimal basta", () => {
    expect(reais(126_780_000)).toBe("R$ 126,8 milhões");
    expect(reais(12_000_000)).toBe("R$ 12 milhões");
  });

  it("perto de um milhão, o arredondamento sobe de unidade em vez de escrever mil mil", () => {
    expect(reais(999_600)).toBe("R$ 1 milhão");
    expect(reais(999_001, Math.ceil)).toBe("R$ 1 milhão");
    expect(reais(999_400)).toBe("R$ 999 mil");
    expect(reais(999.6)).toBe("R$ 1 mil");
  });
});

describe("prazo dito como se fala", () => {
  it("ano inteiro vira ano; o resto fica em meses", () => {
    expect(prazoPorExtenso(36)).toBe("3 anos");
    expect(prazoPorExtenso(12)).toBe("1 ano");
    expect(prazoPorExtenso(18)).toBe("18 meses");
    expect(prazoPorExtenso(8)).toBe("8 meses");
    expect(prazoPorExtenso(1)).toBe("1 mês");
  });
});

describe("o vínculo como o assessor diria", () => {
  const nomeDe = (id: string) => ({ bruno: "Bruno Rivera" })[id] ?? id;

  it("com o gênero no cadastro, usa a palavra certa e o primeiro nome de quem é o pai ou a mãe", () => {
    expect(vinculoPorExtenso({ pessoaId: "ana", tipo: "filho" }, nomeDe, "feminino")).toBe("Filha");
    expect(vinculoPorExtenso({ pessoaId: "bruno", tipo: "filho" }, nomeDe, "masculino")).toBe("Filho");
    expect(vinculoPorExtenso({ pessoaId: "sofia", tipo: "neto", filhoDe: "bruno" }, nomeDe, "feminino")).toBe("Neta, filha de Bruno");
    expect(vinculoPorExtenso({ pessoaId: "helena", tipo: "companheiro", comEscritura: false }, nomeDe, "feminino")).toBe(
      "Companheira, sem escritura",
    );
  });

  it("sem o gênero, não inventa: a forma fica neutra", () => {
    expect(vinculoPorExtenso({ pessoaId: "x", tipo: "filho" }, nomeDe)).toBe("Filho(a)");
    expect(vinculoPorExtenso({ pessoaId: "x", tipo: "companheiro", comEscritura: true }, nomeDe)).toBe("União estável, com escritura");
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

  it("o prazo da última parte é o da faixa que a régua mostra por último: Helena 18 a 36, e não 1 a 36", () => {
    // O motor dá o recebimento da Helena de 1 (previdência) a 36 meses (inventário). A comparação de versões
    // diz quando chega a última parte, a mesma faixa da régua do ensaio.
    expect(de("helena").prazoMeses).toEqual({ min: 1, max: 36 });
    expect(prazoDaUltimaParte(de("helena"))).toEqual({ min: 18, max: 36 });
    expect(prazoDaUltimaParte(de("bruno"))).toEqual(de("bruno").prazoMeses);
    for (const r of e.recebimentos) {
      const f = prazoDaUltimaParte(r);
      expect(f.max).toBe(r.prazoMeses.max);
      expect(agruparPorPrazo(r.parcelas).some((m) => m.prazoMeses.min === f.min && m.prazoMeses.max === f.max)).toBe(true);
    }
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

  it("com o plano, diz quanto chega, a quantas pessoas e em quanto tempo, numa frase curta", () => {
    expect(veredito(comPlano, familiaRivera).resumo).toBe("Se Carlos faltasse hoje, R$ 2,7 milhões chegariam a 4 pessoas em até 3 anos.");
  });

  it("nomeia quem atrasa e diz por que a Sofia pede atenção, sem recomendar nada", () => {
    const { atencao } = veredito(comPlano, familiaRivera);
    expect(atencao).toBe("Helena e Ana recebem com atraso, e Sofia tem um só tutor.");
    expect(atencao).not.toMatch(/recomend|deveria/i);
  });

  it("sem plano, diz também quem fica de fora", () => {
    const v = veredito(semPlano, familiaRivera);
    expect(v.resumo).toContain("a 3 pessoas");
    expect(v.atencao).toBe("Helena e Ana recebem com atraso, e Sofia não recebe sem plano.");
  });
});

describe("a diferença entre os cenários, que é o valor do plano", () => {
  const data = "2026-11-30";
  const comPlano = ensaiar(familiaRivera, planoRiveraV1, regrasDemo, data);
  const semPlano = ensaiar(familiaRivera, null, regrasDemo, data);

  it("vendo o plano, diz o que mudaria sem ele", () => {
    expect(comparar(comPlano, semPlano, familiaRivera)).toBe("Sem plano, custaria de R$ 6 mil a R$ 13 mil a mais, e Sofia não receberia nada.");
  });

  it("vendo a partilha padrão, diz o que o plano atual muda", () => {
    expect(comparar(semPlano, comPlano, familiaRivera)).toBe("Com o plano, custaria de R$ 6 mil a R$ 13 mil a menos, e Sofia passaria a receber.");
  });

  it("os números da frase de resposta são marcados para leitura rápida", () => {
    expect(veredito(comPlano, familiaRivera).dados).toEqual(["R$ 2,7 milhões", "4 pessoas", "3 anos"]);
  });
});

describe("prazo final do cenário", () => {
  it("com alguém recebendo com atraso, diz que o prazo final já conta o atraso", () => {
    const comPlano = ensaiar(familiaRivera, planoRiveraV1, regrasDemo, "2026-12-01");
    expect(veredito(comPlano, familiaRivera).atencao).toMatch(/com atraso/);
    expect(inicioDoPrazoFinal(comPlano)).toBe("Com o atraso, todos recebem em até");
    // Na régua, a mesma ideia em texto curto, para caber no celular.
    expect(rotuloDoPrumo(comPlano)).toBe("Com o atraso, até");
  });

  it("sem atraso, só o prazo", () => {
    const v2 = ensaiar(familiaRivera, planoRiveraV1, regrasDemo, "2026-12-01");
    const semAtraso = { ...v2, alertas: v2.alertas.filter((a) => a.gravidade !== "alta") };
    expect(inicioDoPrazoFinal(semAtraso)).toBe("Todos recebem em até");
    expect(rotuloDoPrumo(semAtraso)).toBe("Todos recebem em até");
  });
});

describe("rótulos da régua", () => {
  const r = (ini: number, fim: number, texto: string) => ({ ini, fim, texto });

  it("duas faixas curtas do mesmo herdeiro: o segundo rótulo desce para baixo da barra, sem sobrepor", () => {
    const l = lugarDosRotulos([r(1 / 42, 2 / 42, "Previdência privada, 1 a 2 meses"), r(6 / 42, 12 / 42, "Imóvel, 6 a 12 meses")]);
    expect(l.map((x) => x.abaixo)).toEqual([false, true]);
  });

  it("faixas longe uma da outra ficam as duas acima; perto do fim, o rótulo fica antes do fim da barra", () => {
    const l = lugarDosRotulos([r(1 / 42, 2 / 42, "Previdência privada, 1 a 2 meses"), r(18 / 42, 36 / 42, "18 a 36 meses")]);
    expect(l).toEqual([
      { abaixo: false, antes: false },
      { abaixo: false, antes: true },
    ]);
  });
});

describe("separação confirmada: o que a simulação ainda dá a quem se separou do titular", () => {
  it("diz o percentual do plano e o bem que vai direto, porque nada disso muda sozinho", () => {
    expect(aindaRecebeDepoisDaSeparacao(familiaRivera, planoRiveraV1, "helena")).toBe(
      "Helena continua com 40% no plano, e a previdência privada ainda vai direto para Helena. A simulação ainda conta com isso.",
    );
    // A separação pode ter sido dita do lado do titular: é a mesma separação.
    expect(aindaRecebeDepoisDaSeparacao(familiaRivera, planoRiveraV1, "carlos")).toBe(aindaRecebeDepoisDaSeparacao(familiaRivera, planoRiveraV1, "helena"));
  });

  it("separação de um filho não diz respeito ao plano do titular", () => {
    expect(aindaRecebeDepoisDaSeparacao(familiaRivera, planoRiveraV1, "ana")).toBeNull();
  });

  it("quem não está no plano nem em bem que vai direto não gera aviso", () => {
    const semDireto = { ...familiaRivera, bens: familiaRivera.bens.map(({ beneficiarioDesignado: _, ...b }) => b) };
    const semHelena = { ...planoRiveraV1, beneficiarios: [{ pessoaId: "ana", percentual: 50 }, { pessoaId: "bruno", percentual: 50 }] };
    expect(aindaRecebeDepoisDaSeparacao(semDireto, semHelena, "helena")).toBeNull();
    expect(aindaRecebeDepoisDaSeparacao(familiaRivera, semHelena, "helena")).toBe(
      "A previdência privada ainda vai direto para Helena. A simulação ainda conta com isso.",
    );
  });
});

describe("idade na árvore", () => {
  it("sem data que sirva, diz que falta conferir, nunca NaN", () => {
    expect(idadePorExtenso("1988-11-02", "2026-12-02")).toBe("38 anos");
    expect(idadePorExtenso("2025-11-02", "2026-12-02")).toBe("1 ano");
    for (const d of ["", "31/02", "2030-01-01", "1800-01-01"]) expect(idadePorExtenso(d, "2026-12-02")).toBe("idade a conferir");
  });
});
