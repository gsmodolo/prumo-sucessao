import type { Vinculo } from "../cadastro";
import type { Citacao, Faixa } from "../regras";

/** A parte de um bem que chega a um herdeiro. */
export interface Parcela {
  bemId: string;
  descricao: string;
  pais: string;
  /** Fração do bem (0 a 1). */
  fracao: number;
  valor: number;
  prazoMeses: Faixa;
  /** Custo em dinheiro, em faixa. */
  custo: Faixa;
  regras: Citacao[];
}

/** Por herdeiro: o que recebe, quando (faixa), quanto custa (faixa) e o que falta. */
export interface Recebimento {
  herdeiroId: string;
  nome: string;
  vinculo: Vinculo["tipo"];
  valor: number;
  /** Do primeiro dinheiro ao último. */
  prazoMeses: Faixa;
  custo: Faixa;
  parcelas: Parcela[];
  documentosFaltando: string[];
  regras: Citacao[];
}

export type TipoAlerta =
  | "representante-local-ausente"
  | "uniao-sem-escritura"
  | "tutor-ausente"
  | "tutor-reserva-ausente";

export interface Alerta {
  tipo: TipoAlerta;
  gravidade: "alta" | "media";
  herdeiroId: string;
  /** Toda alerta cita uma regra existente, na versão vigente (invariante 7). */
  regra: Citacao;
  explicacao: string;
}

/** O que cada checagem "e se" confere num futuro de morte simultânea. */
export type TipoChecagem =
  /** Todo herdeiro menor continua com um tutor indicado vivo. */
  | "tutor-unico"
  /** Quem mora fora e passa a receber tem representante local. */
  | "herdeiro-no-exterior"
  /** Quem passa a receber pelo inventário não depende de união sem escritura. */
  | "uniao-sem-escritura"
  /** A parte de quem morre junto tem para quem ir. */
  | "morte-simultanea";

/** Uma checagem que quebrou: aparece como alerta, citando a regra. A que passa não aparece. */
export interface Checagem {
  tipo: TipoChecagem;
  gravidade: "alta";
  /** Quem é afetado. */
  herdeiroId: string;
  /** Cada pessoa que, morrendo no mesmo evento que o titular, quebra o plano assim (um futuro por pessoa). */
  morremJunto: string[];
  /** Toda checagem quebrada cita uma regra existente, na versão vigente (invariante 7). */
  regra: Citacao;
  explicacao: string;
}

export interface Checagens {
  /** Quantos futuros foram ensaiados: o titular e mais uma pessoa da família, uma de cada vez. */
  futuros: number;
  quebradas: Checagem[];
}

export interface Ensaio {
  familiaId: string;
  /** Data-base ISO do ensaio ("e se fosse nesta data?"). */
  data: string;
  modo: "sem-plano" | "com-plano";
  planoVersao: number | null;
  recebimentos: Recebimento[];
  alertas: Alerta[];
  regrasVigentes: Citacao[];
}
