// Quem participa do caso sucessório da família Rivera: FICTÍCIO. As pessoas de confiança são de fora do plano
// (quem herda não confirma o óbito do próprio inventário): Marta, amiga da família; Jorge, o contador; Paulo, o sócio.
import type { RegistroDeObito } from "../dominio";

export const cartorioRivera = {
  solicitanteId: "bruno",
  /** Padrão, só para plano sem a lista: as pessoas de confiança valem as do plano (a regra A-6 pede 2 das 3). */
  confirmadores: ["marta", "jorge", "paulo"],
  analistaId: "analista",
  /** Operações da custódia: executa a saída depois do parecer. Quem decide não executa. */
  executorId: "operacoes",
  canal: "whatsapp" as const,
  /** Pessoas do caso que não estão na família. */
  deFora: [
    { id: "marta", nome: "Marta Lins", papel: "amiga da família" },
    { id: "jorge", nome: "Jorge Prado", papel: "contador da família" },
    { id: "paulo", nome: "Paulo Mendes", papel: "sócio de Carlos" },
    { id: "lucia", nome: "Lúcia Prado", papel: "amiga de Carlos" },
    { id: "renato", nome: "Renato Lopes", papel: "diz ser filho de Carlos" },
    { id: "analista", nome: "Analista do cartório", papel: "decide o caso" },
    { id: "operacoes", nome: "Operações da custódia", papel: "executa a saída" },
  ],
};

/** Quem o titular pode indicar como pessoa de confiança (FICTÍCIAS, de fora do plano). */
export const POSSIVEIS_PESSOAS_DE_CONFIANCA = ["marta", "jorge", "paulo", "lucia"];

/** Nome e papel de uma pessoa de fora do plano ("Paulo Mendes", "sócio de Carlos"). */
export function pessoaDeFora(id: string): { nome: string; papel: string } | undefined {
  return cartorioRivera.deFora.find((p) => p.id === id);
}

/** O código da certidão de óbito do Carlos no registro civil simulado do país A. FICTÍCIO. */
export const CODIGO_DA_CERTIDAO = "RC-A 2026 0417";
/** Um código que o registro civil simulado não tem: a certidão falsa do caso-limite. FICTÍCIO. */
export const CODIGO_FALSO = "RC-A 2026 9981";

/**
 * A certidão do Carlos como o registro civil simulado a guarda. Na demo, o óbito é simulado no dia em que o
 * inventário abre, então a data entra por parâmetro.
 */
export function certidaoDoCarlos(dataDoObito: string): RegistroDeObito {
  return {
    codigo: CODIGO_DA_CERTIDAO,
    pais: "A",
    pessoa: { nome: "Carlos Rivera", nascimento: "1957-03-12" },
    dataDoObito,
    cartorio: "1º Ofício de Registro Civil da Capital, país A",
  };
}
