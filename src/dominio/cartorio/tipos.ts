// Caso sucessório: estados, comandos e eventos com os nomes do dominio.md (sem acento nos identificadores).
import type { Ensaio } from "../ensaio";
import type { Citacao } from "../regras";

export type EstadoCaso = "aberto" | "em-verificacao" | "pendente" | "em-contestacao" | "em-decisao" | "executado" | "negado" | "revogado";

/** Por onde o aviso chega ao herdeiro. Na demo, WhatsApp: o botão abre o WhatsApp de quem usa com o texto pronto. */
export type Canal = "whatsapp" | "e-mail";

export interface Aviso {
  herdeiroId: string;
  canal: Canal;
  data: string;
}

/**
 * O que o registro civil oficial devolve de uma certidão de óbito (porta `RegistroCivil`). Na vida real, viria do
 * QR code da certidão digital, conferido no site do registro que a emitiu. Na demo, de um registro simulado, FICTÍCIO.
 */
export interface RegistroDeObito {
  codigo: string;
  /** País do registro civil que emitiu a certidão. */
  pais: string;
  /** Quem faleceu, como está no registro. */
  pessoa: { nome: string; nascimento: string };
  dataDoObito: string;
  /** O cartório que registrou o óbito. */
  cartorio: string;
}

/** Porta para o registro civil oficial: consulta a certidão pelo código; `null` quando o registro não a tem. */
export interface RegistroCivil {
  consultar(pais: string, codigo: string): RegistroDeObito | null;
}

/** A certidão que o registro oficial do país do titular confirmou. */
export interface CertidaoConferida {
  codigo: string;
  dataDoObito: string;
  cartorio: string;
  por: string;
  conferidaEm: string;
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
  /** Quando o analista decidiu. */
  decididaEm?: string;
  fundamento?: Fundamento;
}

/** "parentesco": quem não está entre os herdeiros diz ter parte na herança. Sem fundamento, a objeção é ao óbito ou ao processo. */
export type Fundamento = "parentesco";

export type Decisao = "aprova" | "nega" | "pede-documentos";

/** A decisão do analista para uma jurisdição do caso, citando regra e versão (invariante 7). */
export interface Parecer {
  pais: string;
  decisao: Decisao;
  regras: Citacao[];
  justificativa: string;
  /** Só em "pede-documentos": o que falta para aquele país. */
  documentos: string[];
  por: string;
  data: string;
}

export type TipoSaida = "portabilidade" | "resgate";

/** Para onde vai a parte de um bem que chega a um herdeiro. Em reais, com centavos exatos: penalidade + líquido = posição. */
export interface Saida {
  herdeiroId: string;
  bemId: string;
  /** País do bem: é a regra dele que dá a penalidade. */
  pais: string;
  tipo: TipoSaida;
  posicao: number;
  percentual: number;
  penalidade: number;
  liquido: number;
  /** A regra de penalidade aplicada; `null` na portabilidade. */
  regra: Citacao | null;
}

export interface Execucao {
  data: string;
  por: string;
  planoVersao: number | null;
  /** O ensaio na data do óbito, pela mesma função `ensaiar` (invariante 6). */
  distribuicao: Ensaio;
  saidas: Saida[];
}

export interface EscolhaDeSaida {
  herdeiroId: string;
  bemId: string;
  tipo: TipoSaida;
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
  /** Quem executa a saída (Operações): não pede, não confirma e não decide. */
  executorId: string;
  /** As regras que o ensaio da abertura aplicou, mais a de verificação do óbito: o parecer só cita estas. */
  regrasAplicadas: Citacao[];
  /** Versões disponíveis na abertura, incluindo taxas de resgate. Casos salvos antes deste campo podem recuperá-lo pelo ensaio. */
  regrasNaAbertura?: Citacao[];
  /** Países cujas regras o ensaio alcança: cada um precisa de parecer. O do titular vem primeiro. */
  jurisdicoes: string[];
  /** Os pareceres na ordem em que saíram; vale o último de cada país. */
  pareceres: Parecer[];
  execucao: Execucao | null;
  /** Quem o ensaio alcança: cada um recebe exatamente um aviso (invariante 12). */
  herdeiros: string[];
  avisos: Aviso[];
  /** Os avisados que provaram quem são: só eles veem a própria parte, e o pagamento espera todos (invariante 17). */
  identificados: string[];
  /** A regra de verificação do país do titular, citada com versão. */
  regra: Citacao;
  /** O registro oficial que confere a certidão (da regra): "registro civil do país A". */
  fonteDoObito: string;
  /** Como o titular tem de aparecer na certidão: país do registro, nome e nascimento. */
  titularNoRegistro: { pais: string; nome: string; nascimento: string };
  /** Sem certidão conferida no registro oficial, o prazo de contestação não abre (invariante 18). */
  certidao: CertidaoConferida | null;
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
  /** Quem envia a certidão manda o código; a tela consulta o registro civil (porta `RegistroCivil`) e manda o que ele devolveu. */
  | { tipo: "conferir-certidao"; codigo: string; registro: RegistroDeObito | null; por: string; data: string }
  | { tipo: "biometria"; por: string; data: string }
  | { tipo: "confirmar"; por: string; data: string }
  /** O herdeiro avisado prova quem é. Libera a visão da parte dele, e nada mais. */
  | { tipo: "identificar"; por: string; data: string }
  | { tipo: "pedir-documento"; documento: string; por: string; data: string }
  | { tipo: "contestar"; motivo: string; por: string; data: string; fundamento?: Fundamento }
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
  | (Base & { tipo: "HerdeiroIdentificado"; por: string })
  | (Base & { tipo: "DocumentoRecebido"; por: string; documento: string })
  | (Base & { tipo: "CertidaoConferida"; por: string; codigo: string; pais: string; dataDoObito: string })
  /** A certidão que o registro não confirma fica no registro: tentativa de fraude também é fato. Não muda a etapa. */
  | (Base & { tipo: "CertidaoRecusada"; por: string; codigo: string; motivo: string })
  | (Base & { tipo: "BiometriaConfirmada"; por: string })
  | (Base & { tipo: "ConfirmacaoRecebida"; por: string })
  | (Base & { tipo: "DocumentoPedido"; por: string; documento: string })
  | (Base & { tipo: "VerificacaoConcluida"; prazoContestacaoAte: string; regra: Citacao })
  | (Base & { tipo: "ContestacaoAberta"; por: string; numero: number; motivo: string; fundamento?: Fundamento })
  | (Base & { tipo: "ContestacaoDecidida"; por: string; numero: number; procedente: boolean })
  | (Base & { tipo: "PrazoEncerrado" })
  | (Base & { tipo: "CasoRevogado"; por: string; motivo: string })
  | (Base & { tipo: "ParecerEmitido"; por: string; pais: string; decisao: Decisao; regras: Citacao[] })
  | (Base & { tipo: "SaidaExecutada"; por: string; planoVersao: number | null; regras: Citacao[]; saidas: Saida[] });

export type ResultadoCaso = { ok: true; caso: Caso; eventos: EventoCaso[] } | { ok: false; motivo: string };
