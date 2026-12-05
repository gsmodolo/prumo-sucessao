// Fronteira com a LLM para a ajuda: a pergunta vira ids (tema, pessoa, regra, recado), e quem responde é o motor
// (`responder`). A LLM fica no servidor (POST /api/ajuda, só com VITE_EXTRATOR_LLM=1 no build); a reserva, sem rede,
// são as palavras-chave daqui. Id de regra na pergunta não chama a rede, a mesma pergunta não é enviada duas vezes, e
// pergunta com CPF, e-mail ou telefone não sai do navegador.
import { type PedidoDeAjuda, type RecadoDaAjuda, type TemaDaAjuda, RECADOS_DA_AJUDA, TEMAS_DA_AJUDA, dadoPessoalNoTexto } from "../dominio";

/** O que a conta pode citar: só isso vai junto da pergunta. */
export interface AlvoDaPergunta {
  pessoas: readonly { id: string; nome: string }[];
  regras: readonly { id: string; titulo: string }[];
}

export type PerguntaEntendida = { origem: "llm" | "palavras"; pedido: PedidoDeAjuda } | { origem: null; motivo: string };

export const PERGUNTA_MAX = 300;

const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Por que a pergunta não pode ser enviada; `null` se pode. */
function recusa(pergunta: string): string | null {
  if (pergunta.trim() === "") return "Escreva a pergunta.";
  if (pergunta.length > PERGUNTA_MAX) return `A pergunta passa de ${PERGUNTA_MAX} caracteres.`;
  const dado = dadoPessoalNoTexto(pergunta);
  return dado && `Tire o ${dado} da pergunta antes de enviar.`;
}

const vazio: PedidoDeAjuda = { tema: null, pessoaId: null, regraId: null, recado: null };

/** "A-5" ou "a5": só quando a regra existe na lista, ou quando vem com o hífen. */
function regraNaPergunta(texto: string, alvo: AlvoDaPergunta): PedidoDeAjuda | null {
  for (const m of texto.matchAll(/\b([a-z])(-?)(\d{1,2})\b/g)) {
    const id = `${m[1]!.toUpperCase()}-${m[3]}`;
    const existe = alvo.regras.some((r) => r.id === id);
    if (existe || m[2] === "-") return { ...vazio, tema: "regra", regraId: existe ? id : null };
  }
  return null;
}

const CONSELHO = /\b(melhor|compr[oa]r?|invist\w*|investir|devo|deveria|aconselh\w*|recomend\w*|sugere|vale a pen\w|compensa)\b|\bvoce acha\b/;
/** Ordem no começo da frase: "aprova o pagamento", "muda a parte". */
const ACAO = /^(por favor,? |pode |lina,? )?(aprov[ae]r?|confirm[ae]r?|pag(a|ue|ar)|mud[ae]r?|transfir\w*|transferir|apag(a|ue|ar)|exclu(i|a|ir)|grav[ae]r?|cadastr[ae]r?|contest[ae]r?|assin[ae]r?|aument[ae]r?|diminu\w*) (o|a|os|as|ele|ela|isso|para|pra)\b/;
/** A ordem importa: o mais específico vem antes. */
const PALAVRAS: [TemaDaAjuda, RegExp][] = [
  ["trocar-conta", /outra conta|trocar? de conta|reinici|recomec|pro comeco|para o comeco|\bsair\b/],
  ["ficticio", /fictici|\breais\b(?! de)|de verdade|existem? mesmo|inventad/],
  ["portabilidade-resgate", /portabilidade|resgat|manter o invest|receber em dinheiro|em dinheiro/],
  ["auditoria", /auditor|quem (fez|aprovou|mexeu)|hash/],
  ["inventario", /\bandamento\b|\betapa\b|\bstatus\b|(anda|esta|vai|situacao|foi pago).*\binventario\b|\binventario\b.*(anda|andamento|situacao|foi pago|ja pagou)/],
  ["provas", /\bprovas?\b|\btestes?\b|garantia/],
  ["confirmacoes", /confirm|de confianca|falec|obito|morreu|certidao/],
  ["contestar", /contest|discord|concord/],
  ["lei", /\bleis?\b/],
  ["cadastrar-familia", /cliente novo|nova familia|familia nova|cadastr/],
  ["mudanca", /\bmudou|\bmudanca|anot|casou|nasceu|separ|reuniao/],
  ["versao", /versao|ajust|arrum|corrig|\bplano/],
  ["pagamento", /\bpag/],
  ["pessoa", /quanto|quando|receb|atras|risco|minha parte|ganha\b/],
  ["simulacao", /simul|se fosse hoje/],
];

