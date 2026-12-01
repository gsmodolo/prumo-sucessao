// Prova ao vivo, opcional e fora do CI: chama a DeepSeek de verdade com a anotação FICTÍCIA da demo.
// Rodar: PRUMO_LLM_VIVO=1 node --env-file=.env node_modules/vitest/vitest.mjs run api/_suspeitas/deepseek.vivo
// Sem as duas variáveis, o teste é pulado (o `npm test` e o CI nunca gastam).
import { describe, expect, it } from "vitest";
import { criarChamadaDeepSeek } from "./deepseek.js";
import { criarLimite } from "./limite.js";
import { criarRota } from "./rota.js";

const chave = process.env.DEEPSEEK_API_KEY;
const ligado = process.env.PRUMO_LLM_VIVO === "1" && !!chave;

const texto = [
  "Revisão semestral com o Carlos (FICTÍCIA).",
  "Perfil de investidor sem mudanças.",
  "Ele contou que a Ana vai morar no país B no ano que vem, por causa do trabalho.",
  "A Sofia começou na escola nova.",
  "Próxima revisão em seis meses.",
].join(" ");
const pessoas = [
  { id: "carlos", nome: "Carlos Rivera", residencia: "A" },
  { id: "ana", nome: "Ana Rivera", residencia: "A" },
  { id: "bruno", nome: "Bruno Rivera", residencia: "A" },
  { id: "sofia", nome: "Sofia Rivera", residencia: "A" },
];

describe.skipIf(!ligado)("DeepSeek ao vivo", () => {
  it("na anotação da demo, aponta a mudança da Ana para o país B com um trecho literal", async () => {
    const rota = criarRota({ chave, chamarLLM: criarChamadaDeepSeek(fetch), limite: criarLimite({ porIpPorMinuto: 5, porDia: 5, orcamentoDiarioUsd: 0.01 }), agora: Date.now });
    const inicio = Date.now();
    const r = await rota(new Request("https://prumo.test/api/suspeitas", { method: "POST", body: JSON.stringify({ texto, pessoas }) }));
    const ms = Date.now() - inicio;
    const corpo = (await r.json()) as { suspeitas: { tipo: string; pessoaId: string; pais?: string; trecho: string }[] };
    console.log(`DeepSeek: ${r.status} em ${ms} ms →`, JSON.stringify(corpo));
    expect(r.status).toBe(200);
    expect(ms).toBeLessThan(8000);
    const ana = corpo.suspeitas.find((s) => s.pessoaId === "ana");
    expect(ana).toMatchObject({ tipo: "mudanca-de-pais", pais: "B" });
    expect(texto.toLowerCase()).toContain(ana!.trecho.toLowerCase());
  }, 15_000);
});
