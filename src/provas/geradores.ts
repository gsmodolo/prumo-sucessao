// Geradores das provas (fast-check): famílias, planos, regra nova no meio do caso e comandos de várias
// pessoas intercalados em qualquer ordem. Tudo FICTÍCIO. Usados pelos testes e pela aba "Provas" da demo.
import fc from "fast-check";
import { regrasDemo } from "../dados";
import type { Bem, Familia, Plano, Regra, TipoSaida, Vinculo } from "../dominio";

/** Data do óbito (abertura do caso) em todas as rodadas. */
export const ABERTURA = "2026-12-02";
/** Quem decide e quem executa; as três pessoas de confiança ficam fora da família. */
export const ANALISTA = "analista";
export const EXECUTOR = "operacoes";
export const CONFIRMADORES = ["c1", "c2", "c3"] as const;
/** O titular é sempre "t"; quem pede a abertura é a primeira pessoa da família, "p0". */
export const TITULAR = "t";
export const SOLICITANTE = "p0";

const pais = fc.constantFrom("A", "B");
const nascimento = fc.constantFrom("1950-05-10", "1985-02-01", "2010-07-20", "2018-06-02", "2024-12-31");

/** Família de 1 a 6 pessoas, titular em A ou B, bens em A e B, com ou sem previdência designada. */
export const familiaArb: fc.Arbitrary<Familia> = fc
  .record({
    n: fc.integer({ min: 1, max: 6 }),
    residenciaTitular: pais,
    residencias: fc.array(pais, { minLength: 6, maxLength: 6 }),
    nascimentos: fc.array(nascimento, { minLength: 6, maxLength: 6 }),
    primeiro: fc.constantFrom("conjuge", "companheiro-com", "companheiro-sem", "filho"),
    outros: fc.array(fc.constantFrom("filho", "filho", "filho", "outro"), { minLength: 6, maxLength: 6 }),
    bens: fc.array(
      fc.record({
        tipo: fc.constantFrom("previdencia", "conta", "investimento", "imovel") as fc.Arbitrary<Bem["tipo"]>,
        pais,
        centavos: fc.integer({ min: 1, max: 500_000_000 }),
        designado: fc.option(fc.nat(5), { nil: undefined }),
      }),
      { minLength: 1, maxLength: 4 },
    ),
  })
  .map(({ n, residenciaTitular, residencias, nascimentos, primeiro, outros, bens }) => {
    const ids = Array.from({ length: n }, (_, i) => `p${i}`);
    const vinculos: Vinculo[] = ids.map((id, i): Vinculo => {
      if (i === 0 && primeiro === "conjuge") return { pessoaId: id, tipo: "conjuge" };
      if (i === 0 && primeiro !== "filho") return { pessoaId: id, tipo: "companheiro", comEscritura: primeiro === "companheiro-com" };
      // Ao menos um filho, para a partilha padrão ter a quem ir.
      return { pessoaId: id, tipo: i <= 1 ? "filho" : (outros[i] as "filho" | "outro") };
    });
    return {
      id: "gerada",
      nome: "Gerada (FICTÍCIA)",
      titular: { id: TITULAR, nome: "Titular", nascimento: "1950-01-01", residencia: residenciaTitular },
      pessoas: ids.map((id, i) => ({ id, nome: `Pessoa ${i}`, nascimento: nascimentos[i]!, residencia: residencias[i]! })),
      vinculos,
      bens: bens.map((b, i) => ({
        id: `b${i}`,
        descricao: `Bem ${i}`,
        tipo: b.tipo,
        pais: b.pais,
        valor: b.centavos / 100,
        ...(b.tipo === "previdencia" && b.designado !== undefined ? { beneficiarioDesignado: ids[b.designado % n]! } : {}),
      })),
    };
  });

