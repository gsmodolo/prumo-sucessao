// Caso sucessório: estados, comandos e eventos com os nomes do dominio.md (sem acento nos identificadores).
import type { Citacao } from "../regras";

export type EstadoCaso = "aberto" | "em-verificacao" | "pendente" | "em-contestacao" | "em-decisao" | "revogado";

/** Canal simulado do aviso ao herdeiro. */
export type Canal = "assessor" | "e-mail" | "app";

export interface Aviso {
  herdeiroId: string;
  canal: Canal;
  data: string;
}

export interface Confirmacao {
  pessoaId: string;
  data: string;
}

export interface Contestacao {
  /** Número da contestação no caso, a partir de 1. */
  numero: number;
  pessoaId: string;
  motivo: string;
  data: string;
  decisao: "aberta" | "procedente" | "improcedente";
}

export interface Caso {
  id: string;
  familiaId: string;
  titularId: string;
  /** Versão do plano em que o caso foi aberto; `null` = sem plano (regra padrão). Não muda mais (invariante 5). */
  planoVersao: number | null;
  estado: EstadoCaso;
  abertoEm: string;
  /** Papéis separados: quem solicita ≠ quem confirma ≠ quem decide. */
  solicitanteId: string;
  confirmadores: string[];
  analistaId: string;
  /** Quem o ensaio alcança: cada um recebe exatamente um aviso (invariante 12). */
  herdeiros: string[];
  avisos: Aviso[];
  /** A regra de verificação do país do titular, citada com versão. */
  regra: Citacao;
  confirmacoesExigidas: number;
  prazoContestacaoDias: number;
  documentosExigidos: string[];
  documentosRecebidos: string[];
  /** Documentos que o analista pediu e ainda não chegaram (caso pendente). */
  documentosPedidos: string[];
  biometria: boolean;
  /** Uma por pessoa: a mesma pessoa conta uma vez (invariante 3). */
  confirmacoes: Confirmacao[];
  /** Último dia para contestar (inclusive), quando a verificação termina. */
  prazoContestacaoAte: string | null;
  contestacoes: Contestacao[];
  revogacao: { por: string; motivo: string; data: string } | null;
}

export type Comando =
  | { tipo: "enviar-documento"; documento: string; por: string; data: string }
  | { tipo: "biometria"; por: string; data: string }
  | { tipo: "confirmar"; por: string; data: string }
  | { tipo: "pedir-documento"; documento: string; por: string; data: string }
  | { tipo: "contestar"; motivo: string; por: string; data: string }
  | { tipo: "decidir-contestacao"; contestacao: number; procedente: boolean; por: string; data: string }
  | { tipo: "encerrar-prazo"; data: string }
  | { tipo: "revogar"; motivo: string; por: string; data: string }
  /** Pedido de mudança no plano: enquanto o caso existe, é sempre recusado (invariante 5). */
  | { tipo: "versionar-plano"; versao: number; por: string; data: string };

interface Base {
  data: string;
  de: EstadoCaso | null;
  para: EstadoCaso;
}

export type EventoCaso =
  | (Base & { tipo: "CasoAberto"; por: string; regra: Citacao })
  | (Base & { tipo: "HerdeiroAvisado"; herdeiroId: string; canal: Canal })
  | (Base & { tipo: "DocumentoRecebido"; por: string; documento: string })
  | (Base & { tipo: "BiometriaConfirmada"; por: string })
  | (Base & { tipo: "ConfirmacaoRecebida"; por: string })
  | (Base & { tipo: "DocumentoPedido"; por: string; documento: string })
  | (Base & { tipo: "VerificacaoConcluida"; prazoContestacaoAte: string; regra: Citacao })
  | (Base & { tipo: "ContestacaoAberta"; por: string; numero: number; motivo: string })
  | (Base & { tipo: "ContestacaoDecidida"; por: string; numero: number; procedente: boolean })
  | (Base & { tipo: "PrazoEncerrado" })
  | (Base & { tipo: "CasoRevogado"; por: string; motivo: string });

export type ResultadoCaso = { ok: true; caso: Caso; eventos: EventoCaso[] } | { ok: false; motivo: string };
