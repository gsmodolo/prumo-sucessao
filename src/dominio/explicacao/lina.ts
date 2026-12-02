// A Lina: explica em português simples a diferença entre dois ensaios. Ela só lê o que o motor produziu
// (recebimentos, alertas e as regras citadas por eles), nunca inventa regra e nunca recomenda (invariante 8).
import type { Mudanca } from "../cadastro";
import type { Alerta, Ensaio, Recebimento, TipoAlerta } from "../ensaio";
import type { Faixa } from "../regras";
import { faixaDeReais, prazoPorExtenso, primeiroNome, reais } from "./texto";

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

/**
 * O que mudou, dito pela pessoa. `comPrazo` abre a frase do prazo ("Com a escritura da união, Helena recebe…");
 * `sem` é a frase quando o prazo não muda. O id da regra fica em `PontoDaLina.regra`, fora da frase.
 */
const CAUSA: Record<TipoAlerta, { comPrazo: string; sem: (nome: string) => string }> = {
  "representante-local-ausente": { comPrazo: "Com representante local", sem: (nome) => `${nome} agora tem representante local` },
  "uniao-sem-escritura": { comPrazo: "Com a escritura da união", sem: (nome) => `${nome} agora tem a escritura da união` },
  "tutor-ausente": { comPrazo: "Com tutor indicado", sem: (nome) => `${nome} agora tem tutor indicado` },
  "tutor-reserva-ausente": { comPrazo: "Com tutor reserva", sem: (nome) => `${nome} agora tem tutor reserva` },
};

/** "Ana recebe em até 1 ano, e não mais em até 18 meses." */
const novoPrazo = (nome: string, de: number, para: number) => `${nome} recebe em até ${prazoPorExtenso(para)}, e não mais em até ${prazoPorExtenso(de)}.`;

/**
 * `mudancas` são as correções registradas na versão nova. Sem elas, a Lina não afirma por que uma pendência sumiu:
 * diz só o efeito (o motor não guarda a causa no ensaio).
 */
export function explicarDiferenca(antes: Ensaio, depois: Ensaio, mudancas: readonly Mudanca[] = []): ExplicacaoDaLina {
  if (mesmoResultado(antes, depois)) return { resumo: "As duas versões dão o mesmo resultado.", pontos: [] };

  const nomeCompleto = (id: string) => (depois.recebimentos.find((r) => r.herdeiroId === id) ?? antes.recebimentos.find((r) => r.herdeiroId === id))?.nome ?? id;
  const nome = (id: string) => primeiroNome(nomeCompleto(id));
  const prazo = (e: Ensaio, id: string) => e.recebimentos.find((r) => r.herdeiroId === id)?.prazoMeses.max;
  const chave = (a: Alerta) => `${a.tipo}|${a.herdeiroId}`;
  const depoisTem = new Set(depois.alertas.map(chave));
  const antesTem = new Set(antes.alertas.map(chave));

  const pontos: PontoDaLina[] = [];
  const saiu = new Set<string>();
  for (const a of antes.alertas.filter((x) => !depoisTem.has(chave(x)))) {
    const n = nome(a.herdeiroId);
    const ponto = (texto: string) => pontos.push({ herdeiroId: a.herdeiroId, regra: a.regra.id, texto });
    const recebe = depois.recebimentos.some((r) => r.herdeiroId === a.herdeiroId);
    if (!recebe) {
      saiu.add(a.herdeiroId);
      ponto(`${n} deixa de receber.`);
      continue;
    }
    const [p1, p2] = [prazo(antes, a.herdeiroId), prazo(depois, a.herdeiroId)];
    const mudouPrazo = p1 !== undefined && p2 !== undefined && p1 !== p2;
    if (!mudancaResolve(a.tipo, a.herdeiroId, mudancas)) {
      ponto(mudouPrazo ? novoPrazo(n, p1, p2) : `${n} não tem mais essa pendência.`);
      continue;
    }
    const causa = CAUSA[a.tipo];
    if (a.gravidade === "alta" && mudouPrazo) ponto(`${causa.comPrazo}, ${novoPrazo(n, p1, p2)}`);
    else ponto(`${causa.sem(n)}${a.gravidade === "media" ? " e não fica mais em risco" : ""}.`);
  }
  for (const a of depois.alertas.filter((x) => !antesTem.has(chave(x)))) {
    pontos.push({ herdeiroId: a.herdeiroId, regra: a.regra.id, texto: `Nova pendência. ${a.explicacao}` });
  }
  pontos.push(...mudancasDeValor(antes.recebimentos, depois.recebimentos).filter((p) => !(p.regra === null && saiu.has(p.herdeiroId) && p.texto.endsWith("deixa de receber."))));

  return { resumo: resumir(antes, depois), pontos };
}

function mudancasDeValor(antes: Recebimento[], depois: Recebimento[]): PontoDaLina[] {
  const pontos: PontoDaLina[] = [];
  for (const d of depois) {
    const a = antes.find((r) => r.herdeiroId === d.herdeiroId);
    const n = primeiroNome(d.nome);
    if (!a) pontos.push({ herdeiroId: d.herdeiroId, regra: null, texto: `${n} passa a receber ${reais(d.valor)}.` });
    else if (a.valor !== d.valor) pontos.push({ herdeiroId: d.herdeiroId, regra: null, texto: `${n} recebe ${reais(d.valor)}, e não mais ${reais(a.valor)}.` });
  }
  for (const a of antes.filter((r) => !depois.some((d) => d.herdeiroId === r.herdeiroId))) {
    pontos.push({ herdeiroId: a.herdeiroId, regra: null, texto: `${primeiroNome(a.nome)} deixa de receber.` });
  }
  return pontos;
}

const pendencias = (n: number) => (n === 1 ? "1 pendência" : `${n} pendências`);

function resumir(antes: Ensaio, depois: Ensaio): string {
  const rotulo = (e: Ensaio) => (e.planoVersao === null ? "o cenário sem plano" : `a versão ${e.planoVersao}`);
  const [r1, r2] = [rotulo(antes), rotulo(depois)];
  const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const [n1, n2] = [antes.alertas.length, depois.alertas.length];
  const frases = [
    n1 === 0 && n2 === 0
      ? "Nenhuma das duas versões tem pendência."
      : n1 === 0
        ? `${maiuscula(r1)} não tinha pendência, e ${r2} tem ${n2}.`
        : `${maiuscula(r1)} tinha ${pendencias(n1)}, e ${r2} ${n2 === 0 ? "não tem nenhuma" : `tem ${n2}`}.`,
  ];
  const [f1, f2] = [prazoFinal(antes), prazoFinal(depois)];
  frases.push(
    f1 === f2
      ? `Todos continuam recebendo em até ${prazoPorExtenso(f2)}.`
      : `O prazo para todos receberem ${f2 < f1 ? "cai" : "sobe"} de ${prazoPorExtenso(f1)} para ${prazoPorExtenso(f2)}.`,
  );
  const [c1, c2] = [custoTotal(antes), custoTotal(depois)];
  if (c1.min !== c2.min || c1.max !== c2.max) {
    const verbo = c2.min <= c1.min && c2.max <= c1.max ? "cai" : c2.min >= c1.min && c2.max >= c1.max ? "sobe" : "passa";
    frases.push(`O custo ${verbo} de ${faixaDeReais(c1)} para ${faixaDeReais(c2)}.`);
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
