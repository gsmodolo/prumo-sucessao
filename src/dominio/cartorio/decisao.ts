// Decisão e execução do caso sucessório, a partir de "em-decisão". Funções puras, como a transição:
// o parecer cita regras que existem (invariante 7); a saída chama o mesmo `ensaiar` do ensaio (invariante 6).
import type { Familia, Plano } from "../cadastro";
import { type Ensaio, EnsaioImpossivel, ensaiar } from "../ensaio";
import { type Citacao, type Regra, regrasVigentes } from "../regras";
import type { Caso, Decisao, EscolhaDeSaida, Execucao, Parecer, ResultadoCaso, Saida } from "./tipos";

const recusa = (motivo: string): ResultadoCaso => ({ ok: false, motivo });

export interface PedidoDeParecer {
  pais: string;
  decisao: Decisao;
  regras: Citacao[];
  justificativa: string;
  documentos?: string[];
  por: string;
  data: string;
}

/** O último parecer de cada país do caso. */
export function parecerVigente(caso: Caso, pais: string): Parecer | undefined {
  return caso.pareceres.filter((p) => p.pais === pais).at(-1);
}

/** Busca as versões guardadas na abertura, inclusive quando o catálogo ganhou uma regra retroativa. */
export function regrasDoCaso(caso: Caso, catalogo: readonly Regra[]): Regra[] | null {
  if (!Array.isArray(caso.regrasNaAbertura) || caso.regrasNaAbertura.length === 0) return null;
  const regras: Regra[] = [];
  for (const citacao of caso.regrasNaAbertura) {
    const regra = catalogo.find((r) => r.id === citacao?.id && r.versao === citacao?.versao);
    if (!regra) return null;
    regras.push(regra);
  }
  return regras;
}

export const FALTAM_REGRAS_DA_ABERTURA = "Faltam regras da abertura deste inventário. Confira o histórico do caso antes de continuar.";

/** As regras que o caso aplicou num país, em ordem de id (A-2, A-3, …, A-10). */
export function regrasDoPais(caso: Caso, regras: readonly Regra[], pais: string): Regra[] {
  return caso.regrasAplicadas
    .map((c) => regras.find((r) => r.id === c.id && r.versao === c.versao))
    .filter((r): r is Regra => r !== undefined && r.pais === pais)
    .sort((a, b) => a.id.localeCompare(b.id, "pt-BR", { numeric: true }));
}

/** Os documentos que as regras aplicadas num país exigem (a escritura da A-5, a procuração da B-3), cada um com a regra que o pede. */
export function documentosDasRegras(caso: Caso, regras: readonly Regra[], pais: string): { documento: string; regra: Regra }[] {
  return regrasDoPais(caso, regras, pais).flatMap((r) => ("documento" in r.efeito ? [{ documento: r.efeito.documento, regra: r }] : []));
}

/**
 * O parecer que as regras dão para um país: pede o documento que uma regra exige e ainda não chegou; sem falta, aprova.
 * O analista revisa e assina. Ele ainda pode negar; aprovar com documento faltando, não.
 */
export function parecerDasRegras(caso: Caso, regras: readonly Regra[], pais: string): { decisao: "aprova" | "pede-documentos"; regras: Regra[]; documentos: string[] } {
  const faltam = documentosDasRegras(caso, regras, pais).filter((d) => !caso.documentosRecebidos.includes(d.documento));
  if (faltam.length > 0) {
    return { decisao: "pede-documentos", regras: [...new Set(faltam.map((d) => d.regra))], documentos: faltam.map((d) => d.documento) };
  }
  return { decisao: "aprova", regras: regrasDoPais(caso, regras, pais), documentos: [] };
}

