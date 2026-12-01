// Invariante 2 em propriedade: qualquer sequência de sinais, confirmações e descartes muda a família
// só pelos eventos confirmados. Oráculo independente: a residência de cada pessoa é o país da última
// mudança que o assessor confirmou para ela, ou a original. Família e países FICTÍCIOS.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Familia } from "../cadastro";
import { type Sinais, type SuspeitaExtraida, aplicarEventos, confirmarSuspeita, descartarSuspeita, receberSinal, sinaisVazios } from "./index";

const IDS = ["t", "p1", "p2", "p3"];
const familia: Familia = {
  id: "f",
  nome: "Gerada",
  titular: { id: "t", nome: "Titular", nascimento: "1950-01-01", residencia: "A" },
  pessoas: IDS.slice(1).map((id, i) => ({ id, nome: `Pessoa ${i + 1}`, nascimento: "1980-01-01", residencia: i === 2 ? "B" : "A" })),
  vinculos: IDS.slice(1).map((pessoaId) => ({ pessoaId, tipo: "filho" as const })),
  bens: [],
};
const PAISES = ["A", "B", "C"];
const FRASES = ["vai morar fora", "casou no sábado", "teve um bebê", "mudou de emprego"];

const extraida: fc.Arbitrary<SuspeitaExtraida> = fc.record({
  // Enviesado para sugestões válidas de mudança de país, as que mudam a família quando confirmadas.
  tipo: fc.oneof({ arbitrary: fc.constant("mudanca-de-pais" as const), weight: 3 }, fc.constantFrom("uniao", "separacao", "nascimento", "obito")),
  pessoaId: fc.oneof({ arbitrary: fc.constantFrom(...IDS), weight: 4 }, fc.constant("fora")),
  pais: fc.oneof({ arbitrary: fc.constantFrom("A", "B", "C"), weight: 4 }, fc.constantFrom("Z", undefined)),
  trecho: fc.oneof({ arbitrary: fc.constantFrom(...FRASES), weight: 4 }, fc.constantFrom("frase inventada", "")),
});

type Comando = { tipo: "receber"; extraidas: SuspeitaExtraida[] } | { tipo: "confirmar" | "descartar"; n: number };
const comando: fc.Arbitrary<Comando> = fc.oneof(
  fc.record({ tipo: fc.constant("receber" as const), extraidas: fc.array(extraida, { maxLength: 4 }) }),
  fc.record({ tipo: fc.constantFrom("confirmar" as const, "descartar" as const), n: fc.integer({ min: 1, max: 8 }) }),
);

describe("invariante 2: só o evento confirmado muda a família", () => {
  it("qualquer sequência de comandos bate com o oráculo; todo trecho está no texto recebido", () => {
    let execucoesComMudanca = 0;
    fc.assert(
      fc.property(fc.array(comando, { maxLength: 25 }), (comandos) => {
        let sinais: Sinais = sinaisVazios;
        let mudancas = 0;
        const residencia = new Map([familia.titular, ...familia.pessoas].map((p) => [p.id, p.residencia]));
        const texto = FRASES.join(". ");
        for (const c of comandos) {
          if (c.tipo === "receber") {
            sinais = receberSinal(sinais, { fonte: "reuniao", texto, extraidas: c.extraidas, familia: aplicarEventos(familia, sinais.eventos), paises: PAISES, data: "2026-12-01" }).sinais;
            continue;
          }
          const id = `s${c.n}`;
          const s = sinais.suspeitas.find((x) => x.id === id);
          if (c.tipo === "descartar") {
            const r = descartarSuspeita(sinais, id);
            if (r.ok) sinais = r.sinais;
            continue;
          }
          const r = confirmarSuspeita(sinais, id, "2026-12-02");
          if (!r.ok) continue;
          sinais = r.sinais;
          if (s?.tipo === "mudanca-de-pais") residencia.set(s.pessoaId, s.pais!);
          mudancas += s?.tipo === "mudanca-de-pais" ? 1 : 0;
        }
        const depois = aplicarEventos(familia, sinais.eventos);
        for (const p of [depois.titular, ...depois.pessoas]) expect(p.residencia).toBe(residencia.get(p.id));
        expect({ ...depois, titular: familia.titular, pessoas: familia.pessoas }).toEqual(familia);
        expect(sinais.eventos.length).toBe(sinais.suspeitas.filter((s) => s.estado === "confirmada").length);
        for (const s of sinais.suspeitas) expect(FRASES).toContain(s.trecho);
        if (mudancas > 0) execucoesComMudanca++;
      }),
      { numRuns: 1000 },
    );
    // O teste não é vazio: boa parte das sequências confirma ao menos uma mudança de país.
    expect(execucoesComMudanca).toBeGreaterThan(50);
  });
});
