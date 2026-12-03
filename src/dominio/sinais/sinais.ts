// Sinais → suspeitas → eventos de vida. Uma suspeita nunca muda nada sozinha; só o evento que o
// assessor confirma muda os fatos da família e, com eles, o ensaio (invariante 2).
// O extrator (LLM ou resposta gravada) só sugere: o motor confere cada sugestão antes de virar suspeita.
// Função pura: a data entra por parâmetro.
import type { Familia } from "../cadastro";

export type FonteDoSinal = "suitability" | "reuniao" | "cliente" | "lei" | "base-de-obitos";
export type TipoDeEvento = "mudanca-de-pais" | "uniao" | "separacao" | "nascimento" | "obito";

/** O que o extrator devolve, ainda sem conferência. */
export interface SuspeitaExtraida {
  tipo: TipoDeEvento;
  pessoaId: string;
  /** Só na mudança de país: para onde a pessoa vai. */
  pais?: string;
  /** O pedaço do texto recebido que sustenta a suspeita. */
  trecho: string;
}

export interface Suspeita extends SuspeitaExtraida {
  id: string;
  fonte: FonteDoSinal;
  /** Data ISO em que o sinal chegou. */
  recebidaEm: string;
  estado: "aberta" | "confirmada" | "descartada";
}

/** Uma suspeita confirmada pelo assessor. */
export interface EventoDeVida extends SuspeitaExtraida {
  suspeitaId: string;
  fonte: FonteDoSinal;
  /** Data ISO da confirmação: "último evento confirmado em [data]". */
  confirmadoEm: string;
}

export interface Sinais {
  suspeitas: Suspeita[];
  eventos: EventoDeVida[];
}

export const sinaisVazios: Sinais = { suspeitas: [], eventos: [] };

export interface SinalRecebido {
  fonte: FonteDoSinal;
  /** O texto que o extrator leu (anotação da reunião ou respostas do suitability). */
  texto: string;
  extraidas: readonly SuspeitaExtraida[];
  familia: Familia;
  /** Países que o motor conhece (as jurisdições com regras). */
  paises: readonly string[];
  data: string;
}

export interface ResultadoSinal {
  sinais: Sinais;
  criadas: Suspeita[];
  recusadas: { suspeita: SuspeitaExtraida; motivo: string }[];
}

/**
 * A porta da LLM: lê um texto livre e sugere suspeitas. O adaptador real chama a rede; em teste e
 * sem chave, usa a resposta gravada. O motor nunca confia na sugestão sem conferir (`receberSinal`).
 */
export type ExtratorDeSuspeitas = (texto: string, familia: Familia) => Promise<{ extraidas: SuspeitaExtraida[]; origem: "llm" | "reserva" }>;

/** Normaliza para comparar trechos: minúsculas e espaços simples. */
const normal = (s: string) => s.toLocaleLowerCase("pt-BR").replace(/\s+/g, " ").trim();

export function receberSinal(sinais: Sinais, sinal: SinalRecebido): ResultadoSinal {
  const criadas: Suspeita[] = [];
  const recusadas: ResultadoSinal["recusadas"] = [];
  const texto = normal(sinal.texto);
  for (const s of sinal.extraidas) {
    const motivo = conferir(s, texto, sinal);
    if (motivo) {
      recusadas.push({ suspeita: s, motivo });
      continue;
    }
    const pais = s.tipo === "mudanca-de-pais" ? s.pais : undefined;
    const igual = [...sinais.suspeitas, ...criadas].find(
      (x) => x.estado !== "descartada" && x.tipo === s.tipo && x.pessoaId === s.pessoaId && x.pais === pais,
    );
    if (igual) {
      recusadas.push({ suspeita: s, motivo: igual.estado === "aberta" ? "Essa mudança já está na lista para conferir." : "Essa mudança já foi confirmada." });
      continue;
    }
    criadas.push({
      id: `s${sinais.suspeitas.length + criadas.length + 1}`,
      fonte: sinal.fonte,
      tipo: s.tipo,
      pessoaId: s.pessoaId,
      ...(pais === undefined ? {} : { pais }),
      trecho: s.trecho.trim(),
      recebidaEm: sinal.data,
      estado: "aberta",
    });
  }
  return { sinais: { ...sinais, suspeitas: [...sinais.suspeitas, ...criadas] }, criadas, recusadas };
}

/** Todas as pessoas da família, titular incluído (ele também pode mudar de país). */
const pessoasDe = (familia: Familia) => [familia.titular, ...familia.pessoas];

function conferir(s: SuspeitaExtraida, texto: string, sinal: SinalRecebido): string | null {
  const trecho = normal(s.trecho ?? "");
  if (trecho === "" || !texto.includes(trecho)) return "O trecho não aparece no texto recebido.";
  const pessoa = pessoasDe(sinal.familia).find((p) => p.id === s.pessoaId);
  if (!pessoa) return `${s.pessoaId} não está na família.`;
  // O óbito do titular não entra por aqui: quem abre a sucessão é o cartório.
  if (s.tipo === "obito" && sinal.fonte === "base-de-obitos" && sinal.familia.titular.id === s.pessoaId) {
    return `${pessoa.nome} é o titular: o óbito do titular segue pelo cartório, não pela base de óbitos.`;
  }
  if (s.tipo === "mudanca-de-pais") {
    if (!s.pais) return "A mudança de país precisa dizer para qual país.";
    if (!sinal.paises.includes(s.pais)) return `O país ${s.pais} não tem regras no Prumo.`;
    if (pessoa.residencia === s.pais) return `${pessoa.nome} já mora no país ${s.pais}.`;
  }
  return null;
}

