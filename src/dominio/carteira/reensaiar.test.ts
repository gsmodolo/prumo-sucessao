// Seam: reensaiar a carteira (famílias, regras de antes, regras de depois) → famílias que mudaram.
// A lei nova aprovada muda só quem ela alcança. Exemplo com a carteira da demo e propriedade com famílias geradas.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { regrasDemo, sugestaoLeiC, textoLeiC } from "../../dados";
import { outrasFamiliasDaCarteira } from "../../dados/carteira";
import { familiaArb, planoArb } from "../../provas/geradores";
import { type Familia, type FamiliaNaCarteira, type Regra, aplicarPropostas, aprovarProposta, proporRegras } from "../index";
import { avaliarCarteira, reensaiarCarteira } from "./index";

const DATA = "2026-12-02";

function regrasComLeiC(): Regra[] {
  const p = proporRegras({ id: "lei-c", textoDaLei: textoLeiC, sugestao: sugestaoLeiC, origem: "exemplo", data: DATA }, regrasDemo);
  if (!p.ok) throw new Error(p.erros.join("; "));
  const a = aprovarProposta(p.proposta, regrasDemo, { por: "assessor", data: DATA });
  if (!a.ok) throw new Error(a.erros.join("; "));
  return aplicarPropostas(regrasDemo, [a.proposta]);
}

describe("reensaiar a carteira", () => {
  it("a lei do país C muda as 3 famílias com filho no país C, e só elas", () => {
    const r = reensaiarCarteira(outrasFamiliasDaCarteira, regrasDemo, regrasComLeiC(), DATA);
    expect(r.mudaram.map((m) => m.nome)).toEqual(["Holanda", "Toledo", "Novaes"]);
    for (const m of r.mudaram) {
      expect(m.antes.estado).toBe("ok-ate-ultimo-evento");
      expect(m.depois.estado).toBe("quebrado");
      expect(m.depois.motivo).toMatch(/mora no país C sem representante local/);
    }
  });

  it("a carteira devolvida é a das regras de depois", () => {
    const depois = regrasComLeiC();
    const r = reensaiarCarteira(outrasFamiliasDaCarteira, regrasDemo, depois, DATA);
    expect(r.carteira).toEqual(avaliarCarteira(outrasFamiliasDaCarteira, depois, DATA));
  });

  it("com as mesmas regras, nada muda", () => {
    expect(reensaiarCarteira(outrasFamiliasDaCarteira, regrasDemo, regrasDemo, DATA).mudaram).toEqual([]);
  });
});

// Famílias geradas com algumas pessoas e alguns bens levados ao país C.
const familiaComCArb = fc
  .tuple(familiaArb, fc.array(fc.boolean(), { minLength: 6, maxLength: 6 }), fc.array(fc.boolean(), { minLength: 4, maxLength: 4 }), fc.boolean())
  .map(([f, pessoas, bens, titular]): Familia => ({
    ...f,
    titular: titular ? { ...f.titular, residencia: "C" } : f.titular,
    pessoas: f.pessoas.map((p, i) => (pessoas[i] ? { ...p, residencia: "C" } : p)),
    bens: f.bens.map((b, i) => (bens[i] ? { ...b, pais: "C" } : b)),
  }));

const entradaArb = fc.oneof(familiaArb, familiaComCArb).chain((familia) =>
  fc.record({
    familia: fc.constant(familia),
    plano: planoArb(familia).filter((p) => p !== null),
    planoDesde: fc.constant("2025-01-15"),
    ultimoEvento: fc.constant(null),
    sinaisPendentes: fc.nat(1),
  }),
);

const C = { pais: "C", versao: 1, vigenteDesde: "2026-01-01", ficticia: true, titulo: "Regra do país C", texto: "Regra do país C (FICTÍCIA)." };
const regrasCArb: fc.Arbitrary<Regra[]> = fc.subarray([
  { ...C, id: "C-1", efeito: { tipo: "exige-representante-local", prazoExtraMeses: { min: 2, max: 5 }, custoExtraPercentual: { min: 1, max: 2 }, documento: "Procuração em C" } },
  { ...C, id: "C-2", efeito: { tipo: "imposto-de-entrada", custoExtraPercentual: { min: 3, max: 5 } } },
  { ...C, id: "C-3", efeito: { tipo: "partilha-padrao", fracaoConjuge: 0.4 } },
  { ...C, id: "C-4", efeito: { tipo: "prazo-de-recebimento", tiposDeBem: ["conta", "investimento", "imovel", "previdencia"], comBeneficiarioDesignado: false, prazoMeses: { min: 2, max: 9 }, custoPercentual: { min: 3, max: 5 } } },
  { ...C, id: "C-5", efeito: { tipo: "menor-exige-tutor", maioridade: 21, prazoExtraSemTutorMeses: { min: 3, max: 6 } } },
] satisfies Regra[]);

const tocaC = (e: FamiliaNaCarteira) =>
  e.familia.titular.residencia === "C" || e.familia.pessoas.some((p) => p.residencia === "C") || e.familia.bens.some((b) => b.pais === "C");

describe("reensaiar a carteira (propriedades)", () => {
  it("família sem ninguém e sem bem no país C tem o mesmo resultado antes e depois da lei do país C", () => {
    fc.assert(
      fc.property(fc.array(entradaArb, { minLength: 1, maxLength: 6 }), regrasCArb, (entradas, regrasC) => {
        const comIds = entradas.map((e, i) => ({ ...e, familia: { ...e.familia, id: `f${i}`, nome: `Família ${i}` } }));
        const r = reensaiarCarteira(comIds, regrasDemo, [...regrasDemo, ...regrasC], DATA);
        const mudaram = new Set(r.mudaram.map((m) => m.familiaId));
        for (const e of comIds) if (!tocaC(e)) expect(mudaram.has(e.familia.id)).toBe(false);
        expect(r.carteira.linhas).toHaveLength(comIds.length);
      }),
      { numRuns: 300 },
    );
  });
});
