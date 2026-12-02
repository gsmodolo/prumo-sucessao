// O endereço (hash) decide o papel e a tela. Trocar de papel é seguir um link: 1 clique, sem login, e o
// "voltar" do navegador funciona. Os links antigos das abas ("#cartorio") continuam abrindo a família.

export type Aba = "ensaio" | "sinais" | "familia" | "versoes" | "cartorio" | "auditoria" | "provas";
export type Papel = "assessor" | "titular" | "herdeiro" | "confirmador" | "analista";

export type Rota =
  | { papel: "assessor"; tela: "carteira" }
  | { papel: "assessor"; tela: "leis" }
  | { papel: "assessor"; tela: "nova-familia" }
  /** Sem `familiaId`, é a família Rivera (a da história); com ele, uma família cadastrada na demo. */
  | { papel: Exclude<Papel, "herdeiro">; tela: "familia"; aba: Aba; abas?: Aba[]; familiaId?: string }
  | { papel: "herdeiro"; tela: "indicado"; herdeiroId: string };

const ABAS: Aba[] = ["ensaio", "sinais", "familia", "versoes", "cartorio", "auditoria", "provas"];

/** Quem a demo deixa ser, e por onde cada um entra. A herdeira da história é a Ana (FICTÍCIA). */
export const PAPEIS: { id: Papel; rotulo: string; href: string; quem: string }[] = [
  { id: "assessor", rotulo: "Assessor", href: "#/carteira", quem: "a carteira de famílias" },
  { id: "titular", rotulo: "Titular", href: "#/titular", quem: "Carlos vê a própria herança" },
  { id: "herdeiro", rotulo: "Herdeiro", href: "#/indicado/ana", quem: "Ana recebe o aviso" },
  { id: "confirmador", rotulo: "Pessoa de confiança", href: "#/confirmador", quem: "confirma o falecimento" },
  { id: "analista", rotulo: "Analista", href: "#/analista", quem: "decide o inventário no cartório" },
];

/** A rota do endereço, ou null quando o hash é só uma âncora dentro da página (a tela fica onde está). */
export function lerRota(hash: string): Rota | null {
  const h = hash.replace(/^#/, "");
  const indicado = /^\/indicado\/([\w-]+)$/.exec(h);
  if (indicado) return { papel: "herdeiro", tela: "indicado", herdeiroId: indicado[1]! };
  if (h === "/titular") return { papel: "titular", tela: "familia", aba: "ensaio", abas: ["ensaio", "familia", "versoes"] };
  if (h === "/confirmador") return { papel: "confirmador", tela: "familia", aba: "cartorio", abas: ["cartorio"] };
  if (h === "/analista") return { papel: "analista", tela: "familia", aba: "cartorio", abas: ["cartorio", "auditoria"] };
  if (h === "/leis") return { papel: "assessor", tela: "leis" };
  if (h === "/nova-familia") return { papel: "assessor", tela: "nova-familia" };
  const cadastrada = /^\/familia\/([\w-]+)$/.exec(h);
  if (cadastrada) return { papel: "assessor", tela: "familia", aba: "ensaio", familiaId: cadastrada[1]! };
  if (h === "/familia") return { papel: "assessor", tela: "familia", aba: "ensaio" };
  const antiga = ABAS.find((a) => a === h);
  if (antiga) return { papel: "assessor", tela: "familia", aba: antiga };
  if (h !== "" && !h.startsWith("/")) return null;
  return { papel: "assessor", tela: "carteira" };
}

/**
 * A tela de quem abre a página já numa âncora (recarregar, ou link colado em outra aba): a âncora de uma linha
 * da carteira (`#familia-holanda`, do aviso da lei nova) é da carteira; as outras (`#pendencia-ana`) são da ficha.
 */
export function rotaDaAncora(hash: string): Rota {
  return /^#?familia-/.test(hash) ? { papel: "assessor", tela: "carteira" } : { papel: "assessor", tela: "familia", aba: "ensaio" };
}
