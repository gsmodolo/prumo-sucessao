// A rota POST /api/ajuda: a LLM só entende a pergunta e escolhe ids. Quem responde é o motor, no navegador
// (`responder`). Tudo o que não está nas listas recebidas sai vazio, então nenhum texto da LLM chega à tela.
// Pergunta com CPF, e-mail ou telefone é recusada antes de qualquer chamada. Nada daqui importa de src/.
import { type Chamada, type DepsDaRota, type Lido, criarRotaDaLLM } from "../_comum/rota.js";
import { dadoPessoalNoTexto } from "../_familias/rota.js";

export interface PedidoDeAjuda {
  pergunta: string;
  /** Só o que a conta pode ver. */
  pessoas: { id: string; nome: string }[];
  regras: { id: string; titulo: string }[];
}
export type ChamarLLMDaAjuda = Chamada<PedidoDeAjuda>;

export const LIMITES_DA_AJUDA = { perguntaMax: 300, pessoasMax: 25, regrasMax: 60, nomeMax: 80 } as const;

/** Cópia dos temas do motor (`TEMAS_DA_AJUDA`), com o que cada um responde; o teste da rota confere os dois. */
export const TEMAS = {
  "cadastrar-familia": "como cadastrar família ou cliente novo",
  simulacao: "o que é a aba E se fosse hoje, ou a simulação",
  versao: "como ajustar o plano ou salvar nova versão",
  lei: "como entra uma lei nova",
  mudanca: "onde anotar mudança na família ou ler anotação",
  confirmacoes: "quantas pessoas confirmam o óbito e por quê",
  contestar: "como alguém discorda ou contesta",
  "portabilidade-resgate": "diferença entre manter o investimento e receber em dinheiro",
  pagamento: "quando e quem paga",
  inventario: "como anda o inventário ou o caso no cartório: em que etapa está, o que falta, se já foi pago",
  auditoria: "como ver quem fez o quê",
  provas: "o que é a aba Provas",
  ficticio: "os dados e as leis são reais?",
  pessoa: "quanto e quando uma pessoa recebe, e por que atrasa ou está em risco",
  regra: "o que diz uma regra citada",
  "trocar-conta": "trocar de conta, reiniciar ou sair",
} as const;
export const RECADOS = ["conselho", "acao", "fora"] as const;

const ehLista = (v: unknown, max: number): v is Record<string, unknown>[] => Array.isArray(v) && v.length <= max && v.every((x) => typeof x === "object" && x !== null);
const curto = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= LIMITES_DA_AJUDA.nomeMax && !/[\n\r"]/.test(v);
const id = (v: unknown): v is string => typeof v === "string" && /^[\w-]{1,60}$/.test(v);

function lerPedido(corpo: unknown): Lido<PedidoDeAjuda> {
  const c = corpo as { pergunta?: unknown; pessoas?: unknown; regras?: unknown } | null;
  if (typeof c?.pergunta !== "string" || c.pergunta.trim() === "") return { ok: false, status: 400, erro: "Falta a pergunta." };
  if (c.pergunta.length > LIMITES_DA_AJUDA.perguntaMax) return { ok: false, status: 413, erro: "Pergunta longa demais." };
  const dado = dadoPessoalNoTexto(c.pergunta);
  if (dado) return { ok: false, status: 400, erro: `Tire o ${dado} da pergunta antes de enviar.` };
  const { pessoas = [], regras = [] } = c;
  if (!Array.isArray(pessoas) || !Array.isArray(regras)) return { ok: false, status: 400, erro: "pessoas e regras são listas." };
  if (pessoas.length > LIMITES_DA_AJUDA.pessoasMax || regras.length > LIMITES_DA_AJUDA.regrasMax) return { ok: false, status: 413, erro: "Listas longas demais." };
  if (!ehLista(pessoas, LIMITES_DA_AJUDA.pessoasMax) || !pessoas.every((p) => id(p.id) && curto(p.nome))) return { ok: false, status: 400, erro: "pessoas fora do formato." };
  if (!ehLista(regras, LIMITES_DA_AJUDA.regrasMax) || !regras.every((r) => id(r.id) && curto(r.titulo))) return { ok: false, status: 400, erro: "regras fora do formato." };
  return {
    ok: true,
    pedido: {
      pergunta: c.pergunta,
      pessoas: pessoas.map((p) => ({ id: p.id as string, nome: p.nome as string })),
      regras: regras.map((r) => ({ id: r.id as string, titulo: r.titulo as string })),
    },
  };
}

/** Só ids das listas; o resto vira vazio. */
function aparar(json: unknown, pedido: PedidoDeAjuda): { tema: string; pessoa: string; regra: string; recado: string } | null {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return null;
  const { tema, pessoa, regra, recado } = json as Record<string, unknown>;
  const da = (v: unknown, lista: readonly string[]) => (typeof v === "string" && lista.includes(v) ? v : "");
  return {
    tema: da(tema, Object.keys(TEMAS)),
    pessoa: da(pessoa, pedido.pessoas.map((p) => p.id)),
    regra: da(regra, pedido.regras.map((r) => r.id)),
    recado: da(recado, RECADOS),
  };
}

export const criarRotaDeAjuda = (deps: DepsDaRota<PedidoDeAjuda>) => criarRotaDaLLM(lerPedido, aparar, deps);
