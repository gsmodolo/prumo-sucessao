// Cadeia de auditoria: cada registro guarda o hash do anterior, e adulterar qualquer campo quebra a cadeia
// (invariante 9). O hash entra por parâmetro (ver docs/arquitetura.md): o motor não depende de cripto.
import type { Caso, EventoCaso } from "../cartorio";
import type { Citacao } from "../regras";

export type Hash = (texto: string) => string;

export type Papel = "titular" | "solicitante" | "confirmador" | "herdeiro" | "interessado" | "analista" | "operacoes" | "sistema";

/** O que vai para o registro público: papel e pseudônimo, nunca nome, documento ou motivo escrito. */
export interface Lancamento {
  /** Código do caso, derivado do id por hash (o id leva o nome da família). */
  caso: string;
  /** Pseudônimo de quem agiu, estável no caso; "sistema" quando ninguém agiu. */
  ator: string;
  papel: Papel;
  /** O nome do evento de domínio. */
  acao: string;
  instante: string;
  de: string | null;
  para: string;
  /** Regras citadas, como "A-7@1" (id@versão). */
  regras: string[];
}

export interface Registro extends Lancamento {
  n: number;
  hashAnterior: string;
  hash: string;
}

export const GENESE = "0".repeat(64);

export type Verificacao = { ok: true; registros: number; ultimo: string } | { ok: false; n: number; motivo: string };

/** Ordem fixa dos campos: a mesma entrada dá sempre o mesmo texto, e portanto o mesmo hash. */
function serializar(r: Omit<Registro, "hash">): string {
  return JSON.stringify([r.n, r.caso, r.ator, r.papel, r.acao, r.instante, r.de, r.para, r.regras, r.hashAnterior]);
}

export function anexar(cadeia: readonly Registro[], l: Lancamento, hash: Hash): Registro[] {
  const semHash = {
    caso: l.caso,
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

/** Refaz cada hash e cada elo, do começo ao fim; para no primeiro registro que não confere. */
export function verificar(cadeia: readonly Registro[], hash: Hash): Verificacao {
  for (let i = 0; i < cadeia.length; i++) {
    const r = cadeia[i]!;
    if (r.n !== i) return { ok: false, n: i, motivo: `O registro na posição ${i} diz ser o ${r.n}: falta ou sobra registro antes dele.` };
    const anterior = i === 0 ? GENESE : cadeia[i - 1]!.hash;
    if (r.hashAnterior !== anterior) return { ok: false, n: i, motivo: `O registro ${i} não aponta o hash do registro anterior.` };
    if (r.hash !== hash(serializar(r))) return { ok: false, n: i, motivo: `O conteúdo do registro ${i} não confere com o hash dele.` };
  }
  return { ok: true, registros: cadeia.length, ultimo: cadeia.at(-1)?.hash ?? GENESE };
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

/** Um lançamento por evento, sem dado pessoal: pessoas e caso viram pseudônimos estáveis. */
export function lancamentosDoCaso(caso: Caso, eventos: readonly EventoCaso[], hash: Hash): Lancamento[] {
  const codigo = `c-${hash(`caso|${caso.id}`).slice(0, 8)}`;
  const pseudonimo = (id: string) => `p-${hash(`pessoa|${caso.id}|${id}`).slice(0, 8)}`;
  return eventos.map((e) => {
    const ator = quemAgiu(e);
    return {
      caso: codigo,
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