/** Plano com percentuais inteiros que somam 100, ou nenhum plano (regra padrão). */
export const planoArb = (familia: Familia): fc.Arbitrary<Plano | null> => {
  const ids = familia.pessoas.map((p) => p.id);
  return fc.option(
    fc
      .record({
        usados: fc.shuffledSubarray(ids, { minLength: 1 }),
        cortes: fc.array(fc.integer({ min: 1, max: 99 }), { minLength: 5, maxLength: 5 }),
        tutores: fc.subarray(ids, { maxLength: Math.min(3, ids.length) }),
        representados: fc.subarray(ids),
      })
      .map(({ usados, cortes, tutores, representados }): Plano => {
        const marcas = [...new Set(cortes.slice(0, usados.length - 1))].sort((a, b) => a - b);
        const limites = [0, ...marcas, 100];
        const quem = usados.slice(0, limites.length - 1);
        return {
          versao: 1,
          beneficiarios: quem.map((pessoaId, i) => ({ pessoaId, percentual: limites[i + 1]! - limites[i]! })),
          tutores,
          representantes: representados.map((id) => ({ herdeiroId: id, pais: "B", nome: "Representante" })),
          instrucoes: [],
        };
      }),
    { nil: null, freq: 3 },
  );
};

/**
 * Uma versão nova de regra que passa a valer depois do óbito: muda a partilha, a penalidade ou o prazo.
 * Se a execução usasse a data da execução, e não a do óbito, a distribuição ou a saída mudariam.
 */
export const regraNovaArb: fc.Arbitrary<Regra> = fc
  .record({
    id: fc.constantFrom("A-1", "B-1", "A-2", "B-4", "A-7", "A-8", "B-7"),
    dias: fc.integer({ min: 1, max: 25 }),
  })
  .map(({ id, dias }) => {
    const r = regrasDemo.find((x) => x.id === id)!;
    const desde = new Date(`${ABERTURA}T00:00:00Z`);
    desde.setUTCDate(desde.getUTCDate() + dias);
    const e = r.efeito;
    const efeito =
      e.tipo === "partilha-padrao"
        ? { ...e, fracaoConjuge: e.fracaoConjuge === 0.5 ? 0.3 : 0.6 }
        : e.tipo === "penalidade-de-resgate"
          ? { ...e, percentual: e.percentual + 7 }
          : e.tipo === "prazo-de-recebimento"
            ? { ...e, prazoMeses: { min: e.prazoMeses.min + 6, max: e.prazoMeses.max + 12 }, custoPercentual: { min: e.custoPercentual.min + 2, max: e.custoPercentual.max + 4 } }
            : e;
    return { ...r, versao: r.versao + 1, vigenteDesde: desde.toISOString().slice(0, 10), texto: `${r.texto} (versão nova)`, efeito } as Regra;
  });

/** Quem manda cada comando: quase sempre alguém plausível, às vezes qualquer um (para exercitar as recusas). */
const PESSOAS = [TITULAR, "p0", "p1", "p2", ...CONFIRMADORES, ANALISTA, EXECUTOR];
const alguem = fc.constantFrom(...PESSOAS);
const ou = (plausivel: fc.Arbitrary<string>) => fc.oneof({ arbitrary: plausivel, weight: 4 }, { arbitrary: alguem, weight: 1 });

export interface EscolhaGerada {
  /** Índices resolvidos na hora contra os herdeiros e os bens do caso. */
  herdeiro: number;
  bem: number;
  tipo: TipoSaida;
}

