// Vercel Function: POST /api/familias (texto do assessor → pessoas e bens lidos). Só liga as peças de api/_familias/.
// A chave é a mesma DEEPSEEK_API_KEY das outras rotas, só no servidor. Sem ela, 503, e a tela usa o texto de exemplo.
import { criarChamadaDaFamilia, custoMaximoUsd } from "./_familias/deepseek.js";
import { criarRotaDeFamilias } from "./_familias/rota.js";
import { criarLimite } from "./_suspeitas/limite.js";

const rota = criarRotaDeFamilias({
  chave: process.env.DEEPSEEK_API_KEY,
  chamarLLM: criarChamadaDaFamilia(globalThis.fetch),
  // 3 leituras por minuto por IP, 60 por dia e US$ 0,10 por dia.
  limite: criarLimite({ porIpPorMinuto: 3, porDia: 60, orcamentoDiarioUsd: 0.1 }),
  agora: () => Date.now(),
  custoMaximoUsd,
});

export default {
  fetch(request: Request) {
    return rota(request);
  },
};
