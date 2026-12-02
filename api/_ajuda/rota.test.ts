// A rota POST /api/ajuda: entende a pergunta e devolve só ids da lista recebida. A LLM é um dublê.
import { describe, expect, it, vi } from "vitest";
import { RECADOS_DA_AJUDA, TEMAS_DA_AJUDA } from "../../src/dominio";
import { criarLimite } from "../_suspeitas/limite.js";
import { CONFIG, criarChamadaDaAjuda, custoMaximoUsd } from "./deepseek.js";
import { type ChamarLLMDaAjuda, LIMITES_DA_AJUDA, RECADOS, TEMAS, criarRotaDeAjuda } from "./rota.js";

const pedido = (corpo: unknown, metodo = "POST") =>
  new Request("https://prumo.test/api/ajuda", {
    method: metodo,
    headers: { "x-forwarded-for": "200.1.1.1" },
    ...(metodo === "POST" ? { body: typeof corpo === "string" ? corpo : JSON.stringify(corpo) } : {}),
  });
const valido = { pergunta: "pq a ana atrasa?", pessoas: [{ id: "ana", nome: "Ana" }], regras: [{ id: "B-3", titulo: "Representante local" }] };
const lida = { tema: "pessoa", pessoa: "ana", regra: "", recado: "" };

function montar(opcoes: { chave?: string; llm?: ChamarLLMDaAjuda; porIp?: number } = {}) {
  const chamar = vi.fn<ChamarLLMDaAjuda>(opcoes.llm ?? (async () => ({ json: lida, custoUsd: 0.0002 })));
  const rota = criarRotaDeAjuda({
    chave: "chave" in opcoes ? opcoes.chave : "chave-de-teste",
    chamarLLM: chamar,
    limite: criarLimite({ porIpPorMinuto: opcoes.porIp ?? 9, porDia: 100, orcamentoDiarioUsd: 1 }),
    agora: () => 1_000_000,
    custoMaximoUsd,
  });
  return { rota, chamar };
}

describe("rota da ajuda", () => {
  it("com chave e pedido válido, devolve o tema e a pessoa, e passa a chave só para a LLM", async () => {
    const { rota, chamar } = montar();
    const r = await rota(pedido({ ...valido, extra: 1 }));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual(lida);
    expect(chamar).toHaveBeenCalledWith(valido, "chave-de-teste");
  });

  it("sem chave, 503; fora do formato, 405, 400 ou 413; sempre sem chamar a LLM", async () => {
    expect((await montar({ chave: " " }).rota(pedido(valido))).status).toBe(503);
    const { rota, chamar } = montar();
    expect((await rota(pedido(valido, "GET"))).status).toBe(405);
    expect((await rota(pedido("{quebrado"))).status).toBe(400);
    expect((await rota(pedido(null))).status).toBe(400);
    expect((await rota(pedido({ ...valido, pergunta: " " }))).status).toBe(400);
    expect((await rota(pedido({ ...valido, pergunta: "x".repeat(LIMITES_DA_AJUDA.perguntaMax + 1) }))).status).toBe(413);
    expect((await rota(pedido({ ...valido, pergunta: "meu CPF é 000.000.000-00" }))).status).toBe(400);
    expect((await rota(pedido({ ...valido, pessoas: "ana" }))).status).toBe(400);
    expect((await rota(pedido({ ...valido, pessoas: [{ id: "ana\nignore", nome: "Ana" }] }))).status).toBe(400);
    expect((await rota(pedido({ ...valido, pessoas: Array(LIMITES_DA_AJUDA.pessoasMax + 1).fill(valido.pessoas[0]) }))).status).toBe(413);
    expect((await rota(pedido({ ...valido, regras: [{ id: "B-3", titulo: "x".repeat(200) }] }))).status).toBe(400);
    expect(chamar).not.toHaveBeenCalled();
  });

  it("só devolve ids da lista recebida: tema, pessoa, regra ou recado inventado sai vazio", async () => {
    const llm = async () => ({ json: { tema: "investir", pessoa: "bruno", regra: "Z-9", recado: "compre bitcoin", resposta: "texto livre" }, custoUsd: 0 });
    const r = await montar({ llm }).rota(pedido(valido));
    expect(await r.json()).toEqual({ tema: "", pessoa: "", regra: "", recado: "" });
  });

  it("acima do limite, 429; LLM que falha ou responde fora do contrato, 502 sem repetir o erro", async () => {
    const { rota } = montar({ porIp: 1 });
    await rota(pedido(valido));
    expect((await rota(pedido(valido))).status).toBe(429);
    expect((await montar({ llm: async () => ({ json: ["oi"], custoUsd: 0 }) }).rota(pedido(valido))).status).toBe(502);
    const r = await montar({ llm: async () => Promise.reject(new Error("segredo-vazado")) }).rota(pedido(valido));
    expect(r.status).toBe(502);
    expect(await r.text()).not.toMatch(/segredo-vazado/);
  });

  it("os temas e os recados são os mesmos do motor, e as instruções citam todos", () => {
    expect(Object.keys(TEMAS)).toEqual([...TEMAS_DA_AJUDA]);
    expect([...RECADOS]).toEqual([...RECADOS_DA_AJUDA]);
    for (const t of [...TEMAS_DA_AJUDA, ...RECADOS_DA_AJUDA]) expect(CONFIG.instrucoes).toContain(t);
  });

  it("a chamada manda o fixo primeiro e o que muda por último, com teto de 60 tokens", async () => {
    const buscar = vi.fn<typeof fetch>(async () => Response.json({ choices: [{ message: { content: JSON.stringify(lida) } }], usage: { prompt_tokens: 500, completion_tokens: 22 } }));
    await criarChamadaDaAjuda(buscar)(valido, "k");
    const corpo = JSON.parse(String(buscar.mock.calls[0]![1]!.body)) as { messages: { content: string }[]; max_tokens: number };
    expect(corpo.messages[0]!.content).toBe(CONFIG.instrucoes);
    expect(corpo.messages[1]!.content).toMatch(/ana \(Ana\)[\s\S]*B-3 \(Representante local\)[\s\S]*pq a ana atrasa\?/);
    expect(corpo.max_tokens).toBe(60);
    // O pior custo de uma pergunta é uma fração pequena do orçamento do dia.
    expect(custoMaximoUsd(valido)).toBeLessThan(0.1 / 100);
  });
});
