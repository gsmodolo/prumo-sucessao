// A simulação de uma família para a tela: o ensaio de hoje e as checagens "e se", ou o motivo de não dar.
import { type Checagens, type Ensaio, EnsaioImpossivel, type Familia, type Plano, type Regra, checar, ensaiar } from "../dominio";

export type Resultado = { ok: true; ensaio: Ensaio; checagens: Checagens } | { ok: false; motivo: string };

/** O ensaio de hoje e, por trás, as checagens "e se" sobre os mesmos fatos, plano e regras. */
export function tentar(familia: Familia, plano: Plano | null, regras: readonly Regra[], data: string): Resultado {
  try {
    return { ok: true, ensaio: ensaiar(familia, plano, regras, data), checagens: checar(familia, plano, regras, data) };
  } catch (erro) {
    if (erro instanceof EnsaioImpossivel) return { ok: false, motivo: erro.message };
    throw erro;
  }
}
