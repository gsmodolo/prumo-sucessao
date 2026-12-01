// A Lina explica a diferença entre duas versões do plano, só a partir do que o motor produziu (invariante 8).
// Família Rivera e regras A e B: FICTÍCIAS. Valores calculados à mão a partir de src/dados/regras/*.json.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { type Mudanca, ensaiar, explicarDiferenca, iniciarHistorico, linguagemDeRecomendacao, versionar } from "../dominio";
import { correcaoRivera, familiaRivera, planoRiveraV1, regrasDemo } from "./index";

const HOJE = "2026-11-30";

function ensaiosV1V2(mudancas: Mudanca[]) {
  const h1 = iniciarHistorico(familiaRivera, planoRiveraV1, HOJE);
  if (!h1.ok) throw new Error(h1.motivos.join("; "));
  const h2 = versionar(h1.historico, mudancas, HOJE);
  if (!h2.ok) return null;
  const [v1, v2] = h2.historico;
  return [ensaiar(v1!.familia, v1!.plano, regrasDemo, HOJE), ensaiar(v2!.familia, v2!.plano, regrasDemo, HOJE)] as const;
}

describe("a Lina explica a v1 × v2 da família Rivera", () => {
  const [e1, e2] = ensaiosV1V2(correcaoRivera)!;
  const lina = explicarDiferenca(e1, e2, correcaoRivera);

  it("resume em uma frase: quantas pendências, o prazo final e o custo", () => {
    expect(lina.resumo).toBe(
      "Na versão 1, 3 pendências atrasavam ou punham em risco a herança. Na versão 2, nenhuma. " +
        "O último herdeiro terminaria de receber em até 12 meses, e não mais em até 36. " +
        "O custo estimado passa de R$ 166.950 a R$ 292.650 para R$ 136.500 a R$ 231.750.",
    );
  });

  it("explica cada pendência resolvida citando a regra e o efeito no prazo", () => {
    expect(lina.pontos).toEqual([
      { herdeiroId: "helena", regra: "A-5", texto: "A união de Helena Duarte com o titular agora tem escritura. A regra A-5 deixa de atrasar esse recebimento: até 12 meses, e não mais até 36." },
      { herdeiroId: "ana", regra: "B-3", texto: "Ana Rivera agora tem representante local. A regra B-3 deixa de atrasar esse recebimento: até 12 meses, e não mais até 18." },
      { herdeiroId: "sofia", regra: "A-4", texto: "Sofia Rivera agora tem tutor reserva. A regra A-4 deixa de apontar risco." },
    ]);
  });

  it("nenhum texto da Lina tem linguagem de recomendação (inv. 8)", () => {
    for (const t of [lina.resumo, ...lina.pontos.map((p) => p.texto)]) expect(linguagemDeRecomendacao(t)).toEqual([]);
  });

  it("quando nada muda no resultado, diz isso e não inventa ponto", () => {
    const igual = explicarDiferenca(e1, e1);
    expect(igual.pontos).toEqual([]);
    expect(igual.resumo).toBe("As duas versões dão o mesmo resultado no ensaio.");
  });

  it("quem sai do plano não ganha causa inventada: a Lina diz que a pessoa deixa de receber", () => {
    const sem = [{ tipo: "percentuais" as const, beneficiarios: [{ pessoaId: "helena", percentual: 50 }, { pessoaId: "bruno", percentual: 40 }, { pessoaId: "sofia", percentual: 10 }] }];
    const [a, b] = ensaiosV1V2(sem)!;
    const textos = explicarDiferenca(a, b, sem).pontos.map((p) => p.texto);
    expect(textos).toContain("Ana Rivera deixa de receber, e a regra B-3 deixa de se aplicar.");
    expect(textos.join(" ")).not.toMatch(/representante/);
  });

  it("sem a mudança registrada, a Lina não afirma a causa: só diz que a regra não se aplica mais", () => {
    // A Helena sai do inventário mas continua recebendo a previdência designada: o A-5 some sem escritura.
    const sem = [{ tipo: "percentuais" as const, beneficiarios: [{ pessoaId: "ana", percentual: 50 }, { pessoaId: "bruno", percentual: 40 }, { pessoaId: "sofia", percentual: 10 }] }];
    const [a, b] = ensaiosV1V2(sem)!;
    const textos = explicarDiferenca(a, b, sem).pontos.map((p) => p.texto);
    expect(textos.some((t) => t.startsWith("A regra A-5 não se aplica mais a Helena Duarte"))).toBe(true);
    expect(textos.join(" ")).not.toMatch(/escritura/);
  });

  it("uma pendência nova aparece com a explicação do motor", () => {
    const [, piora] = ensaiosV1V2([{ tipo: "tutores", tutores: [] }])!;
    const texto = explicarDiferenca(e1, piora);
    expect(texto.pontos).toContainEqual({
      herdeiroId: "sofia",
      regra: "A-4",
      texto: "Pendência nova: Sofia Rivera é menor de idade e não há tutor indicado. Pela regra A-4, o juiz nomeia um tutor, e o recebimento atrasa.",
    });
  });
});

