// Vercel Function: POST /api/suspeitas. Só liga as peças de api/_suspeitas/ (as pastas com "_" não
// viram rota). A chave vem de DEEPSEEK_API_KEY, variável de ambiente do servidor na Vercel: nunca vai
// para o navegador (não tem o prefixo VITE_) nem para o repositório. Sem ela, a rota responde 503 e a
// tela usa a leitura de reserva. O estado do limite vive enquanto a instância da função estiver viva.
import { criarChamadaDeepSeek, custoMaximoUsd } from "./_suspeitas/deepseek.js";
import { criarLimite } from "./_suspeitas/limite.js";
import { criarRota } from "./_suspeitas/rota.js";

const rota = criarRota({
  chave: process.env.DEEPSEEK_API_KEY,
  chamarLLM: criarChamadaDeepSeek(globalThis.fetch),
  // 5 leituras por minuto por IP, 300 por dia e US$ 0,50 por dia (cerca de 1 000 leituras): sobra para a
  // banca e para a demo, e um abuso esgota a cota sem custo relevante.
  limite: criarLimite({ porIpPorMinuto: 5, porDia: 300, orcamentoDiarioUsd: 0.5 }),
  agora: () => Date.now(),
  custoMaximoUsd,
});

export default {
  fetch(request: Request) {
    return rota(request);
  },
};
