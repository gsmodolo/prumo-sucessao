// A rota POST /api/suspeitas: chave só no servidor, limite antes de gastar, reserva quando falta algo.
// A LLM é sempre um dublê. Família Rivera e anotação FICTÍCIAS.
import { describe, expect, it, vi } from "vitest";
import { criarExtrator } from "../../src/adaptadores/extrator";
import { anotacaoReuniaoRivera, familiaRiveraCadastrada } from "../../src/dados";
import { criarLimite } from "./limite.js";
import { type ChamarLLM, criarRota, LIMITES_DO_PEDIDO } from "./rota.js";

const pessoas = [familiaRiveraCadastrada.titular, ...familiaRiveraCadastrada.pessoas].map((p) => ({ id: p.id, nome: p.nome, residencia: p.residencia }));
const SUSPEITA = { tipo: "mudanca-de-pais", pessoaId: "ana", pais: "B", trecho: "a Ana vai morar no país B" };

const pedido = (corpo: unknown, ip = "200.1.1.1", metodo = "POST") =>
  new Request("https://prumo.test/api/suspeitas", {
    method: metodo,
    headers: { "content-type": "application/json", "x-forwarded-for": `${ip}, 10.0.0.1` },
    ...(metodo === "POST" ? { body: typeof corpo === "string" ? corpo : JSON.stringify(corpo) } : {}),
  });
const valido = { texto: anotacaoReuniaoRivera, pessoas };

function montar(opcoes: { chave?: string; llm?: ChamarLLM; limite?: ReturnType<typeof criarLimite> } = {}) {
  const { llm, limite } = opcoes;
  const chave = "chave" in opcoes ? opcoes.chave : "chave-de-teste";
  const chamar = vi.fn<ChamarLLM>(llm ?? (async () => ({ json: { suspeitas: [SUSPEITA] }, custoUsd: 0.0001 })));
  const rota = criarRota({
    chave,
    chamarLLM: chamar,
    limite: limite ?? criarLimite({ porIpPorMinuto: 5, porDia: 100, orcamentoDiarioUsd: 1 }),
    agora: () => 1_000_000,
  });
  return { rota, chamar };
}

