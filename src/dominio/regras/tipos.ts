// Regra é dado, não código (invariante 11). O motor conhece só este vocabulário de efeitos;
// um país novo entra como JSON que combina esses efeitos, sem mudar o código.

export type TipoBem = "previdencia" | "conta" | "investimento" | "imovel";
export const TIPOS_DE_BEM: readonly TipoBem[] = ["previdencia", "conta", "investimento", "imovel"];

/** Intervalo fechado [min, max]. O ensaio nunca promete um número exato. */
export interface Faixa {
  min: number;
  max: number;
}

/** Como um alerta ou um recebimento aponta a regra: id e versão. */
export interface Citacao {
  id: string;
  versao: number;
}

/**
 * Cada efeito tem um alcance fixo:
 * - país do titular: `partilha-padrao`, `uniao-sem-escritura`, `menor-exige-tutor`, `verificacao-do-obito`;
 * - país do bem: `prazo-de-recebimento`, `penalidade-de-resgate`;
 * - país onde mora o herdeiro, quando o bem é de fora: `exige-representante-local`, `imposto-de-entrada`.
 */
export type Efeito =
  | {
      /** Sem plano: a fração do cônjuge ou companheiro; o resto vai aos filhos em partes iguais. */
      tipo: "partilha-padrao";
      fracaoConjuge: number;
    }
  | {
      tipo: "prazo-de-recebimento";
      tiposDeBem: TipoBem[];
      /** true: só bens com beneficiário designado (fora do inventário); false: só os sem. */
      comBeneficiarioDesignado: boolean;
      prazoMeses: Faixa;
      custoPercentual: Faixa;
    }
  | {
      tipo: "exige-representante-local";
      prazoExtraMeses: Faixa;
      custoExtraPercentual: Faixa;
      documento: string;
    }
  | {
      tipo: "imposto-de-entrada";
      custoExtraPercentual: Faixa;
    }
  | {
      /** A parte do companheiro sem escritura no inventário só sai depois do reconhecimento judicial. */
      tipo: "uniao-sem-escritura";
      prazoExtraMeses: Faixa;
      custoExtraPercentual: Faixa;
      documento: string;
    }
  | {
      /** Herdeiro menor recebe por tutor; o plano indica os tutores em ordem. */
      tipo: "menor-exige-tutor";
      maioridade: number;
      /** Sem tutor indicado, o juiz nomeia um, e o recebimento atrasa. */
      prazoExtraSemTutorMeses: Faixa;
    }
  | {
      /**
       * Cartório (país do titular): o que verifica o óbito antes da decisão. Exige a certidão de óbito conferida
       * no registro oficial `fonte`, os documentos a mais (pode não haver), `confirmacoesExigidas` de
       * `confirmadores` pessoas de confiança distintas e um prazo de contestação.
       */
      tipo: "verificacao-do-obito";
      /** O registro oficial que confere a certidão, como entra numa frase: "registro civil do país A". */
      fonte: string;
      confirmacoesExigidas: number;
      confirmadores: number;
      prazoContestacaoDias: number;
      documentos: string[];
    }
  | {
      /**
       * Saída do caso (país do bem): quem herda um bem destes tipos e prefere resgatar, em vez de assumir a
       * posição (portabilidade), paga `percentual` do valor resgatado. Sem regra destas, o bem só se transfere.
       */
      tipo: "penalidade-de-resgate";
      tiposDeBem: TipoBem[];
      percentual: number;
    };

export type TipoEfeito = Efeito["tipo"];

export interface Regra {
  id: string;
  pais: string;
  versao: number;
  /** Data ISO (AAAA-MM-DD) a partir da qual esta versão vale. */
  vigenteDesde: string;
  titulo: string;
  texto: string;
  /** Regra de país inventado. A tela mostra o rótulo FICTÍCIA. */
  ficticia: boolean;
  /** Obrigatória quando a regra não é fictícia. */
  fonte?: { artigo: string; link: string };
  /** De onde vem a regra fictícia: a lei real que a inspirou ou a exigência do desafio. */
  inspiracao?: string;
  efeito: Efeito;
}

export interface Jurisdicao {
  pais: string;
  nome: string;
  regras: Regra[];
}
