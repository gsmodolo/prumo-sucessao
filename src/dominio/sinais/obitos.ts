// Base de óbitos: a terceira porta dos sinais (as outras são a anotação da reunião e o suitability).
// A porta devolve só "quem consta como falecido e quando"; o resto é o mesmo caminho: `receberSinal` confere,
// a assessora confirma ou descarta, e só o óbito confirmado muda os fatos (invariante 2).
// Função pura: sem rede, sem relógio. O adaptador de teste e da demo fica fora do motor.
import type { Familia, Pessoa, Plano } from "../cadastro";
import { EnsaioImpossivel, partilhaPadraoDe, retirarPessoa } from "../ensaio";
import type { Regra } from "../regras";
import { type EventoDeVida, type SinalRecebido, aplicarEventos } from "./sinais";

export interface ObitoEncontrado {
  pessoaId: string;
  /** Data ISO do óbito. */
  data: string;
}

/** A porta: recebe as pessoas da família e devolve os óbitos encontrados. A real consulta a fonte; a da demo é simulada. */
export type BaseDeObitos = (pessoas: readonly Pessoa[]) => Promise<ObitoEncontrado[]>;

const dataBr = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

/** Uma linha por óbito: o texto que a base "devolveu" e o trecho que sustenta cada suspeita. */
export function sinalDaBaseDeObitos(obitos: readonly ObitoEncontrado[], _familia: Familia): Pick<SinalRecebido, "fonte" | "texto" | "extraidas"> {
  const linhas = obitos.map((o) => `Situação na base de óbitos: falecido em ${dataBr(o.data)}`);
  return {
    fonte: "base-de-obitos",
    texto: linhas.join("\n"),
    extraidas: obitos.map((o, i) => ({ tipo: "obito" as const, pessoaId: o.pessoaId, trecho: linhas[i]! })),
  };
}

export interface FatosDaFamilia {
  familia: Familia;
  plano: Plano;
  /** Eventos que não puderam mudar os fatos, com o motivo; o resto foi aplicado. */
  naoAplicados: { evento: EventoDeVida; motivo: string }[];
}

/**
 * Os fatos da família depois dos eventos confirmados, na ordem: a mudança de país muda a residência; o óbito
 * tira a pessoa da família, dos tutores, dos representantes e das designações, e a parte dela no plano segue a
 * partilha sem plano do país do titular (a mesma conta das checagens "e se"). Óbito do titular não passa por aqui,
 * e óbito sem ninguém para receber a parte fica de fora, com o motivo.
 */
export function aplicarEventosAosFatos(
  familia: Familia,
  plano: Plano,
  eventos: readonly EventoDeVida[],
  regras: readonly Regra[],
  data: string,
): FatosDaFamilia {
  let f = familia;
  let p = plano;
  const naoAplicados: FatosDaFamilia["naoAplicados"] = [];
  for (const e of eventos) {
    if (e.tipo !== "obito") {
      f = aplicarEventos(f, [e]);
      continue;
    }
    const pessoa = f.pessoas.find((x) => x.id === e.pessoaId);
    if (!pessoa) {
      naoAplicados.push({ evento: e, motivo: f.titular.id === e.pessoaId ? "O óbito do titular segue pelo cartório." : `${e.pessoaId} não está mais na família.` });
      continue;
    }
    try {
      const futuro = retirarPessoa(f, p, e.pessoaId, partilhaPadraoDe(f, regras, data));
      f = futuro.familia;
      p = futuro.plano ?? p;
    } catch (erro) {
      if (!(erro instanceof EnsaioImpossivel)) throw erro;
      naoAplicados.push({ evento: e, motivo: `Sem ninguém para receber a parte de ${pessoa.nome}: o plano precisa de uma decisão antes.` });
    }
  }
  return { familia: f, plano: p, naoAplicados };
}
