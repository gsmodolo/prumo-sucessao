// Vercel Function: POST /api/lina (pergunta livre → texto redigido com a ficha de fatos, conferido). Só liga as
// peças de api/_lina/. A chave é a mesma DEEPSEEK_API_KEY das outras rotas, só no servidor. Sem ela, 503, e a tela
// diz que não sabe, como antes.
import { criarChamadaDaLina, custoMaximoUsd } from "./_lina/deepseek.js";
import { criarRotaDaLina } from "./_lina/rota.js";
import { criarLimite } from "./_suspeitas/limite.js";

const rota = criarRotaDaLina({
  chave: process.env.DEEPSEEK_API_KEY,
  chamarLLM: criarChamadaDaLina(globalThis.fetch),
  // 10 perguntas por minuto por IP, 1.500 por dia e US$ 1,50 por dia (semana da avaliação).
  limite: criarLimite({ porIpPorMinuto: 10, porDia: 1500, orcamentoDiarioUsd: 1.5 }),
  agora: () => Date.now(),
  custoMaximoUsd,
});

export default {
  fetch(request: Request) {
    return rota(request);
  },
};
