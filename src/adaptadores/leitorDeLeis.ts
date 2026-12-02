// Fronteira com a LLM para as leis novas: transforma o texto colado numa sugestão de regras. A LLM fica no
// servidor (POST /api/propostas, só com VITE_PROPOSTA_LLM=1 no build); a reserva, sem rede, é a proposta
// gravada da lei de exemplo do país C. Outro texto, sem LLM, não tem leitura.
// Em qualquer caso, o motor confere a sugestão (`proporRegras`) antes de ela virar proposta.
import { sugestaoLeiC, textoLeiC } from "../dados";
import type { OrigemDaProposta } from "../dominio";

export type Leitura = { origem: OrigemDaProposta; sugestao: unknown } | { origem: null };

const normalizar = (s: string) => s.replace(/\s+/g, " ").trim();

export function lerLeiDeExemplo(texto: string): Leitura {
  return normalizar(texto) === normalizar(textoLeiC) ? { origem: "exemplo", sugestao: sugestaoLeiC } : { origem: null };
}

export interface OpcoesDoLeitor {
  /** A função de busca da rede; `null` desliga a rede (proposta de exemplo sempre). */
  buscar: typeof fetch | null;
  rota?: string;
  tempoLimiteMs?: number;
}

/**
 * Tenta a rota do servidor (a chave fica lá); sem rota configurada, com falha, demora ou resposta fora do
 * formato, usa a proposta de exemplo (só para a lei de exemplo). `existentes` são as regras de hoje, "id@versão".
 */
export function criarLeitorDeLeis({ buscar, rota = "/api/propostas", tempoLimiteMs = 15000 }: OpcoesDoLeitor) {
  return async (texto: string, existentes: readonly string[]): Promise<Leitura> => {
    if (!buscar) return lerLeiDeExemplo(texto);
    const controle = new AbortController();
    let relogio: ReturnType<typeof setTimeout> | undefined;
    const limite = new Promise<null>((resolver) => {
      relogio = setTimeout(() => {
        controle.abort();
        resolver(null);
      }, tempoLimiteMs);
    });
    try {
      const pedido = buscar(rota, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ texto, existentes }),
        signal: controle.signal,
      }).then(async (r) => (r.ok ? ((await r.json()) as unknown) : null));
      const json = (await Promise.race([pedido, limite])) as { sugestao?: unknown } | null;
      const sugestao = json?.sugestao;
      return typeof sugestao === "object" && sugestao !== null ? { origem: "llm", sugestao } : lerLeiDeExemplo(texto);
    } catch {
      return lerLeiDeExemplo(texto);
    } finally {
      clearTimeout(relogio);
    }
  };
}
