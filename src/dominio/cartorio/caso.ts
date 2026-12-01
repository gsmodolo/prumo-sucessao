// Caso sucessório como transição pura: (caso, comando) → (caso, eventos) ou recusa.
// Sem relógio: toda data chega no comando. Ver os estados em docs/dominio.md.
import type { Familia, Plano } from "../cadastro";
import { EnsaioImpossivel, ensaiar } from "../ensaio";
import { type Citacao, type Regra, regrasVigentes } from "../regras";
import type { Canal, Caso, Comando, EstadoCaso, EventoCaso, ResultadoCaso } from "./tipos";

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
  if ([p.solicitanteId, p.analistaId, ...confirmadores].includes(titular.id)) {
    return recusa("O titular não participa do próprio caso.");
  }

  let herdeiros: string[];
  try {
    herdeiros = ensaiar(p.familia, p.plano, p.regras, p.data).recebimentos.map((r) => r.herdeiroId);
  } catch (erro) {
    if (erro instanceof EnsaioImpossivel) return recusa(erro.message);
    throw erro;
  }
  herdeiros = [...new Set(herdeiros)];

  const citacao: Citacao = { id: regra.id, versao: regra.versao };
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
    herdeiros,
    avisos: herdeiros.map((h) => ({ herdeiroId: h, canal: p.canal, data: p.data })),
    regra: citacao,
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

/** Enquanto o caso não for revogado, o plano não muda (invariante 5): a análise começa na abertura. */
export function planoTravado(caso: Caso): boolean {
  return caso.estado !== "revogado";
}

const EM_VERIFICACAO: readonly EstadoCaso[] = ["aberto", "em-verificacao", "pendente"];

/** Depois de cada prova, o estado da verificação: pendente, em verificação ou concluída (abre o prazo). */
function avancar(caso: Caso, data: string, eventos: EventoCaso[]): ResultadoCaso {
  const de = eventos[0]?.de ?? caso.estado;
  if (caso.documentosPedidos.length > 0) return fechar({ ...caso, estado: "pendente" }, eventos);
  const completa =
    caso.biometria &&
    caso.documentosExigidos.every((d) => caso.documentosRecebidos.includes(d)) &&
    caso.confirmacoes.length >= caso.confirmacoesExigidas;
  if (!completa) return fechar({ ...caso, estado: "em-verificacao" }, eventos);
  const prazo = somarDias(data, caso.prazoContestacaoDias);
  const concluido: Caso = { ...caso, estado: "em-contestacao", prazoContestacaoAte: prazo };
  const ultimo = eventos.length > 0 ? "em-verificacao" : de;
  return fechar(concluido, [
    ...eventos,
    { tipo: "VerificacaoConcluida", data, de: ultimo, para: "em-contestacao", prazoContestacaoAte: prazo, regra: caso.regra },
  ]);
}

/** Acerta o `para` dos eventos da prova (o último evento leva o estado final). */
function fechar(caso: Caso, eventos: EventoCaso[]): ResultadoCaso {
  const n = eventos.length;
  const ajustados = eventos.map((e, i) => (i === n - 1 ? { ...e, para: caso.estado } : e));
  return { ok: true, caso, eventos: ajustados };
}

