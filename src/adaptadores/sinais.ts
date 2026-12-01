// Fronteira com o armazenamento do navegador para os sinais: suspeitas e eventos de vida confirmados.
// Dado guardado fora do formato (velho ou adulterado) é ignorado: a demo volta ao começo da história.
import { type Sinais, sinaisVazios } from "../dominio";

const CHAVE = "prumo:sinais:v1";

export function carregarSinais(): Sinais {
  try {
    const s = JSON.parse(localStorage.getItem(CHAVE) ?? "null") as Sinais | null;
    if (s && Array.isArray(s.suspeitas) && Array.isArray(s.eventos)) return s;
  } catch {
    // Sem armazenamento ou JSON quebrado: começa do zero.
  }
  return sinaisVazios;
}

export function guardarSinais(sinais: Sinais): void {
  try {
    if (sinais.suspeitas.length === 0) localStorage.removeItem(CHAVE);
    else localStorage.setItem(CHAVE, JSON.stringify(sinais));
  } catch {
    // Aba anônima com armazenamento bloqueado: a demo funciona, só não lembra depois de recarregar.
  }
}
