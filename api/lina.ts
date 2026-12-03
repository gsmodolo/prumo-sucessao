// Vercel Function: POST /api/lina (pergunta livre → texto redigido com a ficha de fatos, conferido). Só liga as
// peças de api/_lina/. A chave é a mesma DEEPSEEK_API_KEY das outras rotas, só no servidor. Sem ela, 503, e a tela
// diz que não sabe, como antes.
import { criarChamadaDaLina, custoMaximoUsd } from "./_lina/deepseek.js";
import { criarRotaDaLina } from "./_lina/rota.js";
import { criarLimite } from "./_suspeitas/limite.js";

const rota = criarRotaDaLina({
  chave: process.env.DEEPSEEK_API_KEY,
  chamarLLM: criarChamadaDaLina(globalThis.fetch),
  // 6 perguntas por minuto por IP, 300 por dia e US$ 0,30 por dia.
  limite: criarLimite({ porIpPorMinuto: 6, porDia: 300, orcamentoDiarioUsd: 0.3 }),
  agora: () => Date.now(),
  custoMaximoUsd,
});

export default {
  fetch(request: Request) {
    return rota(request);
  },
};
