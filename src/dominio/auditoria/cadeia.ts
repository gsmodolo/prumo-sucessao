// Cadeia de auditoria: cada registro guarda o hash do anterior, e adulterar qualquer campo quebra a cadeia
// (invariante 9). O hash entra por parâmetro (ver docs/arquitetura.md): o motor não depende de cripto.
import type { Caso, EstadoCaso, EventoCaso } from "../cartorio";
import type { Citacao } from "../regras";

export type Hash = (texto: string) => string;

export type Papel = "titular" | "solicitante" | "confirmador" | "herdeiro" | "interessado" | "analista" | "operacoes" | "sistema";

/** O que vai para o registro público: papel e pseudônimo, nunca nome, documento ou motivo escrito. */
export interface Lancamento {
  /** Código do caso, derivado do id por hash (o id leva o nome da família). */
  caso: string;
  /** Hash do evento inteiro (com valores, documentos e motivos), com o segredo: prende o conteúdo sem expô-lo. */
  conteudo: string;
  /** Pseudônimo de quem agiu, estável no caso; "sistema" quando ninguém agiu. */
  ator: string;
  papel: Papel;
  /** O nome do evento de domínio. */
  acao: EventoCaso["tipo"];
  instante: string;
  de: EstadoCaso | null;
  para: EstadoCaso;
  /** Regras citadas, como "A-7@1" (id@versão). */
  regras: string[];
}

export interface Registro extends Lancamento {
  n: number;
  hashAnterior: string;
  hash: string;
}

export const GENESE = "0".repeat(64);

/**
 * O ponto de controle guardado fora do sistema (ex.: junto do aviso a cada herdeiro): quantos registros havia e
 * o hash do último. Sem ele, quem apaga o fim da cadeia ou refaz todos os hashes passa na verificação.
 */
export interface Ancora {
  registros: number;
  ultimo: string;
}

export type Verificacao = { ok: true; registros: number; ultimo: string } | { ok: false; n: number; motivo: string };

/** Ordem fixa dos campos: a mesma entrada dá sempre o mesmo texto, e portanto o mesmo hash. */
function serializar(r: Omit<Registro, "hash">): string {
  return JSON.stringify([r.n, r.caso, r.conteudo, r.ator, r.papel, r.acao, r.instante, r.de, r.para, r.regras, r.hashAnterior]);
}

export function anexar(cadeia: readonly Registro[], l: Lancamento, hash: Hash): Registro[] {
  const semHash = {
    caso: l.caso,
    conteudo: l.conteudo,
    ator: l.ator,
    papel: l.papel,
    acao: l.acao,
    instante: l.instante,
    de: l.de,
    para: l.para,
    regras: [...l.regras],
    n: cadeia.length,
    hashAnterior: cadeia.at(-1)?.hash ?? GENESE,
  };
  return [...cadeia, { ...semHash, hash: hash(serializar(semHash)) }];
}

/**
 * Refaz cada hash e cada elo, do começo ao fim; para no primeiro registro que não confere.
 * Com a âncora, também acusa registro apagado no fim e cadeia refeita inteira.
 */
export function verificar(cadeia: readonly Registro[], hash: Hash, ancora?: Ancora): Verificacao {
  for (let i = 0; i < cadeia.length; i++) {
    const r = cadeia[i]!;
    if (r.n !== i) return { ok: false, n: i, motivo: `O registro na posição ${i} diz ser o ${r.n}: falta ou sobra registro antes dele.` };
    const anterior = i === 0 ? GENESE : cadeia[i - 1]!.hash;
    if (r.hashAnterior !== anterior) return { ok: false, n: i, motivo: `O registro ${i} não aponta o hash do registro anterior.` };
    if (r.hash !== hash(serializar(r))) return { ok: false, n: i, motivo: `O conteúdo do registro ${i} não confere com o hash dele.` };
  }
  if (ancora && ancora.registros > 0) {
    const n = ancora.registros - 1;
    if (cadeia.length < ancora.registros) {
      return { ok: false, n: cadeia.length, motivo: `Faltam registros. O ponto de controle guardado fora do sistema conta ${ancora.registros}.` };
    }
    if (cadeia[n]!.hash !== ancora.ultimo) {
      return { ok: false, n, motivo: `O registro ${n} não bate com o ponto de controle guardado fora do sistema. A corrente foi refeita.` };
    }
  }
  return { ok: true, registros: cadeia.length, ultimo: cadeia.at(-1)?.hash ?? GENESE };
}

/** Confere os eventos guardados (com valores e motivos) contra o hash de conteúdo de cada registro. */
export function conferirEventos(
  cadeia: readonly Registro[],
  caso: Caso,
  eventos: readonly EventoCaso[],
  hash: Hash,
  segredo: string,
): { ok: true } | { ok: false; n: number; motivo: string } {
  if (eventos.length !== cadeia.length) return { ok: false, n: Math.min(eventos.length, cadeia.length), motivo: "O número de eventos não é o de registros." };
  const esperados = lancamentosDoCaso(caso, eventos, hash, segredo);
  const n = esperados.findIndex((l, i) => l.conteudo !== cadeia[i]!.conteudo);
  return n === -1 ? { ok: true } : { ok: false, n, motivo: `O evento ${n} guardado não confere com o registro ${n}.` };
}

const citar = (c: Citacao) => `${c.id}@${c.versao}`;

function quemAgiu(e: EventoCaso): string | null {
  return "por" in e ? e.por : null;
}

function papelNoEvento(caso: Caso, e: EventoCaso, ator: string | null): Papel {
  if (ator === null) return "sistema";
  if (ator === caso.titularId) return "titular";
  if (ator === caso.analistaId) return "analista";
  if (ator === caso.executorId) return "operacoes";
  if (e.tipo === "ConfirmacaoRecebida") return "confirmador";
  if (ator === caso.solicitanteId) return "solicitante";
  if (caso.herdeiros.includes(ator)) return "herdeiro";
  return "interessado";
}

function regrasDoEvento(e: EventoCaso): string[] {
  switch (e.tipo) {
    case "CasoAberto":
    case "VerificacaoConcluida":
      return [citar(e.regra)];
    case "ParecerEmitido":
    case "SaidaExecutada":
      return e.regras.map(citar);
    default:
      return [];
  }
}

/**
 * Um lançamento por evento, sem dado pessoal: pessoas e caso viram pseudônimos estáveis. O `segredo` é do
 * cartório e fica fora do registro público: sem ele, um dicionário de nomes não refaz os pseudônimos.
 */
export function lancamentosDoCaso(caso: Caso, eventos: readonly EventoCaso[], hash: Hash, segredo: string): Lancamento[] {
  const codigo = `c-${hash(`caso|${segredo}|${caso.id}`).slice(0, 8)}`;
  const pseudonimo = (id: string) => `p-${hash(`pessoa|${segredo}|${caso.id}|${id}`).slice(0, 8)}`;
  return eventos.map((e) => {
    const ator = quemAgiu(e);
    return {
      caso: codigo,
      conteudo: hash(`evento|${segredo}|${JSON.stringify(e)}`),
      ator: ator === null ? "sistema" : pseudonimo(ator),
      papel: papelNoEvento(caso, e, ator),
      acao: e.tipo,
      instante: e.data,
      de: e.de,
      para: e.para,
      regras: regrasDoEvento(e),
    };
  });
}