const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function emitirParecer(caso: Caso, p: PedidoDeParecer, regras: readonly Regra[]): ResultadoCaso {
  if (caso.estado !== "em-decisao") return recusa("O parecer só sai depois do prazo para contestar.");
  if (p.data < caso.abertoEm) return recusa("A data é anterior à abertura do inventário.");
  if (p.por !== caso.analistaId) return recusa("Só o analista emite o parecer.");
  if (!caso.jurisdicoes.includes(p.pais)) return recusa(`O país ${p.pais} não está neste inventário.`);
  const anterior = parecerVigente(caso, p.pais);
  if (anterior?.decisao === "aprova") return recusa(`O país ${p.pais} já tem parecer que aprova.`);
  if (p.justificativa.trim() === "") return recusa("O parecer precisa de justificativa.");
  if (p.regras.length === 0) return recusa("O parecer precisa citar ao menos uma regra.");
  const vigentes = regrasDoCaso(caso, regras);
  if (!vigentes) return recusa(FALTAM_REGRAS_DA_ABERTURA);
  for (const c of p.regras) {
    const regra = vigentes.find((r) => r.id === c.id && r.versao === c.versao);
    if (!regra) return recusa(`A regra ${c.id} versão ${c.versao} não existe ou não estava vigente na abertura do inventário.`);
    if (regra.pais !== p.pais) return recusa(`A regra ${c.id} é do país ${regra.pais}, não de ${p.pais}.`);
    if (!caso.regrasAplicadas.some((x) => x.id === c.id && x.versao === c.versao)) {
      return recusa(`A regra ${c.id} não se aplica a este inventário. O parecer cita as regras que decidem a sucessão.`);
    }
  }
  const documentos = p.decisao === "pede-documentos" ? (p.documentos ?? []).filter((d) => d.trim() !== "") : [];
  if (p.decisao === "pede-documentos" && documentos.length === 0) return recusa("Pedir documentos exige dizer quais.");
  // Só segura a aprovação o que o parecer deste país pediu e ainda não chegou.
  const pendentes = (anterior?.documentos ?? []).filter((d) => caso.documentosPedidos.includes(d));
  if (p.decisao === "aprova" && pendentes.length > 0) {
    return recusa(`No país ${p.pais}, ainda falta: ${pendentes.join("; ")}.`);
  }
  if (p.decisao === "aprova") {
    const faltam = documentosDasRegras(caso, regras, p.pais).filter((d) => !caso.documentosRecebidos.includes(d.documento));
    if (faltam.length > 0) {
      return recusa(`No país ${p.pais}, falta ${faltam.map((d) => `a ${minuscula(d.documento)}, pedida pela regra ${d.regra.id}`).join(", e ")}. Sem ela, não dá para aprovar.`);
    }
  }

  const parecer: Parecer = { pais: p.pais, decisao: p.decisao, regras: [...p.regras], justificativa: p.justificativa.trim(), documentos, por: p.por, data: p.data };
  const novos = documentos.filter((d) => !caso.documentosPedidos.includes(d));
  const para = p.decisao === "nega" ? "negado" : "em-decisao";
  return {
    ok: true,
    caso: { ...caso, estado: para, pareceres: [...caso.pareceres, parecer], documentosPedidos: [...caso.documentosPedidos, ...novos] },
    eventos: [{ tipo: "ParecerEmitido", data: p.data, de: "em-decisao", para, por: p.por, pais: p.pais, decisao: p.decisao, regras: [...p.regras] }],
  };
}

export interface ContextoDaExecucao {
  familia: Familia;
  /** O plano do caso: o mesmo em que ele abriu (`null` = sem plano). */
  plano: Plano | null;
  regras: readonly Regra[];
}

export interface PedidoDeExecucao {
  por: string;
  data: string;
  /** O que não for escolhido vai por portabilidade. */
  escolhas: EscolhaDeSaida[];
}

const emCentavos = (reais: number) => Math.round(reais * 100);

/**
 * As saídas de cada parcela da distribuição, pela regra de penalidade do país do bem.
 * É a mesma conta da prévia na tela e da execução.
 */
