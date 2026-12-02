// Vercel Function: POST /api/propostas (lei nova → sugestão de regras). Só liga as peças de api/_propostas/.
// A chave é a mesma DEEPSEEK_API_KEY da rota de suspeitas, só no servidor. Sem ela, 503, e a tela usa a
// proposta de exemplo. Limite próprio, menor que o das anotações: leis são raras e as respostas, maiores.
import { criarChamadaDeepSeekDaLei, custoMaximoUsd } from "./_propostas/deepseek.js";
import { criarRotaDePropostas } from "./_propostas/rota.js";
import { criarLimite } from "./_suspeitas/limite.js";

const rota = criarRotaDePropostas({
  chave: process.env.DEEPSEEK_API_KEY,
  chamarLLM: criarChamadaDeepSeekDaLei(globalThis.fetch),
  // 3 leituras por minuto por IP, 100 por dia e US$ 0,25 por dia.
  limite: criarLimite({ porIpPorMinuto: 3, porDia: 100, orcamentoDiarioUsd: 0.25 }),
  agora: () => Date.now(),
  custoMaximoUsd,
});

export default {
  fetch(request: Request) {
    return rota(request);
  },
};
