// Estado do caso sucessório da demo (família Rivera, FICTÍCIA), compartilhado pela tela do assessor e pela
// página do herdeiro. O motor decide tudo: aqui só se guarda o que ele devolve e o "dia" simulado do caso.
import { useSyncExternalStore } from "react";
import { gravar, ler } from "../adaptadores/armazenamento";
import { sha256 } from "../adaptadores/sha256";
import { cartorioRivera, familiaRivera, regrasDemo } from "../dados";
import {
  type Caso,
  type Comando,
  type EscolhaDeSaida,
  type EventoCaso,
  type Familia,
  type PedidoDeParecer,
  type Plano,
  type Registro,
  type ResultadoCaso,
  abrirCaso,
  anexar,
  emitirParecer,
  executarSaida,
  lancamentosDoCaso,
  somarDias,
  transicionar,
} from "../dominio";

export interface CasoDemo {
  caso: Caso;
  eventos: EventoCaso[];
  /** A trilha de auditoria como gravada: um registro por evento. A adulteração simulada mexe só nela. */
  cadeia: Registro[];
  /** O que cada herdeiro escolheu para a saída antes da execução (sem escolha = portabilidade). */
  escolhas: EscolhaDeSaida[];
  /** O dia simulado do caso: cada ação acontece nele; "passar o prazo" o adianta. */
  dia: string;
  /** O retorno da última ação: a recusa do motor (com o porquê) ou "nada mudou" (ação repetida). */
  retorno: { tipo: "recusa" | "nada-mudou"; texto: string } | null;
}

const CHAVE = "prumo:caso-rivera:v3";
/** O que vem do navegador pode estar velho ou adulterado: sem o formato mínimo, a demo recomeça. */
function valido(d: CasoDemo | null): CasoDemo | null {
  const ok =
    d &&
    typeof d.dia === "string" &&
    Array.isArray(d.eventos) &&
    Array.isArray(d.cadeia) &&
    Array.isArray(d.escolhas) &&
    d.caso &&
    typeof d.caso.estado === "string" &&
    Array.isArray(d.caso.avisos) &&
    Array.isArray(d.caso.jurisdicoes);
  return ok ? d : null;
}

let atual: CasoDemo | null = valido(ler<CasoDemo>(CHAVE));
const ouvintes = new Set<() => void>();

function publicar(novo: CasoDemo | null) {
  atual = novo;
  gravar(CHAVE, novo);
  ouvintes.forEach((o) => o());
}

export function useCasoDemo(): CasoDemo | null {
  return useSyncExternalStore(
    (o) => {
      ouvintes.add(o);
      return () => ouvintes.delete(o);
    },
    () => atual,
  );
}

/** Simula o óbito do titular na data de hoje e abre o caso sobre o plano vigente, que fica travado. */
export function abrirCasoDemo(familia: Familia, plano: Plano, data: string): string | null {
  const r = abrirCaso({ id: "rivera-1", familia, plano, regras: regrasDemo, data, ...cartorioRivera });
  if (!r.ok) return r.motivo;
  publicar({ caso: r.caso, eventos: r.eventos, cadeia: registrar([], r.caso, r.eventos), escolhas: [], dia: data, retorno: null });
  return null;
}

/** Cada evento novo vira um registro na trilha de auditoria. */
function registrar(cadeia: Registro[], caso: Caso, eventos: readonly EventoCaso[]): Registro[] {
  return lancamentosDoCaso(caso, eventos, sha256).reduce((c, l) => anexar(c, l, sha256), cadeia);
}

function aplicar(r: ResultadoCaso): void {
  if (!atual) return;
  if (!r.ok) {
    publicar({ ...atual, retorno: { tipo: "recusa", texto: r.motivo } });
    return;
  }
  const retorno = r.eventos.length === 0 ? { tipo: "nada-mudou" as const, texto: "Nada mudou: o caso já tinha esse registro, e cada pessoa conta uma vez." } : null;
  publicar({
    ...atual,
    caso: r.caso,
    eventos: [...atual.eventos, ...r.eventos],
    cadeia: registrar(atual.cadeia, r.caso, r.eventos),
    retorno,
  });
}

/** Aplica um comando no dia simulado (a data do comando é ignorada e trocada por ele). */
export function executar(cmd: Comando): void {
  if (atual) aplicar(transicionar(atual.caso, { ...cmd, data: atual.dia }));
}

export function emitirParecerDemo(p: Omit<PedidoDeParecer, "data" | "por">): void {
  if (atual) aplicar(emitirParecer(atual.caso, { ...p, por: atual.caso.analistaId, data: atual.dia }, regrasDemo));
}

/** Guarda a escolha de um herdeiro; a prévia e a execução usam a mesma conta do motor. */
export function escolherSaida(e: EscolhaDeSaida): void {
  if (!atual) return;
  const escolhas = [...atual.escolhas.filter((x) => !(x.herdeiroId === e.herdeiroId && x.bemId === e.bemId)), e];
  publicar({ ...atual, escolhas, retorno: null });
}

export function executarSaidaDemo(familia: Familia, plano: Plano, por: string): void {
  if (atual) aplicar(executarSaida(atual.caso, { por, data: atual.dia, escolhas: atual.escolhas }, { familia, plano, regras: regrasDemo }));
}

/**
 * Simula alguém mexendo direto no banco: muda um campo do registro `n` gravado (a data, para antes),
 * e, se `refazerHash`, recalcula o hash dele para disfarçar. A verificação roda sobre o que está gravado.
 */
export function adulterarRegistro(n: number, refazerHash: boolean): void {
  if (!atual || !atual.cadeia[n]) return;
  const original = atual.cadeia[n];
  const falso = { ...original, instante: somarDias(original.instante, -30) };
  const trocado = refazerHash ? anexar(atual.cadeia.slice(0, n), falso, sha256)[n]! : falso;
  publicar({ ...atual, cadeia: atual.cadeia.map((r, i) => (i === n ? trocado : r)), retorno: null });
}

/** Refaz a trilha a partir dos eventos do caso: a cópia íntegra. */
export function restaurarCadeia(): void {
  if (atual) publicar({ ...atual, cadeia: registrar([], atual.caso, atual.eventos), retorno: null });
}

export function adiantarDias(dias: number): void {
  if (atual) publicar({ ...atual, dia: somarDias(atual.dia, dias), retorno: null });
}

export function reiniciarCaso(): void {
  publicar(null);
}

/** Quem é quem no caso: família e pessoas de fora. */
export function nomeNoCaso(id: string): string {
  if (id === familiaRivera.titular.id) return familiaRivera.titular.nome.split(" ")[0]!;
  const p = familiaRivera.pessoas.find((x) => x.id === id) ?? cartorioRivera.deFora.find((x) => x.id === id);
  if (!p) return id;
  if (id === cartorioRivera.analistaId) return "o analista";
  if (id === cartorioRivera.executorId) return "Operações";
  return p.nome.split(" ")[0]!;
}
