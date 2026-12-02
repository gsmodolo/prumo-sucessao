// A rota POST /api/familias: chave só no servidor, limite antes de gastar, dado pessoal recusado. A LLM é um dublê.
import { describe, expect, it, vi } from "vitest";
import { leituraDeFamilia, textoDeFamilia } from "../../src/dados";
import { dadoPessoalNoTexto as doMotor } from "../../src/dominio";
import { criarLimite } from "../_suspeitas/limite.js";
import { CONFIG, criarChamadaDaFamilia, custoMaximoUsd } from "./deepseek.js";
import { type ChamarLLMDaFamilia, LIMITES_DA_FAMILIA, criarRotaDeFamilias, dadoPessoalNoTexto } from "./rota.js";

const pedido = (corpo: unknown, metodo = "POST") =>
  new Request("https://prumo.test/api/familias", {
    method: metodo,
    headers: { "x-forwarded-for": "200.1.1.1" },
    ...(metodo === "POST" ? { body: typeof corpo === "string" ? corpo : JSON.stringify(corpo) } : {}),
  });
const valido = { texto: textoDeFamilia };

function montar(opcoes: { chave?: string; llm?: ChamarLLMDaFamilia; porIp?: number } = {}) {
  const chamar = vi.fn<ChamarLLMDaFamilia>(opcoes.llm ?? (async () => ({ json: leituraDeFamilia, custoUsd: 0.0005 })));
  const rota = criarRotaDeFamilias({
    chave: "chave" in opcoes ? opcoes.chave : "chave-de-teste",
    chamarLLM: chamar,
    limite: criarLimite({ porIpPorMinuto: opcoes.porIp ?? 5, porDia: 100, orcamentoDiarioUsd: 1 }),
    agora: () => 1_000_000,
    custoMaximoUsd,
  });
  return { rota, chamar };
}

describe("rota da leitura de família", () => {
  it("com chave e pedido válido, devolve a leitura e passa a chave só para a LLM", async () => {
    const { rota, chamar } = montar();
    const r = await rota(pedido(valido));
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(await r.json()).toEqual({ leitura: leituraDeFamilia });
    expect(chamar).toHaveBeenCalledWith(valido, "chave-de-teste");
  });

  it("sem chave, 503; fora do formato, 405, 400 ou 413; sempre sem chamar a LLM", async () => {
    expect((await montar({ chave: " " }).rota(pedido(valido))).status).toBe(503);
    const { rota, chamar } = montar();
    expect((await rota(pedido(valido, "GET"))).status).toBe(405);
    expect((await rota(pedido("{quebrado"))).status).toBe(400);
    expect((await rota(pedido(null))).status).toBe(400);
    expect((await rota(pedido({ texto: "curto" }))).status).toBe(400);
    expect((await rota(pedido({ texto: "x".repeat(LIMITES_DA_FAMILIA.textoMax + 1) }))).status).toBe(413);
    expect(chamar).not.toHaveBeenCalled();
  });

  it("CPF, e-mail ou telefone no texto: 400 sem chamar a LLM, com a mesma conferência do navegador", async () => {
    const { rota, chamar } = montar();
    for (const extra of ["CPF 000.000.000-00", "00000000000", "irene@exemplo.com", "(16) 90000-0000"]) {
      expect((await rota(pedido({ texto: `${textoDeFamilia} ${extra}` }))).status).toBe(400);
    }
    expect(chamar).not.toHaveBeenCalled();
    for (const t of ["000.000.000-00", "000 000 000 00", "a@b.co", "90000-0000", "R$ 1.200.000,00", "12/03/1958", textoDeFamilia, ""]) {
      expect(dadoPessoalNoTexto(t)).toBe(doMotor(t));
    }
  });

  it("acima do limite por IP, 429 com Retry-After", async () => {
    const { rota, chamar } = montar({ porIp: 1 });
    await rota(pedido(valido));
    const r = await rota(pedido(valido));
    expect(r.status).toBe(429);
    expect(r.headers.get("retry-after")).not.toBeNull();
    expect(chamar).toHaveBeenCalledTimes(1);
  });

  it("resposta fora do contrato ou LLM que falha: 502 sem repetir o erro; listas longas são cortadas", async () => {
    expect((await montar({ llm: async () => ({ json: [1], custoUsd: 0 }) }).rota(pedido(valido))).status).toBe(502);
    expect((await montar({ llm: async () => ({ json: { resposta: "oi" }, custoUsd: 0 }) }).rota(pedido(valido))).status).toBe(502);
    const r = await montar({ llm: async () => Promise.reject(new Error("segredo-vazado")) }).rota(pedido(valido));
    expect(r.status).toBe(502);
    expect(await r.text()).not.toMatch(/segredo-vazado/);
    const longa = await montar({ llm: async () => ({ json: { pessoas: Array(500).fill({}), extra: 1 }, custoUsd: 0 }) }).rota(pedido(valido));
    const { leitura } = (await longa.json()) as { leitura: { pessoas: unknown[] } };
    expect(leitura.pessoas.length).toBe(LIMITES_DA_FAMILIA.itensMax);
    expect(leitura).not.toHaveProperty("extra");
  });

  it("a chamada manda as instruções fixas primeiro, o texto por último, e conta o custo pelo uso", async () => {
    const buscar = vi.fn<typeof fetch>(async () => Response.json({ choices: [{ message: { content: '{"titular":{}}' } }], usage: { prompt_tokens: 1000, completion_tokens: 300 } }));
    const r = await criarChamadaDaFamilia(buscar)(valido, "k");
    expect(r).toEqual({ json: { titular: {} }, custoUsd: expect.closeTo(0.00066, 6) });
    const corpo = JSON.parse(String(buscar.mock.calls[0]![1]!.body)) as { messages: { content: string }[]; max_tokens: number };
    expect(corpo.messages[0]!.content).toBe(CONFIG.instrucoes);
    expect(corpo.messages[1]!.content).toContain(textoDeFamilia);
    expect(corpo.max_tokens).toBe(1500);
    expect(custoMaximoUsd(valido)).toBeLessThan(0.1 / 30);
  });
});
