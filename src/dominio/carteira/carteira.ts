// O estado do plano de cada família da carteira, calculado pelo mesmo `ensaiar` da ficha.
// Primeiro vem o que ninguém conferiu: com um sinal pendente, o ensaio pode não valer mais, então o plano
// "pode estar velho" mesmo que o ensaio de hoje acuse algo. Sem sinal pendente, um alerta grave quebra o
// plano. O sistema nunca diz "plano em dia": no máximo, "ok até o último evento confirmado".
// Os textos (motivo e resumo) seguem a "Voz" de docs/design.md: sinal vira "mudança", alerta vira "pendência".
// Função pura: as regras e a data-base entram por parâmetro.
import type { Familia, Plano } from "../cadastro";
import { type Alerta, type Recebimento, EnsaioImpossivel, ensaiar } from "../ensaio";
import type { Regra } from "../regras";

/** `sem-plano`: a família foi cadastrada e ainda não tem plano; o ensaio usa a regra do país do titular. */
export type EstadoDoPlano = "sem-plano" | "pode-estar-velho" | "quebrado" | "ok-ate-ultimo-evento";

export interface FamiliaNaCarteira {
  familia: Familia;
  /** null: a família ainda não tem plano. */
  plano: Plano | null;
  /** Data ISO da versão vigente do plano; null sem plano. */
  planoDesde: string | null;
  /** Data ISO do último evento de vida confirmado; null se nenhum desde o plano. */
  ultimoEvento: string | null;
  /** Sinais que chegaram e ninguém conferiu, mais as suspeitas ainda abertas. */
  sinaisPendentes: number;
  /** Data ISO em que o assessor cadastrou a família na carteira (só nas cadastradas pela tela). */
  cadastradaEm?: string;
}

export interface LinhaDaCarteira {
  familiaId: string;
  nome: string;
  titular: string;
  estado: EstadoDoPlano;
  /** Por que o estado é esse, em uma frase. */
  motivo: string;
  alertasGraves: number;
  pontosDeAtencao: number;
  sinaisPendentes: number;
  planoVersao: number | null;
  planoDesde: string | null;
  ultimoEvento: string | null;
  cadastradaEm: string | null;
}

