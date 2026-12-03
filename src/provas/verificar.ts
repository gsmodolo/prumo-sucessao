// Roda um cenário gerado no cartório e confere três invariantes por oráculos escritos à parte do motor:
// as regras vêm direto do JSON e as condições vêm só do registro de eventos.
//   4: no máximo uma execução por caso, com comandos de várias pessoas em qualquer ordem;
//   6: ensaio = execução (a distribuição executada é a do ensaio na data do óbito, que o assessor viu antes de o caso existir);
//      os comandos entram em série no registro do caso, em qualquer ordem entre os papéis.
//  13: nenhuma transferência fora das regras (quando, para quem, quanto e com que penalidade).
import paisA from "../dados/regras/A.json";
import paisB from "../dados/regras/B.json";
import { regrasDemo } from "../dados";
import {
  type Bem,
  type Caso,
  type Citacao,
  type Comando,
  type Ensaio,
  EnsaioImpossivel,
  type EventoCaso,
  type Familia,
  type Plano,
  type Regra,
  type ResultadoCaso,
  abrirCaso,
  calcularSaidas,
  emitirParecer,
  ensaiar,
  executarSaida,
  parecerDasRegras,
  regrasDoPais,
  somarDias,
  transicionar,
} from "../dominio";
import { ABERTURA, ANALISTA, CONFIRMADORES, type Cenario, EXECUTOR, type Passo, SOLICITANTE } from "./geradores";

/** O código da certidão do titular no registro civil gerado. */
const CODIGO_GERADO = "RC-GERADA";

export interface Rodada {
  cenario: Cenario;
  /** O ensaio "e se fosse hoje?" na data do óbito, antes de o caso existir: o que o assessor viu. */
  ensaioNaAbertura: Ensaio | null;
  caso: Caso | null;
  eventos: EventoCaso[];
  /** Pedidos de execução mandados pelos terminais de Operações, aceitos ou recusados (no máximo um é aceito). */
  pedidosDeExecucao: number;
  regraNovaEntrou: boolean;
  /** A regra nova mudaria a distribuição se a execução recalculasse pela data dela: a prova tem dente. */
  regraNovaMudaria: boolean;
}

export function rodar(cenario: Cenario): Rodada {
  const { familia, plano, passos } = cenario;
  let ensaioNaAbertura: Ensaio | null = null;
  try {
    ensaioNaAbertura = ensaiar(familia, plano, regrasDemo, ABERTURA);
  } catch (erro) {
    if (!(erro instanceof EnsaioImpossivel)) throw erro;
  }
  const vazio: Rodada = { cenario, ensaioNaAbertura, caso: null, eventos: [], pedidosDeExecucao: 0, regraNovaEntrou: false, regraNovaMudaria: false };
  const aberto = abrirCaso({
    id: "caso-gerado",
    familia,
    plano,
    regras: regrasDemo,
    data: ABERTURA,
    solicitanteId: SOLICITANTE,
    confirmadores: [...CONFIRMADORES],
    analistaId: ANALISTA,
    executorId: EXECUTOR,
    canal: "whatsapp",
  });
  if (!aberto.ok) return vazio;

  let caso = aberto.caso;
  const eventos = [...aberto.eventos];
  let regras: Regra[] = regrasDemo;
  let pedidosDeExecucao = 0;
  let regraNovaEntrou = false;
  // Cada passo, um dia depois do anterior; quem encerra o prazo de contestação só o faz depois de ele vencer.
  let data = ABERTURA;
  passos.forEach((passo) => {
    data = somarDias(data, 1);
    if (passo.tipo === "encerrar-prazo" && caso.prazoContestacaoAte && data <= caso.prazoContestacaoAte) {
      data = somarDias(caso.prazoContestacaoAte, 1);
    }
    const r = aplicar(caso, passo, data, familia, plano, regras);
    if (passo.tipo === "executar") pedidosDeExecucao++;
    if (passo.tipo === "regra-nova" && cenario.regraNova) {
      regras = [...regras, cenario.regraNova];
      regraNovaEntrou = true;
      return;
    }
    if (!r?.ok) return;
    caso = r.caso;
    eventos.push(...r.eventos);
  });

  let regraNovaMudaria = false;
  if (regraNovaEntrou && ensaioNaAbertura && caso.execucao) {
    try {
      // Mesma data, com e sem a regra nova: a diferença é só dela, no dinheiro (quem recebe quanto e a penalidade).
      const dia = caso.execucao.data;
      const escolhas = caso.execucao.saidas.map((s) => ({ herdeiroId: s.herdeiroId, bemId: s.bemId, tipo: s.tipo }));
      const dinheiro = (rs: readonly Regra[]) => {
        const e = ensaiar(familia, plano, rs, dia);
        const s = calcularSaidas(e, familia, rs, escolhas);
        return [e.recebimentos, s.ok ? s.saidas : s.motivo];
      };
      regraNovaMudaria = !iguais(dinheiro(regras), dinheiro(regrasDemo));
    } catch {
      regraNovaMudaria = true;
    }
  }
  return { cenario, ensaioNaAbertura, caso, eventos, pedidosDeExecucao, regraNovaEntrou, regraNovaMudaria };
}

