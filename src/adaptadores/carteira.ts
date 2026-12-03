// Fronteira com o armazenamento para as famílias de partida da carteira (todas menos a Rivera e as cadastradas):
// guarda só as correções do plano que a assessora fez, por família. Ao carregar, o motor refaz o histórico na
// ordem: `iniciarHistorico` com o plano de partida, depois `versionar` cada correção. Correção que o motor
// recusa (adulterada ou de um formato velho) para ali; as anteriores ficam. O "Reiniciar demo" apaga a chave.
import { type FamiliaNaCarteira, type Historico, type Mudanca, iniciarHistorico, versionar } from "../dominio";
import { type Guarda, gravar, lerConferido } from "./armazenamento";

export const CHAVE_CARTEIRA = "prumo:carteira:v1";

type Correcoes = Record<string, { data: string; mudancas: Mudanca[] }[]>;

function lerCorrecoes(guarda?: Guarda | null): Correcoes {
  return lerConferido<Correcoes>(
    CHAVE_CARTEIRA,
    (bruto) => (typeof bruto === "object" && bruto !== null && !Array.isArray(bruto) ? (bruto as Correcoes) : null),
    {},
    guarda,
  );
}

/** O histórico do plano de uma família de partida: a versão 1 é o plano da carteira; as outras, as correções guardadas. */
export function historicoDaCarteira(entrada: FamiliaNaCarteira, guarda?: Guarda | null): Historico | null {
  return refazer(entrada, lerCorrecoes(guarda)[entrada.familia.id]);
}

function refazer(entrada: FamiliaNaCarteira, correcoes: unknown): Historico | null {
  if (!entrada.plano || !entrada.planoDesde) return null;
  const inicio = iniciarHistorico(entrada.familia, entrada.plano, entrada.planoDesde);
  if (!inicio.ok) return null;
  let historico = inicio.historico;
  for (const c of Array.isArray(correcoes) ? (correcoes as { data: string; mudancas: Mudanca[] }[]) : []) {
    try {
      const r = versionar(historico, c.mudancas, c.data);
      if (!r.ok) break;
      historico = r.historico;
    } catch {
      break;
    }
  }
  return historico;
}

/** Guarda as correções de uma família de partida (tudo depois da versão 1). Sem correção, a família sai da chave. */
export function guardarHistoricoDaCarteira(familiaId: string, historico: Historico, guarda?: Guarda | null): void {
  const todas = { ...lerCorrecoes(guarda) };
  const correcoes = historico.slice(1).map((v) => ({ data: v.data, mudancas: v.mudancas }));
  if (correcoes.length === 0) delete todas[familiaId];
  else todas[familiaId] = correcoes;
  gravar(CHAVE_CARTEIRA, Object.keys(todas).length === 0 ? null : todas, guarda);
}

/** As famílias de partida como estão agora: cada uma com o plano da última correção guardada. */
export function entradasCorrigidas(entradas: readonly FamiliaNaCarteira[], guarda?: Guarda | null): FamiliaNaCarteira[] {
  const todas = lerCorrecoes(guarda);
  return entradas.map((entrada) => {
    if (!Object.hasOwn(todas, entrada.familia.id)) return entrada;
    const historico = refazer(entrada, todas[entrada.familia.id]);
    if (!historico || historico.length === 1) return entrada;
    const atual = historico.at(-1)!;
    return { ...entrada, familia: atual.familia, plano: atual.plano, planoDesde: atual.data };
  });
}
