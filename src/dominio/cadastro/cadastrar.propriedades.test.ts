// Invariante 14 (fast-check): toda família que o cadastro aceita pode ser ensaiada. Sem plano, o ensaio e as
// checagens "e se" não lançam erro; com um plano válido (invariante 1), também não.
// Os rascunhos são gerados de propósito meio estragados (ids repetidos, país sem regra, neto sem filho,
// designação fora da família, valor zero, data no futuro), para o cadastro recusar boa parte e aceitar o resto.
// As regras são as da demo (países A e B) mais a lei do país C aprovada (C só tem regra de quem mora lá).
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { regrasDemo, sugestaoLeiC, textoLeiC } from "../../dados";
import { planoArb } from "../../provas/geradores";
import {
  type Bem,
  type PessoaNoRascunho,
  type RascunhoDeFamilia,
  type Regra,
  aplicarPropostas,
  aprovarProposta,
  cadastrarFamilia,
  checar,
  ensaiar,
  proporRegras,
  validarPlano,
} from "../index";

const NUM_RUNS = 1000;
const DATAS = ["2026-11-30", "2026-12-02", "2031-06-15"];

function regrasComLeiC(): Regra[] {
  const p = proporRegras({ id: "lei-c", textoDaLei: textoLeiC, sugestao: sugestaoLeiC, origem: "exemplo", data: "2026-12-02" }, regrasDemo);
  if (!p.ok) throw new Error(p.erros.join("; "));
  const a = aprovarProposta(p.proposta, regrasDemo, { por: "assessor", data: "2026-12-02" });
  if (!a.ok) throw new Error(a.erros.join("; "));
  return aplicarPropostas(regrasDemo, [a.proposta]);
}
const REGRAS = regrasComLeiC();

const IDS = ["p0", "p1", "p2", "p3", "p4", "p5"];
/** Quase sempre um valor bom; de vez em quando, um estragado. */
const quase = <T,>(bom: fc.Arbitrary<T>, ruim: fc.Arbitrary<T>) => fc.oneof({ arbitrary: bom, weight: 40 }, { arbitrary: ruim, weight: 1 });
const pais = quase(fc.constantFrom("A", "A", "B"), fc.constantFrom("C", "D"));
const nascimento = quase(fc.constantFrom("1950-05-10", "1985-02-01", "2012-07-20", "2020-02-29", "2026-11-30"), fc.constantFrom("2027-03-01", "1990-02-30"));
type TipoDeVinculo = PessoaNoRascunho["vinculo"];
/** O primeiro costuma ser cônjuge ou companheiro; os outros, filhos, netos ou outros (de vez em quando, um 2º cônjuge). */
const vinculo = (i: number): fc.Arbitrary<TipoDeVinculo> =>
  i === 0
    ? fc.constantFrom<TipoDeVinculo>("conjuge", "companheiro", "filho", "outro")
    : quase(fc.constantFrom<TipoDeVinculo>("filho", "filho", "neto", "outro"), fc.constantFrom<TipoDeVinculo>("conjuge", "companheiro"));

const pessoaArb = (i: number): fc.Arbitrary<PessoaNoRascunho> =>
  fc
    .record({
      repetirId: fc.integer({ min: 0, max: 39 }).map((x) => x === 0),
      outroId: fc.constantFrom(...IDS, "t"),
      nome: quase(fc.constantFrom(`Pessoa ${i}`, "Ana Teste"), fc.constant(" ")),
      nascimento,
      residencia: pais,
      genero: fc.constantFrom("feminino", "masculino", undefined),
      vinculo: vinculo(i),
      comEscritura: fc.boolean(),
      filhoDe: quase(fc.constantFrom(...IDS.slice(0, Math.max(i, 1))), fc.constant(undefined)),
    })
    .map(({ repetirId, outroId, genero, ...p }) => ({
      ...p,
      id: repetirId && i > 0 ? outroId : IDS[i]!,
      ...(genero ? { genero: genero as "feminino" | "masculino" } : {}),
    }));