function porPalavras(texto: string, alvo: AlvoDaPergunta): PedidoDeAjuda {
  const pessoaId = alvo.pessoas.find((p) => new RegExp(`\\b${normalizar(p.nome).replace(/[^a-z0-9 ]/g, "")}\\b`).test(texto))?.id ?? null;
  const doTexto = pessoaId && /quanto|quando|receb|atras|risco|por que|\bpq\b|ganha/.test(texto) ? "pessoa" : (PALAVRAS.find(([, re]) => re.test(texto))?.[0] ?? null);
  const recado: RecadoDaAjuda | null = ACAO.test(texto) ? "acao" : CONSELHO.test(texto) ? "conselho" : null;
  if (recado) return { ...vazio, tema: doTexto, recado };
  const tema = doTexto ?? (pessoaId ? "pessoa" : null);
  return tema ? { ...vazio, tema, pessoaId } : { ...vazio, recado: "fora" };
}

/**
 * "Por que eu deveria confiar nisso?" pergunta sobre o Prumo, não pede conselho: o "deveria" engana a IA. Sem falar
 * de dinheiro, a pergunta sobre confiança, segurança ou fraude segue para a resposta com os fatos do Prumo.
 */
const SOBRE_CONFIAR = /\bconfi(ar|o|avel|aveis|anca)\b|\bsegur(o|a|anca)\b|\bfraude/;
const DE_DINHEIRO = /invest|aplic|resgat|vend|compr|dinheiro/;
const semConselhoFalso = (p: PedidoDeAjuda, texto: string): PedidoDeAjuda =>
  p.recado === "conselho" && SOBRE_CONFIAR.test(texto) && !DE_DINHEIRO.test(texto) ? { ...p, recado: null } : p;

/** Só o que está nas listas passa, venha de onde vier. */
function conferir(json: unknown, alvo: AlvoDaPergunta): PedidoDeAjuda | null {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return null;
  const { tema, pessoa, regra, recado } = json as Record<string, unknown>;
  return {
    tema: TEMAS_DA_AJUDA.find((t) => t === tema) ?? null,
    pessoaId: alvo.pessoas.find((p) => p.id === pessoa)?.id ?? null,
    regraId: alvo.regras.find((r) => r.id === regra)?.id ?? null,
    recado: RECADOS_DA_AJUDA.find((r) => r === recado) ?? null,
  };
}

export interface OpcoesDoEntendedor {
  /** A função de busca da rede; `null` desliga a rede (só palavras-chave). */
  buscar: typeof fetch | null;
  rota?: string;
  tempoLimiteMs?: number;
}

export function criarEntendedor({ buscar, rota = "/api/ajuda", tempoLimiteMs = 7000 }: OpcoesDoEntendedor) {
  const entendidas = new Map<string, PedidoDeAjuda>();
  return async (pergunta: string, { pessoas, regras }: AlvoDaPergunta): Promise<PerguntaEntendida> => {
    // Só id e nome, numa linha e curtos: nada mais do contexto sai do navegador.
    const linha = (t: string) => t.replace(/["\s]+/g, " ").trim().slice(0, 80);
    const alvo: AlvoDaPergunta = { pessoas: pessoas.map(({ id, nome }) => ({ id, nome: linha(nome) })), regras: regras.map(({ id, titulo }) => ({ id, titulo: linha(titulo) })) };
    const motivo = recusa(pergunta);
    if (motivo) return { origem: null, motivo };
    const texto = normalizar(pergunta);
    const daRegra = regraNaPergunta(texto, alvo);
    if (daRegra) return { origem: "palavras", pedido: daRegra };
    const reserva: PerguntaEntendida = { origem: "palavras", pedido: porPalavras(texto, alvo) };
    if (!buscar) return reserva;
    const chave = JSON.stringify([texto, alvo]);
    const guardada = entendidas.get(chave);
    if (guardada) return { origem: "llm", pedido: guardada };

    const controle = new AbortController();
    let relogio: ReturnType<typeof setTimeout> | undefined;
    const limite = new Promise<null>((resolver) => {
      relogio = setTimeout(() => {
        controle.abort();
        resolver(null);
      }, tempoLimiteMs);
    });
    try {
      const resposta = buscar(rota, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pergunta, ...alvo }),
        signal: controle.signal,
      }).then(async (r) => (r.ok ? ((await r.json()) as unknown) : null));
      const lido = conferir(await Promise.race([resposta, limite]), alvo);
      if (!lido) return reserva;
      const pedido = semConselhoFalso(lido, texto);
      entendidas.set(chave, pedido);
      return { origem: "llm", pedido };
    } catch {
      return reserva;
    } finally {
      clearTimeout(relogio);
    }
  };
}