export interface Carteira {
  linhas: LinhaDaCarteira[];
  total: number;
  contagem: Record<EstadoDoPlano, number>;
  /** "11 de 50 famílias pedem atenção." */
  resumo: string;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** O problema em poucas palavras, para caber na linha da carteira. */
function curto(a: Alerta, familia: Familia): string {
  const pessoa = familia.pessoas.find((p) => p.id === a.herdeiroId);
  const nome = pessoa?.nome.split(" ")[0] ?? a.herdeiroId;
  switch (a.tipo) {
    case "representante-local-ausente":
      return `${nome} mora no país ${pessoa?.residencia ?? "?"} sem representante local`;
    case "uniao-sem-escritura":
      return `A união de ${nome} com ${familia.titular.nome.split(" ")[0]} não tem escritura`;
    case "tutor-ausente":
      return `${nome} é menor de idade e não tem tutor`;
    case "tutor-reserva-ausente":
      return `${nome} tem um só tutor, sem reserva`;
  }
}

export function avaliarFamilia(entrada: FamiliaNaCarteira, regras: readonly Regra[], data: string): LinhaDaCarteira {
  const { familia, plano, sinaisPendentes } = entrada;
  let alertas: Alerta[] = [];
  let impossivel: string | null = null;
  try {
    alertas = ensaiar(familia, plano, regras, data).alertas;
  } catch (erro) {
    if (!(erro instanceof EnsaioImpossivel)) throw erro;
    impossivel = erro.message;
  }
  const graves = alertas.filter((a) => a.gravidade === "alta");
  const atencao = alertas.filter((a) => a.gravidade !== "alta");
  const nGraves = graves.length + (impossivel ? 1 : 0);

  let estado: EstadoDoPlano;
  let motivo: string;
  if (sinaisPendentes > 0) {
    estado = "pode-estar-velho";
    motivo = `${plural(sinaisPendentes, "mudança por conferir", "mudanças por conferir")}.`;
    if (nGraves > 0) motivo += ` Já há ${plural(nGraves, "pendência grave", "pendências graves")}.`;
  } else if (!plano && !impossivel) {
    estado = "sem-plano";
    motivo = `Sem plano. Vale a regra do país ${familia.titular.residencia}.`;
    if (graves.length > 0) motivo += ` Já há ${plural(graves.length, "pendência grave", "pendências graves")}.`;
  } else if (impossivel) {
    estado = "quebrado";
    motivo = `Não deu para simular. ${impossivel}`;
  } else if (graves.length > 0) {
    estado = "quebrado";
    const resto = graves.length - 1;
    motivo = `${curto(graves[0]!, familia)}${resto > 0 ? `, e mais ${plural(resto, "pendência grave", "pendências graves")}` : ""}.`;
  } else {
    estado = "ok-ate-ultimo-evento";
    const resto = atencao.length - 1;
    motivo =
      atencao.length > 0
        ? `Nada grave. ${curto(atencao[0]!, familia)}${resto > 0 ? `, e mais ${plural(resto, "ponto de atenção", "pontos de atenção")}` : ""}.`
        : "Nenhuma pendência.";
  }

  return {
    familiaId: familia.id,
    nome: familia.nome,
    titular: familia.titular.nome,
    estado,
    motivo,
    alertasGraves: nGraves,
    pontosDeAtencao: atencao.length,
    sinaisPendentes,
    planoVersao: plano?.versao ?? null,
    planoDesde: entrada.planoDesde,
    ultimoEvento: entrada.ultimoEvento,
    cadastradaEm: entrada.cadastradaEm ?? null,
  };
}

export function avaliarCarteira(entradas: readonly FamiliaNaCarteira[], regras: readonly Regra[], data: string): Carteira {
  const linhas = entradas.map((e) => avaliarFamilia(e, regras, data));
  const contagem: Record<EstadoDoPlano, number> = { "sem-plano": 0, "pode-estar-velho": 0, quebrado: 0, "ok-ate-ultimo-evento": 0 };
  for (const l of linhas) contagem[l.estado] += 1;
  // O título conta quem pede atenção (sem plano, mudança por conferir ou pendência grave), o mesmo número do filtro da tela.
  const atencao = linhas.length - contagem["ok-ate-ultimo-evento"];
  const resumo =
    atencao === 0
      ? `Nenhuma das ${linhas.length} famílias pede atenção.`
      : `${atencao} de ${linhas.length} ${linhas.length === 1 ? "família" : "famílias"} ${atencao === 1 ? "pede" : "pedem"} atenção.`;
  return { linhas, total: linhas.length, contagem, resumo };
}

/** O que alguém recebe antes e depois da mudança de regras; `null` = não recebe. */
export interface PessoaQueMudou {
  herdeiroId: string;
  nome: string;
  antes: Recebimento | null;
  depois: Recebimento | null;
}

export interface FamiliaQueMudou {
  familiaId: string;
  nome: string;
  antes: LinhaDaCarteira;
  depois: LinhaDaCarteira;
  /** Só quem passa a receber diferente; vazio se a mudança é só de pendência ou se um dos ensaios não fecha. */
  pessoas: PessoaQueMudou[];
}

export interface CarteiraReensaiada {
  /** A carteira com as regras de depois. */
  carteira: Carteira;
  /** Quem a mudança de regras alcançou: muda o que alguém recebe, quando, quanto custa, ou alguma pendência. */
  mudaram: FamiliaQueMudou[];
}

/** O que a família recebe e o que falta, sem a lista de regras vigentes (que muda para todos quando entra uma lei). */
function resultado(
  { familia, plano }: FamiliaNaCarteira,
  regras: readonly Regra[],
  data: string,
): { recebimentos: Recebimento[]; alertas: Alerta[] } | { impossivel: string } {
  try {
    const { recebimentos, alertas } = ensaiar(familia, plano, regras, data);
    return { recebimentos, alertas };
  } catch (erro) {
    if (!(erro instanceof EnsaioImpossivel)) throw erro;
    return { impossivel: erro.message };
  }
}

function iguais(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => Object.hasOwn(b, k) && iguais((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

function quemMudou(antes: readonly Recebimento[], depois: readonly Recebimento[]): PessoaQueMudou[] {
  const pessoas = new Map([...antes, ...depois].map((r) => [r.herdeiroId, r.nome]));
  return [...pessoas].flatMap(([herdeiroId, nome]) => {
    const de = antes.find((r) => r.herdeiroId === herdeiroId) ?? null;
    const para = depois.find((r) => r.herdeiroId === herdeiroId) ?? null;
    return iguais(de, para) ? [] : [{ herdeiroId, nome, antes: de, depois: para }];
  });
}

/** Refaz o ensaio de toda a carteira com as regras novas e diz quem mudou (evento `CarteiraReensaiada`). */
export function reensaiarCarteira(
  entradas: readonly FamiliaNaCarteira[],
  antes: readonly Regra[],
  depois: readonly Regra[],
  data: string,
): CarteiraReensaiada {
  const carteira = avaliarCarteira(entradas, depois, data);
  const mudaram: FamiliaQueMudou[] = [];
  entradas.forEach((e, i) => {
    const [de, para] = [resultado(e, antes, data), resultado(e, depois, data)];
    if (iguais(de, para)) return;
    const linha = carteira.linhas[i]!;
    const pessoas = "impossivel" in de || "impossivel" in para ? [] : quemMudou(de.recebimentos, para.recebimentos);
    mudaram.push({ familiaId: linha.familiaId, nome: linha.nome, antes: avaliarFamilia(e, antes, data), depois: linha, pessoas });
  });
  return { carteira, mudaram };
}