/** Um passo do caso, ainda sem data: a data sai da posição na fila. */
export type Passo =
  /** A certidão de óbito do titular no registro civil do país dele; a falsa é um código que o registro não tem. */
  | { tipo: "certidao"; por: string; verdadeira: boolean }
  | { tipo: "documento-exigido"; por: string }
  | { tipo: "documento-qualquer"; por: string }
  | { tipo: "biometria"; por: string }
  | { tipo: "confirmar"; por: string }
  | { tipo: "pedir-documento"; por: string }
  | { tipo: "contestar"; por: string }
  | { tipo: "decidir-contestacao"; numero: number; procedente: boolean; por: string }
  | { tipo: "encerrar-prazo" }
  | { tipo: "revogar"; por: string }
  | { tipo: "versionar-plano"; por: string }
  /** `jurisdicao` é um índice na lista de países do caso. */
  | { tipo: "parecer"; jurisdicao: number; decisao: "aprova" | "nega" | "pede-documentos"; citacoes: "certas" | "erradas"; por: string }
  /** Pedido de execução: há sempre ao menos dois por caso, e a invariante 4 deixa passar um só. */
  | { tipo: "executar"; por: string; escolhas: EscolhaGerada[] }
  /** O herdeiro de índice `herdeiro` (na lista do caso) prova quem é; `por` diferente dele é recusado. */
  | { tipo: "identificar"; herdeiro: number; outro: boolean }
  /** O analista emite o parecer que as regras dão: pede o documento que falta ou aprova. */
  | { tipo: "parecer-das-regras"; jurisdicao: number; por: string }
  /** Chega o primeiro documento que um parecer pediu. */
  | { tipo: "documento-pedido"; por: string }
  | { tipo: "regra-nova" };

const escolhasArb = fc.array(
  fc.record({ herdeiro: fc.nat(5), bem: fc.nat(3), tipo: fc.constantFrom("portabilidade" as const, "resgate" as const, "resgate" as const) }),
  { maxLength: 3 },
);

/** O caminho feliz: o que precisa acontecer, em ordem, para uma execução ser possível. */
const caminhoArb: fc.Arbitrary<Passo[]> = fc.tuple(escolhasArb, escolhasArb).map(([escolhas, outras]) => [
  { tipo: "certidao", por: SOLICITANTE, verdadeira: true },
  { tipo: "biometria", por: SOLICITANTE },
  { tipo: "confirmar", por: "c1" },
  { tipo: "confirmar", por: "c2" },
  { tipo: "confirmar", por: "c3" },
  { tipo: "encerrar-prazo" },
  ...[0, 1, 2, 3, 4, 5].map((herdeiro): Passo => ({ tipo: "identificar", herdeiro, outro: false })),
  { tipo: "parecer-das-regras", jurisdicao: 0, por: ANALISTA },
  { tipo: "parecer-das-regras", jurisdicao: 1, por: ANALISTA },
  { tipo: "documento-pedido", por: SOLICITANTE },
  { tipo: "documento-pedido", por: SOLICITANTE },
  { tipo: "parecer-das-regras", jurisdicao: 0, por: ANALISTA },
  { tipo: "parecer-das-regras", jurisdicao: 1, por: ANALISTA },
  { tipo: "parecer", jurisdicao: 0, decisao: "aprova", citacoes: "certas", por: ANALISTA },
  { tipo: "parecer", jurisdicao: 1, decisao: "aprova", citacoes: "certas", por: ANALISTA },
  { tipo: "executar", por: EXECUTOR, escolhas },
  // Um segundo pedido da mesma execução, logo depois (o ruído pode pôr outros antes ou entre eles).
  { tipo: "executar", por: EXECUTOR, escolhas: outras },
]);

