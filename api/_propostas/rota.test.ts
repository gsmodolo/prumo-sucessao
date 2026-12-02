// A rota POST /api/propostas: lê o texto de uma lei e devolve a sugestão de regras. Chave só no servidor,
// limite antes de gastar, e qualquer falha faz o navegador usar a proposta de exemplo. A LLM é sempre um dublê.
import { describe, expect, it, vi } from "vitest";
import { criarLeitorDeLeis } from "../../src/adaptadores/leitorDeLeis";
import { sugestaoLeiC, textoLeiC } from "../../src/dados";
import { criarLimite } from "../_suspeitas/limite.js";
import { type ChamarLLMDaLei, criarRotaDePropostas, LIMITES_DA_LEI } from "./rota.js";

const pedido = (corpo: unknown, ip = "200.1.1.1", metodo = "POST") =>
  new Request("https://prumo.test/api/propostas", {
    method: metodo,
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    ...(metodo === "POST" ? { body: typeof corpo === "string" ? corpo : JSON.stringify(corpo) } : {}),
  });
const valido = { texto: textoLeiC, existentes: ["A-1@1", "B-3@1"] };

function montar(opcoes: { chave?: string; llm?: ChamarLLMDaLei; porIp?: number } = {}) {
  const chave = "chave" in opcoes ? opcoes.chave : "chave-de-teste";
  const chamar = vi.fn<ChamarLLMDaLei>(opcoes.llm ?? (async () => ({ json: sugestaoLeiC, custoUsd: 0.0002 })));
  const rota = criarRotaDePropostas({
    chave,
    chamarLLM: chamar,
    limite: criarLimite({ porIpPorMinuto: opcoes.porIp ?? 5, porDia: 100, orcamentoDiarioUsd: 1 }),
    agora: () => 1_000_000,
  });
  return { rota, chamar };
}

describe("rota da LLM para leis", () => {
  it("com chave e pedido válido, devolve a sugestão e passa a chave só para a LLM", async () => {
    const { rota, chamar } = montar();
    const r = await rota(pedido(valido));
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(await r.json()).toEqual({ sugestao: sugestaoLeiC });
    expect(chamar).toHaveBeenCalledWith({ texto: textoLeiC, existentes: ["A-1@1", "B-3@1"] }, "chave-de-teste");
  });

  it("sem chave, 503 sem chamar a LLM", async () => {
    const { rota, chamar } = montar({ chave: "  " });
    expect((await rota(pedido(valido))).status).toBe(503);
    expect(chamar).not.toHaveBeenCalled();
  });

  it("pedido fora do formato: 405, 400 ou 413, sem chamar a LLM", async () => {
    const { rota, chamar } = montar();
    expect((await rota(pedido(valido, "1.1.1.1", "GET"))).status).toBe(405);
    expect((await rota(pedido("{quebrado"))).status).toBe(400);
    expect((await rota(pedido({ texto: "" }))).status).toBe(400);
    expect((await rota(pedido({ texto: "x".repeat(LIMITES_DA_LEI.textoMax + 1) }))).status).toBe(413);
    expect((await rota(pedido({ texto: "lei", existentes: Array(LIMITES_DA_LEI.existentesMax + 1).fill("A-1@1") }))).status).toBe(413);
    expect(chamar).not.toHaveBeenCalled();
  });

  it("acima do limite por IP, 429 com Retry-After e sem chamar a LLM", async () => {
    const { rota, chamar } = montar({ porIp: 1 });
    expect((await rota(pedido(valido))).status).toBe(200);
    const r = await rota(pedido(valido));
    expect(r.status).toBe(429);
    expect(r.headers.get("retry-after")).not.toBeNull();
    expect(chamar).toHaveBeenCalledTimes(1);
  });

  it("resposta que nem é objeto, ou LLM que falha: 502 sem repetir o erro", async () => {
    expect((await montar({ llm: async () => ({ json: [1, 2], custoUsd: 0 }) }).rota(pedido(valido))).status).toBe(502);
    const r = await montar({ llm: async () => Promise.reject(new Error("segredo-vazado")) }).rota(pedido(valido));
    expect(r.status).toBe(502);
    expect(await r.text()).not.toMatch(/segredo-vazado/);
  });
});

describe("leitor de leis no navegador", () => {
  it("usa a resposta da rota quando ela vem", async () => {
    const { rota } = montar();
    const ler = criarLeitorDeLeis({ buscar: (url, init) => rota(new Request(`https://prumo.test${String(url)}`, init)) });
    expect(await ler(textoLeiC, [])).toEqual({ origem: "llm", sugestao: sugestaoLeiC });
  });

  it("sem rede, com falha ou demora, cai na proposta de exemplo; outro texto fica sem leitura", async () => {
    const semRede = criarLeitorDeLeis({ buscar: null });
    expect((await semRede(textoLeiC, [])).origem).toBe("exemplo");
    const falha = criarLeitorDeLeis({ buscar: async () => new Response("{}", { status: 503 }) });
    expect((await falha(textoLeiC, [])).origem).toBe("exemplo");
    expect((await falha("Lei do país D (FICTÍCIA).", [])).origem).toBeNull();
    const lenta = criarLeitorDeLeis({ buscar: () => new Promise(() => {}), tempoLimiteMs: 20 });
    expect((await lenta(textoLeiC, [])).origem).toBe("exemplo");
  });
});
