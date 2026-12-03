// Fronteira com a LLM para a pergunta livre: quando nenhum tema serve, a ficha de fatos da conta (já recortada pelo
// papel no motor) e a pergunta vão a POST /api/lina, e o que volta passa por `conferirRedacao` antes de aparecer.
// Rede fora, demora, 4xx/5xx ou resposta que não passa: `null` ou recado, e a tela diz que não sabe, como antes.
// A mesma pergunta com a mesma ficha não é enviada duas vezes.
import { type ContextoDaAjuda, type Redacao, conferirRedacao, fatosDaAjuda } from "../dominio";

export interface OpcoesDoRedator {
  buscar: typeof fetch;
  rota?: string;
  tempoLimiteMs?: number;
}

export function criarRedator({ buscar, rota = "/api/lina", tempoLimiteMs = 10_000 }: OpcoesDoRedator) {
  const redigidas = new Map<string, Redacao>();
  return async (pergunta: string, contexto: ContextoDaAjuda): Promise<Redacao | null> => {
    const fatos = fatosDaAjuda(contexto);
    const corpo = JSON.stringify({ pergunta: pergunta.trim(), fatos: fatos.map(({ id, texto }) => ({ id, texto })) });
    const guardada = redigidas.get(corpo);
    if (guardada) return guardada;
    try {
      const r = await buscar(rota, { method: "POST", headers: { "content-type": "application/json" }, body: corpo, signal: AbortSignal.timeout(tempoLimiteMs) });
      if (!r.ok) return null;
      const redacao = conferirRedacao(await r.json(), fatos, contexto.pessoas.map((p) => p.nome));
      redigidas.set(corpo, redacao);
      return redacao;
    } catch {
      return null;
    }
  };
}
