// Contexto cadastro: Família, Pessoa, Vínculo, Bem, Plano e as suas versões.
// Interface pública do contexto: outros contextos importam só deste arquivo.
import type { TipoBem } from "../regras";

export interface Pessoa {
  id: string;
  nome: string;
  /** Data ISO (AAAA-MM-DD). */
  nascimento: string;
  /** Código do país onde a pessoa mora (A, B, C…). */
  residencia: string;
  /** Só para a tela escrever o vínculo ("Filha", "Neta"). O motor não lê; sem ele, a forma fica neutra. */
  genero?: "feminino" | "masculino";
}

/** Vínculo de uma pessoa com o titular. */
export type Vinculo =
  | { pessoaId: string; tipo: "conjuge" }
  | { pessoaId: string; tipo: "companheiro"; comEscritura: boolean }
  | { pessoaId: string; tipo: "filho" }
  | { pessoaId: string; tipo: "neto"; filhoDe: string }
  | { pessoaId: string; tipo: "outro" };

export interface Bem {
  id: string;
  descricao: string;
  tipo: TipoBem;
  /** País onde o bem está. */
  pais: string;
  valor: number;
  /** Previdência com beneficiário designado sai fora do inventário e não segue o plano. */
  beneficiarioDesignado?: string;
}

export interface Familia {
  id: string;
  /** Sobrenome ou apelido da família, para a carteira. */
  nome: string;
  titular: Pessoa;
  pessoas: Pessoa[];
  vinculos: Vinculo[];
  bens: Bem[];
}

export interface Plano {
  versao: number;
  /** Percentuais sobre os bens que não têm beneficiário designado; somam 100. */
  beneficiarios: { pessoaId: string; percentual: number }[];
  /** Tutores dos herdeiros menores, em ordem: o primeiro, depois o reserva. */
  tutores: string[];
  /** Representante local já constituído para um herdeiro que mora fora. */
  representantes: { herdeiroId: string; pais: string; nome: string }[];
  instrucoes: string[];
  /**
   * Pessoas de confiança que confirmam o óbito, de fora do plano; mudam por versão. Sem a lista (plano antigo),
   * vale o padrão de quem abre o caso.
   */
  pessoasDeConfianca?: string[];
}

export type { Historico, Mudanca, ResultadoVersionar, VersaoDoPlano } from "./versionar";
export { iniciarHistorico, validarPlano, versionar } from "./versionar";
export type { PessoaNoRascunho, RascunhoDeFamilia, Recusa, ResultadoCadastro, TipoDeVinculo } from "./cadastrar";
export { TIPOS_DE_VINCULO, cadastrarFamilia } from "./cadastrar";
export type { BemNoTexto, CampoAConferir, ForaDoRascunho, LeituraConferida, PessoaNoTexto, RascunhoDeTexto } from "./rascunhoDeTexto";
export { conferirRascunho, dadoPessoalNoTexto } from "./rascunhoDeTexto";
