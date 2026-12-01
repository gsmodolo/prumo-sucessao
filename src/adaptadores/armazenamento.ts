// Fronteira com o localStorage: a demo guarda o estado no navegador de quem usa. Se o navegador
// bloquear o armazenamento (aba anônima restrita), a demo segue só em memória.
export function ler<T>(chave: string): T | null {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto ? (JSON.parse(bruto) as T) : null;
  } catch {
    return null;
  }
}

export function gravar(chave: string, valor: unknown): void {
  try {
    if (valor === null) localStorage.removeItem(chave);
    else localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    // sem armazenamento: segue em memória
  }
}

/** O segredo do cartório (pseudônimos da auditoria): é deste navegador, não da história; o reinício o mantém. */
export const CHAVE_SEGREDO_DO_CARTORIO = "prumo:segredo-do-cartorio";
