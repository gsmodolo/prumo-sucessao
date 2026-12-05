// Vercel Function: POST /api/ajuda (pergunta → tema, pessoa e regra por id). Só liga as peças de api/_ajuda/.
// A chave é a mesma DEEPSEEK_API_KEY das outras rotas, só no servidor. Sem ela, 503, e a tela usa palavras-chave.
import { criarChamadaDaAjuda, custoMaximoUsd } from "./_ajuda/deepseek.js";
import { criarRotaDeAjuda } from "./_ajuda/rota.js";
import { criarLimite } from "./_suspeitas/limite.js";

const rota = criarRotaDeAjuda({
  chave: process.env.DEEPSEEK_API_KEY,
  chamarLLM: criarChamadaDaAjuda(globalThis.fetch),
  // 15 perguntas por minuto por IP, 2.000 por dia e US$ 0,40 por dia (semana da avaliação).
  limite: criarLimite({ porIpPorMinuto: 15, porDia: 2000, orcamentoDiarioUsd: 0.4 }),
  agora: () => Date.now(),
  custoMaximoUsd,
});

export default {
  fetch(request: Request) {
    return rota(request);
  },
};
