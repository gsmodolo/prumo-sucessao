// O adaptador da DeepSeek com uma busca dublê: nenhum teste toca a rede. Dados FICTÍCIOS.
import { describe, expect, it } from "vitest";
import { criarChamadaDeepSeek, custoMaximoUsd, MAX_TOKENS_SAIDA, PRECO_USD_POR_TOKEN } from "./deepseek.js";

const pedido = {
  texto: "Ele contou que a Ana vai morar no país B no ano que vem. (FICTÍCIO)",
  pessoas: [{ id: "ana", nome: "Ana Rivera", residencia: "A" }],
};

function dubleDeBusca(corpo: unknown, status = 200) {
  const chamadas: { url: string; init: RequestInit }[] = [];
  const buscar = (async (url: string, init: RequestInit) => {
    chamadas.push({ url, init });
    return new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;
  return { buscar, chamadas };
}

const conclusao = (conteudo: string, uso = { prompt_tokens: 1000, completion_tokens: 100 }) => ({
  choices: [{ index: 0, message: { role: "assistant", content: conteudo }, finish_reason: "stop" }],
  usage: { ...uso, total_tokens: uso.prompt_tokens + uso.completion_tokens },
});

describe("chamada à DeepSeek", () => {
  it("manda a chave só no cabeçalho, pede JSON sem modo de raciocínio e com teto de saída", async () => {
    const { buscar, chamadas } = dubleDeBusca(conclusao('{"suspeitas": []}'));
    await criarChamadaDeepSeek(buscar)(pedido, "chave-secreta");
    expect(chamadas).toHaveLength(1);
    const { url, init } = chamadas[0]!;
    expect(url).toBe("https://api.deepseek.com/chat/completions");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer chave-secreta");
    const corpo = JSON.parse(init.body as string);
    expect(corpo).toMatchObject({
      model: "deepseek-flash",
      thinking: { type: "disabled" },
      response_format: { type: "json_object" },
      max_tokens: MAX_TOKENS_SAIDA,
      temperature: 0,
      stream: false,
    });
    expect(init.body as string).not.toContain("chave-secreta");
    // O texto e as pessoas vão na mensagem do usuário; as instruções pedem JSON (exigência do modo JSON).
    expect(corpo.messages[0].content).toMatch(/json/i);
    expect(corpo.messages[1].content).toContain("a Ana vai morar no país B");
    expect(corpo.messages[1].content).toContain('"id":"ana"');
  });

  it("devolve o JSON escrito pela LLM e o custo pelo uso real", async () => {
    const { buscar } = dubleDeBusca(conclusao('{"suspeitas":[{"tipo":"mudanca-de-pais","pessoaId":"ana","pais":"B","trecho":"a Ana vai morar no país B"}]}'));
    const r = await criarChamadaDeepSeek(buscar)(pedido, "k");
    expect(r.json).toEqual({ suspeitas: [{ tipo: "mudanca-de-pais", pessoaId: "ana", pais: "B", trecho: "a Ana vai morar no país B" }] });
    expect(r.custoUsd).toBeCloseTo(1000 * PRECO_USD_POR_TOKEN.entrada + 100 * PRECO_USD_POR_TOKEN.saida, 12);
  });

  it("sem o uso informado, cobra o pior caso", async () => {
    const semUso = { choices: [{ message: { content: '{"suspeitas":[]}' } }] };
    const r = await criarChamadaDeepSeek(dubleDeBusca(semUso).buscar)(pedido, "k");
    expect(r.custoUsd).toBe(custoMaximoUsd(pedido));
  });

  it("erro HTTP, conteúdo vazio ou que não é JSON viram exceção (a rota responde 502)", async () => {
    for (const [corpo, status] of [
      [{ error: { message: "Insufficient Balance" } }, 402],
      [conclusao("   "), 200],
      [conclusao("não é json"), 200],
      [{ choices: [] }, 200],
    ] as [unknown, number][]) {
      await expect(criarChamadaDeepSeek(dubleDeBusca(corpo, status).buscar)(pedido, "k")).rejects.toThrow();
    }
  });

  it("o pior custo reservado cobre a chamada real e cresce com o tamanho do texto", () => {
    const curto = custoMaximoUsd(pedido);
    expect(curto).toBeGreaterThanOrEqual(MAX_TOKENS_SAIDA * PRECO_USD_POR_TOKEN.saida);
    expect(custoMaximoUsd({ ...pedido, texto: "x".repeat(4000) })).toBeGreaterThan(curto);
    // Ordem de grandeza: menos de um décimo de centavo de dólar por leitura.
    expect(curto).toBeLessThan(0.001);
  });
});
