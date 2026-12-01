// "Reiniciar demo": apaga do navegador tudo o que a demo guardou (chaves "prumo:"), menos o segredo do
// cartório, que não é estado da história, só a chave dos pseudônimos deste navegador. Quem chama recarrega
// a página, para que o estado em memória também volte ao começo.

import { CHAVE_SEGREDO_DO_CARTORIO } from "./armazenamento";

type Armazenamento = Pick<Storage, "length" | "key" | "removeItem">;

const MANTER = new Set([CHAVE_SEGREDO_DO_CARTORIO]);

export function reiniciarDemo(armazenamento: Armazenamento | null = lerArmazenamento()): void {
  if (!armazenamento) return;
  try {
    const chaves = Array.from({ length: armazenamento.length }, (_, i) => armazenamento.key(i));
    for (const k of chaves) if (k?.startsWith("prumo:") && !MANTER.has(k)) armazenamento.removeItem(k);
  } catch {
    // Armazenamento bloqueado: não havia nada guardado.
  }
}

function lerArmazenamento(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}