describe("o detector de linguagem de recomendação", () => {
  it.each([
    "Recomendamos doar o imóvel.",
    "Você deveria investir mais.",
    "O ideal é trocar o tutor.",
    "Aconselhamos a portabilidade.",
    "Vale a pena resgatar agora.",
    "Convém indicar outro tutor.",
    "É preciso que a família faça a escritura.",
    "A família deve resgatar a previdência.",
  ])(
    "acusa: %s",
    (t) => expect(linguagemDeRecomendacao(t).length).toBeGreaterThan(0),
  );
  it("não acusa uma explicação neutra", () => {
    expect(linguagemDeRecomendacao("A regra B-3 deixa de atrasar esse recebimento.")).toEqual([]);
  });
});

describe("propriedade: qualquer correção da Rivera gera texto sem recomendação e só cita regras do ensaio", () => {
  const id = fc.constantFrom("helena", "ana", "bruno", "sofia");
  const mudanca: fc.Arbitrary<Mudanca> = fc.oneof(
    fc.uniqueArray(id, { maxLength: 3 }).map((tutores) => ({ tipo: "tutores" as const, tutores })),
    id.map((herdeiroId) => ({ tipo: "representante" as const, herdeiroId, pais: "B", nome: "Representante FICTÍCIO" })),
    fc.constant({ tipo: "escritura-da-uniao" as const, pessoaId: "helena" }),
    fc.constantFrom(
      [{ pessoaId: "helena", percentual: 50 }, { pessoaId: "ana", percentual: 50 }],
      [{ pessoaId: "bruno", percentual: 100 }],
      [{ pessoaId: "sofia", percentual: 30 }, { pessoaId: "ana", percentual: 70 }],
    ).map((b) => ({ tipo: "percentuais" as const, beneficiarios: b.map((x) => ({ ...x })) })),
  );

  it("numRuns 200", () => {
    fc.assert(
      fc.property(fc.array(mudanca, { minLength: 1, maxLength: 4 }), (mudancas) => {
        const par = ensaiosV1V2(mudancas);
        fc.pre(par !== null);
        const [a, b] = par!;
        const lina = explicarDiferenca(a, b, mudancas);
        const textos = [lina.resumo, ...lina.pontos.map((p) => p.texto)];
        for (const t of textos) expect(linguagemDeRecomendacao(t)).toEqual([]);
        const existentes = new Set([...a.regrasVigentes, ...b.regrasVigentes].map((r) => r.id));
        const citadas = textos.join(" ").match(/\b[A-Z]-\d+\b/g) ?? [];
        expect(citadas.filter((r) => !existentes.has(r))).toEqual([]);
      }),
      { numRuns: 200 },
    );
  });
});
