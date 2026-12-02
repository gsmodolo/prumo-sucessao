// O ensaio "e se fosse hoje?": aplica as regras vigentes à família e ao plano (ou à falta dele).
// Função pura: o cartório chamará esta mesma função para executar (invariante 6).
import type { Bem, Familia, Plano, Vinculo } from "../cadastro";
import { type Citacao, type Efeito, type Faixa, type Regra, regrasVigentes } from "../regras";
import type { Alerta, Ensaio, Parcela, Recebimento } from "./tipos";

type EfeitoDe<T extends Efeito["tipo"]> = Extract<Efeito, { tipo: T }>;
type Vigente<T extends Efeito["tipo"]> = Regra & { efeito: EfeitoDe<T> };

const citar = (r: Regra): Citacao => ({ id: r.id, versao: r.versao });
const centavos = (v: number) => Math.round(v * 100) / 100;
const somar = (a: Faixa, b: Faixa): Faixa => ({ min: a.min + b.min, max: a.max + b.max });
const ZERO: Faixa = { min: 0, max: 0 };

function semRepetir(citacoes: Citacao[]): Citacao[] {
  const vistas = new Map<string, Citacao>();
  for (const c of citacoes) vistas.set(`${c.id}@${c.versao}`, c);
  return [...vistas.values()];
}

/** Idade completa na data-base, só com texto ISO (sem relógio). */
function idade(nascimento: string, data: string): number {
  const anos = Number(data.slice(0, 4)) - Number(nascimento.slice(0, 4));
  return data.slice(5) < nascimento.slice(5) ? anos - 1 : anos;
}

/** Na frase, a pessoa aparece pelo primeiro nome, como o assessor fala dela. */
const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;

export class EnsaioImpossivel extends Error {
  override name = "EnsaioImpossivel";
}

/**
 * Valor de cada fatia em centavos exatos: cada uma recebe o piso da sua conta, e os centavos que sobram vão,
 * um a um, às maiores frações perdidas (empate: a ordem dos destinos). A soma é o valor do bem, sem sobra.
 */
function repartirEmCentavos(bem: Bem, destinos: Destino[]): (Destino & { valor: number })[] {
  const total = Math.round(bem.valor * 100);
  const exatos = destinos.map((d) => total * d.fracao);
  const pisos = exatos.map(Math.floor);
  const ordem = exatos.map((x, i) => ({ i, resto: x - pisos[i]! })).sort((a, b) => b.resto - a.resto || a.i - b.i);
  let sobra = total - pisos.reduce((s, p) => s + p, 0);
  for (const { i } of ordem) {
    if (sobra <= 0) break;
    pisos[i]!++;
    sobra--;
  }
  return destinos.map((d, i) => ({ ...d, valor: pisos[i]! / 100 }));
}

/** Uma fatia de um bem destinada a uma pessoa, antes de prazos e custos. */
interface Destino {
  pessoaId: string;
  bem: Bem;
  fracao: number;
  /** Regra que decidiu o destino (a partilha padrão), quando não foi o plano nem a designação. */
  porRegra?: Regra;
}

