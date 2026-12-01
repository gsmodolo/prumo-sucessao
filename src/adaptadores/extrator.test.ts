// O extrator de suspeitas (a porta da LLM). Em teste, nunca a rede: a busca é sempre um dublê.
// Família Rivera e anotação FICTÍCIAS.
import { describe, expect, it } from "vitest";
import { anotacaoReuniaoRivera, familiaRiveraCadastrada } from "../dados";
import { criarExtrator, extrairPorPalavras } from "./extrator";

const NOTA_DEMO_TRECHO = "Ele contou que a Ana vai morar no país B no ano que vem";

const resposta = (corpo: unknown, status = 200) =>
  (async () => new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } })) as unknown as typeof fetch;

describe("extrator de reserva (sem rede)", () => {
  it("na anotação do roteiro, acha só a mudança da Ana para o país B, com o trecho", () => {
    expect(extrairPorPalavras(anotacaoReuniaoRivera, familiaRiveraCadastrada)).toEqual([
      { tipo: "mudanca-de-pais", pessoaId: "ana", pais: "B", trecho: NOTA_DEMO_TRECHO },
    ]);
  });

  it("reconhece casamento, separação, nascimento e óbito pelo nome da pessoa", () => {
    const nota = "O Bruno se casou em maio. A Helena falou em divórcio! A Ana está grávida; o Carlos não comentou nada.";
    expect(extrairPorPalavras(nota, familiaRiveraCadastrada).map((s) => [s.tipo, s.pessoaId, s.trecho])).toEqual([
      ["uniao", "bruno", "O Bruno se casou em maio"],
      ["separacao", "helena", "A Helena falou em divórcio"],
      ["nascimento", "ana", "A Ana está grávida"],
    ]);
  });

  it("texto sem pessoa da família ou sem evento não gera suspeita", () => {
    expect(extrairPorPalavras("Um amigo do cliente se casou. A Sofia começou a escola nova.", familiaRiveraCadastrada)).toEqual([]);
  });
});

describe("criarExtrator", () => {
  it("sem rede configurada, usa a reserva e diz que é a reserva", async () => {
    const r = await criarExtrator({ buscar: null })(anotacaoReuniaoRivera, familiaRiveraCadastrada);
    expect(r.origem).toBe("reserva");
    expect(r.extraidas).toHaveLength(1);
  });

  it("com a LLM respondendo no contrato, usa a resposta dela", async () => {
    const llm = [{ tipo: "mudanca-de-pais", pessoaId: "ana", pais: "B", trecho: "a Ana vai morar no país B" }];
    const r = await criarExtrator({ buscar: resposta({ suspeitas: llm }) })(anotacaoReuniaoRivera, familiaRiveraCadastrada);
    expect(r).toEqual({ origem: "llm", extraidas: llm });
  });

  it("com falha de rede, erro do servidor, resposta fora do contrato ou demora, a demo segue com a reserva", async () => {
    const falhas: (typeof fetch)[] = [
      (async () => { throw new TypeError("sem rede"); }) as unknown as typeof fetch,
      resposta({ erro: "limite" }, 429),
      resposta({ qualquer: "coisa" }),
      (() => new Promise<Response>(() => {})) as unknown as typeof fetch,
    ];
    for (const buscar of falhas) {
      const r = await criarExtrator({ buscar, tempoLimiteMs: 20 })(anotacaoReuniaoRivera, familiaRiveraCadastrada);
      expect(r.origem).toBe("reserva");
      expect(r.extraidas.map((s) => s.pessoaId)).toEqual(["ana"]);
    }
  });
});