function aplicar(caso: Caso, p: Passo, data: string, familia: Familia, plano: Plano | null, regras: Regra[]): ResultadoCaso | null {
  const cmd = (c: Comando) => transicionar(caso, c);
  switch (p.tipo) {
    case "certidao": {
      const t = familia.titular;
      const registro = p.verdadeira
        ? { codigo: CODIGO_GERADO, pais: t.residencia, pessoa: { nome: t.nome, nascimento: t.nascimento }, dataDoObito: ABERTURA, cartorio: "Registro civil gerado (FICTÍCIO)" }
        : null;
      return cmd({ tipo: "conferir-certidao", codigo: p.verdadeira ? CODIGO_GERADO : "RC-FALSA", registro, por: p.por, data });
    }
    case "documento-exigido":
      return cmd({ tipo: "enviar-documento", documento: caso.documentosExigidos[0] ?? "", por: p.por, data });
    case "documento-qualquer":
      return cmd({ tipo: "enviar-documento", documento: "Procuração", por: p.por, data });
    case "biometria":
      return cmd({ tipo: "biometria", por: p.por, data });
    case "confirmar":
      return cmd({ tipo: "confirmar", por: p.por, data });
    case "pedir-documento":
      return cmd({ tipo: "pedir-documento", documento: "Procuração", por: p.por, data });
    case "contestar":
      return cmd({ tipo: "contestar", motivo: "Contestação gerada (FICTÍCIA)", por: p.por, data });
    case "decidir-contestacao":
      return cmd({ tipo: "decidir-contestacao", contestacao: p.numero, procedente: p.procedente, por: p.por, data });
    case "encerrar-prazo":
      return cmd({ tipo: "encerrar-prazo", data });
    case "revogar":
      return cmd({ tipo: "revogar", motivo: "Revogação gerada (FICTÍCIA)", por: p.por, data });
    case "versionar-plano":
      return cmd({ tipo: "versionar-plano", versao: (plano?.versao ?? 0) + 1, por: p.por, data });
    case "parecer": {
      const pais = caso.jurisdicoes[p.jurisdicao % caso.jurisdicoes.length]!;
      const citacoes: Citacao[] =
        p.citacoes === "certas"
          ? regrasDoPais(caso, regras, pais).map((r) => ({ id: r.id, versao: r.versao }))
          : [{ id: pais === "A" ? "B-2" : "A-2", versao: 1 }, { id: `${pais}-99`, versao: 1 }];
      return emitirParecer(
        caso,
        { pais, decisao: p.decisao, regras: citacoes, justificativa: "Conferido (FICTÍCIO).", documentos: ["Procuração"], por: p.por, data },
        regras,
      );
    }
    case "executar": {
      const escolhas = p.escolhas.map((e) => ({
        herdeiroId: caso.herdeiros[e.herdeiro % Math.max(1, caso.herdeiros.length)] ?? "",
        bemId: familia.bens[e.bem % familia.bens.length]!.id,
        tipo: e.tipo,
      }));
      return executarSaida(caso, { por: p.por, data, escolhas }, { familia, plano, regras });
    }
    case "identificar": {
      const herdeiro = caso.herdeiros[p.herdeiro % Math.max(1, caso.herdeiros.length)] ?? "";
      // "outro": alguém tenta provar por um herdeiro que não é ele (o motor só aceita o próprio avisado).
      return cmd({ tipo: "identificar", por: p.outro ? SOLICITANTE : herdeiro, data });
    }
    case "parecer-das-regras": {
      const pais = caso.jurisdicoes[p.jurisdicao % caso.jurisdicoes.length]!;
      const d = parecerDasRegras(caso, regras, pais);
      return emitirParecer(
        caso,
        { pais, decisao: d.decisao, regras: d.regras.map((r) => ({ id: r.id, versao: r.versao })), documentos: d.documentos, justificativa: "Pelas regras (FICTÍCIO).", por: p.por, data },
        regras,
      );
    }
    case "documento-pedido":
      return cmd({ tipo: "enviar-documento", documento: caso.documentosPedidos[0] ?? "", por: p.por, data });
    case "regra-nova":
      return null;
  }
}

