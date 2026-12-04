// Estado do caso sucessório da demo (família Rivera, FICTÍCIA), compartilhado pela tela do assessor e pela
// página do herdeiro. O motor decide tudo: aqui só se guarda o que ele devolve e o "dia" simulado do caso.
import { useSyncExternalStore } from "react";
import { CHAVE_SEGREDO_DO_CARTORIO, gravar, ler } from "../adaptadores/armazenamento";
import { sha256 } from "../adaptadores/sha256";
import { registroCivilSimulado } from "../adaptadores/registroCivil";
import { cartorioRivera, certidaoDoCarlos, familiaRivera } from "../dados";
import {
  type Caso,
  type Ancora,
  type Comando,
  type Ensaio,
  type EscolhaDeSaida,
  type EventoCaso,
  type Familia,
  type PedidoDeParecer,
  type Plano,
  type Registro,
  type Regra,
  type ResultadoCaso,
  EnsaioImpossivel,
  abrirCaso,
  anexar,
  ensaiar,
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
  /** O ponto de controle guardado "fora do sistema": avança só com registro legítimo, nunca com a adulteração. */
  ancora: Ancora;
  /** O que cada herdeiro escolheu para a saída antes da execução (sem escolha = portabilidade). */
  escolhas: EscolhaDeSaida[];
  /** O dia simulado do caso: cada ação acontece nele; "passar o prazo" o adianta. */
  dia: string;
  /**
   * A simulação "e se fosse hoje?" feita no dia do óbito, antes de o inventário abrir: o que o assessor viu.
   * O selo do pagamento compara o que foi pago com ela. `null` se a simulação não fechava (ou guardada antes dela existir).
   */
  ensaioNaAbertura?: Ensaio | null;
  /** O retorno da última ação: a recusa do motor (com o porquê) ou "nada mudou" (ação repetida). */
  retorno: { tipo: "recusa" | "nada-mudou"; texto: string } | null;
}

// v5 (03/12): a certidão conferida no registro civil entrou no caso. O caso guardado antes dela não é lido.
const CHAVE = "prumo:caso-rivera:v5";

/**
 * O segredo do cartório que entra nos pseudônimos: sorteado uma vez por navegador e guardado à parte do caso.
 * Sem ele, quem lê o registro público não refaz os pseudônimos com um dicionário de nomes.
 */
function segredoDoCartorio(): string {
  const guardado = ler<string>(CHAVE_SEGREDO_DO_CARTORIO);
  if (typeof guardado === "string" && guardado.length >= 32) return guardado;
  const novo = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  gravar(CHAVE_SEGREDO_DO_CARTORIO, novo);
  return novo;
}
export const SEGREDO = segredoDoCartorio();
/** O que vem do navegador pode estar velho ou adulterado: sem o formato mínimo, a demo recomeça. */
function valido(d: CasoDemo | null): CasoDemo | null {
  const ok =
    d &&
    typeof d.dia === "string" &&
    Array.isArray(d.eventos) &&
    Array.isArray(d.cadeia) &&
    d.ancora &&
    typeof d.ancora.ultimo === "string" &&
    Array.isArray(d.escolhas) &&
    d.caso &&
    typeof d.caso.estado === "string" &&
    Array.isArray(d.caso.avisos) &&
    Array.isArray(d.caso.identificados) &&
    Array.isArray(d.caso.jurisdicoes) &&
    Array.isArray(d.caso.confirmadores) &&
    typeof d.caso.fonteDoObito === "string" &&
    d.caso.titularNoRegistro &&
    d.caso.certidao !== undefined;
  if (!ok) return null;
  const regrasNaAbertura = d.caso.regrasNaAbertura ?? d.ensaioNaAbertura?.regrasVigentes;
  return regrasNaAbertura ? { ...d, caso: { ...d.caso, regrasNaAbertura } } : d;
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
    // Mesmo estado na renderização sem navegador (testes de tela).
    () => atual,
  );
}

/** O caso agora, fora de uma tela (a ajuda lê na hora da pergunta). */
export const casoAgora = (): CasoDemo | null => atual;

/** Simula o óbito do titular na data de hoje e abre o caso sobre o plano vigente, que fica travado. */
export function abrirCasoDemo(familia: Familia, plano: Plano, regras: Regra[], data: string): string | null {
  let ensaioNaAbertura: Ensaio | null = null;
  try {
    ensaioNaAbertura = ensaiar(familia, plano, regras, data);
  } catch (erro) {
    if (!(erro instanceof EnsaioImpossivel)) throw erro;
  }
  const r = abrirCaso({
    id: "rivera-1",
    familia,
    plano,
    regras,
    data,
    ...cartorioRivera,
    // As pessoas de confiança são as da versão do plano em que o caso abriu; a constante só vale sem a lista.
    confirmadores: plano.pessoasDeConfianca ?? cartorioRivera.confirmadores,
  });
  if (!r.ok) return r.motivo;
  const cadeia = registrar([], r.caso, r.eventos);
  publicar({ caso: r.caso, eventos: r.eventos, cadeia, ancora: ancoraDe(cadeia), escolhas: [], dia: data, retorno: null, ensaioNaAbertura });
  return null;
}

