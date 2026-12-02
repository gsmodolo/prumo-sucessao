// Fronteira com o localStorage: a demo guarda o estado no navegador de quem usa. Se o navegador
// bloquear o armazenamento (aba anônima restrita), a demo segue só em memória.
// Chaves sempre "prumo:<nome>:v<n>": o "Reiniciar demo" apaga as "prumo:", e mudar o formato muda o "v".

/** O pedaço do `Storage` que a demo usa; os testes passam um de mentira. */
export type Guarda = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function navegador(): Guarda | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

export function ler<T>(chave: string, guarda: Guarda | null = navegador()): T | null {
  try {
    const bruto = guarda?.getItem(chave);
    return bruto ? (JSON.parse(bruto) as T) : null;
  } catch {
    return null;
  }
}

/**
 * Lê e confere o formato: o que vem do navegador pode estar velho ou adulterado. Sem nada guardado,
 * ou com dado que não passa na conferência, volta ao começo (`inicial`).
 */
export function lerConferido<T>(chave: string, conferir: (bruto: unknown) => T | null, inicial: T, guarda: Guarda | null = navegador()): T {
  const bruto = ler<unknown>(chave, guarda);
  if (bruto === null) return inicial;
  try {
    return conferir(bruto) ?? inicial;
  } catch {
    return inicial;
  }
}

export function gravar(chave: string, valor: unknown, guarda: Guarda | null = navegador()): void {
  try {
    if (valor === null) guarda?.removeItem(chave);
    else guarda?.setItem(chave, JSON.stringify(valor));
  } catch {
    // sem armazenamento: segue em memória
  }
}

/** O segredo do cartório (pseudônimos da auditoria): é deste navegador, não da história; o reinício o mantém. */
export const CHAVE_SEGREDO_DO_CARTORIO = "prumo:segredo-do-cartorio";