export function calcularSaidas(
  distribuicao: Ensaio,
  familia: Familia,
  regras: readonly Regra[],
  escolhas: readonly EscolhaDeSaida[],
): { ok: true; saidas: Saida[] } | { ok: false; motivo: string } {
  const vigentes = regrasVigentes(regras, distribuicao.data);
  const parcelas = distribuicao.recebimentos.flatMap((r) => r.parcelas.map((p) => ({ herdeiroId: r.herdeiroId, nome: r.nome, p })));
  for (const e of escolhas) {
    if (!parcelas.some((x) => x.herdeiroId === e.herdeiroId && x.p.bemId === e.bemId)) {
      return { ok: false, motivo: `${e.herdeiroId} não recebe parte de ${e.bemId}.` };
    }
  }
  const saidas: Saida[] = [];
  for (const { herdeiroId, nome, p } of parcelas) {
    const tipo = escolhas.find((e) => e.herdeiroId === herdeiroId && e.bemId === p.bemId)?.tipo ?? "portabilidade";
    const base = { herdeiroId, bemId: p.bemId, pais: p.pais, posicao: p.valor };
    if (tipo === "portabilidade") {
      saidas.push({ ...base, tipo, percentual: 0, penalidade: 0, liquido: p.valor, regra: null });
      continue;
    }
    const bem = familia.bens.find((b) => b.id === p.bemId)!;
    const regra = vigentes.find(
      (r) => r.pais === p.pais && r.efeito.tipo === "penalidade-de-resgate" && r.efeito.tiposDeBem.includes(bem.tipo),
    );
    if (!regra || regra.efeito.tipo !== "penalidade-de-resgate") {
      return { ok: false, motivo: `${p.descricao} não pode ser recebido em dinheiro no país ${p.pais}: só se transfere, para ${nome}.` };
    }
    const percentual = regra.efeito.percentual;
    const posicao = emCentavos(p.valor);
    const penalidade = Math.round((posicao * percentual) / 100);
    saidas.push({ ...base, tipo, percentual, penalidade: penalidade / 100, liquido: (posicao - penalidade) / 100, regra: { id: regra.id, versao: regra.versao } });
  }
  return { ok: true, saidas };
}

export function executarSaida(caso: Caso, x: PedidoDeExecucao, ctx: ContextoDaExecucao): ResultadoCaso {
  if (caso.estado === "executado") return recusa("O inventário já foi pago.");
  if (caso.estado !== "em-decisao") return recusa("O pagamento só sai depois dos pareceres.");
  if (x.data < caso.abertoEm) return recusa("A data é anterior à abertura do inventário.");
  if (x.por !== caso.executorId) return recusa("Só Operações paga. Quem decide não paga.");
  const semAprovacao = caso.jurisdicoes.filter((pais) => parecerVigente(caso, pais)?.decisao !== "aprova");
  if (semAprovacao.length > 0) return recusa(`Falta parecer que aprova no país ${semAprovacao.join(" e ")}.`);
  // O D-6: o beneficiário prova quem é e recebe a posição. Sem provar, ninguém recebe (invariante 17).
  if (caso.herdeiros.some((h) => !caso.identificados.includes(h))) return recusa("Falta herdeiro provar quem é. Ninguém recebe sem provar quem é.");
  if (ctx.familia.id !== caso.familiaId) return recusa("A família não é a do inventário.");
  if ((ctx.plano?.versao ?? null) !== caso.planoVersao) {
    return recusa(`O inventário abriu sobre o plano versão ${caso.planoVersao ?? "padrão"}, e é ele que se paga.`);
  }

  const regras = regrasDoCaso(caso, ctx.regras);
  if (!regras) return recusa(FALTAM_REGRAS_DA_ABERTURA);
  let distribuicao: Ensaio;
  try {
    // A mesma função do ensaio, com os fatos da data do óbito (invariante 6).
    distribuicao = ensaiar(ctx.familia, ctx.plano, regras, caso.abertoEm);
  } catch (erro) {
    if (erro instanceof EnsaioImpossivel) return recusa(erro.message);
    throw erro;
  }
  const r = calcularSaidas(distribuicao, ctx.familia, regras, x.escolhas);
  if (!r.ok) return recusa(r.motivo);

  const execucao: Execucao = { data: x.data, por: x.por, planoVersao: caso.planoVersao, distribuicao, saidas: r.saidas };
  const usadas = new Map<string, Citacao>();
  for (const s of r.saidas) if (s.regra) usadas.set(`${s.regra.id}@${s.regra.versao}`, s.regra);
  return {
    ok: true,
    caso: { ...caso, estado: "executado", execucao },
    eventos: [{ tipo: "SaidaExecutada", data: x.data, de: "em-decisao", para: "executado", por: x.por, planoVersao: caso.planoVersao, regras: [...usadas.values()], saidas: r.saidas }],
  };
}
