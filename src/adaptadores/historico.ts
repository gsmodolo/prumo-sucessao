// Fronteira com o armazenamento do navegador: guarda só as correções e refaz o histórico pelo motor.
// Se algo guardado não passar no `versionar` (dado velho ou adulterado), ficam as versões válidas até ali.
import { type Familia, type Historico, type Mudanca, type Plano, iniciarHistorico, versionar } from "../dominio";

const CHAVE = "prumo:correcoes:v1";
type Guardado = { data: string; mudancas: Mudanca[] }[];

export function carregarHistorico(familia: Familia, plano: Plano, data: string): Historico {
  const inicio = iniciarHistorico(familia, plano, data);
  if (!inicio.ok) throw new Error(`Plano inicial inválido: ${inicio.motivos.join("; ")}`);
  let historico = inicio.historico;
  try {
    const guardado = JSON.parse(localStorage.getItem(CHAVE) ?? "[]") as Guardado;
    for (const c of guardado) {
      const r = versionar(historico, c.mudancas, c.data);
      if (!r.ok) return historico;
      historico = r.historico;
    }
  } catch {
    return historico;
  }
  return historico;
}

/**
 * Refaz o histórico sobre outra família de partida (depois de um evento de vida confirmado):
 * as mesmas correções, nas mesmas datas, sobre os fatos novos. Para na primeira que não valer mais.
 */
export function refazerHistorico(familia: Familia, plano: Plano, data: string, anterior: Historico): Historico {
  const inicio = iniciarHistorico(familia, plano, data);
  if (!inicio.ok) throw new Error(`Plano inicial inválido: ${inicio.motivos.join("; ")}`);
  let historico = inicio.historico;
  for (const v of anterior.slice(1)) {
    const r = versionar(historico, v.mudancas, v.data);
    if (!r.ok) return historico;
    historico = r.historico;
  }
  return historico;
}

export function guardarHistorico(historico: Historico): void {
  try {
    const correcoes: Guardado = historico.slice(1).map((v) => ({ data: v.data, mudancas: v.mudancas }));
    if (correcoes.length === 0) localStorage.removeItem(CHAVE);
    else localStorage.setItem(CHAVE, JSON.stringify(correcoes));
  } catch {
    // Sem armazenamento (aba anônima bloqueada): a demo funciona, só não lembra depois de recarregar.
  }
}
