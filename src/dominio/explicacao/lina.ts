// A Lina: explica em português simples a diferença entre dois ensaios. Ela só lê o que o motor produziu
// (recebimentos, alertas e as regras citadas por eles), nunca inventa regra e nunca recomenda (invariante 8).
import type { Mudanca } from "../cadastro";
import type { Alerta, Ensaio, Recebimento, TipoAlerta } from "../ensaio";
import type { Faixa } from "../regras";

export interface PontoDaLina {
  herdeiroId: string;
  /** Id da regra citada, quando o ponto vem de um alerta. */
  regra: string | null;
  texto: string;
}

export interface ExplicacaoDaLina {
  resumo: string;
  pontos: PontoDaLina[];
}

/** Palavras que transformam explicação em conselho. Raízes, para pegar as flexões. */
const RECOMENDACAO: RegExp[] = [
  /recomend/i,
  /aconselh/i,
  /\bsuger/i,
  /\bdeveri(a|am|amos)\b/i,
  /\bo ideal\b/i,
  /\bo melhor\b/i,
  /\bvale a pena\b/i,
  /\binvista\b/i,
  /\bnão deixe de\b/i,
  /\bconvém\b/i,
  /(^|\s)é preciso que\b/iu,
  /\bdevem?\b/i,
];

/** Os trechos de linguagem de recomendação no texto; vazio quando o texto só explica. */
export function linguagemDeRecomendacao(texto: string): string[] {
  return RECOMENDACAO.flatMap((re) => {
    const m = texto.match(re);
    return m ? [m[0]] : [];
  });
}

/** A causa só é dita quando a versão registra a mudança que resolve aquele tipo de alerta. */
function mudancaResolve(tipo: TipoAlerta, herdeiroId: string, mudancas: readonly Mudanca[]): boolean {
  return mudancas.some((m) => {
    switch (tipo) {
      case "representante-local-ausente":
        return m.tipo === "representante" && m.herdeiroId === herdeiroId;
      case "uniao-sem-escritura":
        return m.tipo === "escritura-da-uniao" && m.pessoaId === herdeiroId;
      case "tutor-ausente":
        return m.tipo === "tutores" && m.tutores.some((t) => t !== herdeiroId);
      case "tutor-reserva-ausente":
        return m.tipo === "tutores" && m.tutores.filter((t) => t !== herdeiroId).length >= 2;
    }
  });
}

const CAUSA: Record<TipoAlerta, (nome: string) => string> = {
  "representante-local-ausente": (nome) => `${nome} agora tem representante local.`,
  "uniao-sem-escritura": (nome) => `A união de ${nome} com o titular agora tem escritura.`,
  "tutor-ausente": (nome) => `${nome} agora tem tutor indicado.`,
  "tutor-reserva-ausente": (nome) => `${nome} agora tem tutor reserva.`,
};

/**
 * `mudancas` são as correções registradas na versão nova. Sem elas, a Lina não afirma por que uma pendência sumiu:
 * diz só que a regra não se aplica mais (o motor não guarda a causa no ensaio).
 */