export type ResultadoDecisao = { ok: true; sinais: Sinais } | { ok: false; motivo: string };
export type ResultadoConfirmacao = { ok: true; sinais: Sinais; evento: EventoDeVida } | { ok: false; motivo: string };

function aberta(sinais: Sinais, id: string): Suspeita | string {
  const s = sinais.suspeitas.find((x) => x.id === id);
  if (!s) return `A suspeita ${id} não existe.`;
  if (s.estado !== "aberta") return `A suspeita ${id} já foi ${s.estado}.`;
  return s;
}

const marcar = (sinais: Sinais, id: string, estado: Suspeita["estado"]) =>
  sinais.suspeitas.map((x) => (x.id === id ? { ...x, estado } : x));

/** O assessor confirma: a suspeita vira evento de vida, e só ele muda os fatos da família (invariante 2). */
export function confirmarSuspeita(sinais: Sinais, id: string, data: string): ResultadoConfirmacao {
  const s = aberta(sinais, id);
  if (typeof s === "string") return { ok: false, motivo: s };
  const evento: EventoDeVida = {
    suspeitaId: s.id,
    fonte: s.fonte,
    tipo: s.tipo,
    pessoaId: s.pessoaId,
    ...(s.pais === undefined ? {} : { pais: s.pais }),
    trecho: s.trecho,
    confirmadoEm: data,
  };
  return { ok: true, sinais: { suspeitas: marcar(sinais, id, "confirmada"), eventos: [...sinais.eventos, evento] }, evento };
}

/** O assessor descarta: a suspeita fica no histórico como descartada, sem efeito nenhum. */
export function descartarSuspeita(sinais: Sinais, id: string): ResultadoDecisao {
  const s = aberta(sinais, id);
  if (typeof s === "string") return { ok: false, motivo: s };
  return { ok: true, sinais: { ...sinais, suspeitas: marcar(sinais, id, "descartada") } };
}

/**
 * A família depois dos eventos confirmados, na ordem, só no cadastro: a mudança de país muda a residência.
 * União, separação e nascimento ficam registrados, e a ficha muda pela mão do assessor, porque pedem dados que
 * a anotação não traz. O óbito confirmado também muda os fatos, mas junto com o plano: ver `aplicarEventosAosFatos`
 * (`obitos.ts`), que é o que as telas usam.
 */
export function aplicarEventos(familia: Familia, eventos: readonly EventoDeVida[]): Familia {
  let f = familia;
  for (const e of eventos) {
    if (e.tipo !== "mudanca-de-pais" || !e.pais) continue;
    const pais = e.pais;
    if (f.titular.id === e.pessoaId) f = { ...f, titular: { ...f.titular, residencia: pais } };
    else f = { ...f, pessoas: f.pessoas.map((p) => (p.id === e.pessoaId ? { ...p, residencia: pais } : p)) };
  }
  return f;
}

const TIPOS_DE_EVENTO: readonly TipoDeEvento[] = ["mudanca-de-pais", "uniao", "separacao", "nascimento", "obito"];

/**
 * Confere o formato que a LLM devolve: `{ suspeitas: [{ tipo, pessoaId, pais?, trecho }] }`.
 * Fora do contrato, a resposta inteira é recusada e o adaptador usa a reserva.
 */
export function validarSuspeitasExtraidas(json: unknown): { ok: true; extraidas: SuspeitaExtraida[] } | { ok: false; erro: string } {
  const lista = (json as { suspeitas?: unknown } | null)?.suspeitas;
  if (typeof json !== "object" || json === null || !Array.isArray(lista)) return { ok: false, erro: "A resposta não traz a lista de suspeitas." };
  const extraidas: SuspeitaExtraida[] = [];
  for (const [i, item] of lista.entries()) {
    const s = item as Record<string, unknown> | null;
    if (typeof s !== "object" || s === null) return { ok: false, erro: `Suspeita ${i + 1} não é um objeto.` };
    if (!TIPOS_DE_EVENTO.includes(s.tipo as TipoDeEvento)) return { ok: false, erro: `Suspeita ${i + 1}: tipo desconhecido.` };
    if (typeof s.pessoaId !== "string" || typeof s.trecho !== "string") return { ok: false, erro: `Suspeita ${i + 1}: falta pessoa ou trecho.` };
    if (s.pais !== undefined && s.pais !== null && typeof s.pais !== "string") return { ok: false, erro: `Suspeita ${i + 1}: país inválido.` };
    extraidas.push({ tipo: s.tipo as TipoDeEvento, pessoaId: s.pessoaId, ...(typeof s.pais === "string" ? { pais: s.pais } : {}), trecho: s.trecho });
  }
  return { ok: true, extraidas };
}