export function transicionar(caso: Caso, cmd: Comando): ResultadoCaso {
  if (cmd.data < caso.abertoEm) return recusa("A data é anterior à abertura do caso.");
  if (caso.estado === "revogado") return recusa("O caso foi revogado.");
  const de = caso.estado;
  const nada: ResultadoCaso = { ok: true, caso, eventos: [] };

  if (cmd.tipo === "revogar") {
    if (cmd.por !== caso.titularId && cmd.por !== caso.analistaId) {
      return recusa("Só o titular (vivo) ou o analista revogam o caso.");
    }
    const revogacao = { por: cmd.por, motivo: cmd.motivo, data: cmd.data };
    return {
      ok: true,
      caso: { ...caso, estado: "revogado", revogacao },
      eventos: [{ tipo: "CasoRevogado", data: cmd.data, de, para: "revogado", por: cmd.por, motivo: cmd.motivo }],
    };
  }
  if (caso.estado === "em-decisao") return recusa("O caso já está em decisão.");

  switch (cmd.tipo) {
    case "enviar-documento": {
      if (!EM_VERIFICACAO.includes(de)) return recusa("A verificação já terminou.");
      if (cmd.por === caso.analistaId) return recusa("O analista não envia documento do caso.");
      if (caso.documentosRecebidos.includes(cmd.documento)) return nada;
      const atualizado: Caso = {
        ...caso,
        documentosRecebidos: [...caso.documentosRecebidos, cmd.documento],
        documentosPedidos: caso.documentosPedidos.filter((d) => d !== cmd.documento),
      };
      return avancar(atualizado, cmd.data, [
        { tipo: "DocumentoRecebido", data: cmd.data, de, para: de, por: cmd.por, documento: cmd.documento },
      ]);
    }
    case "biometria": {
      if (!EM_VERIFICACAO.includes(de)) return recusa("A verificação já terminou.");
      if (cmd.por !== caso.solicitanteId) return recusa("A biometria é de quem pediu a abertura.");
      if (caso.biometria) return nada;
      return avancar({ ...caso, biometria: true }, cmd.data, [
        { tipo: "BiometriaConfirmada", data: cmd.data, de, para: de, por: cmd.por },
      ]);
    }
    case "confirmar": {
      if (!EM_VERIFICACAO.includes(de)) return recusa("A verificação já terminou.");
      if (cmd.por === caso.solicitanteId) return recusa("Quem pediu a abertura não confirma o óbito.");
      if (!caso.confirmadores.includes(cmd.por)) return recusa("Só confirma quem foi indicado como pessoa de confiança.");
      if (caso.confirmacoes.some((c) => c.pessoaId === cmd.por)) return nada;
      return avancar({ ...caso, confirmacoes: [...caso.confirmacoes, { pessoaId: cmd.por, data: cmd.data }] }, cmd.data, [
        { tipo: "ConfirmacaoRecebida", data: cmd.data, de, para: de, por: cmd.por },
      ]);
    }
    case "pedir-documento": {
      if (!EM_VERIFICACAO.includes(de)) return recusa("A verificação já terminou.");
      if (cmd.por !== caso.analistaId) return recusa("Só o analista pede documento.");
      if (caso.documentosRecebidos.includes(cmd.documento) || caso.documentosPedidos.includes(cmd.documento)) return nada;
      return avancar({ ...caso, documentosPedidos: [...caso.documentosPedidos, cmd.documento] }, cmd.data, [
        { tipo: "DocumentoPedido", data: cmd.data, de, para: "pendente", por: cmd.por, documento: cmd.documento },
      ]);
    }
    case "contestar": {
      if (de !== "em-contestacao" || caso.prazoContestacaoAte === null) return recusa("O caso não está no prazo de contestação.");
      if (cmd.data > caso.prazoContestacaoAte) return recusa("O prazo de contestação acabou.");
      if (cmd.por === caso.analistaId) return recusa("O analista não contesta o caso que decide.");
      const numero = caso.contestacoes.length + 1;
      const c = { numero, pessoaId: cmd.por, motivo: cmd.motivo, data: cmd.data, decisao: "aberta" as const };
      return {
        ok: true,
        caso: { ...caso, contestacoes: [...caso.contestacoes, c] },
        eventos: [{ tipo: "ContestacaoAberta", data: cmd.data, de, para: de, por: cmd.por, numero, motivo: cmd.motivo }],
      };
    }
    case "decidir-contestacao": {
      if (cmd.por !== caso.analistaId) return recusa("Só o analista decide a contestação.");
      const alvo = caso.contestacoes.find((c) => c.numero === cmd.contestacao);
      if (!alvo || alvo.decisao !== "aberta") return recusa("Não há contestação aberta com esse número.");
      const contestacoes = caso.contestacoes.map((c) =>
        c.numero === alvo.numero ? { ...c, decisao: cmd.procedente ? ("procedente" as const) : ("improcedente" as const) } : c,
      );
      const decidida: EventoCaso = {
        tipo: "ContestacaoDecidida",
        data: cmd.data,
        de,
        para: cmd.procedente ? "revogado" : de,
        por: cmd.por,
        numero: alvo.numero,
        procedente: cmd.procedente,
      };
      if (!cmd.procedente) return { ok: true, caso: { ...caso, contestacoes }, eventos: [decidida] };
      const motivo = `Contestação ${alvo.numero} procedente: ${alvo.motivo}`;
      return {
        ok: true,
        caso: { ...caso, contestacoes, estado: "revogado", revogacao: { por: cmd.por, motivo, data: cmd.data } },
        eventos: [{ ...decidida, para: de }, { tipo: "CasoRevogado", data: cmd.data, de, para: "revogado", por: cmd.por, motivo }],
      };
    }
    case "encerrar-prazo": {
      if (de !== "em-contestacao" || caso.prazoContestacaoAte === null) return recusa("O caso não está no prazo de contestação.");
      if (cmd.data <= caso.prazoContestacaoAte) return recusa("O prazo de contestação ainda corre.");
      if (caso.contestacoes.some((c) => c.decisao === "aberta")) return recusa("Há contestação aberta: o caso está suspenso.");
      return {
        ok: true,
        caso: { ...caso, estado: "em-decisao" },
        eventos: [{ tipo: "PrazoEncerrado", data: cmd.data, de, para: "em-decisao" }],
      };
    }
  }
}