export function explicarDiferenca(antes: Ensaio, depois: Ensaio, mudancas: readonly Mudanca[] = []): ExplicacaoDaLina {
  if (mesmoResultado(antes, depois)) return { resumo: "As duas versões dão o mesmo resultado no ensaio.", pontos: [] };

  const nome = (id: string) => (depois.recebimentos.find((r) => r.herdeiroId === id) ?? antes.recebimentos.find((r) => r.herdeiroId === id))?.nome ?? id;
  const prazo = (e: Ensaio, id: string) => e.recebimentos.find((r) => r.herdeiroId === id)?.prazoMeses.max;
  const chave = (a: Alerta) => `${a.tipo}|${a.herdeiroId}`;
  const depoisTem = new Set(depois.alertas.map(chave));
  const antesTem = new Set(antes.alertas.map(chave));

  const pontos: PontoDaLina[] = [];
  const saiu = new Set<string>();
  for (const a of antes.alertas.filter((x) => !depoisTem.has(chave(x)))) {
    const recebe = depois.recebimentos.some((r) => r.herdeiroId === a.herdeiroId);
    if (!recebe) {
      saiu.add(a.herdeiroId);
      pontos.push({ herdeiroId: a.herdeiroId, regra: a.regra.id, texto: `${nome(a.herdeiroId)} deixa de receber, e a regra ${a.regra.id} deixa de se aplicar.` });
      continue;
    }
    if (!mudancaResolve(a.tipo, a.herdeiroId, mudancas)) {
      const [p1, p2] = [prazo(antes, a.herdeiroId), prazo(depois, a.herdeiroId)];
      const efeito = p1 !== undefined && p2 !== undefined && p1 !== p2 ? `: até ${p2} meses, e não mais até ${p1}.` : ".";
      pontos.push({ herdeiroId: a.herdeiroId, regra: a.regra.id, texto: `A regra ${a.regra.id} não se aplica mais a ${nome(a.herdeiroId)}${efeito}` });
      continue;
    }
    let efeito = `A regra ${a.regra.id} deixa de apontar risco.`;
    if (a.gravidade === "alta") {
      const [p1, p2] = [prazo(antes, a.herdeiroId), prazo(depois, a.herdeiroId)];
      efeito = `A regra ${a.regra.id} deixa de atrasar esse recebimento` + (p1 !== undefined && p2 !== undefined && p1 !== p2 ? `: até ${p2} meses, e não mais até ${p1}.` : ".");
    }
    pontos.push({ herdeiroId: a.herdeiroId, regra: a.regra.id, texto: `${CAUSA[a.tipo](nome(a.herdeiroId))} ${efeito}` });
  }
  for (const a of depois.alertas.filter((x) => !antesTem.has(chave(x)))) {
    pontos.push({ herdeiroId: a.herdeiroId, regra: a.regra.id, texto: `Pendência nova: ${a.explicacao}` });
  }
  pontos.push(...mudancasDeValor(antes.recebimentos, depois.recebimentos).filter((p) => !(p.regra === null && saiu.has(p.herdeiroId) && p.texto.endsWith("deixa de receber."))));

  return { resumo: resumir(antes, depois), pontos };
}

function mudancasDeValor(antes: Recebimento[], depois: Recebimento[]): PontoDaLina[] {
  const pontos: PontoDaLina[] = [];
  for (const d of depois) {
    const a = antes.find((r) => r.herdeiroId === d.herdeiroId);
    if (!a) pontos.push({ herdeiroId: d.herdeiroId, regra: null, texto: `${d.nome} passa a receber ${reais(d.valor)}.` });
    else if (a.valor !== d.valor) pontos.push({ herdeiroId: d.herdeiroId, regra: null, texto: `${d.nome} recebe ${reais(d.valor)}, e não mais ${reais(a.valor)}.` });
  }
  for (const a of antes.filter((r) => !depois.some((d) => d.herdeiroId === r.herdeiroId))) {
    pontos.push({ herdeiroId: a.herdeiroId, regra: null, texto: `${a.nome} deixa de receber.` });
  }
  return pontos;
}

function resumir(antes: Ensaio, depois: Ensaio): string {
  const rotulo = (e: Ensaio) => (e.planoVersao === null ? "Sem plano" : `Na versão ${e.planoVersao}`);
  const n1 = antes.alertas.length;
  const n2 = depois.alertas.length;
  const frases = [
    `${rotulo(antes)}, ${n1 === 0 ? "nenhuma pendência atrasava ou punha" : n1 === 1 ? "1 pendência atrasava ou punha" : `${n1} pendências atrasavam ou punham`} em risco a herança.`,
    `${rotulo(depois)}, ${n2 === 0 ? "nenhuma" : String(n2)}.`,
  ];
  const [f1, f2] = [prazoFinal(antes), prazoFinal(depois)];
  frases.push(
    f1 === f2
      ? `O último herdeiro terminaria de receber em até ${f2} meses nas duas.`
      : `O último herdeiro terminaria de receber em até ${f2} meses, e não mais em até ${f1}.`,
  );
  const [c1, c2] = [custoTotal(antes), custoTotal(depois)];
  if (c1.min !== c2.min || c1.max !== c2.max) {
    frases.push(`O custo estimado passa de ${reais(c1.min)} a ${reais(c1.max)} para ${reais(c2.min)} a ${reais(c2.max)}.`);
  }
  return frases.join(" ");
}

const prazoFinal = (e: Ensaio) => Math.max(0, ...e.recebimentos.map((r) => r.prazoMeses.max));
const custoTotal = (e: Ensaio): Faixa =>
  e.recebimentos.reduce((s, r) => ({ min: s.min + r.custo.min, max: s.max + r.custo.max }), { min: 0, max: 0 });

function mesmoResultado(a: Ensaio, b: Ensaio): boolean {
  const essencial = (e: Ensaio) => JSON.stringify([e.recebimentos, e.alertas]);
  return essencial(a) === essencial(b);
}

function reais(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).replace(/\s/g, " ");
}
