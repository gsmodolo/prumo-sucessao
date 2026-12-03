// O endereço (hash) decide a conta e a tela. Sem endereço, é a entrada. Entrar ou trocar de conta é seguir um
// link: 1 clique, sem senha, e o "voltar" do navegador funciona. Os links antigos das abas ("#cartorio") continuam abrindo a família.

export type Aba = "ensaio" | "sinais" | "familia" | "versoes" | "cartorio" | "auditoria" | "provas";
/** "interessado": quem não foi avisado e acha que tem direito; entra pelo edital público, sem conta. */
export type Papel = "assessor" | "titular" | "herdeiro" | "confirmador" | "interessado" | "analista";

export type Rota =
  | { tela: "entrada" }
  | { papel: "assessor"; tela: "carteira" }
  | { papel: "assessor"; tela: "leis" }
  | { papel: "assessor"; tela: "nova-familia" }
  /** Sem `familiaId`, é a família Rivera (a da história); com ele, outra família da carteira ou uma cadastrada na demo. */
  | { papel: Exclude<Papel, "herdeiro" | "interessado">; tela: "familia"; aba: Aba; abas?: Aba[]; familiaId?: string }
  /** O edital público dos inventários abertos: sem conta nem senha. */
  | { papel: "interessado"; tela: "edital" }
  | { papel: "herdeiro"; tela: "indicado"; herdeiroId: string };

export const ABAS: readonly Aba[] = ["ensaio", "sinais", "familia", "versoes", "cartorio", "auditoria", "provas"];

/** As abas que cada conta vê, além da assessora (que vê todas). */
export const ABAS_DO_PAPEL = {
  titular: ["ensaio", "familia", "versoes"],
  confirmador: ["cartorio"],
  analista: ["cartorio", "auditoria"],
} as const satisfies Partial<Record<Papel, readonly Aba[]>>;

/** Uma conta da demonstração: quem entra, por onde entra e o que faz. Todas FICTÍCIAS e sem senha. */
export interface Conta {
  id: Papel;
  nome: string;
  /** Vazio quando o nome já diz o papel ("Analista do cartório"). */
  papel: string;
  faz: string;
  href: string;
}

/**
 * As contas, na ordem em que a herança acontece: quem planeja, quem confirma, pede pelo edital e decide, quem recebe. A tela de
 * entrada pendura as pessoas nessa ordem no fio de prumo, e o menu da conta usa a mesma lista.
 */
export const MOMENTOS: { id: string; titulo: string; contas: Conta[] }[] = [
  {
    id: "plano",
    titulo: "Enquanto Carlos planeja",
    contas: [
      { id: "assessor", nome: "Renata Quintela", papel: "Assessora", faz: "Cuida da carteira e vê quais famílias pedem atenção", href: "#/carteira" },
      { id: "titular", nome: "Carlos Rivera", papel: "Titular", faz: "Acompanha o próprio plano", href: "#/titular" },
    ],
  },
  {
    id: "inventario",
    titulo: "Quando Carlos faltar",
    contas: [
      { id: "confirmador", nome: "Marta Lins", papel: "Pessoa de confiança", faz: "Confirma o falecimento", href: "#/confirmador" },
      { id: "interessado", nome: "Renato Lopes", papel: "Diz ser filho de Carlos", faz: "Pede a parte dele pelo edital", href: "#/edital" },
      { id: "analista", nome: "Analista do cartório", papel: "", faz: "Confere os documentos e decide", href: "#/analista" },
    ],
  },
  {
    id: "recebimento",
    titulo: "Na hora de receber",
    contas: [{ id: "herdeiro", nome: "Ana Rivera", papel: "Herdeira", faz: "Recebe o aviso e acompanha a parte dela", href: "#/indicado/ana" }],
  },
];

export const CONTAS: Conta[] = MOMENTOS.flatMap((m) => m.contas);

/** A conta de um papel. */
export const contaDe = (papel: Papel): Conta => CONTAS.find((c) => c.id === papel)!;

/** A rota do endereço, ou null quando o hash é só uma âncora dentro da página (a tela fica onde está). */
export function lerRota(hash: string): Rota | null {
  const h = hash.replace(/^#/, "");
  const indicado = /^\/indicado\/([\w-]+)$/.exec(h);
  if (indicado) return { papel: "herdeiro", tela: "indicado", herdeiroId: indicado[1]! };
  // "#/titular/versoes" abre a conta numa aba; a que o papel não vê cai na primeira dele.
  const conta = /^\/(titular|confirmador|analista)(?:\/(\w+))?$/.exec(h);
  if (conta) {
    const papel = conta[1] as keyof typeof ABAS_DO_PAPEL;
    const abas = [...ABAS_DO_PAPEL[papel]];
    return { papel, tela: "familia", aba: abas.find((a) => a === conta[2]) ?? abas[0]!, abas };
  }
  if (h === "/edital") return { papel: "interessado", tela: "edital" };
  if (h === "/leis") return { papel: "assessor", tela: "leis" };
  if (h === "/nova-familia") return { papel: "assessor", tela: "nova-familia" };
  const cadastrada = /^\/familia\/([\w-]+)(?:\/(ensaio|familia|versoes))?$/.exec(h);
  if (cadastrada) return { papel: "assessor", tela: "familia", aba: (cadastrada[2] as Aba | undefined) ?? "ensaio", familiaId: cadastrada[1]! };
  if (h === "/familia") return { papel: "assessor", tela: "familia", aba: "ensaio" };
  const antiga = ABAS.find((a) => a === h);
  if (antiga) return { papel: "assessor", tela: "familia", aba: antiga };
  if (h === "/carteira") return { papel: "assessor", tela: "carteira" };
  if (h !== "" && !h.startsWith("/")) return null;
  return { tela: "entrada" };
}

/**
 * A tela de quem abre a página já numa âncora (recarregar, ou link colado em outra aba): a âncora de uma linha
 * da carteira (`#familia-holanda`, do aviso da lei nova) é da carteira; as outras (`#pendencia-ana`) são da ficha.
 */
export function rotaDaAncora(hash: string): Rota {
  return /^#?familia-/.test(hash) ? { papel: "assessor", tela: "carteira" } : { papel: "assessor", tela: "familia", aba: "ensaio" };
}