/** Cada evento novo vira um registro na trilha de auditoria. */
function registrar(cadeia: Registro[], caso: Caso, eventos: readonly EventoCaso[]): Registro[] {
  return lancamentosDoCaso(caso, eventos, sha256, SEGREDO).reduce((c, l) => anexar(c, l, sha256), cadeia);
}

const ancoraDe = (cadeia: Registro[]): Ancora => ({ registros: cadeia.length, ultimo: cadeia.at(-1)?.hash ?? "" });

/** Registro legítimo: a cadeia cresce e a âncora guardada fora acompanha. */
const comRegistros = (cadeia: Registro[]) => ({ cadeia, ancora: ancoraDe(cadeia) });

function aplicar(r: ResultadoCaso): void {
  if (!atual) return;
  if (!r.ok) {
    publicar({ ...atual, retorno: { tipo: "recusa", texto: r.motivo } });
    return;
  }
  // A certidão recusada fica no registro (é um fato), e a tela a mostra como recusa.
  const recusada = r.eventos.find((e) => e.tipo === "CertidaoRecusada");
  const retorno =
    recusada?.tipo === "CertidaoRecusada"
      ? { tipo: "recusa" as const, texto: recusada.motivo }
      : r.eventos.length === 0
        ? { tipo: "nada-mudou" as const, texto: "Nada mudou. Cada pessoa conta uma vez." }
        : null;
  publicar({
    ...atual,
    caso: r.caso,
    eventos: [...atual.eventos, ...r.eventos],
    ...comRegistros(registrar(atual.cadeia, r.caso, r.eventos)),
    retorno,
  });
}

/** Aplica um comando no dia simulado (a data do comando é ignorada e trocada por ele). */
export function executar(cmd: Comando): void {
  if (atual) aplicar(transicionar(atual.caso, { ...cmd, data: atual.dia }));
}

/**
 * Quem pediu a abertura envia a certidão pelo código. A tela consulta o registro civil (simulado, FICTÍCIO), que
 * na demo tem só a certidão do Carlos, com o óbito no dia em que o inventário abriu; o motor confere o que voltou.
 */
export function enviarCertidaoDemo(codigo: string): void {
  if (!atual) return;
  const { caso } = atual;
  const registro = registroCivilSimulado([certidaoDoCarlos(caso.abertoEm)]).consultar(caso.titularNoRegistro.pais, codigo);
  executar({ tipo: "conferir-certidao", codigo, registro, por: caso.solicitanteId, data: atual.dia });
}

export function emitirParecerDemo(p: Omit<PedidoDeParecer, "data" | "por">, regras: readonly Regra[]): void {
  if (atual) aplicar(emitirParecer(atual.caso, { ...p, por: atual.caso.analistaId, data: atual.dia }, regras));
}

/** Guarda a escolha de um herdeiro; a prévia e a execução usam a mesma conta do motor. */
export function escolherSaida(e: EscolhaDeSaida): void {
  if (!atual || atual.caso.execucao) return;
  const escolhas = [...atual.escolhas.filter((x) => !(x.herdeiroId === e.herdeiroId && x.bemId === e.bemId)), e];
  publicar({ ...atual, escolhas, retorno: null });
}

export function executarSaidaDemo(familia: Familia, plano: Plano, regras: readonly Regra[], por: string): void {
  if (atual) aplicar(executarSaida(atual.caso, { por, data: atual.dia, escolhas: atual.escolhas }, { familia, plano, regras }));
}

export type Adulteracao = "antedatar" | "antedatar-e-refazer-o-hash" | "antedatar-e-refazer-tudo" | "apagar-o-ultimo";

/**
 * Simula alguém mexendo direto no banco da trilha: antedata o registro `n` em 30 dias (e, para disfarçar,
 * refaz o hash dele ou a cadeia inteira dali em diante) ou apaga o último registro. A âncora não muda.
 */
export function adulterarRegistro(n: number, como: Adulteracao): void {
  if (!atual || !atual.cadeia[n]) return;
  const { cadeia } = atual;
  const falso = { ...cadeia[n]!, instante: somarDias(cadeia[n]!.instante, -30) };
  let nova: Registro[];
  if (como === "apagar-o-ultimo") nova = cadeia.slice(0, -1);
  else if (como === "antedatar") nova = cadeia.map((r, i) => (i === n ? falso : r));
  else if (como === "antedatar-e-refazer-o-hash") nova = cadeia.map((r, i) => (i === n ? anexar(cadeia.slice(0, n), falso, sha256)[n]! : r));
  else nova = cadeia.map((r, i) => (i === n ? falso : r)).reduce<Registro[]>((c, l) => anexar(c, l, sha256), []);
  publicar({ ...atual, cadeia: nova, retorno: null });
}

/** Refaz a trilha a partir dos eventos do caso: a cópia íntegra. */
export function restaurarCadeia(): void {
  if (atual) publicar({ ...atual, ...comRegistros(registrar([], atual.caso, atual.eventos)), retorno: null });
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
