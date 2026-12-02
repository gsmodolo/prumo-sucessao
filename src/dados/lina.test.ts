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

  it("resume em frases curtas: quantas pendências, o prazo final e o custo, nos números da tela", () => {
    expect(lina.resumo).toBe(
      "A versão 1 tinha 3 pendências, e a versão 2 não tem nenhuma. " +
        "O prazo para todos receberem cai de 3 anos para 1 ano. " +
        "O custo cai de R$ 166 mil a R$ 293 mil para R$ 136 mil a R$ 232 mil.",
    );
    // O mesmo formato da simulação e da comparação: nada de "R$ 166.950".
    expect(lina.resumo).not.toMatch(/R\$ \d{1,3}\.\d{3}/);
  });

  it("explica cada pendência resolvida pela pessoa e pelo efeito no prazo; a regra fica no ponto, fora da frase", () => {
    expect(lina.pontos).toEqual([
      { herdeiroId: "helena", regra: "A-5", texto: "Com a escritura da união, Helena recebe em até 1 ano, e não mais em até 3 anos." },
      { herdeiroId: "ana", regra: "B-3", texto: "Com representante local, Ana recebe em até 1 ano, e não mais em até 18 meses." },
      { herdeiroId: "sofia", regra: "A-4", texto: "Sofia agora tem tutor reserva e não fica mais em risco." },
    ]);
    for (const p of lina.pontos) expect(p.texto).not.toMatch(/\b[A-Z]-\d+\b/);
  });

  it("nenhum texto da Lina tem linguagem de recomendação (inv. 8)", () => {
    for (const t of [lina.resumo, ...lina.pontos.map((p) => p.texto)]) expect(linguagemDeRecomendacao(t)).toEqual([]);
  });

  it("quando nada muda no resultado, diz isso e não inventa ponto", () => {
    const igual = explicarDiferenca(e1, e1);
    expect(igual.pontos).toEqual([]);
    expect(igual.resumo).toBe("As duas versões dão o mesmo resultado.");
  });

  it("quem sai do plano não ganha causa inventada: a Lina diz que a pessoa deixa de receber", () => {
    const sem = [{ tipo: "percentuais" as const, beneficiarios: [{ pessoaId: "helena", percentual: 50 }, { pessoaId: "bruno", percentual: 40 }, { pessoaId: "sofia", percentual: 10 }] }];
    const [a, b] = ensaiosV1V2(sem)!;
    const pontos = explicarDiferenca(a, b, sem).pontos;
    const textos = pontos.map((p) => p.texto);
    expect(pontos).toContainEqual({ herdeiroId: "ana", regra: "B-3", texto: "Ana deixa de receber." });
    // Dito uma vez só: a saída pela regra e a saída pelo valor não se repetem.
    expect(textos.filter((t) => t === "Ana deixa de receber.")).toHaveLength(1);
    expect(textos.join(" ")).not.toMatch(/representante/);
  });

  it("sem a mudança registrada, a Lina não afirma a causa: só diz que a regra não se aplica mais", () => {
    // A Helena sai do inventário mas continua recebendo a previdência designada: o A-5 some sem escritura.
    const sem = [{ tipo: "percentuais" as const, beneficiarios: [{ pessoaId: "ana", percentual: 50 }, { pessoaId: "bruno", percentual: 40 }, { pessoaId: "sofia", percentual: 10 }] }];
    const [a, b] = ensaiosV1V2(sem)!;
    const pontos = explicarDiferenca(a, b, sem).pontos;
    expect(pontos).toContainEqual({ herdeiroId: "helena", regra: "A-5", texto: "Helena recebe em até 2 meses, e não mais em até 3 anos." });
    expect(pontos.map((p) => p.texto).join(" ")).not.toMatch(/escritura/);
  });

  it("uma pendência nova aparece com a explicação do motor", () => {
    const [, piora] = ensaiosV1V2([{ tipo: "tutores", tutores: [] }])!;
    const texto = explicarDiferenca(e1, piora);
    expect(texto.pontos).toContainEqual({
      herdeiroId: "sofia",
      regra: "A-4",
      texto: "Nova pendência. Sofia é menor de idade e não tem tutor indicado. O juiz nomeia um, e a parte de Sofia demora mais a sair.",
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
        const citadas = [...lina.pontos.flatMap((p) => (p.regra ? [p.regra] : [])), ...(textos.join(" ").match(/\b[A-Z]-\d+\b/g) ?? [])];
        expect(citadas.filter((r) => !existentes.has(r))).toEqual([]);
      }),
      { numRuns: 200 },
    );
  });
});
