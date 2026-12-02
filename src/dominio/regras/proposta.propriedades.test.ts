// A proposta de regra em propriedade. Oráculo independente: a contagem das regras e a lista de partida.
// Nenhuma proposta recusada ou pendente muda as regras em vigor, e nenhuma sugestão estragada vira regra.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { regrasDemo } from "../../dados";
import { type PropostaDeRegra, aplicarPropostas, aprovarProposta, proporRegras, recusarProposta } from "../index";

const DATA = "2026-12-02";
const valida = {
  pais: "C",
  nome: "País C (FICTÍCIO)",
  regras: [
    {
      id: "C-1", pais: "C", versao: 1, vigenteDesde: "2026-12-01", ficticia: true,
      titulo: "Representante local", texto: "Quem mora no país C só recebe bens de fora por representante local.",
      efeito: { tipo: "exige-representante-local", prazoExtraMeses: { min: 4, max: 8 }, custoExtraPercentual: { min: 1, max: 3 }, documento: "Procuração no país C" },
    },
    {
      id: "C-2", pais: "C", versao: 1, vigenteDesde: "2026-12-01", ficticia: true,
      titulo: "Imposto de entrada", texto: "Quem mora no país C paga imposto sobre a herança vinda de fora.",
      efeito: { tipo: "imposto-de-entrada", custoExtraPercentual: { min: 4, max: 6 } },
    },
  ],
};

/** Uma sugestão estragada: um campo da regra (ou do efeito) trocado por qualquer coisa. */
const campos = ["id", "pais", "versao", "vigenteDesde", "titulo", "texto", "ficticia", "efeito"] as const;
const camposDoEfeito = ["tipo", "prazoExtraMeses", "custoExtraPercentual", "documento"] as const;
const estragadaArb = fc.oneof(
  fc.anything(),
  fc.record({ campo: fc.constantFrom(...campos), valor: fc.anything() }).map(({ campo, valor }) => ({
    ...valida,
    regras: [{ ...valida.regras[0], [campo]: valor }, valida.regras[1]],
  })),
  fc.record({ campo: fc.constantFrom(...camposDoEfeito), valor: fc.anything() }).map(({ campo, valor }) => ({
    ...valida,
    regras: [{ ...valida.regras[0], efeito: { ...valida.regras[0]!.efeito, [campo]: valor } }],
  })),
);

describe("proposta de regra (propriedades)", () => {
  it("nenhuma sugestão recusada, pendente ou recusada pela pessoa muda as regras em vigor", () => {
    fc.assert(
      fc.property(estragadaArb, fc.boolean(), (sugestao, recusar) => {
        const r = proporRegras({ id: "x", textoDaLei: "Lei do país C (FICTÍCIA).", sugestao, origem: "llm", data: DATA }, regrasDemo);
        const propostas: PropostaDeRegra[] = [];
        if (r.ok) {
          propostas.push(r.proposta);
          if (recusar) {
            const d = recusarProposta(r.proposta, { por: "assessor", data: DATA });
            if (d.ok) propostas.push(d.proposta);
          }
        }
        expect(aplicarPropostas(regrasDemo, propostas)).toEqual(regrasDemo);
      }),
      { numRuns: 500 },
    );
  });

  it("em qualquer sequência de decisões, valem só as regras das propostas aprovadas", () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom("aprovar", "recusar", "deixar"), { minLength: 1, maxLength: 4 }), (decisoes) => {
        // A mesma lei proposta várias vezes: só a primeira aprovação passa; as outras repetem o C-1 e o C-2.
        const propostas: PropostaDeRegra[] = [];
        for (const [i, d] of decisoes.entries()) {
          const r = proporRegras({ id: `lei-${i}`, textoDaLei: "Lei do país C (FICTÍCIA).", sugestao: valida, origem: "exemplo", data: DATA }, aplicarPropostas(regrasDemo, propostas));
          if (!r.ok) continue;
          const vigor = aplicarPropostas(regrasDemo, propostas);
          const decidida =
            d === "aprovar" ? aprovarProposta(r.proposta, vigor, { por: "assessor", data: DATA }) : d === "recusar" ? recusarProposta(r.proposta, { por: "assessor", data: DATA }) : { ok: true as const, proposta: r.proposta };
          if (decidida.ok) propostas.push(decidida.proposta);
        }
        const aprovou = decisoes.includes("aprovar");
        const vigor = aplicarPropostas(regrasDemo, propostas);
        expect(vigor.length).toBe(regrasDemo.length + (aprovou ? 2 : 0));
        expect(vigor.slice(0, regrasDemo.length)).toEqual(regrasDemo);
        expect(propostas.filter((p) => p.estado === "aprovada")).toHaveLength(aprovou ? 1 : 0);
      }),
      { numRuns: 200 },
    );
  });
});
