// Fronteira com o relógio: o motor recebe a data-base por parâmetro e nunca lê o relógio.

/** A data de hoje no fuso de quem usa, em ISO (AAAA-MM-DD). */
export function hoje(): string {
  const d = new Date();
  const dois = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}