/** Ruído: comandos de todo tipo, de várias pessoas, que entram em qualquer ponto da fila. */
const ruidoArb: fc.Arbitrary<Passo> = fc.oneof(
  { weight: 2, arbitrary: fc.record({ tipo: fc.constant("certidao" as const), por: ou(fc.constant(SOLICITANTE)), verdadeira: fc.boolean() }) },
  { weight: 1, arbitrary: fc.record({ tipo: fc.constant("documento-exigido" as const), por: ou(fc.constant(SOLICITANTE)) }) },
  { weight: 1, arbitrary: fc.record({ tipo: fc.constant("documento-qualquer" as const), por: alguem }) },
  { weight: 2, arbitrary: fc.record({ tipo: fc.constant("biometria" as const), por: ou(fc.constant(SOLICITANTE)) }) },
  { weight: 3, arbitrary: fc.record({ tipo: fc.constant("confirmar" as const), por: ou(fc.constantFrom(...CONFIRMADORES)) }) },
  { weight: 1, arbitrary: fc.record({ tipo: fc.constant("pedir-documento" as const), por: ou(fc.constant(ANALISTA)) }) },
  { weight: 1, arbitrary: fc.record({ tipo: fc.constant("contestar" as const), por: alguem }) },
  {
    weight: 1,
    arbitrary: fc.record({ tipo: fc.constant("decidir-contestacao" as const), numero: fc.integer({ min: 1, max: 3 }), procedente: fc.boolean(), por: ou(fc.constant(ANALISTA)) }),
  },
  { weight: 1, arbitrary: fc.constant({ tipo: "encerrar-prazo" as const }) },
  { weight: 1, arbitrary: fc.record({ tipo: fc.constant("revogar" as const), por: fc.constantFrom(TITULAR, ANALISTA, "p1", "c2", EXECUTOR) }) },
  { weight: 1, arbitrary: fc.record({ tipo: fc.constant("versionar-plano" as const), por: alguem }) },
  { weight: 1, arbitrary: fc.record({ tipo: fc.constant("identificar" as const), herdeiro: fc.nat(5), outro: fc.boolean() }) },
  { weight: 1, arbitrary: fc.record({ tipo: fc.constant("parecer-das-regras" as const), jurisdicao: fc.nat(1), por: ou(fc.constant(ANALISTA)) }) },
  { weight: 1, arbitrary: fc.record({ tipo: fc.constant("documento-pedido" as const), por: alguem }) },
  {
    weight: 3,
    arbitrary: fc.record({
      tipo: fc.constant("parecer" as const),
      jurisdicao: fc.nat(1),
      decisao: fc.oneof(
        { weight: 6, arbitrary: fc.constant("aprova" as const) },
        { weight: 2, arbitrary: fc.constant("pede-documentos" as const) },
        { weight: 1, arbitrary: fc.constant("nega" as const) },
      ),
      citacoes: fc.constantFrom("certas" as const, "certas" as const, "erradas" as const),
      por: ou(fc.constant(ANALISTA)),
    }),
  },
  {
    weight: 3,
    arbitrary: fc.record({ tipo: fc.constant("executar" as const), por: ou(fc.constant(EXECUTOR)), escolhas: escolhasArb }),
  },
);

export interface Cenario {
  familia: Familia;
  plano: Plano | null;
  /** A versão de regra que entra no meio do caso (ou nenhuma). */
  regraNova: Regra | null;
  /** A fila de passos, já intercalada; cada passo ganha a data da sua posição. */
  passos: Passo[];
}

/** Intercala o caminho feliz com o ruído e a regra nova em posições sorteadas: qualquer ordem entre pessoas. */
export const cenarioArb: fc.Arbitrary<Cenario> = familiaArb.chain((familia) =>
  fc
    .record({
      plano: planoArb(familia),
      regraNova: fc.option(regraNovaArb, { nil: null, freq: 3 }),
      caminho: caminhoArb,
      ruido: fc.array(fc.tuple(ruidoArb, fc.double({ min: 0, max: 1, noNaN: true })), { maxLength: 14 }),
      posicaoDaRegra: fc.double({ min: 0, max: 1, noNaN: true }),
    })
    .map(({ plano, regraNova, caminho, ruido, posicaoDaRegra }): Cenario => {
      const marcados: [Passo, number][] = [
        ...caminho.map((p, i): [Passo, number] => [p, (i + 0.5) / caminho.length]),
        ...ruido,
        ...(regraNova ? [[{ tipo: "regra-nova" }, posicaoDaRegra] as [Passo, number]] : []),
      ];
      // Ordenação estável: em empate, vale a ordem de entrada.
      const passos = marcados
        .map((m, i) => ({ m, i }))
        .sort((a, b) => a.m[1] - b.m[1] || a.i - b.i)
        .map((x) => x.m[0]);
      return { familia, plano, regraNova, passos };
    }),
);
