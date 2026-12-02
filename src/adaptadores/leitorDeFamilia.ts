// Fronteira com a LLM para a família nova: o texto do assessor vira pessoas e bens por conferir. A LLM fica no
// servidor (POST /api/familias, só com VITE_EXTRATOR_LLM=1 no build); a reserva, sem rede, é a leitura gravada do
// texto de exemplo. Texto com CPF, e-mail ou telefone não sai do navegador, e o mesmo texto não é lido duas vezes.
// Em qualquer caso, o motor confere a leitura (`conferirRascunho`), e ler não grava família nenhuma.
import { leituraDeFamilia, textoDeFamilia } from "../dados";
import { dadoPessoalNoTexto } from "../dominio";

export type LeituraDaFamilia =
  | { origem: "llm" | "exemplo"; leitura: unknown }
  | { origem: null; motivo: string };

export const TEXTO_MIN = 20;
export const TEXTO_MAX = 4000;

const normalizar = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

export interface OpcoesDoLeitorDeFamilia {
  /** A função de busca da rede; `null` desliga a rede (só o texto de exemplo tem leitura). */
  buscar: typeof fetch | null;
  rota?: string;
  tempoLimiteMs?: number;
}

/** Por que o texto não pode ser enviado; `null` se pode. */
function recusa(texto: string): string | null {
  if (texto.trim().length < TEXTO_MIN) return "O texto está curto. Diga quem é a família e o que ela tem.";
  if (texto.length > TEXTO_MAX) return "O texto passa de 4.000 caracteres. Corte um pedaço.";
  const dado = dadoPessoalNoTexto(texto);
  return dado && `Tire o ${dado} do texto antes de enviar.`;
}

const SEM_LEITURA = "A leitura não está disponível agora. Use o texto de exemplo ou preencha à mão.";

export function criarLeitorDeFamilia({ buscar, rota = "/api/familias", tempoLimiteMs = 15000 }: OpcoesDoLeitorDeFamilia) {
  const lidos = new Map<string, unknown>();
  return async (texto: string): Promise<LeituraDaFamilia> => {
    const motivo = recusa(texto);
    if (motivo) return { origem: null, motivo };
    const chave = normalizar(texto);
    if (chave === normalizar(textoDeFamilia)) return { origem: "exemplo", leitura: leituraDeFamilia };
    if (lidos.has(chave)) return { origem: "llm", leitura: lidos.get(chave) };
    if (!buscar) return { origem: null, motivo: SEM_LEITURA };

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
        body: JSON.stringify({ texto }),
        signal: controle.signal,
      }).then(async (r) => (r.ok ? ((await r.json()) as unknown) : null));
      const json = (await Promise.race([pedido, limite])) as { leitura?: unknown } | null;
      if (typeof json?.leitura !== "object" || json.leitura === null) return { origem: null, motivo: SEM_LEITURA };
      lidos.set(chave, json.leitura);
      return { origem: "llm", leitura: json.leitura };
    } catch {
      return { origem: null, motivo: SEM_LEITURA };
    } finally {
      clearTimeout(relogio);
    }
  };
}
