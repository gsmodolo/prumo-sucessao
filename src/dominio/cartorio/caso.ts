// Caso sucessório como transição pura: (caso, comando) → (caso, eventos) ou recusa.
// Sem relógio: toda data chega no comando. Ver os estados em docs/dominio.md.
import type { Familia, Plano } from "../cadastro";
import { type Ensaio, EnsaioImpossivel, ensaiar } from "../ensaio";
import { type Citacao, type Regra, regrasVigentes } from "../regras";
import type { Canal, Caso, Comando, EstadoCaso, EventoCaso, RegistroDeObito, ResultadoCaso } from "./tipos";

export interface AberturaDeCaso {
  id: string;
  familia: Familia;
  /** `null`: a família não tem plano, e o caso segue a regra padrão. */
  plano: Plano | null;
  regras: Regra[];
  /** Data ISO da abertura (o óbito simulado). */
  data: string;
  solicitanteId: string;
  /** As pessoas de confiança indicadas para confirmar o óbito. */
  confirmadores: string[];
  analistaId: string;
  /** Operações: quem executa a saída depois do parecer. */
  executorId: string;
  canal: Canal;
}

const recusa = (motivo: string): ResultadoCaso => ({ ok: false, motivo });

/** Soma dias a uma data ISO (AAAA-MM-DD), sem fuso. */
export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

export function abrirCaso(p: AberturaDeCaso): ResultadoCaso {
  const titular = p.familia.titular;
  const regra = regrasVigentes(p.regras, p.data).find(
    (r) => r.pais === titular.residencia && r.efeito.tipo === "verificacao-do-obito",
  );
  if (!regra || regra.efeito.tipo !== "verificacao-do-obito") {
    return recusa(`O país ${titular.residencia} não tem regra de verificação do óbito vigente.`);
  }
  const efeito = regra.efeito;
  const confirmadores = p.confirmadores;
  if (new Set(confirmadores).size !== confirmadores.length || confirmadores.length !== efeito.confirmadores) {
    return recusa(`A regra ${regra.id} pede ${efeito.confirmadores} pessoas de confiança distintas.`);
  }
  if (confirmadores.filter((c) => c !== p.solicitanteId).length < efeito.confirmacoesExigidas) {
    return recusa("Sem quem pediu a abertura, não sobram pessoas suficientes para confirmar.");
  }
  if (p.analistaId === p.solicitanteId || confirmadores.includes(p.analistaId)) {
    return recusa("Quem decide não pode ter pedido a abertura nem confirmar o óbito.");
  }
  if ([p.solicitanteId, p.analistaId, ...confirmadores].includes(p.executorId)) {
    return recusa("Quem paga não pode ter pedido, confirmado nem decidido.");
  }
  if ([p.solicitanteId, p.analistaId, p.executorId, ...confirmadores].includes(titular.id)) {
    return recusa("O titular não participa do próprio inventário.");
  }

  let ensaio: Ensaio;
  try {
    ensaio = ensaiar(p.familia, p.plano, p.regras, p.data);
  } catch (erro) {
    if (erro instanceof EnsaioImpossivel) return recusa(erro.message);
    throw erro;
  }
  const herdeiros = [...new Set(ensaio.recebimentos.map((r) => r.herdeiroId))];
  const citacao: Citacao = { id: regra.id, versao: regra.versao };
  const aplicadas = new Map<string, Citacao>();
  for (const c of [citacao, ...ensaio.recebimentos.flatMap((r) => r.regras), ...ensaio.alertas.map((a) => a.regra)]) {
    aplicadas.set(`${c.id}@${c.versao}`, c);
  }
  const regrasAplicadas = [...aplicadas.values()];
  const paisDe = new Map(p.regras.map((r) => [r.id, r.pais]));
  const outros = new Set(regrasAplicadas.map((c) => paisDe.get(c.id)).filter((x): x is string => x !== undefined && x !== titular.residencia));
  const jurisdicoes = [titular.residencia, ...[...outros].sort()];

  const caso: Caso = {
    id: p.id,
    familiaId: p.familia.id,
    titularId: titular.id,
    planoVersao: p.plano ? p.plano.versao : null,
    estado: "aberto",
    abertoEm: p.data,
    solicitanteId: p.solicitanteId,
    confirmadores: [...confirmadores],
    analistaId: p.analistaId,
    executorId: p.executorId,
    regrasAplicadas,
    regrasNaAbertura: ensaio.regrasVigentes,
    jurisdicoes,
    pareceres: [],
    execucao: null,
    herdeiros,
    avisos: herdeiros.map((h) => ({ herdeiroId: h, canal: p.canal, data: p.data })),
    identificados: [],
    regra: citacao,
    fonteDoObito: efeito.fonte,
    titularNoRegistro: { pais: titular.residencia, nome: titular.nome, nascimento: titular.nascimento },
    certidao: null,
    confirmacoesExigidas: efeito.confirmacoesExigidas,
    prazoContestacaoDias: efeito.prazoContestacaoDias,
    documentosExigidos: [...efeito.documentos],
    documentosRecebidos: [],
    documentosPedidos: [],
    biometria: false,
    confirmacoes: [],
    prazoContestacaoAte: null,
    contestacoes: [],
    revogacao: null,
  };
  const base = { data: p.data, de: null, para: "aberto" as const };
  const eventos: EventoCaso[] = [
    { ...base, tipo: "CasoAberto", por: p.solicitanteId, regra: citacao },
    ...herdeiros.map((h): EventoCaso => ({ ...base, tipo: "HerdeiroAvisado", herdeiroId: h, canal: p.canal })),
  ];
  return { ok: true, caso, eventos };
}