/** Igualdade estrutural (os objetos saem da mesma função, na mesma ordem de chaves). */
export function iguais(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

// ——— Oráculos ———

/** Invariante 6: a distribuição executada é a do ensaio que o assessor viu na abertura. */
export function violacoesEnsaioIgualExecucao(r: Rodada): string[] {
  const exec = r.caso?.execucao;
  if (!exec) return [];
  const v: string[] = [];
  if (!r.ensaioNaAbertura) v.push("executou um caso cujo ensaio era impossível");
  else if (!iguais(exec.distribuicao, r.ensaioNaAbertura)) v.push("a distribuição executada difere do ensaio da abertura");
  const evento = r.eventos.find((e) => e.tipo === "SaidaExecutada");
  if (evento?.tipo === "SaidaExecutada" && !iguais(evento.saidas, exec.saidas)) v.push("o registro da execução difere da execução");
  return v;
}

/** Invariante 4: no máximo uma execução, e nada acontece depois dela. */
export function violacoesUmaExecucao(r: Rodada): string[] {
  const v: string[] = [];
  const indices = r.eventos.flatMap((e, i) => (e.tipo === "SaidaExecutada" ? [i] : []));
  if (indices.length > 1) v.push(`${indices.length} execuções no mesmo caso`);
  const executado = r.caso?.estado === "executado";
  if ((indices.length === 1) !== executado) v.push("o estado do caso não bate com o registro da execução");
  if (executado !== Boolean(r.caso?.execucao)) v.push("caso executado sem execução guardada, ou o contrário");
  if (indices.length === 1 && indices[0] !== r.eventos.length - 1) v.push("houve registro depois da execução");
  return v;
}

interface RegraBruta {
  id: string;
  pais: string;
  versao: number;
  efeito: { tipo: string; [chave: string]: unknown };
}
/** O oráculo lê o JSON das regras como está no repositório, sem o validador nem o motor. */
const JSON_REGRAS = [...paisA.regras, ...paisB.regras] as unknown as RegraBruta[];
const doJson = (pais: string, tipo: string) => JSON_REGRAS.filter((x) => x.pais === pais && x.efeito.tipo === tipo);
const centavos = (reais: number) => Math.round(reais * 100);

/**
 * Para quem vai cada fração de um bem, pela letra das regras e do plano. Repete de propósito a partilha
 * do motor, escrita de novo a partir do JSON: é o oráculo independente.
 */
function destinosEsperados(f: Familia, p: Plano | null, bem: Bem): Map<string, number> {
  if (bem.beneficiarioDesignado) return new Map([[bem.beneficiarioDesignado, 1]]);
  if (p) return new Map(p.beneficiarios.filter((b) => b.percentual > 0).map((b) => [b.pessoaId, b.percentual / 100]));
  const fracaoConjuge = doJson(f.titular.residencia, "partilha-padrao")[0]!.efeito.fracaoConjuge as number;
  const conjuge = f.vinculos.find((v) => v.tipo === "conjuge" || v.tipo === "companheiro");
  const filhos = f.vinculos.filter((v) => v.tipo === "filho");
  const doConjuge = !conjuge ? 0 : filhos.length === 0 ? 1 : fracaoConjuge;
  const m = new Map<string, number>();
  if (conjuge && doConjuge > 0) m.set(conjuge.pessoaId, doConjuge);
  for (const x of filhos) m.set(x.pessoaId, (1 - doConjuge) / filhos.length);
  return m;
}

/** Invariante 13: nenhuma transferência fora das regras. */
export function violacoesForaDasRegras(r: Rodada): string[] {
  const k = r.eventos.findIndex((e) => e.tipo === "SaidaExecutada");
  const exec = r.eventos[k];
  if (!exec || exec.tipo !== "SaidaExecutada") return [];
  const { familia: f, plano: p } = r.cenario;
  const antes = r.eventos.slice(0, k);
  const v: string[] = [];

  // Quando: só depois da verificação do óbito, do prazo de contestação e do parecer que aprova em cada país.
  const verificacao = doJson(f.titular.residencia, "verificacao-do-obito")[0]!.efeito;
  for (const doc of verificacao.documentos as string[]) {
    if (!antes.some((e) => e.tipo === "DocumentoRecebido" && e.documento === doc)) v.push(`executou sem o documento "${doc}"`);
  }
  if (!antes.some((e) => e.tipo === "CertidaoConferida" && e.codigo === CODIGO_GERADO && e.pais === f.titular.residencia)) {
    v.push("executou sem a certidão conferida no registro do país do titular");
  }
  if (!antes.some((e) => e.tipo === "BiometriaConfirmada" && e.por === SOLICITANTE)) v.push("executou sem a biometria de quem pediu");
  const confirmaram = new Set(
    antes.flatMap((e) => (e.tipo === "ConfirmacaoRecebida" && (CONFIRMADORES as readonly string[]).includes(e.por) && e.por !== SOLICITANTE ? [e.por] : [])),
  );
  if (confirmaram.size < (verificacao.confirmacoesExigidas as number)) v.push(`executou com ${confirmaram.size} confirmações distintas`);
  if (!antes.some((e) => e.tipo === "PrazoEncerrado")) v.push("executou antes do fim do prazo de contestação");
  if (antes.some((e) => e.tipo === "CasoRevogado")) v.push("executou um caso revogado");
  for (const e of antes) {
    if (e.tipo !== "ContestacaoAberta") continue;
    const decidida = antes.find((x) => x.tipo === "ContestacaoDecidida" && x.numero === e.numero);
    if (!decidida || decidida.tipo !== "ContestacaoDecidida" || decidida.procedente) v.push(`executou com a contestação ${e.numero} sem decisão contrária`);
  }
  const paises = new Set([f.titular.residencia, ...exec.saidas.map((s) => s.pais)]);
  for (const pais of paises) {
    const ultimo = antes.filter((e) => e.tipo === "ParecerEmitido" && e.pais === pais).at(-1);
    if (!ultimo || ultimo.tipo !== "ParecerEmitido" || ultimo.decisao !== "aprova") v.push(`executou sem parecer que aprova no país ${pais}`);
    else if (ultimo.por !== ANALISTA) v.push(`o parecer do país ${pais} não é do analista`);
  }
  if (exec.por !== EXECUTOR) v.push("quem executou não é Operações");

  // Quem recebe provou quem é antes ("o beneficiário prova quem é e recebe a posição", D-6).
  const provaram = new Set(antes.flatMap((e) => (e.tipo === "HerdeiroIdentificado" ? [e.por] : [])));
  for (const quem of new Set(exec.saidas.map((s) => s.herdeiroId))) {
    if (!provaram.has(quem)) v.push(`${quem} recebeu sem provar quem é`);
  }
  // O documento que a regra exige chegou antes: a escritura da união (A-5) e a procuração do representante (B-3),
  // pela letra do JSON, com as mesmas condições escritas de novo aqui.
  const recebidos = new Set(antes.flatMap((e) => (e.tipo === "DocumentoRecebido" ? [e.documento] : [])));
  for (const s of exec.saidas) {
    const pessoa = f.pessoas.find((x) => x.id === s.herdeiroId);
    const bem = f.bens.find((b) => b.id === s.bemId);
    if (!pessoa || !bem) continue;
    const exigidos: RegraBruta[] = [];
    const vinculo = f.vinculos.find((x) => x.pessoaId === pessoa.id);
    if (vinculo?.tipo === "companheiro" && !vinculo.comEscritura && !bem.beneficiarioDesignado) exigidos.push(...doJson(f.titular.residencia, "uniao-sem-escritura"));
    const temRepresentante = p?.representantes.some((x) => x.herdeiroId === pessoa.id && x.pais === pessoa.residencia) ?? false;
    if (pessoa.residencia !== bem.pais && !temRepresentante) exigidos.push(...doJson(pessoa.residencia, "exige-representante-local"));
    for (const x of exigidos) {
      const doc = x.efeito.documento as string;
      if (!recebidos.has(doc)) v.push(`${pessoa.id} recebeu ${bem.id} sem "${doc}", que a regra ${x.id} exige`);
    }
  }

  // Para quem e quanto: cada bem inteiro, para quem a regra ou o plano manda, na fração certa.
  const vistos = new Set<string>();
  for (const s of exec.saidas) {
    const chave = `${s.herdeiroId}|${s.bemId}`;
    if (vistos.has(chave)) v.push(`${s.herdeiroId} recebe ${s.bemId} duas vezes`);
    vistos.add(chave);
    const bem = f.bens.find((b) => b.id === s.bemId);
    if (!bem) {
      v.push(`saída de um bem que não existe: ${s.bemId}`);
      continue;
    }
    const fracao = destinosEsperados(f, p, bem).get(s.herdeiroId);
    if (fracao === undefined) v.push(`${s.herdeiroId} recebe ${bem.id} sem regra nem plano que o indique`);
    else if (Math.abs(centavos(s.posicao) - fracao * centavos(bem.valor)) >= 1) v.push(`${s.herdeiroId} recebe ${s.posicao} de ${bem.id}, fora da fração ${fracao}`);
    if (s.pais !== bem.pais) v.push(`a saída de ${bem.id} usa o país ${s.pais}, e o bem é do país ${bem.pais}`);

    // Com que penalidade: portabilidade não paga; resgate paga o percentual da regra do país do bem.
    if (centavos(s.penalidade) + centavos(s.liquido) !== centavos(s.posicao)) v.push(`penalidade + líquido ≠ posição em ${chave}`);
    if (s.tipo === "portabilidade") {
      if (s.penalidade !== 0 || s.regra !== null) v.push(`portabilidade com penalidade em ${chave}`);
      continue;
    }
    const regra = doJson(bem.pais, "penalidade-de-resgate").find((x) => (x.efeito.tiposDeBem as string[]).includes(bem.tipo));
    if (!regra) {
      v.push(`resgate de ${bem.id} sem regra de penalidade no país ${bem.pais}`);
      continue;
    }
    const pct = regra.efeito.percentual as number;
    if (s.regra?.id !== regra.id || s.regra.versao !== regra.versao) v.push(`resgate de ${bem.id} cita ${s.regra?.id ?? "nada"}, e a regra é ${regra.id}`);
    if (centavos(s.penalidade) !== Math.round((centavos(s.posicao) * pct) / 100)) v.push(`penalidade de ${chave} fora dos ${pct}% da regra ${regra.id}`);
  }
  for (const bem of f.bens) {
    const soma = exec.saidas.filter((s) => s.bemId === bem.id).reduce((t, s) => t + centavos(s.posicao), 0);
    if (soma !== centavos(bem.valor)) v.push(`as saídas de ${bem.id} somam ${soma / 100}, e o bem vale ${bem.valor}`);
    for (const [quem, fracao] of destinosEsperados(f, p, bem)) {
      if (fracao > 0 && !vistos.has(`${quem}|${bem.id}`)) v.push(`${quem} ficou sem a parte de ${bem.id}`);
    }
  }
  for (const c of exec.regras) {
    if (!JSON_REGRAS.some((x) => x.id === c.id && x.versao === c.versao)) v.push(`a execução cita ${c.id} v${c.versao}, que não está no JSON`);
  }
  return v;
}

export interface Invariantes {
  "4": string[];
  "6": string[];
  "13": string[];
}

export function verificar(r: Rodada): Invariantes {
  return { "4": violacoesUmaExecucao(r), "6": violacoesEnsaioIgualExecucao(r), "13": violacoesForaDasRegras(r) };
}