export function ensaiar(familia: Familia, plano: Plano | null, regras: readonly Regra[], data: string): Ensaio {
  const vigentes = regrasVigentes(regras, data);
  const doPais = <T extends Efeito["tipo"]>(pais: string, tipo: T): Vigente<T>[] =>
    vigentes.filter((r): r is Vigente<T> => r.pais === pais && r.efeito.tipo === tipo);

  if (plano) {
    const soma = plano.beneficiarios.reduce((s, b) => s + b.percentual, 0);
    if (Math.abs(soma - 100) > 1e-6) throw new EnsaioImpossivel(`Os percentuais do plano somam ${soma}, e não 100.`);
  }
  const destinos = familia.bens.flatMap((bem) => repartirEmCentavos(bem, destinar(familia, plano, bem, doPais)));
  const naFamilia = new Set(familia.pessoas.map((p) => p.id));
  const estranho = destinos.find((d) => !naFamilia.has(d.pessoaId));
  if (estranho) throw new EnsaioImpossivel(`${estranho.pessoaId} recebe ${estranho.bem.descricao}, mas não está na família.`);

  const alertas = new Map<string, Alerta>();
  const documentos = new Map<string, Set<string>>();
  const alertar = (a: Alerta) => alertas.set(`${a.tipo}|${a.herdeiroId}`, a);
  const faltaDocumento = (pessoaId: string, doc: string) =>
    documentos.set(pessoaId, (documentos.get(pessoaId) ?? new Set()).add(doc));

  const parcelasPorPessoa = new Map<string, Parcela[]>();
  for (const d of destinos) {
    const pessoa = familia.pessoas.find((p) => p.id === d.pessoaId)!;
    const nome = primeiroNome(pessoa.nome);
    const prazoBase = regraDePrazo(d.bem, doPais);
    const valor = d.valor;
    let prazo = prazoBase.efeito.prazoMeses;
    let custoPct = prazoBase.efeito.custoPercentual;
    const regrasDaParcela: Citacao[] = [...(d.porRegra ? [citar(d.porRegra)] : []), citar(prazoBase)];
    const aplicar = (r: Regra, prazoExtra: Faixa, custoExtra: Faixa) => {
      prazo = somar(prazo, prazoExtra);
      custoPct = somar(custoPct, custoExtra);
      regrasDaParcela.push(citar(r));
    };

    // País onde o herdeiro mora, quando o bem vem de fora.
    if (pessoa.residencia !== d.bem.pais) {
      const pais = pessoa.residencia;
      for (const r of doPais(pais, "imposto-de-entrada")) aplicar(r, ZERO, r.efeito.custoExtraPercentual);
      const temRepresentante = plano?.representantes.some((x) => x.herdeiroId === d.pessoaId && x.pais === pais) ?? false;
      for (const r of doPais(pais, "exige-representante-local")) {
        if (temRepresentante) continue;
        aplicar(r, r.efeito.prazoExtraMeses, r.efeito.custoExtraPercentual);
        faltaDocumento(d.pessoaId, r.efeito.documento);
        alertar({
          tipo: "representante-local-ausente",
          gravidade: "alta",
          herdeiroId: d.pessoaId,
          regra: citar(r),
          explicacao: `${nome} mora no país ${pais} e não tem representante local. Sem ele, essa parte da herança fica parada.`,
        });
      }
    }

    // País do titular: união sem escritura (só no inventário) e herdeiro menor.
    const paisTitular = familia.titular.residencia;
    const vinculo = familia.vinculos.find((v) => v.pessoaId === d.pessoaId);
    if (vinculo?.tipo === "companheiro" && !vinculo.comEscritura && !d.bem.beneficiarioDesignado) {
      for (const r of doPais(paisTitular, "uniao-sem-escritura")) {
        aplicar(r, r.efeito.prazoExtraMeses, r.efeito.custoExtraPercentual);
        faltaDocumento(d.pessoaId, r.efeito.documento);
        alertar({
          tipo: "uniao-sem-escritura",
          gravidade: "alta",
          herdeiroId: d.pessoaId,
          regra: citar(r),
          explicacao: `A união de ${nome} com ${primeiroNome(familia.titular.nome)} não tem escritura. ${nome} só recebe a parte do inventário depois que a Justiça reconhecer a união.`,
        });
      }
    }
    for (const r of doPais(paisTitular, "menor-exige-tutor")) {
      if (idade(pessoa.nascimento, data) >= r.efeito.maioridade) continue;
      const tutores = (plano?.tutores ?? []).filter((t) => t !== d.pessoaId);
      if (tutores.length === 0) {
        aplicar(r, r.efeito.prazoExtraSemTutorMeses, ZERO);
        alertar({
          tipo: "tutor-ausente",
          gravidade: "alta",
          herdeiroId: d.pessoaId,
          regra: citar(r),
          explicacao: `${nome} é menor de idade e não tem tutor indicado. O juiz nomeia um, e a parte de ${nome} demora mais a sair.`,
        });
        continue;
      }
      regrasDaParcela.push(citar(r));
      if (tutores.length === 1) {
        const tutor = primeiroNome(familia.pessoas.find((p) => p.id === tutores[0])?.nome ?? tutores[0]!);
        alertar({
          tipo: "tutor-reserva-ausente",
          gravidade: "media",
          herdeiroId: d.pessoaId,
          regra: citar(r),
          explicacao: `${nome} tem ${idade(pessoa.nascimento, data)} anos e um só tutor, ${tutor}. Se ${tutor} faltar, o juiz escolhe outro e a parte de ${nome} demora a sair.`,
        });
      }
    }

    const parcela: Parcela = {
      bemId: d.bem.id,
      descricao: d.bem.descricao,
      pais: d.bem.pais,
      fracao: d.fracao,
      valor,
      prazoMeses: prazo,
      custo: custoEmDinheiro(valor, custoPct),
      regras: semRepetir(regrasDaParcela),
    };
    parcelasPorPessoa.set(d.pessoaId, [...(parcelasPorPessoa.get(d.pessoaId) ?? []), parcela]);
  }

  const recebimentos: Recebimento[] = [...parcelasPorPessoa].map(([pessoaId, parcelas]) =>
    resumir(familia, pessoaId, parcelas, [...(documentos.get(pessoaId) ?? [])]),
  );

  return {
    familiaId: familia.id,
    data,
    modo: plano ? "com-plano" : "sem-plano",
    planoVersao: plano?.versao ?? null,
    recebimentos,
    alertas: [...alertas.values()],
    regrasVigentes: vigentes.map(citar),
  };
}