/** Enquanto o caso não for revogado, o plano não muda (invariante 5): a análise começa na abertura. Negado não desmente o óbito. */
export function planoTravado(caso: Caso): boolean {
  return caso.estado !== "revogado";
}

const EM_VERIFICACAO: readonly EstadoCaso[] = ["aberto", "em-verificacao", "pendente"];

/**
 * Depois de uma prova (certidão conferida, documento, biometria, confirmação ou pedido do analista): o caso fica pendente,
 * segue em verificação ou, com tudo o que a regra pede, conclui a verificação e abre o prazo.
 * O evento da prova leva o caso até "em-verificação" (ou "pendente"); a conclusão parte dali.
 */
function aposProva(caso: Caso, data: string, prova: EventoCaso): ResultadoCaso {
  const aposAProva: EstadoCaso = caso.documentosPedidos.length > 0 ? "pendente" : "em-verificacao";
  const eventos: EventoCaso[] = [{ ...prova, para: aposAProva }];
  const completa =
    aposAProva === "em-verificacao" &&
    caso.certidao !== null &&
    caso.biometria &&
    caso.documentosExigidos.every((d) => caso.documentosRecebidos.includes(d)) &&
    caso.confirmacoes.length >= caso.confirmacoesExigidas;
  if (!completa) return { ok: true, caso: { ...caso, estado: aposAProva }, eventos };
  const prazo = somarDias(data, caso.prazoContestacaoDias);
  eventos.push({ tipo: "VerificacaoConcluida", data, de: aposAProva, para: "em-contestacao", prazoContestacaoAte: prazo, regra: caso.regra });
  return { ok: true, caso: { ...caso, estado: "em-contestacao", prazoContestacaoAte: prazo }, eventos };
}

/**
 * Por que o registro devolvido não serve de certidão do titular, ou `null` se serve. O registro chega no comando:
 * quem o consultou foi a tela, pela porta `RegistroCivil`. O motor só confere o que veio.
 */
function problemaDaCertidao(caso: Caso, codigo: string, registro: RegistroDeObito | null): string | null {
  const t = caso.titularNoRegistro;
  if (!registro || registro.codigo !== codigo) return `O ${caso.fonteDoObito} não tem esta certidão.`;
  if (registro.pais !== t.pais) return `A certidão é de outro país. Vale a do ${caso.fonteDoObito}.`;
  if (registro.pessoa.nome !== t.nome || registro.pessoa.nascimento !== t.nascimento) return "A certidão é de outra pessoa.";
  return null;
}

