// Prova ao vivo, opcional e fora do CI: a DeepSeek lê a lei FICTÍCIA da demo e o motor aceita a sugestão.
// Rodar: PRUMO_LLM_VIVO=1 node --env-file=.env node_modules/vitest/vitest.mjs run api/_propostas/deepseek.vivo
// Sem as duas variáveis, o teste é pulado (o `npm test` e o CI nunca gastam).
import { describe, expect, it } from "vitest";
import { regrasDemo, textoLeiC } from "../../src/dados";
import { proporRegras } from "../../src/dominio";
import { criarLimite } from "../_suspeitas/limite.js";
import { criarChamadaDeepSeekDaLei, custoMaximoUsd } from "./deepseek.js";
import { criarRotaDePropostas } from "./rota.js";

const chave = process.env.DEEPSEEK_API_KEY;
const ligado = process.env.PRUMO_LLM_VIVO === "1" && !!chave;

describe.skipIf(!ligado)("DeepSeek ao vivo (leis)", () => {
  it("a lei do país C vira uma sugestão que o motor aceita, com representante e imposto", async () => {
    const rota = criarRotaDePropostas({ chave, chamarLLM: criarChamadaDeepSeekDaLei(fetch), limite: criarLimite({ porIpPorMinuto: 5, porDia: 5, orcamentoDiarioUsd: 0.02 }), agora: Date.now, custoMaximoUsd });
    const inicio = Date.now();
    const existentes = regrasDemo.map((r) => `${r.id}@${r.versao}`);
    const r = await rota(new Request("https://prumo.test/api/propostas", { method: "POST", body: JSON.stringify({ texto: textoLeiC, existentes }) }));
    const ms = Date.now() - inicio;
    expect(r.status).toBe(200);
    const { sugestao } = (await r.json()) as { sugestao: unknown };
    const p = proporRegras({ id: "vivo", textoDaLei: textoLeiC, sugestao, origem: "llm", data: "2026-12-02" }, regrasDemo);
    if (!p.ok) throw new Error(`o motor recusou: ${p.erros.join("; ")}`);
    expect(p.proposta.pais).toBe("C");
    expect(p.proposta.regras.map((x) => x.efeito.tipo).sort()).toEqual(["exige-representante-local", "imposto-de-entrada"]);
    console.info(`leitura ao vivo em ${ms} ms`);
  }, 20000);
});
