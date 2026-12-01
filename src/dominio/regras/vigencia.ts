import type { Regra } from "./tipos";

/**
 * Para cada id, a versão que vale na data-base: a de `vigenteDesde` mais recente que não passa da data
 * (no empate, a versão maior). Regras que só começam depois da data ficam de fora.
 * Datas ISO comparam como texto, então nada de relógio aqui.
 */
export function regrasVigentes(regras: readonly Regra[], data: string): Regra[] {
  const porId = new Map<string, Regra>();
  for (const r of regras) {
    if (r.vigenteDesde > data) continue;
    const atual = porId.get(r.id);
    if (!atual || r.vigenteDesde > atual.vigenteDesde || (r.vigenteDesde === atual.vigenteDesde && r.versao > atual.versao)) {
      porId.set(r.id, r);
    }
  }
  return [...porId.values()].sort((a, b) => a.id.localeCompare(b.id, "pt-BR", { numeric: true }));
}