describe("rota da LLM", () => {
  it("com chave e pedido válido, devolve as suspeitas no contrato e passa a chave só para a LLM", async () => {
    const { rota, chamar } = montar();
    const r = await rota(pedido(valido));
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(await r.json()).toEqual({ suspeitas: [SUSPEITA] });
    expect(chamar).toHaveBeenCalledWith({ texto: anotacaoReuniaoRivera, pessoas }, "chave-de-teste");
  });

  it("a resposta nunca carrega a chave, nem quando a LLM falha", async () => {
    const { rota } = montar({ llm: async () => { throw new Error("falha com chave-de-teste no meio"); } });
    const r = await rota(pedido(valido));
    expect(r.status).toBe(502);
    expect(await r.text()).not.toContain("chave-de-teste");
  });

  it("sem chave, responde 503 sem chamar a LLM (o navegador cai na leitura de reserva)", async () => {
    const { rota, chamar } = montar({ chave: undefined });
    expect((await rota(pedido(valido))).status).toBe(503);
    const vazia = montar({ chave: "  " });
    expect((await vazia.rota(pedido(valido))).status).toBe(503);
    expect(chamar).not.toHaveBeenCalled();
    expect(vazia.chamar).not.toHaveBeenCalled();
  });

  it("estourado o limite, responde 429 com Retry-After e não chama a LLM", async () => {
    const { rota, chamar } = montar({ limite: criarLimite({ porIpPorMinuto: 2, porDia: 100, orcamentoDiarioUsd: 1 }) });
    expect((await rota(pedido(valido))).status).toBe(200);
    expect((await rota(pedido(valido))).status).toBe(200);
    const r = await rota(pedido(valido));
    expect(r.status).toBe(429);
    expect(Number(r.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(chamar).toHaveBeenCalledTimes(2);
    // O IP vem do primeiro item do x-forwarded-for: outro cliente segue atendido.
    expect((await rota(pedido(valido, "177.2.2.2"))).status).toBe(200);
  });

  it("o orçamento do dia acaba pelo custo real informado pela LLM", async () => {
    const { rota, chamar } = montar({
      llm: async () => ({ json: { suspeitas: [] }, custoUsd: 0.01 }),
      limite: criarLimite({ porIpPorMinuto: 100, porDia: 100, orcamentoDiarioUsd: 0.02 }),
    });
    const status = [];
    for (let i = 0; i < 4; i++) status.push((await rota(pedido(valido, `9.9.9.${i}`))).status);
    expect(status).toEqual([200, 200, 429, 429]);
    expect(chamar).toHaveBeenCalledTimes(2);
  });

  it("pedido fora do formato ou grande demais é recusado antes do limite e da LLM", async () => {
    const { rota, chamar } = montar();
    const ruins: [unknown, number][] = [
      ["isto não é json", 400],
      [{ pessoas }, 400],
      [{ texto: "", pessoas }, 400],
      [{ texto: "oi", pessoas: [] }, 400],
      [{ texto: "oi", pessoas: [{ id: 1, nome: "x" }] }, 400],
      [{ texto: "x".repeat(LIMITES_DO_PEDIDO.textoMax + 1), pessoas }, 413],
      [{ texto: "oi", pessoas: Array.from({ length: LIMITES_DO_PEDIDO.pessoasMax + 1 }, (_, i) => ({ id: `p${i}`, nome: "P" })) }, 413],
    ];
    for (const [corpo, esperado] of ruins) expect((await rota(pedido(corpo))).status).toBe(esperado);
    expect((await rota(pedido(null, undefined, "GET"))).status).toBe(405);
    expect(chamar).not.toHaveBeenCalled();
  });

  it("resposta da LLM fora do contrato vira 502; itens válidos passam aparados e com teto de quantidade", async () => {
    const lixo = montar({ llm: async () => ({ json: { outra: "coisa" }, custoUsd: 0 }) });
    expect((await lixo.rota(pedido(valido))).status).toBe(502);

    const muitas = Array.from({ length: 30 }, () => ({ ...SUSPEITA, extra: "campo a mais", pais: null }));
    const { rota } = montar({ llm: async () => ({ json: { suspeitas: [...muitas, "não é objeto"] }, custoUsd: 0 }) });
    const corpo = (await (await rota(pedido(valido))).json()) as { suspeitas: object[] };
    expect(corpo.suspeitas).toHaveLength(LIMITES_DO_PEDIDO.suspeitasMax);
    expect(corpo.suspeitas[0]).toEqual({ tipo: "mudanca-de-pais", pessoaId: "ana", trecho: SUSPEITA.trecho });
  });

  it("de ponta a ponta: sem chave no servidor, a demo segue com a leitura de reserva", async () => {
    const { rota } = montar({ chave: undefined });
    const buscar = (async (url: string, init: RequestInit) => rota(new Request(`https://prumo.test${url}`, init))) as unknown as typeof fetch;
    const r = await criarExtrator({ buscar })(anotacaoReuniaoRivera, familiaRiveraCadastrada);
    expect(r.origem).toBe("reserva");
    expect(r.extraidas).toEqual([expect.objectContaining({ tipo: "mudanca-de-pais", pessoaId: "ana", pais: "B" })]);
  });

  it("de ponta a ponta: com chave, o navegador recebe a leitura da LLM", async () => {
    const { rota } = montar();
    const buscar = (async (url: string, init: RequestInit) => rota(new Request(`https://prumo.test${url}`, init))) as unknown as typeof fetch;
    const r = await criarExtrator({ buscar })(anotacaoReuniaoRivera, familiaRiveraCadastrada);
    expect(r).toEqual({ origem: "llm", extraidas: [SUSPEITA] });
  });
});
