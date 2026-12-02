// Fronteira com o armazenamento para as famílias cadastradas pela assessora: o rascunho do cadastro, a data,
// o plano da versão 1 (se houver) e as correções. Ao carregar, tudo passa de novo pelo motor, na ordem:
// `cadastrarFamilia`, `iniciarHistorico` e `versionar`. Família adulterada não entra; as outras ficam.
// O "Reiniciar demo" apaga a chave (prefixo "prumo:"), e a carteira volta às famílias de partida.
import {
  type Familia,
  type FamiliaNaCarteira,
  type Historico,
  type Mudanca,
  type Plano,
  type RascunhoDeFamilia,
  type Recusa,
  type Regra,
  cadastrarFamilia,
  iniciarHistorico,
  versionar,
} from "../dominio";
import { type Guarda, gravar, lerConferido } from "./armazenamento";

export const CHAVE_FAMILIAS = "prumo:familias:v1";

/** Uma família da carteira que nasceu no cadastro da demo. Sem plano, `historico` é null. */
export interface FamiliaCadastrada {
  rascunho: RascunhoDeFamilia;
  /** A família como o cadastro a aceitou (antes de qualquer correção do plano). */
  familia: Familia;
  /** Data ISO do cadastro. */
  cadastradaEm: string;
  historico: Historico | null;
}

/** O que vai para o navegador: só o que a pessoa escreveu e decidiu; o resto o motor refaz. */
interface Guardada {
  rascunho: RascunhoDeFamilia;
  cadastradaEm: string;
  plano: { data: string; plano: Plano } | null;
  correcoes: { data: string; mudancas: Mudanca[] }[];
}

export function cadastrar(
  rascunho: RascunhoDeFamilia,
  regras: readonly Regra[],
  data: string,
): { ok: true; cadastrada: FamiliaCadastrada } | { ok: false; recusas: Recusa[] } {
  const r = cadastrarFamilia(rascunho, regras, data);
  if (!r.ok) return r;
  return { ok: true, cadastrada: { rascunho: structuredClone(rascunho), familia: r.familia, cadastradaEm: data, historico: null } };
}

type ResultadoDoPlano = { ok: true; cadastrada: FamiliaCadastrada } | { ok: false; motivos: string[] };

/** O primeiro plano da família: nasce a versão 1. */
export function criarPlano(c: FamiliaCadastrada, plano: Plano, data: string): ResultadoDoPlano {
  if (c.historico) return { ok: false, motivos: ["A família já tem plano. Corrija a versão atual."] };
  const r = iniciarHistorico(c.familia, plano, data);
  return r.ok ? { ok: true, cadastrada: { ...c, historico: r.historico } } : r;
}

/** Uma correção do plano: nasce a versão seguinte, e a anterior fica no histórico (invariante 10). */
export function corrigirPlano(c: FamiliaCadastrada, mudancas: Mudanca[], data: string): ResultadoDoPlano {
  if (!c.historico) return { ok: false, motivos: ["A família ainda não tem plano."] };
  const r = versionar(c.historico, mudancas, data);
  return r.ok ? { ok: true, cadastrada: { ...c, historico: r.historico } } : r;
}

/** A linha da carteira: a família e o plano da versão mais nova, ou sem plano. */
export function entradaDaCarteira(c: FamiliaCadastrada): FamiliaNaCarteira {
  const atual = c.historico?.at(-1);
  return {
    familia: atual?.familia ?? c.familia,
    plano: atual?.plano ?? null,
    planoDesde: atual?.data ?? null,
    ultimoEvento: null,
    sinaisPendentes: 0,
    cadastradaEm: c.cadastradaEm,
  };
}

function refazer(g: Partial<Guardada>, regras: readonly Regra[]): FamiliaCadastrada | null {
  if (typeof g !== "object" || g === null || typeof g.rascunho !== "object" || typeof g.cadastradaEm !== "string") return null;
  const r = cadastrar(g.rascunho, regras, g.cadastradaEm);
  if (!r.ok) return null;
  let c = r.cadastrada;
  if (!g.plano) return c;
  const p = criarPlano(c, g.plano.plano, g.plano.data);
  if (!p.ok) return c;
  c = p.cadastrada;
  for (const x of Array.isArray(g.correcoes) ? g.correcoes : []) {
    const v = corrigirPlano(c, x.mudancas, x.data);
    if (!v.ok) break;
    c = v.cadastrada;
  }
  return c;
}

export function carregarFamilias(regras: readonly Regra[], guarda?: Guarda | null): FamiliaCadastrada[] {
  return lerConferido(
    CHAVE_FAMILIAS,
    (bruto) => {
      if (!Array.isArray(bruto)) return null;
      const lidas: FamiliaCadastrada[] = [];
      for (const g of bruto) {
        let c: FamiliaCadastrada | null = null;
        try {
          c = refazer(g as Partial<Guardada>, regras);
        } catch {
          // formato velho ou adulterado: esta família fica de fora
        }
        if (c && !lidas.some((x) => x.familia.id === c.familia.id)) lidas.push(c);
      }
      return lidas;
    },
    [],
    guarda,
  );
}

export function guardarFamilias(familias: readonly FamiliaCadastrada[], guarda?: Guarda | null): void {
  const guardadas: Guardada[] = familias.map((c) => ({
    rascunho: c.rascunho,
    cadastradaEm: c.cadastradaEm,
    plano: c.historico ? { data: c.historico[0]!.data, plano: c.historico[0]!.plano } : null,
    correcoes: (c.historico ?? []).slice(1).map((v) => ({ data: v.data, mudancas: v.mudancas })),
  }));
  gravar(CHAVE_FAMILIAS, guardadas.length === 0 ? null : guardadas, guarda);
}

/** O código da família no endereço (`#/familia/<código>`): o sobrenome sem acento, sem repetir um que já existe. */
export function idParaFamilia(nome: string, existentes: ReadonlySet<string>): string {
  const base =
    nome
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "familia";
  if (!existentes.has(base)) return base;
  let n = 2;
  while (existentes.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}