const bemArb = (i: number): fc.Arbitrary<Bem> =>
  fc
    .record({
      tipo: fc.constantFrom("previdencia", "conta", "investimento", "imovel") as fc.Arbitrary<Bem["tipo"]>,
      pais,
      valor: quase(fc.integer({ min: 1, max: 5_000_000 }), fc.constantFrom(0, -1, Number.NaN)),
      designado: fc.option(quase(fc.constantFrom(...IDS), fc.constantFrom("t", "fora")), { nil: undefined, freq: 2 }),
      designarQualquerBem: fc.integer({ min: 0, max: 39 }).map((x) => x === 0),
    })
    .map(({ tipo, pais, valor, designado: d, designarQualquerBem }) => ({ tipo, pais, valor, designado: tipo === "previdencia" || designarQualquerBem ? d : undefined }))
    .map(({ tipo, pais, valor, designado }) => ({
      id: `b${i}`,
      descricao: `Bem ${i}`,
      tipo,
      pais,
      valor,
      ...(designado ? { beneficiarioDesignado: designado } : {}),
    }));

const rascunhoArb: fc.Arbitrary<RascunhoDeFamilia> = fc
  .record({
    n: quase(fc.integer({ min: 1, max: 6 }), fc.constant(0)),
    nb: quase(fc.integer({ min: 1, max: 3 }), fc.constant(0)),
    residenciaTitular: pais,
    // Quase sempre mais velho que os descendentes: a idade incoerente já é recusada e aparece nas outras pessoas.
    nascimentoTitular: quase(fc.constantFrom("1940-05-10", "1950-05-10"), nascimento),
  })
  .chain(({ n, nb, residenciaTitular, nascimentoTitular }) =>
    fc.record({
      id: fc.constant("nova"),
      nome: fc.constant("Gerada"),
      titular: fc.constant({ id: "t", nome: "Titular Gerado", nascimento: nascimentoTitular, residencia: residenciaTitular }),
      pessoas: fc.tuple(...Array.from({ length: n }, (_, i) => pessoaArb(i))),
      bens: fc.tuple(...Array.from({ length: nb }, (_, i) => bemArb(i))),
    }),
  );

describe("invariante 14: família aceita pelo cadastro sempre pode ser ensaiada", () => {
  it(`sem plano, ensaiar e checar não lançam erro (${NUM_RUNS} rascunhos)`, () => {
    let aceitas = 0;
    fc.assert(
      fc.property(rascunhoArb, fc.constantFrom(...DATAS), (rascunho, data) => {
        const r = cadastrarFamilia(rascunho, REGRAS, data);
        if (!r.ok) {
          expect(r.recusas.length).toBeGreaterThan(0);
          return;
        }
        aceitas += 1;
        expect(() => ensaiar(r.familia, null, REGRAS, data)).not.toThrow();
        expect(() => checar(r.familia, null, REGRAS, data)).not.toThrow();
      }),
      { numRuns: NUM_RUNS },
    );
    // A propriedade só vale alguma coisa se uma parte boa dos rascunhos passa.
    expect(aceitas).toBeGreaterThan(NUM_RUNS / 10);
  });

  it(`com um plano válido (invariante 1), ensaiar e checar também não lançam erro (${NUM_RUNS} famílias)`, () => {
    let validos = 0;
    const aceitaArb = fc
      .tuple(rascunhoArb, fc.constantFrom(...DATAS))
      .map(([rascunho, data]) => ({ data, r: cadastrarFamilia(rascunho, REGRAS, data) }))
      .chain(({ data, r }) =>
        r.ok ? fc.record({ data: fc.constant(data), familia: fc.constant(r.familia), plano: planoArb(r.familia) }) : fc.constant(null),
      );
    fc.assert(
      fc.property(aceitaArb, (caso) => {
        if (caso === null) return;
        const { data, familia, plano } = caso;
        validos += 1;
        if (plano === null || validarPlano(familia, plano).length > 0) return;
        expect(() => ensaiar(familia, plano, REGRAS, data)).not.toThrow();
        expect(() => checar(familia, plano, REGRAS, data)).not.toThrow();
      }),
      { numRuns: NUM_RUNS },
    );
    expect(validos).toBeGreaterThan(NUM_RUNS / 10);
  });
});