function destinar(
  familia: Familia,
  plano: Plano | null,
  bem: Bem,
  doPais: <T extends Efeito["tipo"]>(pais: string, tipo: T) => Vigente<T>[],
): Destino[] {
  if (bem.beneficiarioDesignado) return [{ pessoaId: bem.beneficiarioDesignado, bem, fracao: 1 }];
  if (plano) {
    return plano.beneficiarios
      .filter((b) => b.percentual > 0)
      .map((b) => ({ pessoaId: b.pessoaId, bem, fracao: b.percentual / 100 }));
  }
  const partilha = doPais(familia.titular.residencia, "partilha-padrao")[0];
  if (!partilha) throw new EnsaioImpossivel(`O país ${familia.titular.residencia} não tem regra de partilha padrão vigente.`);
  const partes = partilhar(familia.vinculos, partilha.efeito.fracaoConjuge);
  if (partes.length === 0) throw new EnsaioImpossivel("Sem plano, a regra padrão precisa de cônjuge, companheiro ou filho.");
  return partes.map((p) => ({ ...p, bem, porRegra: partilha }));
}

/**
 * A partilha padrão entre os vínculos: o cônjuge ou companheiro fica com `fracaoConjuge` e os filhos dividem o resto
 * em partes iguais; sem filhos, tudo vai ao cônjuge; sem cônjuge, tudo aos filhos. Sem nenhum dos dois, ninguém.
 */
export function partilhar(vinculos: readonly Vinculo[], fracaoConjuge: number): { pessoaId: string; fracao: number }[] {
  const conjuge = vinculos.find((v) => v.tipo === "conjuge" || v.tipo === "companheiro");
  const filhos = vinculos.filter((v) => v.tipo === "filho");
  const doConjuge = !conjuge ? 0 : filhos.length === 0 ? 1 : fracaoConjuge;
  const deCadaFilho = filhos.length === 0 ? 0 : (1 - doConjuge) / filhos.length;
  return [
    ...(conjuge && doConjuge > 0 ? [{ pessoaId: conjuge.pessoaId, fracao: doConjuge }] : []),
    ...(deCadaFilho > 0 ? filhos.map((f) => ({ pessoaId: f.pessoaId, fracao: deCadaFilho })) : []),
  ];
}

function regraDePrazo(bem: Bem, doPais: <T extends Efeito["tipo"]>(pais: string, tipo: T) => Vigente<T>[]) {
  const designado = Boolean(bem.beneficiarioDesignado);
  const regra = doPais(bem.pais, "prazo-de-recebimento").find(
    (r) => r.efeito.tiposDeBem.includes(bem.tipo) && r.efeito.comBeneficiarioDesignado === designado,
  );
  if (!regra) throw new EnsaioImpossivel(`O país ${bem.pais} não tem regra de prazo vigente para ${bem.tipo}.`);
  return regra;
}

/** O custo nunca passa do valor recebido, mesmo quando várias regras somam percentuais. */
function custoEmDinheiro(valor: number, percentual: Faixa): Faixa {
  const ate100 = (p: number) => Math.min(p, 100);
  return { min: centavos((valor * ate100(percentual.min)) / 100), max: centavos((valor * ate100(percentual.max)) / 100) };
}

function resumir(familia: Familia, pessoaId: string, parcelas: Parcela[], documentosFaltando: string[]): Recebimento {
  const pessoa = familia.pessoas.find((p) => p.id === pessoaId);
  const vinculo = familia.vinculos.find((v) => v.pessoaId === pessoaId);
  return {
    herdeiroId: pessoaId,
    nome: pessoa?.nome ?? pessoaId,
    vinculo: vinculo?.tipo ?? "outro",
    valor: centavos(parcelas.reduce((s, p) => s + p.valor, 0)),
    prazoMeses: {
      min: Math.min(...parcelas.map((p) => p.prazoMeses.min)),
      max: Math.max(...parcelas.map((p) => p.prazoMeses.max)),
    },
    custo: parcelas.reduce((s, p) => somar(s, p.custo), ZERO),
    parcelas,
    documentosFaltando,
    regras: semRepetir(parcelas.flatMap((p) => p.regras)),
  };
}
