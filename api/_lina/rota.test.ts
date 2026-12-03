// A rota POST /api/lina: só sai texto com fatos que existem e números que estão neles. A LLM é um dublê.
import { describe, expect, it, vi } from "vitest";
import { familiaRivera, planoRiveraV1, regrasDemo } from "../../src/dados";
import { conferirRedacao, contextoDaAjuda, ensaiar, fatosDaAjuda } from "../../src/dominio";
import { criarLimite } from "../_suspeitas/limite.js";
import { CONFIG, custoMaximoUsd } from "./deepseek.js";
import { type ChamarLLMDaLina, LIMITES_DA_LINA, aparar, criarRotaDaLina } from "./rota.js";

const fatos = [
  { id: "F1", texto: "Ana: filho(a), mora no país B. Recebe R$ 525 mil, em até 18 meses." },
  { id: "F2", texto: "Bruno: filho(a), mora no país A. Recebe R$ 525 mil, em até 1 ano." },
];
const valido = { pergunta: "a ana mora onde?", fatos };
const redigida = { texto: "Ana mora no país B e recebe em até 18 meses.", fatos: ["F1"], recado: "" };
const pedido = (corpo: unknown) => new Request("https://prumo.test/api/lina", { method: "POST", headers: { "x-forwarded-for": "200.1.1.1" }, body: JSON.stringify(corpo) });

function montar(opcoes: { chave?: string; llm?: ChamarLLMDaLina } = {}) {
  const chamar = vi.fn<ChamarLLMDaLina>(opcoes.llm ?? (async () => ({ json: redigida, custoUsd: 0.001 })));
  const rota = criarRotaDaLina({
    chave: "chave" in opcoes ? opcoes.chave : "chave-de-teste",
    chamarLLM: chamar,
    limite: criarLimite({ porIpPorMinuto: 9, porDia: 100, orcamentoDiarioUsd: 1 }),
    agora: () => 1_000_000,
    custoMaximoUsd,
  });
  return { rota, chamar };
}

describe("rota da pergunta livre", () => {
  it("devolve o texto conferido e os ids citados; a chave vai só para a LLM", async () => {
    const { rota, chamar } = montar();
    const r = await rota(pedido(valido));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual(redigida);
    expect(chamar).toHaveBeenCalledWith(valido, "chave-de-teste");
  });

  it("sem chave, 503; CPF, ficha vazia, fora do formato ou grande demais: 400/413, sem chamar a LLM", async () => {
    expect((await montar({ chave: "" }).rota(pedido(valido))).status).toBe(503);
    const { rota, chamar } = montar();
    for (const [corpo, status] of [
      [{ ...valido, pergunta: "meu cpf é 529.982.247-25" }, 400],
      [{ ...valido, fatos: [] }, 400],
      [{ ...valido, fatos: [{ id: "x", texto: "a" }] }, 400],
      [{ ...valido, fatos: [{ id: "F1", texto: "a".repeat(LIMITES_DA_LINA.fatoMax + 1) }] }, 400],
      [{ ...valido, fatos: Array.from({ length: LIMITES_DA_LINA.fatosMax + 1 }, (_, i) => ({ id: `F${i}`, texto: "a" })) }, 413],
      [{ ...valido, pergunta: "a".repeat(LIMITES_DA_LINA.perguntaMax + 1) }, 413],
    ] as const)
      expect((await rota(pedido(corpo))).status).toBe(status);
    expect(chamar).not.toHaveBeenCalled();
  });

  it("número fora do fato citado, fato inventado ou recado: nada de texto sai", () => {
    const p = { pergunta: "x", fatos };
    expect(aparar({ texto: "Ana recebe em até 1 ano.", fatos: ["F1"] }, p)).toEqual({ texto: "", fatos: [], recado: "sem-fato" });
    expect(aparar({ texto: "Ana recebe.", fatos: ["F7"] }, p).recado).toBe("sem-fato");
    expect(aparar({ texto: "Compre ações.", fatos: ["F1"], recado: "conselho" }, p)).toEqual({ texto: "", fatos: [], recado: "conselho" });
  });

  it("a instrução pede JSON e manda a ficha antes da pergunta (o começo repetido entra no cache)", () => {
    expect(CONFIG.instrucoes).toMatch(/JSON/);
    const m = CONFIG.mensagem(valido);
    expect(m.indexOf("F1 Ana")).toBeLessThan(m.indexOf("Pergunta:"));
  });

  it("o servidor nunca deixa passar o que o navegador recusa por número (mesma ficha, mesmos casos)", () => {
    const ensaio = ensaiar(familiaRivera, planoRiveraV1, regrasDemo, "2026-12-02");
    const ficha = fatosDaAjuda(contextoDaAjuda({ papel: "assessor", telas: ["ensaio"], familia: familiaRivera, ensaio, regras: regrasDemo, data: "2026-12-02", assessora: "Renata" }));
    const p = { pergunta: "x", fatos: ficha.map(({ id, texto }) => ({ id, texto })) };
    const ana = ficha.find((f) => f.texto.startsWith("Ana:"))!.id;
    for (const texto of ["Ana recebe R$ 525 mil.", "Ana recebe R$ 526 mil.", "Ana recebe em até 18 meses.", "Ana recebe em 2 anos."]) {
      const servidor = aparar({ texto, fatos: [ana] }, p).recado === "";
      const navegador = conferirRedacao({ texto, fatos: [ana] }, ficha, ["Ana"]).ok;
      if (!servidor) expect(navegador).toBe(false);
      expect(servidor).toBe(navegador);
    }
  });
});