export function transicionar(caso: Caso, cmd: Comando): ResultadoCaso {
  if (cmd.data < caso.abertoEm) return recusa("A data é anterior à abertura do inventário.");
  if (caso.estado === "revogado") return recusa("O inventário foi revogado.");
  if (caso.estado === "negado") return recusa("O inventário foi negado no parecer.");
  const de = caso.estado;
  const semMudanca: ResultadoCaso = { ok: true, caso, eventos: [] };

  // Antes da recusa do pago: quem só abre o aviso depois do pagamento ainda precisa ver o que recebeu.
  if (cmd.tipo === "identificar") {
    if (!caso.avisos.some((a) => a.herdeiroId === cmd.por)) return recusa("Esta pessoa não recebeu aviso deste inventário.");
    if (caso.identificados.includes(cmd.por)) return semMudanca;
    return {
      ok: true,
      caso: { ...caso, identificados: [...caso.identificados, cmd.por] },
      eventos: [{ tipo: "HerdeiroIdentificado", data: cmd.data, de, para: de, por: cmd.por }],
    };
  }
  if (caso.estado === "executado") return recusa("O inventário já foi pago.");

  if (cmd.tipo === "versionar-plano") {
    return recusa(
      caso.planoVersao === null
        ? "Com o inventário aberto, vale a regra do país, e não dá para criar plano."
        : `Com o inventário aberto, o plano fica travado na versão ${caso.planoVersao}.`,
    );
  }

  if (cmd.tipo === "revogar") {
    if (cmd.por !== caso.titularId && cmd.por !== caso.analistaId) {
      return recusa("Só o titular, vivo, ou o analista revogam o inventário.");
    }
    const revogacao = { por: cmd.por, motivo: cmd.motivo, data: cmd.data };
    return {
      ok: true,
      caso: { ...caso, estado: "revogado", revogacao },
      eventos: [{ tipo: "CasoRevogado", data: cmd.data, de, para: "revogado", por: cmd.por, motivo: cmd.motivo }],
    };
  }
  if (caso.estado === "em-decisao") {
    // Em decisão, só chega o documento que um parecer pediu; o resto espera o parecer.
    if (cmd.tipo !== "enviar-documento" || !caso.documentosPedidos.includes(cmd.documento)) return recusa("O inventário já está nos pareceres.");
    if (cmd.por === caso.analistaId) return recusa("O analista não envia documento.");
    return {
      ok: true,
      caso: {
        ...caso,
        documentosRecebidos: [...caso.documentosRecebidos.filter((d) => d !== cmd.documento), cmd.documento],
        documentosPedidos: caso.documentosPedidos.filter((d) => d !== cmd.documento),
      },
      eventos: [{ tipo: "DocumentoRecebido", data: cmd.data, de, para: de, por: cmd.por, documento: cmd.documento }],
    };
  }
  const prova = cmd.tipo === "conferir-certidao" || cmd.tipo === "enviar-documento" || cmd.tipo === "biometria" || cmd.tipo === "confirmar" || cmd.tipo === "pedir-documento";
  if (prova && !EM_VERIFICACAO.includes(de)) return recusa("A verificação já terminou.");

  switch (cmd.tipo) {
    case "conferir-certidao": {
      if (cmd.por === caso.analistaId) return recusa("O analista não envia documento.");
      const problema = problemaDaCertidao(caso, cmd.codigo, cmd.registro);
      if (problema) {
        return { ok: true, caso, eventos: [{ tipo: "CertidaoRecusada", data: cmd.data, de, para: de, por: cmd.por, codigo: cmd.codigo, motivo: problema }] };
      }
      if (caso.certidao) return semMudanca;
      const r = cmd.registro!;
      const certidao = { codigo: r.codigo, dataDoObito: r.dataDoObito, cartorio: r.cartorio, por: cmd.por, conferidaEm: cmd.data };
      return aposProva({ ...caso, certidao }, cmd.data, {
        tipo: "CertidaoConferida",
        data: cmd.data,
        de,
        para: de,
        por: cmd.por,
        codigo: r.codigo,
        pais: r.pais,
        dataDoObito: r.dataDoObito,
      });
    }
    case "enviar-documento": {
      if (cmd.por === caso.analistaId) return recusa("O analista não envia documento.");
      if (caso.documentosRecebidos.includes(cmd.documento)) return semMudanca;
      if (!caso.documentosExigidos.includes(cmd.documento) && !caso.documentosPedidos.includes(cmd.documento)) {
        return recusa("Esse documento não foi pedido pela regra nem pelo analista.");
      }
      const atualizado: Caso = {
        ...caso,
        documentosRecebidos: [...caso.documentosRecebidos, cmd.documento],
        documentosPedidos: caso.documentosPedidos.filter((d) => d !== cmd.documento),
      };
      return aposProva(atualizado, cmd.data, { tipo: "DocumentoRecebido", data: cmd.data, de, para: de, por: cmd.por, documento: cmd.documento });
    }
    case "biometria": {
      if (cmd.por !== caso.solicitanteId) return recusa("A biometria é de quem pediu a abertura.");
      if (caso.biometria) return semMudanca;
      return aposProva({ ...caso, biometria: true }, cmd.data, { tipo: "BiometriaConfirmada", data: cmd.data, de, para: de, por: cmd.por });
    }
    case "confirmar": {
      if (cmd.por === caso.solicitanteId) return recusa("Quem pediu a abertura não confirma o óbito.");
      if (!caso.confirmadores.includes(cmd.por)) return recusa("Só confirma quem foi indicado como pessoa de confiança.");
      if (caso.confirmacoes.some((c) => c.pessoaId === cmd.por)) return semMudanca;
      const confirmacoes = [...caso.confirmacoes, { pessoaId: cmd.por, data: cmd.data }];
      return aposProva({ ...caso, confirmacoes }, cmd.data, { tipo: "ConfirmacaoRecebida", data: cmd.data, de, para: de, por: cmd.por });
    }
    case "pedir-documento": {
      if (cmd.por !== caso.analistaId) return recusa("Só o analista pede documento.");
      if (caso.documentosRecebidos.includes(cmd.documento) || caso.documentosPedidos.includes(cmd.documento)) return semMudanca;
      const documentosPedidos = [...caso.documentosPedidos, cmd.documento];
      return aposProva({ ...caso, documentosPedidos }, cmd.data, { tipo: "DocumentoPedido", data: cmd.data, de, para: de, por: cmd.por, documento: cmd.documento });
    }
    case "contestar": {
      if (de !== "em-contestacao" || caso.prazoContestacaoAte === null) return recusa("O inventário não está no prazo para contestar.");
      if (cmd.data > caso.prazoContestacaoAte) return recusa("O prazo de contestação acabou.");
      if (cmd.por === caso.analistaId) return recusa("O analista não contesta o caso que decide.");
      if (cmd.fundamento === "parentesco" && caso.herdeiros.includes(cmd.por)) return recusa("Quem contesta por parentesco já está entre os herdeiros.");
      const numero = caso.contestacoes.length + 1;
      const fundamento = cmd.fundamento && { fundamento: cmd.fundamento };
      const c = { numero, pessoaId: cmd.por, motivo: cmd.motivo, data: cmd.data, decisao: "aberta" as const, ...fundamento };
      return {
        ok: true,
        caso: { ...caso, contestacoes: [...caso.contestacoes, c] },
        eventos: [{ tipo: "ContestacaoAberta", data: cmd.data, de, para: de, por: cmd.por, numero, motivo: cmd.motivo, ...fundamento }],
      };
    }
    case "decidir-contestacao": {
      if (cmd.por !== caso.analistaId) return recusa("Só o analista decide a contestação.");
      const alvo = caso.contestacoes.find((c) => c.numero === cmd.contestacao);
      if (!alvo || alvo.decisao !== "aberta") return recusa("Não há contestação aberta com esse número.");
      const contestacoes = caso.contestacoes.map((c) =>
        c.numero === alvo.numero ? { ...c, decisao: cmd.procedente ? ("procedente" as const) : ("improcedente" as const), decididaEm: cmd.data } : c,
      );
      // Parentesco aceito não desmente o óbito: o caso acaba sem pagar, e o plano segue travado. O cartório não decide filiação.
      if (cmd.procedente && alvo.fundamento === "parentesco") {
        const negada: EventoCaso = { tipo: "ContestacaoDecidida", data: cmd.data, de, para: "negado", por: cmd.por, numero: alvo.numero, procedente: true };
        return { ok: true, caso: { ...caso, contestacoes, estado: "negado" }, eventos: [negada] };
      }
      const decidida: EventoCaso = { tipo: "ContestacaoDecidida", data: cmd.data, de, para: de, por: cmd.por, numero: alvo.numero, procedente: cmd.procedente };
      if (!cmd.procedente) return { ok: true, caso: { ...caso, contestacoes }, eventos: [decidida] };
      const motivo = `Contestação ${alvo.numero} procedente: ${alvo.motivo}`;
      return {
        ok: true,
        caso: { ...caso, contestacoes, estado: "revogado", revogacao: { por: cmd.por, motivo, data: cmd.data } },
        eventos: [decidida, { tipo: "CasoRevogado", data: cmd.data, de, para: "revogado", por: cmd.por, motivo }],
      };
    }
    case "encerrar-prazo": {
      if (de !== "em-contestacao" || caso.prazoContestacaoAte === null) return recusa("O inventário não está no prazo para contestar.");
      if (cmd.data <= caso.prazoContestacaoAte) return recusa("O prazo para contestar ainda corre.");
      if (caso.contestacoes.some((c) => c.decisao === "aberta")) return recusa("Há contestação com o analista. O prazo está parado.");
      return {
        ok: true,
        caso: { ...caso, estado: "em-decisao" },
        eventos: [{ tipo: "PrazoEncerrado", data: cmd.data, de, para: "em-decisao" }],
      };
    }
  }
}
