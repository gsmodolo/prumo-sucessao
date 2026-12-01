// O estado do plano de cada família da carteira, calculado pelo mesmo `ensaiar` da ficha.
// Primeiro vem o que ninguém conferiu: com um sinal pendente, o ensaio pode não valer mais, então o plano
// "pode estar velho" mesmo que o ensaio de hoje acuse algo. Sem sinal pendente, um alerta grave quebra o
// plano. O sistema nunca diz "plano em dia": no máximo, "ok até o último evento confirmado".
// Função pura: as regras e a data-base entram por parâmetro.
import type { Familia, Plano } from "../cadastro";
import { type Alerta, EnsaioImpossivel, ensaiar } from "../ensaio";
import type { Regra } from "../regras";

export type EstadoDoPlano = "pode-estar-velho" | "quebrado" | "ok-ate-ultimo-evento";

export interface FamiliaNaCarteira {
  familia: Familia;
  plano: Plano;
  /** Data ISO da versão vigente do plano. */
  planoDesde: string;
  /** Data ISO do último evento de vida confirmado; null se nenhum desde o plano. */
  ultimoEvento: string | null;
  /** Sinais que chegaram e ninguém conferiu, mais as suspeitas ainda abertas. */
  sinaisPendentes: number;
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
  planoVersao: number;
  planoDesde: string;
  ultimoEvento: string | null;
}

export interface Carteira {
  linhas: LinhaDaCarteira[];
  total: number;
  contagem: Record<EstadoDoPlano, number>;
  /** "7 de 50 planos podem estar velhos." */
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
    motivo = `${plural(sinaisPendentes, "sinal ainda não conferido", "sinais ainda não conferidos")}: o ensaio pode não valer mais.`;
    if (nGraves > 0) motivo += ` O último ensaio já acusa ${plural(nGraves, "problema grave", "problemas graves")}.`;
  } else if (impossivel) {
    estado = "quebrado";
    motivo = `O ensaio não fecha: ${impossivel}`;
  } else if (graves.length > 0) {
    estado = "quebrado";
    const resto = graves.length - 1;
    motivo = `${curto(graves[0]!, familia)}${resto > 0 ? `, e mais ${plural(resto, "problema grave", "problemas graves")}` : ""}.`;
  } else {
    estado = "ok-ate-ultimo-evento";
    motivo =
      atencao.length > 0
        ? `Nada grave até o último evento; ${plural(atencao.length, "ponto de atenção", "pontos de atenção")}: ${curto(atencao[0]!, familia)}.`
        : "Nada grave no ensaio até o último evento confirmado.";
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
    planoVersao: plano.versao,
    planoDesde: entrada.planoDesde,
    ultimoEvento: entrada.ultimoEvento,
  };
}

export function avaliarCarteira(entradas: readonly FamiliaNaCarteira[], regras: readonly Regra[], data: string): Carteira {
  const linhas = entradas.map((e) => avaliarFamilia(e, regras, data));
  const contagem: Record<EstadoDoPlano, number> = { "pode-estar-velho": 0, quebrado: 0, "ok-ate-ultimo-evento": 0 };
  for (const l of linhas) contagem[l.estado] += 1;
  const velhos = contagem["pode-estar-velho"];
  const resumo =
    velhos === 0
      ? `Nenhum dos ${linhas.length} planos tem sinal sem conferir.`
      : `${velhos} de ${linhas.length} planos ${velhos === 1 ? "pode estar velho" : "podem estar velhos"}.`;
  return { linhas, total: linhas.length, contagem, resumo };
}
