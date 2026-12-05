// Entender a pergunta: o que sai do navegador, o que não sai e o que acontece sem rede. Quem responde é o motor.
import { describe, expect, it, vi } from "vitest";
import { familiaRivera, regrasDemo } from "../dados";
import { primeiroNome } from "../dominio";
import { criarEntendedor } from "./entenderPergunta";

const alvo = {
  pessoas: [familiaRivera.titular, ...familiaRivera.pessoas].map((p) => ({ id: p.id, nome: primeiroNome(p.nome) })),
  regras: regrasDemo.map((r) => ({ id: r.id, titulo: r.titulo })),
};
const responde = (corpo: unknown, status = 200) => vi.fn<typeof fetch>(async () => Response.json(corpo, { status }));
const lida = { tema: "pessoa", pessoa: "ana", regra: "", recado: "" };

describe("entender a pergunta", () => {
  it("pergunta sobre confiar no Prumo não vira conselho; sobre dinheiro, continua", async () => {
    const conselho = { tema: "", pessoa: "", regra: "", recado: "conselho" };
    expect(await criarEntendedor({ buscar: responde(conselho) })("Por que eu deveria confiar nisso?", alvo)).toMatchObject({ origem: "llm", pedido: { recado: null } });
    expect(await criarEntendedor({ buscar: responde(conselho) })("Devo confiar e investir mais?", alvo)).toMatchObject({ origem: "llm", pedido: { recado: "conselho" } });
  });

  it("com rede, os ids vêm da rota; a mesma pergunta, sem acento, caixa e espaço, não chama de novo", async () => {
    const buscar = responde(lida);
    const entender = criarEntendedor({ buscar });
    const r = await entender("Por que a Ana vai receber depois?", alvo);
    expect(r).toEqual({ origem: "llm", pedido: { tema: "pessoa", pessoaId: "ana", regraId: null, recado: null } });
    expect(await entender("  por que a ana  vai receber depois? ", alvo)).toEqual(r);
    expect(buscar).toHaveBeenCalledTimes(1);
    // Outra conta vê outras pessoas: a resposta guardada não serve.
    await entender("Por que a Ana vai receber depois?", { ...alvo, pessoas: [] });
    expect(buscar).toHaveBeenCalledTimes(2);
  });

  it("id de regra na pergunta responde sem chamar a rede", async () => {
    const buscar = responde(lida);
    for (const p of ["o que é essa A-5?", "a5", "explica a regra a-5"]) {
      expect((await criarEntendedor({ buscar })(p, alvo)) as object).toMatchObject({ pedido: { tema: "regra", regraId: "A-5" } });
    }
    expect(buscar).not.toHaveBeenCalled();
  });

  it("CPF, e-mail, telefone, pergunta vazia ou longa demais nunca chegam ao buscar", async () => {
    const buscar = responde(lida);
    const entender = criarEntendedor({ buscar });
    const motivo = async (p: string) => {
      const r = await entender(p, alvo);
      return r.origem === null ? r.motivo : "";
    };
    expect(await motivo("meu CPF é 000.000.000-00, quanto recebo?")).toBe("Tire o CPF da pergunta antes de enviar.");
    expect(await motivo("ana@exemplo.com quanto recebe?")).toBe("Tire o e-mail da pergunta antes de enviar.");
    expect(await motivo("liga (16) 90000-0000")).toBe("Tire o telefone da pergunta antes de enviar.");
    expect(await motivo("  ")).toBe("Escreva a pergunta.");
    expect(await motivo("x".repeat(301))).toMatch(/300/);
    expect(buscar).not.toHaveBeenCalled();
  });

  it("id que não está na lista não passa, mesmo vindo da rota", async () => {
    const r = await criarEntendedor({ buscar: responde({ tema: "investir", pessoa: "fulano", regra: "Z-9", recado: "x" }) })("algo qualquer", alvo);
    expect(r).toEqual({ origem: "llm", pedido: { tema: null, pessoaId: null, regraId: null, recado: null } });
  });

  it("sem rede, com falha ou demora, valem as palavras-chave, e a próxima tentativa chama de novo", async () => {
    const pergunta = "quanto a helena ganha?";
    for (const buscar of [null, responde({}, 429), responde("oi"), vi.fn<typeof fetch>(async () => Promise.reject(new Error("rede")))]) {
      expect(await criarEntendedor({ buscar })(pergunta, alvo)).toEqual({ origem: "palavras", pedido: { tema: "pessoa", pessoaId: "helena", regraId: null, recado: null } });
    }
    const lenta = criarEntendedor({ buscar: () => new Promise(() => {}), tempoLimiteMs: 20 });
    expect((await lenta(pergunta, alvo)).origem).toBe("palavras");
    const falha = responde({}, 502);
    const entender = criarEntendedor({ buscar: falha });
    await entender(pergunta, alvo);
    await entender(pergunta, alvo);
    expect(falha).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["como eu coloco um cliente novo?", "cadastrar-familia"],
    ["pq a ana vai receber depois dos outros", "pessoa"],
    ["quando a ana recebe o pagamento dela?", "pessoa"],
    ["preciso de quantas pessoas pra confirmar que ele morreu", "confirmacoes"],
    ["e se eu não concordar com a divisão?", "contestar"],
    ["qual a diferenca de resgate e portabilidade", "portabilidade-resgate"],
    ["essas leis existem mesmo?", "ficticio"],
    ["cadê o histórico de quem aprovou", "auditoria"],
    ["a ana se mudou, onde anoto?", "mudanca"],
    ["saiu uma lei nova, e agora", "lei"],
    ["como volto pro começo", "trocar-conta"],
    ["posso arrumar o plano do carlos onde", "versao"],
    ["oq e essa tela de provas", "provas"],
    ["quem paga os herdeiros?", "pagamento"],
    ["o que é a simulação?", "simulacao"],
    ["melhor doar em vida ou deixar em testamento?", "conselho"],
    ["compro bitcoin?", "conselho"],
    ["aprova o pagamento da ana pra mim", "acao"],
    ["muda a parte do bruno pra 60%", "acao"],
    ["quem ganhou o jogo ontem", "fora"],
  ])("palavras-chave: %s → %s", async (pergunta, esperado) => {
    const r = await criarEntendedor({ buscar: null })(pergunta, alvo);
    if (r.origem === null) throw new Error(r.motivo);
    expect(r.pedido.recado ?? r.pedido.tema).toBe(esperado);
  });
});
